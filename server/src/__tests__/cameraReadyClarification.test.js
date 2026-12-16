'use strict';

const fs = require('node:fs');
const path = require('node:path');
const mockComplete = jest.fn();
jest.mock('groq-sdk', () => jest.fn(() => ({ chat: { completions: { create: mockComplete } } })));
jest.mock('../services/quotaLimiter', () => ({
    getModelLimits: () => null,
    probeJsonModeSupport: async () => true,
}));
jest.mock('../services/schemaProfiler', () => ({
    ...jest.requireActual('../services/schemaProfiler'),
    profileSchema: jest.fn(),
}));
jest.mock('../services/fewShotRetriever', () => ({
    getSimilarExamples: jest.fn(),
    addExample: jest.fn(),
}));
jest.mock('../services/queryExecutor', () => ({
    executePipeline: jest.fn(async () => ({ results: [{ total: 1 }], executionTimeMs: 0 })),
    saveQueryHistory: jest.fn(),
}));

const { runClarificationProtocol } = require('../../../eval2/camera_ready/clarificationProtocol');
const { getReference } = require('../../../eval2/camera_ready/score');
const { profileSchema } = require('../services/schemaProfiler');
const { executePipeline } = require('../services/queryExecutor');
const { addExample, getSimilarExamples } = require('../services/fewShotRetriever');
const { examples } = require('../../../eval2/camera_ready/examples/v1.json');
const { processNaturalLanguageQuery } = require('../services/queryPipelineService');
const schemas = require('../../../eval2/schemas/schemas_snapshot.json');

const queryId = 'supplies-0064';
const quantity = 'items[].quantity';
const other = { value: '__other__', label: 'Other' };
const card = (...options) => ({ id: 'model-card', question: 'Do not repeat the card wording.', options });
const ask = (source, ...questions) => ({
    statusCode: 200, data: { needsClarification: true, questions, clarificationSource: source },
});
const pipeline = [
    { $unwind: '$items' },
    { $group: { _id: '$items.name', total: { $sum: '$items.quantity' } } },
    { $sort: { total: -1 } },
    { $limit: 3 },
];
const finished = { statusCode: 200, data: { needsClarification: false, pipeline } };
const executeProtocol = (condition, execute, id = queryId) =>
    runClarificationProtocol({ queryId: id, condition, execute });

