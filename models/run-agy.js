'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs, promisify } = require('node:util');

const execute = promisify(execFile);
const root = path.resolve(__dirname, '..');
const subsetPath = path.join(root, 'eval2/benchmark/balanced_sample.jsonl');
const settings = {
    modelProvider: '',
    useG1Credits: false,
    toolPermission: 'strict',
    allowNonWorkspaceAccess: false,
    permissions: {
        deny: ['read_file(*)', 'write_file(*)', 'command(*)', 'read_url(*)', 'execute_url(*)', 'download_url(*)', 'mcp(*)'],
    },
};
const clientEnvironment = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    /^(path|pathext|systemroot|windir|comspec|home|userprofile|homedrive|homepath|appdata|localappdata|programdata|temp|tmp|tmpdir|lang|lc_all|xdg_config_home|xdg_data_home|xdg_cache_home)$/i.test(name)));

function parseResponse(stdout, model) {
    const events = stdout.trim().split(/\r?\n/).map(JSON.parse);
    const initial = events[0];
    const terminal = events.at(-1);
    assert.equal(initial?.event, 'init', 'Antigravity did not report session initialization');
    assert.equal(initial.init?.model, model, 'Antigravity reported an unexpected model');
    assert.ok(!events.some((event) => {
        const step = event.step_update;
        return step?.step_type === 'tool' || step?.tool_info || step?.subagent_info;
    }), 'Antigravity attempted a tool call or delegated the request');
    assert.equal(terminal?.event, 'result', 'Antigravity did not report a final result');
    const result = terminal.result;
    assert.equal(result?.status, 'SUCCESS', 'Antigravity did not complete the request');
    assert.equal(result.num_turns, 1, 'Expected one Antigravity turn per generation');
    assert.ok(typeof result.response === 'string' && result.response.trim(), 'Antigravity returned no answer');
    return result;
}

function agyFailure(error) {
    // Antigravity diagnostics can contain account details. Give the operator the failure class.
    const diagnostic = `${error.stderr ?? ''}\n${error.stdout ?? ''}`;
    if (error.code === 'ENOENT') return new Error('Install Antigravity CLI and put agy on PATH');
    if (error.killed) return new Error('Antigravity exceeded the benchmark time limit');
    if (/sign in|not logged in|authenticat|credential/i.test(diagnostic)) {
        return new Error('Antigravity authentication failed. Check the signed-in session with agy models');
    }
    if (/resource.exhausted|\b429\b|rate limit|quota/i.test(diagnostic)) {
        return new Error('Antigravity reached a provider limit. Check agy usage before resuming');
    }
    return new Error(`Antigravity CLI failed (exit ${error.code ?? 'unknown'})`);
}

function benchmarkClient(model, cwd) {
    async function create(params) {
        assert.equal(params.model, model, 'Unexpected model fallback');
        const prompt = [
            'Answer the benchmark question using only the instructions and question below.',
            'Return exactly one JSON object. Do not use tools, read files, or delegate.',
            ...params.messages.map(({ role, content }) => `${role.toUpperCase()}:\n${content}`),
        ].join('\n\n');
        let stdout;
        try {
            ({ stdout } = await execute('agy', [
                '--model', model, '--output-format', 'stream-json', '--print-timeout', '180s',
                '--sandbox', '--disable-slash-commands', '--settings', JSON.stringify(settings), '--print', prompt,
            ], { cwd, env: clientEnvironment, timeout: 195000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }));
        } catch (error) {
            throw agyFailure(error);
        }
        const result = parseResponse(stdout, model);
        const { input_tokens, output_tokens, total_tokens } = result.usage ?? {};
        const usage = Number.isFinite(input_tokens) && Number.isFinite(output_tokens) && Number.isFinite(total_tokens)
            ? { prompt_tokens: input_tokens, completion_tokens: output_tokens, total_tokens }
            : undefined;
        return { model, usage, choices: [{ message: { content: result.response }, finish_reason: 'stop' }] };
    }
    return { chat: { completions: { create } } };
}

async function main() {
    const { values } = parseArgs({
        options: {
            model: { type: 'string', default: 'gemini-4-hydrogen-medium' },
            smoke: { type: 'boolean' },
            help: { type: 'boolean' },
        },
    });
    if (values.help) {
        console.log('node models/run-agy.js [--model gemini-4-hydrogen-medium] [--smoke]');
        return;
    }
    const model = values.model;
    assert.match(model, /^gemini-4-hydrogen-(low|medium|high|xhigh)$/, 'Select a Gemini 4 Hydrogen model from agy models');
    let version;
    try {
        ({ stdout: version } = await execute('agy', ['--version'], { env: clientEnvironment, windowsHide: true }));
    } catch (error) {
        throw agyFailure(error);
    }
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'atlasmind-agy-'));
    try {
        const client = benchmarkClient(model, cwd);
        if (values.smoke) {
            const result = await client.chat.completions.create({
                model, messages: [{ role: 'user', content: 'Return this exact JSON object: {"ok":true}' }],
            });
            assert.deepEqual(JSON.parse(result.choices[0].message.content), { ok: true });
            console.log(`Smoke passed for ${model} via agy ${version.trim()}`);
            return;
        }

        const resultsDir = path.join(__dirname, 'antigravity', model, 'results');
        fs.mkdirSync(resultsDir, { recursive: true });
        const metadataPath = path.join(resultsDir, 'run-metadata.json');
        const identity = {
            provider: 'Antigravity CLI', model, cliVersion: version.trim(), runtime: process.version,
            fingerprints: Object.fromEntries([
                subsetPath, __filename, 'eval2/benchmark/hidden_intentions.json', 'eval2/schemas/schemas_snapshot.json',
                'eval2/runners/run_benchmark_comparison.js', 'eval2/runners/run_fair_comparison.js',
                'eval2/runners/clarificationSimulator.js', 'server/src/prompts/systemPrompt.js',
            ].map((file) => {
                const absolute = path.resolve(root, file);
                return [path.relative(root, absolute).split(path.sep).join('/'),
                    createHash('sha256').update(fs.readFileSync(absolute, 'utf8').replace(/\r\n/g, '\n')).digest('hex')];
            })),
        };
        if (fs.existsSync(metadataPath)) {
            assert.deepEqual(JSON.parse(fs.readFileSync(metadataPath, 'utf8')), identity, 'Antigravity run settings changed');
        } else {
            assert.ok(!fs.existsSync(path.join(resultsDir, 'fair_comparison_records.jsonl')), 'Checkpoint metadata is missing');
            fs.writeFileSync(metadataPath, JSON.stringify(identity, null, 4) + '\n', { flag: 'wx' });
        }

        const { runBenchmarkComparison } = require('../eval2/runners/run_benchmark_comparison');
        const { jsonModeCache } = require('../server/src/services/quotaLimiter');
        jsonModeCache.set(model, false);
        await runBenchmarkComparison({ model, client, subsetPath, resultsDir, resume: true });
    } finally {
        // Delete only the empty scratch workspace owned by this run.
        if (fs.readdirSync(cwd).length === 0) fs.rmdirSync(cwd);
    }
}

if (require.main === module) main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});

module.exports = { parseResponse };
