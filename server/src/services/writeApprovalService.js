'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getDb } = require('../db/connection');
const { getUserDb } = require('./userDbPool');
const { validateCollectionName, validatePipeline } = require('./safetyGuard');
const { executePipeline, saveQueryHistory } = require('./queryExecutor');
const {
    ValidationError,
    TokenExpiredError,
    UnauthorizedTokenError,
    TokenAlreadyUsedError,
    SafetyViolationError,
    ExecutionError,
} = require('./queryEngineErrors');

function createApprovalToken({ connectionId, collection, pipeline, query, scope }) {
    return jwt.sign(
        {
            jti: crypto.randomUUID(),
            connectionId,
            collection,
            pipeline,
            query,
            scope,
            type: 'write-approval',
        },
        process.env.JWT_SECRET,
        { expiresIn: '10m' }
    );
}

let approvalIndexesInitialized = false;
async function ensureApprovalIndexes(db) {
    if (approvalIndexesInitialized) return;
    try {
        const approvalTokens = db.collection('approval_tokens');
        if (approvalTokens && typeof approvalTokens.createIndex === 'function') {
            await approvalTokens.createIndex({ jti: 1 }, { unique: true });
            await approvalTokens.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
            approvalIndexesInitialized = true;
        }
    } catch (_) {}
}

async function executeApprovedWrite(params) {
    const { approvalToken, connectionId } = params;
    const startTime = Date.now();

    if (!approvalToken) {
        throw new ValidationError('Missing "approvalToken" field in request body', 'validation_error');
    }

    let decoded;
    try {
        decoded = jwt.verify(approvalToken, process.env.JWT_SECRET);
    } catch (err) {
        throw new TokenExpiredError('Approval draft has expired or is invalid. Please resend query.');
    }

    if (decoded.type !== 'write-approval') {
        throw new ValidationError('Invalid token signature type', 'invalid_token');
    }

    const { connectionId: tokenConnectionId, collection, pipeline, query, jti, scope } = decoded;

    // Ownership verification
    if (tokenConnectionId !== connectionId) {
        throw new UnauthorizedTokenError('Access denied: token connectionId does not match current session');
    }

    // Safety verification: collection & pipeline
    const collectionCheck = validateCollectionName(collection);
    if (!collectionCheck.safe) {
        throw new SafetyViolationError(collectionCheck.reason, 'safety_violation');
    }

    const pipelineCheck = validatePipeline(pipeline, {
        allowedCollections: scope || null,
        targetCollection: collection,
    });

    if (!pipelineCheck.safe && !pipelineCheck.isWrite) {
        throw new SafetyViolationError(pipelineCheck.reason, 'safety_violation');
    }

    // Atomic single-use jti via unique index in central DB
    if (!jti) {
        throw new ValidationError('Token missing unique identifier (jti)', 'invalid_token');
    }

    const centralDb = getDb();
    await ensureApprovalIndexes(centralDb);
    const approvalTokens = centralDb.collection('approval_tokens');

    try {
        await approvalTokens.insertOne({
            jti,
            connectionId,
            usedAt: new Date(),
            expiresAt: decoded.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 10 * 60 * 1000),
        });
    } catch (err) {
        if (err.code === 11000) {
            throw new TokenAlreadyUsedError('Approval token has already been used');
        }
        throw new ExecutionError(err.message);
    }

    // Get User DB (pooled connection)
    let userDb;
    try {
        userDb = await getUserDb(connectionId);
    } catch (err) {
        throw new ExecutionError(err.message || 'Failed to connect to user database');
    }

    // Run mutating aggregation pipeline directly on database collection
    let results, executionTimeMs;
    try {
        const execRes = await executePipeline(
            userDb,
            collection,
            pipelineCheck.pipeline || pipeline
        );
        results = execRes.results;
        executionTimeMs = execRes.executionTimeMs;
    } catch (err) {
        throw new ExecutionError(err.message || 'Failed to apply approved write transaction');
    }

    // Log transaction to central query history
    saveQueryHistory({
        connectionId,
        naturalLanguage: query,
        generatedPipeline: pipeline,
        collection,
        chartType: 'table',
        resultCount: results.length,
        confidenceScore: 100,
        similarQueriesCount: 0,
        schemaContext: 'Transaction Authorized (Human-in-the-Loop Approved Write)',
        results,
    });

    return {
        type: 'success',
        data: {
            success: true,
            naturalLanguage: query,
            aiMessage: `✅ Transaction Authorized: Successfully executed approved write/update operation on database collection "${collection}".`,
            pipeline,
            mql: pipeline,
            collection,
            chartType: 'table',
            results,
            executionTimeMs,
            safetyStatus: 'write-executed',
            meta: {
                resultCount: results.length,
                executionTimeMs,
                totalTimeMs: Date.now() - startTime,
                similarQueriesCount: 0,
                confidenceScore: 100,
            },
        },
    };
}

module.exports = { createApprovalToken, executeApprovedWrite };
