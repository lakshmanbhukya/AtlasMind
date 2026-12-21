'use strict';

const { formatMinifiedSchema, formatFieldNamesOnly, profileSchema } = require('./schemaProfiler');
const { getSimilarExamples, addExample } = require('./fewShotRetriever');
const { generateMQL } = require('./groqService');
const { validatePipeline, validateCollectionName } = require('./safetyGuard');
const { executePipeline, saveQueryHistory } = require('./queryExecutor');
const { getUserDb } = require('./userDbPool');
const {
    hasWriteIntent,
    analyzeAmbiguity,
    validateClarifications,
    buildEnrichedQuery,
    recordAmbiguityMetric,
} = require('./ambiguityGate');
const { verifyInterpretationCompliance } = require('./interpretationComplianceVerifier');

const { validateRequestedCollections } = require('./collectionScope');
const { createApprovalToken, executeApprovedWrite } = require('./writeApprovalService');
const {
    QueryEngineError,
    ValidationError,
    ScopeError,
    TokenExpiredError,
    UnauthorizedTokenError,
    TokenAlreadyUsedError,
    SafetyViolationError,
    ExecutionError,
} = require('./queryEngineErrors');

function normalizeParams(contextOrParams, inputParams) {
    let params;
    if (typeof contextOrParams === 'string') {
        params = { connectionId: contextOrParams, ...(inputParams || {}) };
    } else if (contextOrParams && typeof contextOrParams === 'object' && inputParams && typeof inputParams === 'object') {
        params = { ...contextOrParams, ...inputParams };
    } else {
        params = { ...(contextOrParams || {}) };
    }
    return params;
}

class QueryExecutionEngine {
    /**
     * Central natural language query processing method.
     * Transport- and media-agnostic domain engine.
     *
     * @param {object|string} contextOrParams - Context object or connectionId string or combined params
     * @param {object} [inputParams] - Input params if context was provided as 1st arg
     * @returns {Promise<{ type: 'success'|'clarification_required'|'approval_required'|'safety_blocked', data: object, approvalToken?: string }>}
     */
    static async executeNaturalLanguageQuery(contextOrParams, inputParams) {
        const params = normalizeParams(contextOrParams, inputParams);

        const {
            connectionId,
            text,
            query: queryParam,
            db: dbParam,
            collections,
            workspaceId,
            dropMissing,
            model,
            clarifications,
            bypassAmbiguity,
            isEdit,
            startTime = Date.now(),
            source = 'query',
            evalOptions = {},
        } = params;

        // Input validation
        const rawText = text !== undefined ? text : queryParam;
        if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
            throw new ValidationError('Request body must include a non-empty "text" field', 'validation_error');
        }

        const query = rawText.trim();
        if (query.length > 2000) {
            throw new ValidationError('Query text must be under 2000 characters', 'validation_error');
        }

        if (!connectionId) {
            throw new ValidationError('connectionId is required', 'validation_error');
        }

        const isEvalMode = process.env.EVAL_MODE === '1';
        const evalOpts = isEvalMode ? (evalOptions || {}) : {};

        const hrNow = () => process.hrtime.bigint();
        const toMs = (startNs) => Number(process.hrtime.bigint() - startNs) / 1e6;
        const totalStartNs = hrNow();

        let gateMs = 0;
        let schemaMs = 0;
        let fewShotMs = 0;
        let promptExampleIds = [];
        let llmMs = 0;
        let validateMs = 0;
        let dbMs = 0;
        let gateInfo = { reason: null, matchedTerms: [] };
        let safetyInfo = { code: null, reason: null };
        let pipelineValidated = false;
        let currentLlmResult = null;
        let clarificationSource = null;
        let complianceInfo = { checked: false, compliant: true, reason: null };

        const buildOutcomePayload = (payload) => {
            if (payload.needsClarification && clarificationSource) {
                payload.clarificationSource = clarificationSource;
            }
            if (payload.meta) {
                payload.meta.compliance = complianceInfo;
            }
            if (isEvalMode) {
                payload.diagnostics = {
                    timings: {
                        gateMs,
                        schemaMs,
                        fewShotMs,
                        llmMs,
                        validateMs,
                        dbMs,
                        totalMs: toMs(totalStartNs),
                    },
                    usage: currentLlmResult?.usage || null,
                    model: currentLlmResult?.model || evalOpts.model || model || null,
                    retries: currentLlmResult?.retries || 0,
                    gate: gateInfo,
                    promptExampleIds,
                    safety: safetyInfo,
                    pipelineValidated,
                    compliance: complianceInfo,
                    clarificationSource,
                    rawText: currentLlmResult?.rawText || null,
                    jsonModeUsed: currentLlmResult?.jsonModeUsed ?? null,
                    finishReason: currentLlmResult?.finishReason || null,
                };
            }
            return payload;
        };