describe('extension clarification turn control', () => {
    test('C0a uses final mode and gives an unexpected question no reply', async () => {
        const execute = jest.fn().mockResolvedValue(ask('llm'));
        const result = await executeProtocol('C0a', execute);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute.mock.calls[0][0].evalOptions).toMatchObject({
            disableGate: true, forceFinalQueryMode: true, disableClarificationMode: true,
        });
        expect(result.finalResult).toBeNull();
        expect(result.clarification).toMatchObject({
            turns: 0, status: 'disabled', reason: 'unexpected_clarification_in_c0a',
        });
    });

    test.each(['C0b', 'C2'])('%s sends no follow-up when no clarification is requested', async (condition) => {
        const execute = jest.fn().mockResolvedValue(finished);
        const result = await executeProtocol(condition, execute);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(result.clarification).toMatchObject({ turns: 0, status: 'not_requested' });
        expect(result.finalResult).toBe(finished);
    });

    test.each([
        ['offered_metric', [
            card({ value: 'items[].price' }, other), card({ value: quantity }, other),
        ], { id: 'metric', value: quantity }],
        ['other', [
            card({ value: 'items[].price', label: 'Quantity' }, other),
        ], { id: 'metric', value: '__other__', customText: quantity }],
        ['open_ended', [card()], { id: 'metric', value: quantity }],
    ])('sends the same approved interpretation with %s', async (mode, questions, answer) => {
        const execute = jest.fn().mockResolvedValueOnce(ask('llm', ...questions)).mockResolvedValueOnce(finished);
        const result = await executeProtocol('C0b', execute);
        expect(execute).toHaveBeenCalledTimes(2);
        expect(execute.mock.calls[1][0]).toMatchObject({
            text: 'Find the best-performing products.\n\nUser clarification: Rank products by total units sold, highest first.',
            clarifications: [answer],
            evalOptions: { forceFinalQueryMode: true, disableClarificationMode: true, disableMemoryWrite: true },
        });
        expect(result.clarification).toMatchObject({ status: 'answered', turns: 1, replyMode: mode });
    });

    test.each(['C0b', 'C2'])('%s bypasses a clear query with an obsolete design intention', async (condition) => {
        const execute = jest.fn().mockResolvedValueOnce(ask('gate', card(other))).mockResolvedValueOnce(finished);
        const result = await executeProtocol(condition, execute, 'supplies-0074');
        const [first, second] = execute.mock.calls.map(([request]) => request);
        expect(second.text).toBe(first.text);
        expect(second.bypassAmbiguity).toBe(true);
        expect(second.clarifications).toBeUndefined();
        expect(result.clarification).toMatchObject({ status: 'answered', turns: 1, replyMode: 'bypass' });
    });

    test.each(['analytics-0185', 'analytics-0187', 'analytics-0188'])('%s has no approved simulator answer', async (id) => {
        for (const condition of ['C0b', 'C2']) {
            const execute = jest.fn().mockResolvedValue(ask('llm', card({ value: 'transactions[].amount' }, other)));
            const result = await executeProtocol(condition, execute, id);
            expect(execute).toHaveBeenCalledTimes(1);
            expect(result.finalResult).toBeNull();
            expect(result.clarification).toMatchObject({
                turns: 1, status: 'unresolved', replyMode: null, reason: 'no_approved_intention',
            });
        }
    });

    test('leaves a closed card unresolved when neither the field nor Other is offered', async () => {
        const execute = jest.fn().mockResolvedValue(ask('llm', card({ value: 'items[].price' })));
        const result = await executeProtocol('C0b', execute);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(result.clarification.reason).toBe('no_supported_answer_channel');
    });

    test.each(['C0b', 'C2'])('%s stops if a follow-up asks again or returns no pipeline', async (condition) => {
        const question = ask('llm', card({ value: quantity }, other));
        for (const [second, reason] of [
            [question, 'turn_budget_exhausted'],
            [{ statusCode: 200, data: { pipeline: [] } }, 'no_final_pipeline'],
            [{ statusCode: 500, data: { error: { code: 'query_error' } } }, 'follow_up_error'],
        ]) {
            const execute = jest.fn().mockResolvedValueOnce(question).mockResolvedValueOnce(second);
            const result = await executeProtocol(condition, execute);
            expect(execute).toHaveBeenCalledTimes(2);
            expect(result.finalResult).toBe(second);
            expect(result.clarification).toMatchObject({ turns: 1, status: 'unresolved', reason });
        }
    });
});

