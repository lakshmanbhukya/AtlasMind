'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const mockComplete = jest.fn();
jest.mock('groq-sdk', () => Object.assign(
    jest.fn(() => ({ chat: { completions: { create: mockComplete } } })),
    { APIConnectionTimeoutError: class APIConnectionTimeoutError extends Error {} },
));
jest.mock('../services/quotaLimiter', () => ({
    getModelLimits: () => null,
    probeJsonModeSupport: async () => true,
}));
jest.mock('../services/queryExecutor', () => ({
    executePipeline: jest.fn(),
    saveQueryHistory: jest.fn(),
}));

const { runBatch, executeWithGroq } = require('../../../eval2/camera_ready/run');
const { executePipeline, saveQueryHistory } = require('../services/queryExecutor');
const runnerPath = require.resolve('../../../eval2/camera_ready/run');
const results = path.join(path.dirname(runnerPath), 'results');
const validPipeline = [{ $limit: 1 }];
const completed = { statusCode: 200, data: { pipeline: validPipeline, collection: 'sales' } };
const pilotQueries = require('../../../eval2/camera_ready/benchmark/pilot-v1.json');
const { selectExamples } = require('../../../eval2/camera_ready/examples/select');
const { inspectPilot } = require('../../../eval2/camera_ready/verification/auditPilot');
let output;
let options;

beforeEach(() => {
    output = path.join(results, `test-${randomUUID()}.sqlite`);
    options = { output, condition: 'C0a', model: 'openai/gpt-oss-120b', limit: 3 };
    mockComplete.mockReset();
});

afterEach(() => {
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
        fs.rmSync(output + suffix, { force: true });
    }
});

function records(table) {
    const db = new DatabaseSync(output, { readOnly: true });
    try {
        return db.prepare(`SELECT record FROM ${table} ORDER BY rowid`).all().map(({ record }) => JSON.parse(record));
    } finally {
        db.close();
    }
}

test('recovers committed outcomes after a process exits mid-query', async () => {
    const child = spawnSync(process.execPath, ['-e', `
        const { runBatch } = require(process.argv[1]);
        runBatch({ ...JSON.parse(process.argv[2]), execute: async ({ query }) => {
            if (query.id === 'supplies-0064') process.exit(86);
            return ${JSON.stringify(completed)};
        } }).catch((error) => { console.error(error); process.exit(1); });
    `, runnerPath, JSON.stringify(options)], { encoding: 'utf8', timeout: 10000 });
    expect({ status: child.status, stderr: child.stderr }).toEqual({ status: 86, stderr: '' });
    const [committed] = records('outcomes');
    expect(committed.queryId).toBe('supplies-0063');
    const execute = jest.fn().mockResolvedValue(completed);
    expect(await runBatch({ ...options, resume: true, execute })).toMatchObject({ skipped: 1, completed: 2 });
    expect(execute.mock.calls.map(([call]) => call.query.id)).not.toContain(committed.queryId);
    expect(execute.mock.calls[0][0].promptDate).toBe(committed.promptDate);
    expect(new Set(records('outcomes').map((row) => row.queryId)).size).toBe(3);
});

test('stops on rate limits and retries just the missing query in the resumed batch', async () => {
    const execute = jest.fn().mockResolvedValueOnce(completed)
        .mockRejectedValueOnce(Object.assign(new Error('rate limit'), { status: 429, headers: { 'retry-after': '9' } }))
        .mockResolvedValue(completed);
    expect(await runBatch({ ...options, execute })).toMatchObject({ completed: 1, failed: 1, stopped: 'rate_limit' });
    expect(records('failures')).toEqual([expect.objectContaining({
        queryId: 'supplies-0064', failure: { status: 429, kind: 'rate_limit', retryAfter: '9' },
    })]);
    expect(records('outcomes')).toHaveLength(1);
    expect(await runBatch({ ...options, resume: true, execute })).toMatchObject({ skipped: 1, completed: 2 });
    expect(execute.mock.calls.filter(([{ query }]) => query.id === 'supplies-0063')).toHaveLength(1);
    expect(records('failures')).toHaveLength(1);
});

test('records timeouts and absent responses separately from explicit model outcomes', async () => {
    const execute = jest.fn().mockImplementationOnce(({ signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    })).mockResolvedValueOnce(undefined).mockResolvedValueOnce({ statusCode: 200, data: { pipeline: [] } });
    expect(await runBatch({ ...options, timeoutMs: 30, execute })).toMatchObject({ completed: 1, failed: 2, stopped: null });
    expect(records('failures').map((row) => row.failure.kind)).toEqual(['timeout', 'missing_response']);
    expect(records('outcomes').map((row) => row.outcome)).toEqual(['no_pipeline']);
});

test('records an interrupted request and starts no subsequent query', async () => {
    const controller = new AbortController();
    const execute = jest.fn().mockImplementationOnce(({ signal }) => {
        controller.abort();
        signal.throwIfAborted();
    });
    expect(await runBatch({ ...options, signal: controller.signal, execute }))
        .toMatchObject({ completed: 0, failed: 1, stopped: 'interrupted' });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(records('failures')[0].failure.kind).toBe('interrupted');
});