        // 1. Get User DB from pool (or evalOptions.db / dbParam in evaluation mode)
        const userDb = (isEvalMode && (evalOpts.db || dbParam))
            ? (evalOpts.db || dbParam)
            : await getUserDb(connectionId);

        // If workspaceId was provided, resolve its collections
        let effectiveCollections = collections;
        if (workspaceId && !collections) {
            const Workspace = require('../models/Workspace');
            const ws = await Workspace.getWorkspaceById(workspaceId, connectionId);
            if (ws && Array.isArray(ws.collections)) {
                effectiveCollections = ws.collections;
            }
        }

        // 2. Validate collection scope against DB
        const scopeCheck = await validateRequestedCollections(userDb, effectiveCollections, {
            dropMissing: Boolean(dropMissing || workspaceId),
        });
        if (!scopeCheck.valid) {
            if (scopeCheck.error.message && scopeCheck.error.message.startsWith('Unknown collection')) {
                throw new ScopeError(scopeCheck.error.message, scopeCheck.error.code || 'validation_error');
            }
            throw new ValidationError(scopeCheck.error.message, scopeCheck.error.code || 'validation_error');
        }

        let { effectiveScope } = scopeCheck;
        let isRestrictedScope = Array.isArray(collections) && collections.length > 0;

        // evalOptions.disableScope: override scoping to all user collections
        if (evalOpts.disableScope) {
            effectiveScope = scopeCheck.allUserCollections;
            isRestrictedScope = false;
        }

        // 3. Profile schema + retrieve few-shot examples (scoped by connectionId and collections)
        const fewShotLimit = evalOpts.fewShotLimit !== undefined ? evalOpts.fewShotLimit : 3;

        const tSchemaStart = hrNow();
        const rawSchema = await profileSchema(userDb, {
            forceRefresh: false,
            connectionId,
            collections: effectiveScope,
        });
        schemaMs = toMs(tSchemaStart);

        const tFewShotStart = hrNow();
        let fewShotExamples = evalOpts.fixedFewShotExamples;
        if (fewShotExamples === undefined) {
            try {
                fewShotExamples = await getSimilarExamples(
                    query,
                    fewShotLimit,
                    connectionId,
                    isRestrictedScope ? effectiveScope : null
                );
            } catch {
                fewShotExamples = [];
            }
        }
        fewShotMs = toMs(tFewShotStart);

        // evalOptions.disableSchemaContext: field names only without types, samples, or relationship hints
        const schemaContext = evalOpts.disableSchemaContext
            ? formatFieldNamesOnly(rawSchema)
            : formatMinifiedSchema(rawSchema);

        const similarQueriesCount = fewShotExamples.length;
        recordAmbiguityMetric('query_evaluated', { connectionId, source });

        // 4. Ambiguity Resolution & Prompt Enrichment
        let queryForGeneration = query;
        let sanitizedClarifications = null;
        const isWriteQuery = hasWriteIntent(query);
        let isClarificationPass = bypassAmbiguity === true || isWriteQuery;

        if (clarifications !== undefined && clarifications !== null) {
            const valResult = validateClarifications(clarifications, rawSchema);
            if (!valResult.valid) {
                throw new ValidationError('Invalid clarification value provided.', 'validation_error');
            }
            sanitizedClarifications = valResult.sanitized;
            queryForGeneration = buildEnrichedQuery(query, sanitizedClarifications);
            isClarificationPass = true;
            gateInfo = { reason: 'clarified', matchedTerms: [] };
            if (isEdit) {
                recordAmbiguityMetric('clarification_edit', { connectionId, source });
            } else {
                recordAmbiguityMetric('ambiguity_resolved', { connectionId, source });
            }
        } else if (bypassAmbiguity === true) {
            recordAmbiguityMetric('ambiguity_bypassed', { connectionId, source });
            gateInfo = { reason: 'bypassed', matchedTerms: [] };
        } else if (isWriteQuery) {
            gateInfo = { reason: 'write_intent', matchedTerms: [] };
        } else if (evalOpts.disableGate) {
            gateInfo = { reason: 'gate_disabled', matchedTerms: [] };
        } else {
            try {
                const tGateStart = hrNow();
                const ambiguityAnalysis = analyzeAmbiguity(query, rawSchema, {
                    useDefaultSettings: evalOpts.useDefaultGateSettings === true,
                });
                gateMs = toMs(tGateStart);

                gateInfo = ambiguityAnalysis.diagnostics;

                if (ambiguityAnalysis.result && ambiguityAnalysis.result.needsClarification) {
                    clarificationSource = 'gate';
                    recordAmbiguityMetric('ambiguity_asked', { connectionId, source });
                    return {
                        type: 'clarification_required',
                        data: buildOutcomePayload({
                            success: true,
                            needsClarification: true,
                            naturalLanguage: query,
                            questions: ambiguityAnalysis.result.questions,
                            scope: effectiveScope,
                        }),
                    };
                }
            } catch (ambErr) {
                console.warn(`⚠️ Deterministic ambiguity gate error (${source}, failing open):`, ambErr.message);
            }
        }

