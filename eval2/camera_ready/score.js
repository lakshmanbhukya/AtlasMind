'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { EJSON } = require('../../server/node_modules/mongodb').BSON;

const references = new Map();
const manifest = path.join(__dirname, 'benchmark', 'reference_manifest.jsonl');
for (const line of fs.readFileSync(manifest, 'utf8').trimEnd().split(/\r?\n/)) {
    const reference = JSON.parse(line);
    if (references.has(reference.id)) {
        throw new Error(`Duplicate reference ID: ${reference.id}`);
    }
    references.set(reference.id, reference);
}

function getReference(queryId) {
    const reference = references.get(queryId);
    if (!reference) {
        throw new RangeError(`Unknown reference ID: ${queryId}`);
    }
    return structuredClone(reference);
}

function result(status, reason) {
    return { status, reason };
}

function hasStageShape(pipeline) {
    return Array.isArray(pipeline) && pipeline.length > 0 && Array.from(pipeline).every((stage) =>
        stage && typeof stage === 'object' && !Array.isArray(stage) &&
        Object.keys(stage).length === 1 && Object.keys(stage)[0].startsWith('$'));
}

function isMatchDocument(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function matchClauses(match) {
    return Object.entries(match).flatMap(([field, condition]) => {
        if (field === '$and' && Array.isArray(condition) && condition.length > 0 &&
            condition.every(isMatchDocument)) {
            return condition.flatMap(matchClauses);
        }
        const equality = condition?.$eq;
        const scalarEquality = equality === null || ['boolean', 'string', 'number'].includes(typeof equality) ||
            (isMatchDocument(equality) && Object.keys(equality).length === 1 &&
                ['$date', '$numberInt', '$numberLong', '$numberDouble', '$numberDecimal']
                    .some((type) => Object.hasOwn(equality, type)));
        if (!field.startsWith('$') && scalarEquality && Object.keys(condition).length === 1) {
            return [[field, condition.$eq]];
        }
        return [[field, condition]];
    });
}

function pipelineSignature(pipeline) {
    // Round-trip both relaxed Extended JSON and native BSON through canonical Extended JSON.
    const options = { relaxed: false };
    const canonical = EJSON.serialize(EJSON.deserialize(EJSON.serialize(pipeline, options), options), options);
    const signature = [];
    const pendingMatches = [];
    const flushMatches = () => {
        if (pendingMatches.length > 0) {
            signature.push(['$match', pendingMatches.toSorted()]);
            pendingMatches.length = 0;
        }
    };
    for (const stage of canonical) {
        if (isMatchDocument(stage.$match)) {
            const clauses = matchClauses(stage.$match);
            pendingMatches.push(...clauses.map((clause) => JSON.stringify(clause)));
            continue;
        }
        flushMatches();
        // Stage order and key order inside stages such as $sort are significant.
        signature.push(JSON.stringify(stage));
    }
    flushMatches();
    return JSON.stringify(signature);
}

function scorePipeline(queryId, pipeline) {
    const { expected, unscoredReason } = getReference(queryId);
    if (pipeline == null || (Array.isArray(pipeline) && pipeline.length === 0)) {
        return result('missing', 'no_pipeline');
    }
    if (!hasStageShape(pipeline)) {
        return result('invalid', 'malformed_stage');
    }
    if (!expected) {
        return result('unscored', unscoredReason);
    }
    const reviewed = pipelineSignature(expected.pipeline);
    let candidate;
    try {
        candidate = pipelineSignature(pipeline);
    } catch {
        return result('invalid', 'invalid_extended_json');
    }
    const matches = candidate === reviewed;
    return matches
        ? result('matched', 'reviewed_pipeline_shape')
        : result('differs', 'different_pipeline_shape');
}

const NUMERIC_BSON = new Set(['Decimal128', 'Long', 'Int32', 'Double']);

function metricKey(value) {
    if (typeof value !== 'number' && typeof value !== 'bigint' && !NUMERIC_BSON.has(value?._bsontype)) {
        return null;
    }
    const parts = /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(value.toString());
    if (!parts) {
        return null;
    }
    const [, sign, whole, fraction = '', exponent = '0'] = parts;
    const digits = (whole + fraction).replace(/^0+/, '');
    if (!digits) {
        return '0';
    }
    const coefficient = digits.replace(/0+$/, '');
    const power = Number(exponent) - fraction.length + digits.length - coefficient.length;
    return `${sign === '-' ? '-' : ''}${coefficient}e${power}`;
}

function rowKeys(rows, expected) {
    const keys = [];
    for (const row of rows) {
        if (!row || expected.identityFields.some((field) => !Object.hasOwn(row, field) || row[field] == null)) {
            return null;
        }
        const identity = EJSON.stringify(expected.identityFields.map((field) => row[field]), { relaxed: false });
        const metric = expected.ordering === 'ranked' ? metricKey(row.metricValue) : null;
        if (expected.ordering === 'ranked' && metric === null) {
            return null;
        }
        keys.push({ identity, metric });
    }
    return keys;
}

function compareRanked(candidate, reference, expected, includesBoundaryTies) {
    const required = reference.slice(0, expected.limit);
    if (candidate.length !== required.length) {
        return result('failed', 'row_count_mismatch');
    }

    const boundaryMetric = required.at(-1)?.metric;
    const referenceById = new Map(reference.map(({ identity, metric }) => [identity, metric]));
    let unresolvedTie = false;
    for (const [index, actual] of candidate.entries()) {
        if (actual.metric !== required[index].metric) {
            return result('failed', 'ranking_metric_or_order_mismatch');
        }
        if (referenceById.has(actual.identity)) {
            if (referenceById.get(actual.identity) !== actual.metric) {
                return result('failed', 'ranked_identity_metric_mismatch');
            }
            continue;
        }
        const possibleBoundaryTie = reference.length === expected.limit && actual.metric === boundaryMetric;
        if (possibleBoundaryTie && !includesBoundaryTies) {
            unresolvedTie = true;
        } else {
            return result('failed', 'ranked_identity_mismatch');
        }
    }
    return unresolvedTie
        ? result('unscored', 'boundary_ties_unavailable')
        : result('passed', 'equivalent_ranking');
}

/**
 * Compare two completed reads of the same fixed MongoDB dataset. The caller supplies
 * provenance and maps output aliases to the manifest's identity fields and metricValue.
 */
function scoreExecution(queryId, { source, snapshotId, candidate, reference } = {}) {
    const { expected, unscoredReason } = getReference(queryId);
    if (!expected) {
        return result('unscored', unscoredReason);
    }
    if (source !== 'fixed_mongodb' || typeof snapshotId !== 'string' || !snapshotId.trim()) {
        return result('unscored', 'fixed_mongodb_execution_required');
    }
    if (candidate?.status !== 'executed' || !Array.isArray(candidate.rows)) {
        return result('unscored', 'candidate_results_unavailable');
    }
    if (reference?.status !== 'executed' || !Array.isArray(reference.rows)) {
        return result('unscored', 'reference_results_unavailable');
    }
    const gold = rowKeys(reference.rows, expected);
    if (!gold || new Set(gold.map(({ identity }) => identity)).size !== gold.length) {
        return result('unscored', 'reference_rows_missing_canonical_fields_or_unique_identity');
    }
    const actual = rowKeys(candidate.rows, expected);
    if (!actual) {
        return result('unscored', 'candidate_rows_missing_canonical_fields');
    }
    const actualIds = new Set(actual.map(({ identity }) => identity));
    if (actualIds.size !== actual.length) {
        return result('failed', 'duplicate_candidate_identity');
    }
    if (expected.ordering === 'ranked') {
        return compareRanked(actual, gold, expected, reference.includesBoundaryTies === true);
    }
    if (actual.length !== gold.length) {
        return result('failed', 'row_count_mismatch');
    }
    return gold.every(({ identity }) => actualIds.has(identity))
        ? result('passed', 'equivalent_purchase_membership')
        : result('failed', 'purchase_membership_mismatch');
}

module.exports = { getReference, scorePipeline, scoreExecution };