test('rejects mismatched resumes, accidental overwrite and historical output paths', async () => {
    const execute = jest.fn().mockResolvedValue(completed);
    await runBatch({ ...options, limit: 1, execute });
    await expect(runBatch({ ...options, execute })).rejects.toMatchObject({ code: 'EEXIST' });
    for (const mismatch of [{ condition: 'C2' }, { model: 'different-model' }, { timeoutMs: 999 }]) {
        await expect(runBatch({ ...options, ...mismatch, resume: true, execute })).rejects.toThrow('Checkpoint mismatch');
    }
    const historical = path.resolve(results, '../../results/e2e_raw.jsonl');
    await expect(runBatch({ ...options, output: historical, execute })).rejects.toThrow('Output must be');
    expect(execute).toHaveBeenCalledTimes(1);
});

test('serializes claims and rejects duplicate completions at the database boundary', async () => {
    let deliver;
    const execute = jest.fn(() => new Promise((resolve) => { deliver = resolve; }));
    const pending = runBatch({ ...options, limit: 1, execute });
    try {
        await expect(runBatch({ ...options, resume: true, limit: 1, execute })).rejects.toThrow(/locked|busy/i);
    } finally {
        deliver(completed);
        await pending;
    }
    const db = new DatabaseSync(output);
    try {
        expect(() => db.exec('INSERT INTO outcomes SELECT * FROM outcomes')).toThrow(/unique/i);
    } finally {
        db.close();
    }
    expect(execute).toHaveBeenCalledTimes(1);
});

test('runs the real protocol and engine with mocked Groq transport and no database execution', async () => {
    const originalEnvironment = process.env;
    process.env = {
        ...process.env, EVAL_MODE: '1', STRICT_MODEL: '1', GROQ_API_KEY: 'test-only',
        EVAL_SCHEMA_SNAPSHOT: path.resolve(results, '../../schemas/schemas_snapshot.json'),
    };
    const quantity = '$items.quantity';
    const pipeline = [{ $unwind: '$items' }, { $group: { _id: '$items.name', units: { $sum: quantity } } },
        { $sort: { units: -1 } }];
    mockComplete
        .mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({ pipeline, collection: 'sales' }) } }] })
        .mockResolvedValueOnce({ choices: [] })
        .mockResolvedValueOnce({ choices: [{ message: { content: 'malformed model JSON' } }] });
    try {
        expect(await runBatch({ ...options, condition: 'C2', execute: executeWithGroq }))
            .toMatchObject({ completed: 2, failed: 1 });
        const [generated, invalid] = records('outcomes');
        expect(generated).toMatchObject({ outcome: 'pipeline_generated', execution: { status: 'unscored' } });
        expect(generated.steps).toHaveLength(2);
        expect(generated.steps[0].diagnostics.gate.reason).toBe('asked');
        expect(generated.steps[1].diagnostics).toMatchObject({
            pipelineValidated: true, compliance: { checked: true },
            promptExampleIds: ['shot-supplies-weekday', 'shot-supplies-untagged-lines'],
        });
        expect(records('failures')[0]).toMatchObject({ failure: { kind: 'missing_response' } });
        expect(invalid).toMatchObject({ outcome: 'invalid_model_response', invalidResponse: { rawText: 'malformed model JSON' } });
        expect(invalid.steps.at(-1)).toMatchObject({
            type: 'generation_error',
            diagnostics: { promptExampleIds: ['shot-supplies-weekday', 'shot-supplies-untagged-lines'] },
        });
        expect(executePipeline).not.toHaveBeenCalled();
        expect(saveQueryHistory).not.toHaveBeenCalled();
        const [request, requestOptions] = mockComplete.mock.calls[0];
        expect(request.model).toBe(options.model);
        expect(request.messages[0].content).toContain(generated.promptDate);
        expect(requestOptions.signal).toBeInstanceOf(AbortSignal);
    } finally {
        process.env = originalEnvironment;
    }
});

test('the five pilot queries are disjoint from scored inputs and examples', () => {
    const benchmark = path.resolve(results, '../../benchmark');
    const comparisonFiles = ['test_split.jsonl', 'e2e_subset.jsonl', 'balanced_sample.jsonl', 'independent_test_set.jsonl'];
    const scored = comparisonFiles.flatMap((file) => fs.readFileSync(path.join(benchmark, file), 'utf8')
        .trim().split(/\r?\n/).map(JSON.parse));
    const { examples } = require('../../../eval2/camera_ready/examples/v1.json');
    const normalize = (text) => text.toLowerCase().match(/[a-z0-9]+/g).join(' ');
    const excludedTexts = new Set([...scored.map(({ text }) => text), ...examples.map(({ natural_language }) => natural_language)]
        .map(normalize));
    const excludedIds = new Set(scored.map(({ id }) => id));
    expect(pilotQueries).toHaveLength(5);
    expect(new Set(pilotQueries.map(({ id }) => id)).size).toBe(5);
    expect(new Set(pilotQueries.map(({ dataset }) => dataset)).size).toBe(3);
    for (const query of pilotQueries) {
        expect(excludedIds.has(query.id)).toBe(false);
        expect(excludedTexts.has(normalize(query.text))).toBe(false);
    }
});