        // 5. Generate MQL via Groq LLM
        if (evalOpts.fixedFewShotExamples !== undefined) {
            promptExampleIds = fewShotExamples.map((example) => example.id);
        }
        const targetModel = evalOpts.model || model;
        const llmGenOptions = {
            isClarificationPass,
            disableClarificationMode: Boolean(evalOpts.disableClarificationMode),
            forceFinalQueryMode: Boolean(evalOpts.forceFinalQueryMode),
            rawSchema,
            scopedCollections: isRestrictedScope ? effectiveScope : [],
            ...(evalOpts.temperature !== undefined ? { temperature: evalOpts.temperature } : {}),
            ...(evalOpts.promptDate ? { promptDate: evalOpts.promptDate } : {}),
            ...(evalOpts.signal ? { signal: evalOpts.signal } : {}),
        };

        const tLlmStart = hrNow();
        let llmResult;
        try {
            llmResult = await generateMQL(queryForGeneration, schemaContext, fewShotExamples, targetModel, llmGenOptions);
        } catch (error) {
            if (evalOpts.signal) {
                currentLlmResult = error.response || null;
                llmMs = toMs(tLlmStart);
                const { diagnostics } = buildOutcomePayload({});
                if (!currentLlmResult) {
                    diagnostics.plannedExampleIds = diagnostics.promptExampleIds;
                    diagnostics.promptExampleIds = [];
                }
                error.diagnostics = diagnostics;
            }
            throw error;
        }
        llmMs = llmResult.timings?.llmMs !== undefined ? llmResult.timings.llmMs : toMs(tLlmStart);
        currentLlmResult = llmResult;

        // If LLM indicates clarification is needed
        if (llmResult.needsClarification === true && !isClarificationPass) {
            clarificationSource = 'llm';
            recordAmbiguityMetric('ambiguity_asked', { connectionId, source });
            return {
                type: 'clarification_required',
                data: buildOutcomePayload({
                    success: true,
                    needsClarification: true,
                    naturalLanguage: query,
                    questions: llmResult.questions,
                    scope: effectiveScope,
                }),
            };
        }

        if (!sanitizedClarifications && !bypassAmbiguity) {
            recordAmbiguityMetric('ambiguity_skipped', { connectionId, source });
        }

        // 6. Check for LLM-signaled missing collections (scope-insufficient)
        if (Array.isArray(llmResult.missingCollections) && llmResult.missingCollections.length > 0) {
            return {
                type: 'success',
                data: buildOutcomePayload({
                    success: true,
                    needsClarification: false,
                    naturalLanguage: query,
                    aiMessage: llmResult.explanation || `This query requires collection(s) outside your active scope: ${llmResult.missingCollections.join(', ')}.`,
                    explanation: llmResult.explanation || `This query requires collection(s) outside your active scope: ${llmResult.missingCollections.join(', ')}.`,
                    pipeline: [],
                    mql: [],
                    collection: '',
                    chartType: 'table',
                    safetyStatus: 'scope-insufficient',
                    safetyBlocked: false,
                    suggestedCollections: llmResult.missingCollections,
                    scope: effectiveScope,
                    results: [],
                    result: [],
                    meta: {
                        resultCount: 0,
                        executionTimeMs: 0,
                        totalTimeMs: Date.now() - startTime,
                        examplesUsed: similarQueriesCount,
                        similarQueriesCount,
                        confidenceScore: 0,
                        scope: effectiveScope,
                    },
                    schemaContext,
                }),
            };
        }

