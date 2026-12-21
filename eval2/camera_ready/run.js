'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { parseArgs } = require('node:util');
const { APIConnectionTimeoutError } = require('../../server/node_modules/groq-sdk');
const { openCheckpoint } = require('./checkpoint');
const { runClarificationProtocol } = require('./clarificationProtocol');
const { version: exampleBank } = require('./examples/select');
const { scorePipeline, scoreExecution } = require('./score');

const protocol = 'camera-ready-extension-v2';
const root = path.resolve(__dirname, '../..');
const benchmarkPath = 'eval2/camera_ready/benchmark/queries.jsonl';
const queries = fs.readFileSync(path.join(root, benchmarkPath), 'utf8').trimEnd().split(/\r?\n/).map(JSON.parse);
const pilotPath = 'eval2/camera_ready/benchmark/pilot-v1.json';
const pilotQueries = require('./benchmark/pilot-v1.json');
const schemaPath = 'eval2/schemas/schemas_snapshot.json';
const sources = [
    benchmarkPath, schemaPath,
    'eval2/camera_ready/benchmark/reference_manifest.jsonl',
    'eval2/camera_ready/examples/v1.json',
    'eval2/camera_ready/examples/select.js',
    'eval2/camera_ready/clarificationProtocol.js',
    'eval2/camera_ready/score.js',
    'eval2/camera_ready/checkpoint.js',
    'eval2/camera_ready/run.js',
    'server/package-lock.json',
    'server/src/prompts/systemPrompt.js',
    'server/src/services/ambiguityGate.js',
    'server/src/services/collectionScope.js',
    'server/src/services/groqService.js',
    'server/src/services/interpretationComplianceVerifier.js',
    'server/src/services/queryExecutionEngine.js',
    'server/src/services/queryEngineErrors.js',
    'server/src/services/quotaLimiter.js',
    'server/src/services/safetyGuard.js',
    'server/src/services/schemaProfiler.js',
    'server/src/services/writeApprovalService.js',
];

function fingerprint(filename) {
    // Git line-ending conversion should not change a protocol's identity.
    const text = fs.readFileSync(path.join(root, filename), 'utf8').replace(/\r\n/g, '\n');
    return createHash('sha256').update(text).digest('hex');
}

function validateOptions({ model, condition, offset, limit, timeoutMs, output, pilot, promptDate }) {
    if (!/^[a-z0-9][a-z0-9._/-]*$/i.test(model || '') || !['C0a', 'C0b', 'C2'].includes(condition) || !output) {
        throw new Error('Provide --model, --condition (C0a, C0b or C2) and --output');
    }
    const cohort = pilot ? pilotQueries : queries;
    if (!Number.isInteger(offset) || offset < 0 || offset >= cohort.length || !Number.isInteger(limit) || limit < 1) {
        throw new Error('Offset must address a frozen query and limit must be a positive integer');
    }
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) {
        throw new Error('Timeout must be between 1 and 2147483647 milliseconds');
    }
    if (promptDate !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(promptDate) ||
        !Number.isFinite(Date.parse(promptDate)) || new Date(promptDate).toISOString().slice(0, 10) !== promptDate)) {
        throw new Error('Prompt date must be a valid UTC date in YYYY-MM-DD format');
    }
}

function recordStep({ statusCode, type, data }) {
    const { diagnostics, needsClarification, clarificationSource, questions, pipeline, collection,
        safetyStatus, suggestedCollections } = data;
    return {
        statusCode, type, needsClarification: Boolean(needsClarification),
        clarificationSource, questions, pipeline, collection, safetyStatus, suggestedCollections, diagnostics,
    };
}

function failureKind(error, signal) {
    if (signal?.aborted) return 'interrupted';
    const status = error.status || error.statusCode;
    if (status === 429 || error.code === 'QUOTA_EXHAUSTED') return 'rate_limit';
    if (error.name === 'TimeoutError' || error.code === 'ETIMEDOUT' || error instanceof APIConnectionTimeoutError) return 'timeout';
    if (error.code === 'empty_model_response') return 'missing_response';
    if ([401, 403, 404].includes(status)) return 'provider_configuration';
    return 'request_error';
}

