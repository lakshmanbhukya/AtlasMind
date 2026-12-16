'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getReference } = require('./score');
const { selectExamples } = require('./examples/select');
const pilotQueries = require('./benchmark/pilot-v1.json');

const conditions = new Set(['C0a', 'C0b', 'C2']);
const OTHER = '__other__';
const frozenQueries = new Map();
const benchmark = path.join(__dirname, 'benchmark', 'queries.jsonl');
for (const line of fs.readFileSync(benchmark, 'utf8').trimEnd().split(/\r?\n/)) {
    const query = JSON.parse(line);
    if (frozenQueries.has(query.id)) {
        throw new Error(`Duplicate frozen query ID: ${query.id}`);
    }
    frozenQueries.set(query.id, {
        text: query.text, scope: query.scope, dataset: query.dataset, humanAmbiguous: query.humanAmbiguous,
    });
}

function selectReply(questions, intendedMetric) {
    const cards = Array.isArray(questions) ? questions.filter(Boolean) : [];
    const options = cards.flatMap((card) => Array.isArray(card.options) ? card.options : []);
    if (options.some((option) => option?.value === intendedMetric)) {
        return 'offered_metric';
    }
    if (options.some((option) => option?.value === OTHER)) {
        return 'other';
    }
    if (cards.length === 0 || cards.some((card) => !card.options?.length)) {
        return 'open_ended';
    }
    return null;
}

/**
 * Execute an initial request and, when allowed, at most one simulated reply.
 * execute receives query-engine parameters and returns { statusCode, data }.
 * The caller supplies the database, model and evaluation settings separately.
 */
async function runClarificationProtocol({ queryId, condition, execute, pilot = false }) {
    if (!conditions.has(condition)) {
        throw new RangeError(`Unknown clarification condition: ${condition}`);
    }
    const query = pilot ? pilotQueries.find(({ id }) => id === queryId) : frozenQueries.get(queryId);
    if (!query) {
        throw new RangeError(`Unknown frozen query ID: ${queryId}`);
    }
    const { humanAmbiguous, simulationIntent } = pilot ? query : getReference(queryId);
    if (query.humanAmbiguous !== humanAmbiguous) {
        throw new Error(`Ambiguity label mismatch for ${queryId}`);
    }

    const extended = condition === 'C2';
    const request = { text: query.text, collections: [...query.scope] };
    const settings = {
        disableGate: !extended,
        useDefaultGateSettings: extended,
        disableInterpretationVerifier: !extended,
        disableSafetyGuard: false,
        disableMemoryWrite: true,
        fixedFewShotExamples: selectExamples(query.dataset, query.scope),
    };
    const finalSettings = { ...settings, forceFinalQueryMode: true, disableClarificationMode: true };
    const initialResult = await execute({
        ...request,
        evalOptions: condition === 'C0a' ? finalSettings : settings,
    });
    const trace = { turns: 0, status: 'not_requested', source: null, replyMode: null, reason: null };
    if (initialResult?.data?.needsClarification !== true) {
        return { initialResult, finalResult: initialResult, clarification: trace };
    }

    trace.source = initialResult.data.clarificationSource || null;
    if (condition === 'C0a') {
        trace.status = 'disabled';
        trace.reason = 'unexpected_clarification_in_c0a';
        return { initialResult, finalResult: null, clarification: trace };
    }
    trace.turns = 1;
    if (humanAmbiguous && !simulationIntent) {
        trace.status = 'unresolved';
        trace.reason = 'no_approved_intention';
        return { initialResult, finalResult: null, clarification: trace };
    }

    const followUp = { ...request, evalOptions: finalSettings };
    if (humanAmbiguous) {
        const { intendedMetric, intendedInterpretation } = simulationIntent;
        trace.replyMode = selectReply(initialResult.data.questions, intendedMetric);
        if (!trace.replyMode) {
            trace.status = 'unresolved';
            trace.reason = 'no_supported_answer_channel';
            return { initialResult, finalResult: null, clarification: trace };
        }
        followUp.text = `${query.text}\n\nUser clarification: ${intendedInterpretation}`;
        // The engine normalizes Other to the same schema field as a direct selection.
        // A shared clarification ID keeps the resulting prompt independent of card wording.
        followUp.clarifications = trace.replyMode === 'other'
            ? [{ id: 'metric', value: OTHER, customText: intendedMetric }]
            : [{ id: 'metric', value: intendedMetric }];
    } else {
        trace.replyMode = 'bypass';
        followUp.bypassAmbiguity = true;
    }

    const finalResult = await execute(followUp);
    if (finalResult?.data?.needsClarification === true) {
        trace.reason = 'turn_budget_exhausted';
    } else if (finalResult?.statusCode >= 400) {
        trace.reason = 'follow_up_error';
    } else if (!Array.isArray(finalResult?.data?.pipeline) || finalResult.data.pipeline.length === 0) {
        trace.reason = 'no_final_pipeline';
    }
    trace.status = trace.reason ? 'unresolved' : 'answered';
    return { initialResult, finalResult, clarification: trace };
}

module.exports = { runClarificationProtocol };
