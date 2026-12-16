const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openRouterClient, models } = require('../../../models/run');
const { runBenchmarkComparison } = require('../../../eval2/runners/run_benchmark_comparison');
const { processNaturalLanguageQuery } = require('../services/queryPipelineService');

jest.mock('../services/queryPipelineService', () => ({ processNaturalLanguageQuery: jest.fn() }));

const sample = path.resolve(__dirname, '../../../eval2/benchmark/balanced_sample.jsonl');
const model = models[0];
let resultsDir;

beforeEach(() => {
    resultsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-benchmark-'));
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'table').mockImplementation(() => {});
});

afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(resultsDir, { recursive: true });
});

test('the sample matches the last published GPT-OSS run for all protocols', () => {
    const rows = file => fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).map(JSON.parse);
    const baseline = rows(path.resolve(__dirname, '../../../eval2/results/fair_comparison_records.jsonl'));
    const ids = rows(sample).map(q => q.id);
    expect(ids).toHaveLength(25);
    for (const config of ['C0a', 'C0b', 'C2']) {
        expect(baseline.filter(r => r.config === config).slice(-25).map(r => r.queryId)).toEqual(ids);
    }
});

test('the free endpoint gets the selected model and rejects fallback', async () => {
    const request = jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true, json: async () => ({ choices: [{ message: { content: '{}' } }] }),
    });
    const client = openRouterClient(models, 'test-key');
    await client.chat.completions.create({ model });
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
        model, max_tokens: 4096, reasoning: { effort: 'low' },
    });
    await expect(client.chat.completions.create({ model: 'other' })).rejects.toThrow('fallback');
    expect(request).toHaveBeenCalledTimes(1);
});

test('NIM uses only NVIDIA credentials, the original sample and a separate checkpoint', async () => {
    jest.replaceProperty(process, 'env', { ...process.env, NVIDIA_API_KEY: 'test-nim-key' });
    const request = jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true, json: async () => ({ choices: [{ message: { content: '{}' } }] }),
    });
    await jest.isolateModulesAsync(async () => {
        const runner = require('../../../eval2/runners/run_benchmark_comparison');
        const run = jest.spyOn(runner, 'runBenchmarkComparison').mockResolvedValue({});
        await require('../../../models/run').runNim();
        const [options] = run.mock.calls[0];
        const id = 'nvidia/nemotron-3-ultra-550b-a55b';
        expect(options).toMatchObject({ model: id, resume: true, subsetPath: sample });
        expect(options.resultsDir).toBe(path.resolve(__dirname, '../../../models/nemotron-3-ultra-550b-a55b/results/nim'));
        await options.client.chat.completions.create({ model: id, messages: [] });
        expect(request).toHaveBeenCalledTimes(1);
        const [url, init] = request.mock.calls[0];
        expect(url).toBe('https://integrate.api.nvidia.com/v1/chat/completions');
        expect(init.headers.Authorization).toBe('Bearer test-nim-key');
        expect(JSON.parse(init.body)).toEqual({
            model: id, messages: [], stream: false, max_tokens: 4096, reasoning_effort: 'medium',
        });
    });
});

test('a provider error leaves the checkpoint intact and resume skips finished queries', async () => {
    const options = { resultsDir, model, client: {}, subsetPath: sample, limit: 1, resume: true };
    const records = path.join(resultsDir, 'fair_comparison_records.jsonl');
    const summary = path.join(resultsDir, 'fair_comparison_summary.json');
    processNaturalLanguageQuery.mockResolvedValue({ statusCode: 200, data: { pipeline: [] } })
        .mockResolvedValueOnce({ statusCode: 200, data: { pipeline: [] } })
        .mockResolvedValueOnce({ statusCode: 500, data: { error: { message: 'quota' } } });
    await expect(runBenchmarkComparison(options)).rejects.toThrow('quota');
    expect(JSON.parse(fs.readFileSync(records, 'utf8')).config).toBe('C0a');
    expect(fs.existsSync(summary)).toBe(false);
    await runBenchmarkComparison(options);
    const result = JSON.parse(fs.readFileSync(summary, 'utf8'));
    expect(Object.values(result).map(r => r.total)).toEqual([1, 1, 1]);
    expect(fs.readFileSync(records, 'utf8').trim().split('\n')).toHaveLength(3);
    await expect(runBenchmarkComparison({ ...options, model: models[1] })).rejects.toThrow('checkpoint');
});