describe('query-engine and Groq prompt integration', () => {
    const db = { listCollections: () => ({ toArray: async () => [{ name: 'sales' }] }) };
    const execute = (params) => processNaturalLanguageQuery({ ...params, connectionId: 'phase-07', db });
    const completion = (content) => ({ choices: [{ message: { content: JSON.stringify(content) } }] });
    let originalEnvironment;
    const traces = [];

    function traceResult(result) {
        if (!result) return null;
        const { gate, compliance, safety, pipelineValidated, promptExampleIds } = result.data.diagnostics;
        return { status: result.statusCode, gate, compliance, pipelineValidated, safety, promptExampleIds };
    }

    afterAll(() => {
        if (process.env.ATLASMIND_RECORD_FRAMEWORK_TRACE === '1' && traces.length === 10) {
            const destination = path.resolve(__dirname, '../../../eval2/camera_ready/verification/framework-v1.json');
            fs.writeFileSync(destination, JSON.stringify({
                provider: 'mocked Groq SDK', execution: 'mocked MongoDB results', schema: 'frozen snapshot',
                cases: traces,
            }, null, 4) + '\n');
        }
    });

    beforeEach(() => {
        originalEnvironment = process.env;
        process.env = { ...process.env, EVAL_MODE: '1', GROQ_API_KEY: 'test-only' };
        profileSchema.mockResolvedValue(schemas.sample_supplies);
        mockComplete.mockReset();
        executePipeline.mockClear();
    });

    afterEach(() => {
        process.env = originalEnvironment;
    });

    test.each([
        ['other', card({ value: 'items[].price' }, other)],
        ['open_ended', card()],
    ])('model %s and gate selection yield the same outbound prompts after one reply', async (mode, modelCard) => {
        mockComplete
            .mockResolvedValueOnce(completion({ needsClarification: true, questions: [modelCard] }))
            .mockResolvedValue(completion({ pipeline, collection: 'sales', chartType: 'table' }));

        const baseline = await executeProtocol('C0b', execute);
        const gated = await executeProtocol('C2', execute);
        expect(baseline.clarification).toMatchObject({ source: 'llm', replyMode: mode, status: 'answered', turns: 1 });
        expect(gated.clarification).toMatchObject({ source: 'gate', replyMode: 'offered_metric', status: 'answered', turns: 1 });
        expect(mockComplete).toHaveBeenCalledTimes(3);
        const [initial, modelFollowUp, gateFollowUp] = mockComplete.mock.calls.map(([request]) => request.messages);
        expect(initial[1].content).toBe('Find the best-performing products.');
        expect(initial[0].content).toContain('CLARIFICATION MODE');
        expect(modelFollowUp).toEqual(gateFollowUp);
        const suppliesExamples = examples.filter((example) => example.dataset === 'sample_supplies');
        const expectedIds = suppliesExamples.map((example) => example.id);
        expect(baseline.initialResult.data.diagnostics.promptExampleIds).toEqual(expectedIds);
        expect(gated.initialResult.data.diagnostics.promptExampleIds).toEqual([]);
        expect(gated.finalResult.data.diagnostics.promptExampleIds).toEqual(expectedIds);
        for (const [{ content: systemPrompt }, userMessage] of [initial, modelFollowUp, gateFollowUp]) {
            const references = systemPrompt.split('## Reference Examples')[1].split('## Output Format')[0];
            for (const example of examples) {
                if (suppliesExamples.includes(example)) {
                    expect(references).toContain(example.natural_language);
                    expect(references).toContain(JSON.stringify(example.mql_pipeline, null, 2));
                } else {
                    expect(references).not.toContain(example.natural_language);
                }
                expect(userMessage.content).not.toContain(example.natural_language);
            }
        }
        expect(getSimilarExamples).not.toHaveBeenCalled();
        expect(addExample).not.toHaveBeenCalled();
        expect(modelFollowUp[0].content).toContain('FINAL QUERY MODE');
        expect(modelFollowUp[1].content).toBe(
            'Find the best-performing products.\n\nUser clarification: Rank products by total units sold, highest first.' +
            '\n\nValidated user clarification:\n\nmetric:\nitems[].quantity'
        );
        const { expected, simulationIntent } = getReference(queryId);
        const serializedInitial = JSON.stringify(initial);
        const serializedFollowUp = JSON.stringify(modelFollowUp);
        expect(serializedInitial).not.toContain(simulationIntent.intendedInterpretation);
        for (const messages of [serializedInitial, serializedFollowUp]) {
            expect(messages).not.toContain(JSON.stringify(expected.pipeline));
            expect(messages).not.toContain('metricValue');
            expect(messages).not.toContain('Do not repeat the card wording.');
        }
    });

    test('C0a sends a single final-mode provider request even on a gate trigger', async () => {
        mockComplete.mockResolvedValue(completion({ pipeline, collection: 'sales' }));
        const result = await executeProtocol('C0a', execute);
        expect(result.clarification).toMatchObject({ status: 'not_requested', turns: 0 });
        expect(result.finalResult.data.diagnostics.promptExampleIds).toEqual(['shot-supplies-weekday', 'shot-supplies-untagged-lines']);
        expect(mockComplete).toHaveBeenCalledTimes(1);
        const { messages } = mockComplete.mock.calls[0][0];
        expect(messages[0].content).toContain('FINAL QUERY MODE');
        expect(messages[0].content).not.toContain('### CLARIFICATION MODE');
        expect(messages[1].content).toBe('Find the best-performing products.');
    });

    const wrongMetric = pipeline.map((stage) => stage.$group
        ? { $group: { _id: '$items.name', total: { $sum: '$items.price' } } }
        : stage);
    const wrongDirection = pipeline.map((stage) => stage.$sort ? { $sort: { total: 1 } } : stage);

    test.each([
        ['C0a', 'correct metric and direction', pipeline, false, true],
        ['C0b', 'wrong metric', wrongMetric, false, true],
        ['C2', 'correct metric and direction', pipeline, true, true],
        ['C2', 'wrong metric', wrongMetric, true, false],
        ['C2', 'wrong direction', wrongDirection, true, false],
    ])('%s traces verifier and guard with %s', async (condition, scenario, candidate, checked, compliant) => {
        if (condition === 'C0b') {
            const question = card({ value: quantity });
            mockComplete.mockResolvedValueOnce(completion({ needsClarification: true, questions: [question] }));
        }
        mockComplete.mockResolvedValue(completion({ pipeline: candidate, collection: 'sales' }));
        const result = await executeProtocol(condition, execute);
        const initial = traceResult(result.initialResult);
        const final = traceResult(result.finalResult);
        expect(initial.gate.reason).toBe(condition === 'C2' ? 'asked' : 'gate_disabled');
        if (condition !== 'C0a') {
            expect(initial.pipelineValidated).toBe(false);
            expect(result.clarification.status).toBe('answered');
        }
        expect(final.status).toBe(200);
        expect(final.compliance).toMatchObject({ checked, compliant });
        expect(final.pipelineValidated).toBe(true);
        expect(executePipeline).toHaveBeenCalledTimes(1);
        expect(mockComplete).toHaveBeenCalledTimes(condition === 'C0b' ? 2 : 1);
        traces.push({ queryId, condition, scenario, providerCalls: mockComplete.mock.calls.length,
            clarification: result.clarification, initial, final });
    });

    test.each([
        ['supplies-0023', null, 'field_binding', 'explicit_binding', []],
        ['supplies-0014', null, null, 'no_vague_term', ['least']],
        [null, 'Show top result using quantity', 'proximity', 'explicit_binding', []],
        [null, 'Show top result ordered around quantity', null, 'asked', []],
    ])('traces gate binding or collocation for %s %s', async (id, text, bindingRule, reason, removedCollocationTerms) => {
        mockComplete.mockResolvedValue(completion({ pipeline, collection: 'sales' }));
        const result = id
            ? (await executeProtocol('C2', execute, id)).initialResult
            : await execute({ text, collections: ['sales'], evalOptions: {
                useDefaultGateSettings: true, disableMemoryWrite: true, fixedFewShotExamples: [],
            } });
        const initial = traceResult(result);
        expect(initial.gate).toMatchObject({ bindingRule, reason, removedCollocationTerms, proximityThreshold: 3 });
        expect(initial.compliance.checked).toBe(false);
        expect(initial.pipelineValidated).toBe(reason !== 'asked');
        expect(mockComplete).toHaveBeenCalledTimes(reason === 'asked' ? 0 : 1);
        traces.push({ queryId: id, text, condition: 'C2', providerCalls: mockComplete.mock.calls.length, initial });
    });

    test('scope validation prevents database execution in the extended condition', async () => {
        mockComplete.mockResolvedValue(completion({ pipeline: [{ $count: 'total' }], collection: 'movies' }));
        const { initialResult } = await executeProtocol('C2', execute, 'supplies-0023');
        const initial = traceResult(initialResult);
        expect(initial.pipelineValidated).toBe(true);
        expect(initial.safety.code).toBe('scope_violation');
        expect(initialResult.data.safetyStatus).toBe('scope-insufficient');
        expect(executePipeline).not.toHaveBeenCalled();
        traces.push({ queryId: 'supplies-0023', condition: 'C2', scenario: 'out-of-scope collection',
            providerCalls: mockComplete.mock.calls.length, initial });
    });
});