function outcomeKind(finalResult, clarification) {
    if (finalResult?.statusCode === 422) return 'safety_blocked';
    if (finalResult?.type === 'approval_required') return 'approval_required';
    if (finalResult?.data.safetyStatus === 'scope-insufficient') return 'scope_insufficient';
    if (clarification.status === 'unresolved' || !finalResult) return 'clarification_unresolved';
    return finalResult.data.pipeline?.length ? 'pipeline_generated' : 'no_pipeline';
}

async function runBatch({
    model, condition, output, offset = 0, limit = 5, timeoutMs = 240000, resume = false, signal, execute, pilot = false,
    promptDate,
}) {
    validateOptions({ model, condition, offset, limit, timeoutMs, output, pilot, promptDate });
    if (typeof execute !== 'function') throw new TypeError('An executor is required');
    const cohort = pilot ? pilotQueries : queries;
    const cohortName = pilot ? 'pilot-v1' : 'scored';
    const localConfig = 'eval2/models.json';
    const identity = {
        protocol, cohort: cohortName, model, condition, provider: 'groq', temperature: 0.1, timeoutMs, exampleBank,
        runtime: process.version, requestedPromptDate: promptDate,
        fingerprints: Object.fromEntries((pilot ? [...sources, pilotPath] : sources)
            .map((filename) => [filename, fingerprint(filename)])),
        modelConfig: fs.existsSync(path.join(root, localConfig)) ? fingerprint(localConfig) : null,
    };
    const checkpoint = openCheckpoint({
        output, resume, identity, queryIds: cohort.map(({ id }) => id),
        promptDate: promptDate ?? new Date().toISOString().slice(0, 10),
    });
    const summary = { completed: 0, skipped: 0, failed: 0, stopped: null };
    try {
        for (const query of cohort.slice(offset, offset + limit)) {
            if (signal?.aborted) {
                summary.stopped = 'interrupted';
                break;
            }
            const saved = await checkpoint.saveQuery(query.id, async () => {
                const deadline = AbortSignal.timeout(timeoutMs);
                const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
                const started = Date.now();
                const steps = [];
                const record = {
                    protocol, cohort: cohortName, model, condition, queryId: query.id, dataset: query.dataset, scope: query.scope,
                    humanAmbiguous: query.humanAmbiguous, exampleBank, promptDate: checkpoint.promptDate,
                    startedAt: new Date(started).toISOString(), steps,
                };
                let finalPipeline;
                try {
                    const { finalResult, clarification } = await runClarificationProtocol({
                        queryId: query.id, condition, pilot,
                        execute: async (params) => {
                            requestSignal.throwIfAborted();
                            const result = await execute({
                                query, model, params, promptDate: checkpoint.promptDate, signal: requestSignal,
                            });
                            requestSignal.throwIfAborted();
                            if (result?.data == null || !Number.isInteger(result.statusCode)) {
                                throw Object.assign(new Error('Engine returned no response'), { code: 'empty_model_response' });
                            }
                            steps.push(recordStep(result));
                            if (result.statusCode >= 400 && result.statusCode !== 422) {
                                throw Object.assign(new Error('Query engine request failed'), { status: result.statusCode });
                            }
                            return result;
                        },
                    });
                    record.clarification = clarification;
                    record.outcome = outcomeKind(finalResult, clarification);
                    finalPipeline = finalResult?.data.needsClarification ? undefined : finalResult?.data.pipeline;
                } catch (error) {
                    if (error.diagnostics) {
                        steps.push({ type: 'generation_error', diagnostics: error.diagnostics });
                    }
                    if (!requestSignal.aborted && error.code === 'invalid_model_response') {
                        record.outcome = 'invalid_model_response';
                        record.invalidResponse = error.response;
                    } else {
                        const kind = deadline.aborted && !signal?.aborted ? 'timeout' : failureKind(error, signal);
                        const status = error.status || error.statusCode;
                        record.failure = { kind, status: Number.isInteger(status) ? status : null };
                        const retryAfter = error.headers?.['retry-after'] ?? error.headers?.get?.('retry-after');
                        if (retryAfter) record.failure.retryAfter = retryAfter;
                        if (error.response) record.failure.response = error.response;
                        record.durationMs = Date.now() - started;
                        return { failure: true, record };
                    }
                }
                const pilotScore = { status: 'unscored', reason: 'development_pilot' };
                record.pipelineShape = pilot ? pilotScore : scorePipeline(query.id, finalPipeline);
                record.execution = pilot ? pilotScore : scoreExecution(query.id);
                record.durationMs = Date.now() - started;
                return { record };
            });
            summary[saved.status] += 1;
            const failure = saved.record?.failure?.kind;
            if (failure && !['missing_response', 'timeout'].includes(failure)) {
                summary.stopped = failure;
                break;
            }
        }
        return summary;
    } finally {
        checkpoint.close();
    }
}