        // 7. Handle AI fallback (no pipeline generated)
        if (!llmResult.pipeline || llmResult.pipeline.length === 0) {
            return {
                type: 'success',
                data: buildOutcomePayload({
                    success: true,
                    needsClarification: false,
                    naturalLanguage: query,
                    aiMessage: llmResult.explanation || "I couldn't generate a query for that request.",
                    pipeline: [],
                    mql: [],
                    collection: '',
                    chartType: 'table',
                    explanation: llmResult.explanation || "I couldn't generate a query for that request.",
                    safetyStatus: 'read-only',
                    results: [],
                    result: [],
                    scope: effectiveScope,
                    meta: {
                        resultCount: 0,
                        executionTimeMs: 0,
                        totalTimeMs: Date.now() - startTime,
                        examplesUsed: similarQueriesCount,
                        similarQueriesCount,
                        confidenceScore: 0,
                        scope: effectiveScope,
                    },
                    schemaContext,
                    executionTimeMs: 0,
                    confidenceScore: 0,
                    similarQueriesCount,
                }),
            };
        }

        // 7.5 Interpretation Compliance Check (Post-Clarification Verification)
        if (!evalOpts.disableInterpretationVerifier && sanitizedClarifications?.length > 0
            && Array.isArray(llmResult.pipeline) && llmResult.pipeline.length > 0) {
            const targetClarification = sanitizedClarifications.find((c) => c.value && c.value !== '__other__') || sanitizedClarifications[0];
            const compRes = verifyInterpretationCompliance(llmResult.pipeline, targetClarification, query);
            complianceInfo = {
                checked: true,
                compliant: compRes.compliant,
                reason: compRes.reason || null,
                details: compRes.details || null,
            };
            if (!compRes.compliant) {
                console.warn(`⚠️ [COMPLIANCE WARNING] Pipeline failed interpretation compliance: ${compRes.reason}`);
            }
        }

        // 8. Safety validation & Scope enforcement
        let pipelineCheck;

        if (evalOpts.disableSafetyGuard) {
            pipelineCheck = { safe: true, pipeline: llmResult.pipeline };
            safetyInfo = { code: null, reason: null };
        } else {
            const tValStart = hrNow();
            const collectionCheck = validateCollectionName(llmResult.collection);
            if (!collectionCheck.safe) {
                validateMs = toMs(tValStart);
                safetyInfo = { code: 'safety_violation', reason: collectionCheck.reason };
                return {
                    type: 'safety_blocked',
                    data: buildOutcomePayload({
                        success: false,
                        error: { code: 'safety_violation', message: collectionCheck.reason },
                        naturalLanguage: query,
                        aiMessage: collectionCheck.reason,
                        explanation: llmResult.explanation,
                        safetyStatus: 'approval-required',
                        safetyBlocked: true,
                        similarQueriesCount,
                        schemaContext,
                        scope: effectiveScope,
                    }),
                };
            }

            pipelineCheck = validatePipeline(llmResult.pipeline, {
                allowedCollections: isRestrictedScope ? effectiveScope : null,
                targetCollection: llmResult.collection,
            });
            pipelineValidated = true;
            validateMs = toMs(tValStart);
            safetyInfo = { code: pipelineCheck.code || null, reason: pipelineCheck.reason || null };

            if (!pipelineCheck.safe) {
                // Missing collection / scope violation fallback
                if (pipelineCheck.code === 'scope_violation') {
                    return {
                        type: 'success',
                        data: buildOutcomePayload({
                            success: true,
                            needsClarification: false,
                            naturalLanguage: query,
                            aiMessage: pipelineCheck.reason,
                            explanation: llmResult.explanation || pipelineCheck.reason,
                            pipeline: [],
                            mql: [],
                            collection: '',
                            chartType: 'table',
                            safetyStatus: 'scope-insufficient',
                            safetyBlocked: false,
                            suggestedCollections: pipelineCheck.violatingCollections || [],
                            scope: effectiveScope,
                            results: [],
                            result: [],
                            meta: {
                                resultCount: 0,
                                executionTimeMs: 0,
                                totalTimeMs: Date.now() - startTime,
                                similarQueriesCount,
                                confidenceScore: 0,
                                scope: effectiveScope,
                            },
                            schemaContext,
                        }),
                    };
                }

                // Mutating write intercepted for human approval
                if (pipelineCheck.isWrite) {
                    const approvalToken = evalOpts.skipExecution ? null : createApprovalToken({
                        connectionId,
                        collection: llmResult.collection,
                        pipeline: llmResult.pipeline,
                        query,
                        scope: effectiveScope,
                    });

                    const payloadData = buildOutcomePayload({
                        success: true,
                        naturalLanguage: query,
                        aiMessage: `⚠️ Database Write Intercepted: This action will modify your collection "${llmResult.collection}". To execute this change, review and approve it.`,
                        pipeline: llmResult.pipeline,
                        mql: llmResult.pipeline,
                        collection: llmResult.collection,
                        chartType: llmResult.chartType || 'table',
                        explanation: llmResult.explanation,
                        safetyStatus: 'approval-required',
                        safetyBlocked: false,
                        approvalToken,
                        scope: effectiveScope,
                        results: [],
                        result: [],
                        meta: {
                            resultCount: 0,
                            executionTimeMs: 0,
                            totalTimeMs: Date.now() - startTime,
                            similarQueriesCount,
                            confidenceScore: 100,
                            scope: effectiveScope,
                        },
                    });

                    return {
                        type: 'approval_required',
                        approvalToken,
                        data: payloadData,
                    };
                }

                return {
                    type: 'safety_blocked',
                    data: buildOutcomePayload({
                        success: false,
                        error: { code: 'safety_violation', message: pipelineCheck.reason },
                        naturalLanguage: query,
                        aiMessage: pipelineCheck.reason,
                        pipeline: llmResult.pipeline,
                        mql: llmResult.pipeline,
                        explanation: llmResult.explanation,
                        safetyStatus: 'approval-required',
                        safetyBlocked: true,
                        similarQueriesCount,
                        schemaContext,
                        scope: effectiveScope,
                    }),
                };
            }
        }

