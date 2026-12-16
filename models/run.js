'use strict';

const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { runBenchmarkComparison } = require('../eval2/runners/run_benchmark_comparison');
const { jsonModeCache } = require('../server/src/services/quotaLimiter');

const models = [
    'meta/muse-ember-1.1:free',
    'z-ai/glm-5.3:free',
    'nvidia/nemotron-3-ultra-550b-a55b:free',
];

const nimModel = 'nvidia/nemotron-3-ultra-550b-a55b';
let nextRequest = 0;
function benchmarkClient(selected, key, nim) {
    const endpoint = nim ? 'https://integrate.api.nvidia.com/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';
    const provider = nim ? 'NVIDIA NIM' : 'OpenRouter';
    async function create(params) {
        if (!selected.includes(params.model)) throw new Error('Unexpected model fallback');
        const start = Math.max(Date.now(), nextRequest);
        nextRequest = start + 3100;
        await delay(start - Date.now());
        const settings = nim ? { stream: false, reasoning_effort: 'medium' } : { reasoning: { effort: 'low' } };
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...params, max_tokens: 4096, ...settings }),
            signal: AbortSignal.timeout(180000),
            redirect: 'error',
        });
        const data = await response.json().catch(() => null);
        if (!data && response.ok) throw new Error(provider + ' returned invalid JSON');
        if (!response.ok || data.error) {
            const status = response.ok ? data.error.code : response.status;
            const message = String(data?.error?.message || data?.detail || '').replaceAll(key, '[redacted]');
            const error = new Error(provider + ' ' + status + ' ' + message);
            // The existing evaluator retries transient errors. Stop on daily exhaustion.
            if (!/per.day|daily|free-models-per-day/i.test(message)) error.status = status;
            throw error;
        }
        if (data.choices?.[0]?.error) throw new Error(provider + ' generation failed');
        if (!data.choices?.[0]?.message?.content) {
            throw new Error('Empty completion, finish reason ' + data.choices?.[0]?.finish_reason);
        }
        return data;
    }
    return { chat: { completions: { create } } };
}

function openRouterClient(selected, key) {
    return benchmarkClient(selected, key, false);
}

async function runNim(schemaFields = false) {
    const key = process.env.NVIDIA_API_KEY?.trim();
    if (!key || /[\s,;]/.test(key)) throw new Error('Set one NVIDIA_API_KEY in server/.env');
    jsonModeCache.set(nimModel, false);
    return runBenchmarkComparison({
        model: nimModel,
        client: benchmarkClient([nimModel], key, true),
        subsetPath: path.resolve(__dirname, '../eval2/benchmark/balanced_sample.jsonl'),
        resultsDir: path.join(__dirname, nimModel.split('/')[1], 'results', 'nim', schemaFields ? 'schema-fields' : ''),
        resume: true,
    });
}

async function main() {
    if (process.argv.length === 3 && process.argv[2] === '--nim-schema-fields') return runNim(true);
    if (process.argv.length === 3 && process.argv[2] === '--nim') return runNim();
    const key = process.env.OPENROUTER_API_KEY?.trim();
    if (!key || /[\s,;]/.test(key)) throw new Error('Set one OPENROUTER_API_KEY in server/.env');
    const selected = process.argv.length > 2 ? process.argv.slice(2) : models;
    if (selected.some(id => !models.includes(id))) throw new Error('Unknown model ID');
    const response = await fetch('https://openrouter.ai/api/v1/key', {
        headers: { Authorization: 'Bearer ' + key }, redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('OpenRouter key check failed HTTP ' + response.status);
    const quota = (await response.json()).data.free_model_daily_requests;
    if (quota) {
        console.log('Free requests remaining today', quota.remaining, 'of', quota.limit);
        if (!quota.remaining) throw new Error('Daily free quota exhausted');
    }
    const client = openRouterClient(selected, key);
    await Promise.all([...new Set(selected)].map(async model => {
        // Use the advertised response_format support without spending a request on a probe.
        jsonModeCache.set(model, !model.startsWith('nvidia/'));
        const name = model.split('/')[1].split(':')[0];
        try {
            await runBenchmarkComparison({
                model,
                client,
                subsetPath: path.resolve(__dirname, '../eval2/benchmark/balanced_sample.jsonl'),
                resultsDir: path.join(__dirname, name, 'results'),
                resume: true,
            });
        } catch (error) {
            console.error(model, error.message);
            process.exitCode = 1;
        }
    }));
}

if (require.main === module) main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});

module.exports = { openRouterClient, models, runNim };