test.each(['C0a', 'C0b', 'C2'])('runs and resumes the isolated %s pilot with mocked Groq transport', async (condition) => {
    const originalEnvironment = process.env;
    process.env = {
        ...process.env, EVAL_MODE: '1', STRICT_MODEL: '1', GROQ_API_KEY: 'test-only',
        EVAL_SCHEMA_SNAPSHOT: path.resolve(results, '../../schemas/schemas_snapshot.json'),
    };
    const usage = { prompt_tokens: 120, completion_tokens: 20, total_tokens: 140 };
    mockComplete.mockImplementation(async ({ messages }) => {
        const text = messages.at(-1).content;
        const query = pilotQueries.find((candidate) => text.startsWith(candidate.text));
        expect(query).toBeDefined();
        const collection = query.scope[0];
        let payload = { pipeline: validPipeline, collection };
        if (condition !== 'C0a' && query.humanAmbiguous && text === query.text) {
            const fields = collection === 'sales' ? ['items[].price', 'items[].quantity'] : ['imdb.rating', 'metacritic'];
            payload = { needsClarification: true, questions: [{
                id: 'metric', type: 'single', question: 'Which metric?',
                options: [...fields, '__other__'].map((value) => ({ value, label: value })),
            }] };
        } else if (query.id === 'pilot-v1-01') {
            payload.pipeline = [{ $unwind: '$items' }, { $group: { _id: '$items.name', units: { $sum: '$items.quantity' } } },
                { $sort: { units: -1 } }];
        } else if (query.id === 'pilot-v1-02') {
            payload.pipeline = [{ $sort: { num_mflix_comments: -1 } }];
        }
        return { model: options.model, usage, choices: [{ message: { content: JSON.stringify(payload) } }] };
    });

    const pilotOptions = { ...options, condition, pilot: true, promptDate: '2026-12-14', execute: executeWithGroq };
    try {
        expect(await runBatch({ ...pilotOptions, limit: 2 })).toMatchObject({ completed: 2, failed: 0 });
        const requestsBeforeResume = mockComplete.mock.calls.length;
        await expect(runBatch({ ...pilotOptions, pilot: false, resume: true })).rejects.toThrow('Checkpoint mismatch');
        await expect(runBatch({ ...pilotOptions, promptDate: '2026-12-15', resume: true })).rejects.toThrow('Checkpoint mismatch');
        expect(await runBatch({ ...pilotOptions, limit: 5, resume: true })).toMatchObject({ completed: 3, skipped: 2, failed: 0 });
        const resumedMessages = mockComplete.mock.calls.slice(requestsBeforeResume).map(([request]) => request.messages.at(-1).content);
        expect(resumedMessages).toEqual(pilotQueries.slice(2).map(({ text }) => text));

        const outcomes = records('outcomes');
        expect(outcomes.map(({ queryId }) => queryId)).toEqual(pilotQueries.map(({ id }) => id));
        expect(new Set(outcomes.map(({ promptDate }) => promptDate))).toEqual(new Set([pilotOptions.promptDate]));
        expect(inspectPilot(output, condition)).toMatchObject({
            promptDate: pilotOptions.promptDate, missingIds: [], failures: [], outcomes: expect.any(Array),
        });
        for (const [index, record] of outcomes.entries()) {
            const query = pilotQueries[index];
            expect(record).toMatchObject({ cohort: 'pilot-v1', outcome: 'pipeline_generated',
                execution: { status: 'unscored', reason: 'development_pilot' },
                pipelineShape: { status: 'unscored', reason: 'development_pilot' } });
            expect(record.steps.at(-1).diagnostics).toMatchObject({ usage, pipelineValidated: true,
                promptExampleIds: selectExamples(query.dataset, query.scope).map(({ id }) => id),
                timings: { llmMs: expect.any(Number) } });
            expect(record.clarification.turns).toBe(condition !== 'C0a' && query.humanAmbiguous ? 1 : 0);
        }
        expect(outcomes[0].clarification.source).toBe(condition === 'C2' ? 'gate' : condition === 'C0b' ? 'llm' : null);
        expect(outcomes[1].clarification.source).toBe(condition === 'C0a' ? null : 'llm');
        expect(outcomes[1].clarification.replyMode).toBe(condition === 'C0a' ? null : 'other');
        expect(mockComplete).toHaveBeenCalledTimes({ C0a: 5, C0b: 7, C2: 6 }[condition]);
        for (const [request] of mockComplete.mock.calls) {
            expect(request).toMatchObject({ model: options.model, temperature: 0.1, top_p: 1, max_tokens: 2048 });
            if (condition === 'C0a') expect(request.messages[0].content).toContain('FINAL QUERY MODE');
        }
        expect(executePipeline).not.toHaveBeenCalled();
        expect(saveQueryHistory).not.toHaveBeenCalled();
    } finally {
        process.env = originalEnvironment;
    }
});