        // 9. Execute aggregation against USER DB
        const tDbStart = hrNow();
        const { results, executionTimeMs } = evalOpts.skipExecution ? { results: [], executionTimeMs: 0 } : await executePipeline(
            userDb,
            llmResult.collection,
            pipelineCheck.pipeline
        );
        dbMs = toMs(tDbStart);

        // 10. Confidence score
        const CONFIDENCE_MAP = { 0: 60, 1: 75, 2: 85, 3: 92 };
        const confidenceScore = CONFIDENCE_MAP[Math.min(similarQueriesCount, 3)] || 92;

        if (sanitizedClarifications || bypassAmbiguity) {
            recordAmbiguityMetric('generation_after_clarification', { connectionId, source });
        }

        // 11. Save to query_history and few-shot examples
        if (!evalOpts.skipExecution) {
            saveQueryHistory({
                connectionId,
                naturalLanguage: query,
                clarifications: sanitizedClarifications || null,
                isEdit: Boolean(isEdit),
                generatedPipeline: pipelineCheck.pipeline,
                collection: llmResult.collection,
                chartType: llmResult.chartType,
                resultCount: results.length,
                confidenceScore,
                similarQueriesCount,
                schemaContext,
                results,
                scope: effectiveScope,
                source,
            });
        }

        // Add example only when result is non-empty and memory writing is not disabled
        if (results && results.length > 0 && !evalOpts.disableMemoryWrite) {
            addExample({
                naturalLanguage: query,
                mqlPipeline: pipelineCheck.pipeline,
                collection: llmResult.collection,
                connectionId,
            });
        }

        const totalTimeMs = Date.now() - startTime;

        return {
            type: 'success',
            data: buildOutcomePayload({
                success: true,
                needsClarification: false,
                naturalLanguage: query,
                clarifications: sanitizedClarifications || null,
                aiMessage: llmResult.explanation || `Generated pipeline for "${llmResult.collection}" collection.`,
                explanation: llmResult.explanation,
                pipeline: pipelineCheck.pipeline,
                mql: pipelineCheck.pipeline,
                collection: llmResult.collection,
                chartType: llmResult.chartType,
                safetyStatus: 'read-only',
                safetyBlocked: false,
                results,
                result: results,
                executionTimeMs,
                confidenceScore,
                similarQueriesCount,
                schemaContext,
                scope: effectiveScope,
                meta: {
                    resultCount: results.length,
                    executionTimeMs,
                    totalTimeMs,
                    examplesUsed: similarQueriesCount,
                    similarQueriesCount,
                    confidenceScore,
                    scope: effectiveScope,
                },
            }),
        };
    }

    /**
     * Execute a previously staged write through the approval service.
     */
    static async executeApprovedWrite(contextOrParams, inputParams) {
        return executeApprovedWrite(normalizeParams(contextOrParams, inputParams));
    }
}

module.exports = {
    QueryExecutionEngine,
    executeNaturalLanguageQuery: QueryExecutionEngine.executeNaturalLanguageQuery,
    executeApprovedWrite: QueryExecutionEngine.executeApprovedWrite,
    validateRequestedCollections,
    QueryEngineError,
    ValidationError,
    ScopeError,
    TokenExpiredError,
    UnauthorizedTokenError,
    TokenAlreadyUsedError,
    SafetyViolationError,
    ExecutionError,
};