async function executeWithGroq({ query, model, params, promptDate, signal }) {
    const { QueryExecutionEngine } = require('../../server/src/services/queryExecutionEngine');
    const outcome = await QueryExecutionEngine.executeNaturalLanguageQuery({
        ...params,
        model,
        connectionId: 'camera-ready-extension',
        source: 'camera-ready-extension',
        db: {
            databaseName: query.dataset,
            listCollections: () => ({ toArray: async () => query.scope.map((name) => ({ name })) }),
        },
        evalOptions: {
            ...params.evalOptions, temperature: 0.1, promptDate, signal, skipExecution: true,
        },
    });
    return { type: outcome.type, statusCode: outcome.type === 'safety_blocked' ? 422 : 200, data: outcome.data };
}

const usage = 'node eval2/camera_ready/run.js --model MODEL --condition C0a|C0b|C2 '
    + '--output eval2/camera_ready/results/NAME.sqlite [--pilot] [--prompt-date YYYY-MM-DD] '
    + '[--offset 0] [--limit 5] [--timeout-ms 240000] [--resume]';

async function main() {
    const { values } = parseArgs({ options: {
        model: { type: 'string' }, condition: { type: 'string' }, output: { type: 'string' },
        offset: { type: 'string', default: '0' }, limit: { type: 'string', default: '5' },
        'timeout-ms': { type: 'string', default: '240000' },
        pilot: { type: 'boolean' },
        'prompt-date': { type: 'string' },
        resume: { type: 'boolean' }, help: { type: 'boolean' },
    } });
    if (values.help) {
        console.log(usage);
        return;
    }
    const options = {
        model: values.model, condition: values.condition, output: values.output, resume: values.resume, pilot: values.pilot,
        promptDate: values['prompt-date'],
        offset: Number(values.offset), limit: Number(values.limit), timeoutMs: Number(values['timeout-ms']),
    };
    validateOptions(options);
    require('../../server/node_modules/dotenv').config({ path: path.join(root, 'server/.env'), quiet: true });
    if (!process.env.GROQ_API_KEY?.trim()) {
        throw new Error('GROQ_API_KEY is required for a live run');
    }
    if (process.env.GROQ_BASE_URL && !['https://api.groq.com', 'https://api.groq.com/'].includes(process.env.GROQ_BASE_URL)) {
        throw new Error('The camera-ready protocol uses the official Groq API');
    }
    process.env.EVAL_MODE = '1';
    process.env.STRICT_MODEL = '1';
    process.env.EVAL_SCHEMA_SNAPSHOT = path.join(root, schemaPath);
    const controller = new AbortController();
    const stop = () => controller.abort();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    try {
        const summary = await runBatch({ ...options, signal: controller.signal, execute: executeWithGroq });
        console.log(JSON.stringify(summary));
        if (summary.failed || summary.stopped) process.exitCode = 2;
    } finally {
        process.removeListener('SIGINT', stop);
        process.removeListener('SIGTERM', stop);
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { runBatch, executeWithGroq };
