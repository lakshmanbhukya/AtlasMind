'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const freeze = require('../protocol-freeze-v1.json');
const pacing = require('../groq-pacing-amendment-v2.json');
const continuation = require('../phase19-provider-quota-amendment.json');
const { readCheckpoint } = require('./auditPhase19');
const { verifyInputs, conditions, model: secondaryModel } = require('./runPhase19');

const root = path.resolve(__dirname, '../../..');
const results = path.join(__dirname, '../results');
const primaryModel = 'openai/gpt-oss-120b';
const checkpoints = {
    '120b': {
        C0a: ['120b-c0a.sqlite', '120b-c0a-paced.sqlite', '120b-c0a-provider-paced.sqlite'],
        C0b: ['120b-c0b-provider-paced.sqlite', '120b-c0b-provider-quota.sqlite'],
        C2: ['120b-c2-provider-quota.sqlite'],
    },
    '20b': {
        C0a: ['20b-c0a.sqlite'], C0b: ['20b-c0b.sqlite'], C2: ['20b-c2.sqlite', continuation.checkpoint],
    },
};
const bootstrapSamples = 10000;
const bootstrapSeed = 830;
const sum = (values) => values.reduce((total, value) => total + value, 0);
const mean = (values) => values.length ? sum(values) / values.length : null;
const jsonl = (file) => fs.readFileSync(path.join(root, file), 'utf8').trimEnd().split(/\r?\n/).map(JSON.parse);

function loadRun(size, condition, queries) {
    const outcomes = new Map();
    const inputs = checkpoints[size][condition].map((name) => {
        const filename = path.join(results, name);
        const retry = name === continuation.checkpoint;
        const ids = new Set(retry ? continuation.queryIds : queries.map(({ id }) => id));
        const expectedPacing = size === '120b' ? undefined : retry ? continuation.modelConfigSha256 : pacing.modelConfig.sha256;
        const sha256 = createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
        const checkpoint = readCheckpoint(filename, size === '120b' ? primaryModel : secondaryModel,
            condition, ids, expectedPacing);
        for (const [id, row] of checkpoint.outcomes) {
            assert.ok(!outcomes.has(id), `Duplicate ${size}/${condition}/${id}`);
            outcomes.set(id, row);
        }
        return { name, sha256, outcomes: checkpoint.outcomes.size, failedAttempts: checkpoint.failures };
    });
    for (const query of queries) {
        const row = outcomes.get(query.id);
        assert.ok(row, `Missing ${size}/${condition}/${query.id}`);
        assert.deepEqual([row.humanAmbiguous, row.dataset, row.scope],
            [query.humanAmbiguous, query.dataset, query.scope], query.id);
    }
    return { outcomes, inputs };
}

function counts(values) {
    const result = {};
    for (const value of values) result[value] = (result[value] ?? 0) + 1;
    return result;
}

function queryMetrics(row, query, reference) {
    const eligible = reference.status === 'reference_defined';
    const asked = row.steps.some(({ needsClarification }) => needsClarification);
    const generated = row.outcome === 'pipeline_generated';
    const verdict = row.steps.at(-1)?.diagnostics?.compliance;
    const responses = row.steps.flatMap(({ diagnostics }) => diagnostics?.usage ? [diagnostics.usage] : []);
    assert.ok(responses.every((usage) => ['prompt_tokens', 'completion_tokens', 'total_tokens']
        .every((field) => Number.isInteger(usage[field]) && usage[field] >= 0)), row.queryId);
    assert.ok(row.clarification, row.queryId);
    return {
        silentAssumption: query.humanAmbiguous ? Number(generated && !asked) : null,
        silentLexical: query.humanAmbiguous && query.category === 'AMB_LEX' ? Number(generated && !asked) : null,
        silentParaphrase: query.humanAmbiguous && query.category === 'AMB_PARA' ? Number(generated && !asked) : null,
        unnecessaryQuestion: query.humanAmbiguous ? null : Number(asked),
        unresolved: Number(row.outcome === 'clarification_unresolved'),
        pipelineGenerated: Number(generated),
        verifierChecked: Number(Boolean(verdict?.checked)),
        verifierCompliant: verdict?.checked ? Number(verdict.compliant) : null,
        referenceShapeMatch: eligible ? Number(row.pipelineShape.status === 'matched') : null,
        fixedDataCorrect: eligible && ['passed', 'failed'].includes(row.execution.status)
            ? Number(row.execution.status === 'passed') : null,
        turns: row.clarification.turns,
        wallSeconds: row.durationMs / 1000,
        reportedGenerationResponses: responses.length,
        promptTokens: sum(responses.map((usage) => usage.prompt_tokens)),
        completionTokens: sum(responses.map((usage) => usage.completion_tokens)),
        totalTokens: sum(responses.map((usage) => usage.total_tokens)),
    };
}

const binaryMetrics = new Set([
    'silentAssumption', 'silentLexical', 'silentParaphrase', 'unnecessaryQuestion', 'unresolved',
    'pipelineGenerated', 'verifierChecked', 'verifierCompliant', 'referenceShapeMatch', 'fixedDataCorrect',
]);

function wilson(events, n) {
    const z = 1.959963984540054;
    const rate = events / n;
    const center = rate + z ** 2 / (2 * n);
    const half = z * Math.sqrt(rate * (1 - rate) / n + z ** 2 / (4 * n ** 2));
    const denominator = 1 + z ** 2 / n;
    return [events === 0 ? 0 : (center - half) / denominator, events === n ? 1 : (center + half) / denominator];
}

function binomialLowerTail(k, n, probability) {
    let term = (1 - probability) ** n;
    let total = term;
    for (let i = 1; i <= k; i++) {
        term *= (n - i + 1) * probability / (i * (1 - probability));
        total += term;
    }
    return total;
}

function upperExact(events, n) {
    if (events === n) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 48; i++) {
        const mid = (low + high) / 2;
        if (binomialLowerTail(events, n, mid) > 0.0125) low = mid;
        else high = mid;
    }
    return (low + high) / 2;
}

function pairedBinary(deltas) {
    const n = deltas.length;
    const onlyBefore = deltas.filter((value) => value === -1).length;
    const onlyAfter = deltas.filter((value) => value === 1).length;
    const discordant = onlyBefore + onlyAfter;
    // Simultaneous exact intervals for the two discordant probabilities bound their difference.
    const beforeUpper = upperExact(onlyBefore, n);
    const afterUpper = upperExact(onlyAfter, n);
    const beforeLower = 1 - upperExact(n - onlyBefore, n);
    const afterLower = 1 - upperExact(n - onlyAfter, n);
    return {
        onlyBefore, onlyAfter,
        ci95: [afterLower - beforeUpper, afterUpper - beforeLower],
        mcnemarP: discordant ? Math.min(1, 2 * binomialLowerTail(Math.min(onlyBefore, onlyAfter), discordant, 0.5)) : 1,
    };
}

function quantile(sorted, fraction) {
    const index = (sorted.length - 1) * fraction;
    const floor = Math.floor(index);
    return sorted[floor] + (index - floor) * (sorted[Math.ceil(index)] - sorted[floor]);
}

function pairedBootstrap(deltas) {
    let state = bootstrapSeed;
    const distribution = Array.from({ length: bootstrapSamples }, () => {
        let total = 0;
        for (let i = 0; i < deltas.length; i++) {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
            total += deltas[Math.floor(state / 2 ** 32 * deltas.length)];
        }
        return total / deltas.length;
    }).sort((a, b) => a - b);
    return [quantile(distribution, 0.025), quantile(distribution, 0.975)];
}

function describe(values, binary) {
    const measured = values.filter((value) => value !== null);
    if (!measured.length) return { n: 0, missingOrIneligible: values.length, estimate: null };
    const n = measured.length;
    const total = sum(measured);
    const common = { n, missingOrIneligible: values.length - n, estimate: total / n };
    if (binary) return { ...common, events: total, ci95: wilson(total, n) };
    return { ...common, total, median: quantile(measured.sort((a, b) => a - b), 0.5), p95: quantile(measured, 0.95) };
}

function cohort(queries, runs, references, contrasts) {
    const byRun = {};
    const perQuery = {};
    for (const [name, outcomes] of Object.entries(runs)) {
        const rows = queries.map(({ id }) => outcomes.get(id));
        perQuery[name] = queries.map((query, index) => queryMetrics(rows[index], query, references.get(query.id)));
        byRun[name] = {
            outcomes: counts(rows.map(({ outcome }) => outcome)),
            clarificationSources: counts(rows.flatMap((row) => row.steps.filter(({ needsClarification }) => needsClarification)
                .map(({ clarificationSource }) => clarificationSource ?? 'unavailable'))),
            gateRequestsByStratum: counts(queries.filter((_, index) => rows[index].steps.some((step) =>
                step.needsClarification && step.clarificationSource === 'gate'))
                .map(({ humanAmbiguous, category }) => humanAmbiguous ? category : 'clear')),
            unresolvedQueryIds: rows.filter(({ outcome }) => outcome === 'clarification_unresolved').map(({ queryId }) => queryId),
            pipelineShapes: counts(rows.map(({ pipelineShape }) => pipelineShape.status)),
            executionStatuses: counts(rows.map(({ execution }) => execution.status)),
            recordedRetries: sum(rows.flatMap(({ steps }) => steps.map(({ diagnostics }) => diagnostics?.retries ?? 0))),
            metrics: Object.fromEntries(Object.keys(perQuery[name][0]).map((metric) => [metric,
                describe(perQuery[name].map((row) => row[metric]), binaryMetrics.has(metric))])),
        };
    }
    const paired = contrasts.map(([before, after]) => ({
        before, after,
        metrics: Object.fromEntries(Object.keys(perQuery[before][0]).map((metric) => {
            const indices = queries.map((_, index) => index).filter((index) =>
                perQuery[before][index][metric] !== null && perQuery[after][index][metric] !== null);
            const deltas = indices.map((index) => perQuery[after][index][metric] - perQuery[before][index][metric]);
            const n = deltas.length;
            const stats = !n ? {} : binaryMetrics.has(metric) ? pairedBinary(deltas) : { ci95: pairedBootstrap(deltas) };
            return [metric, { n, difference: mean(deltas), ...stats }];
        })),
    }));
    return {
        queryIds: queries.map(({ id }) => id),
        strata: counts(queries.map(({ humanAmbiguous, category }) => humanAmbiguous ? category : 'clear')),
        datasets: counts(queries.map(({ dataset }) => dataset)),
        referenceEligible: queries.filter(({ id }) => references.get(id).status === 'reference_defined').length,
        byRun, paired,
    };
}

function analyze() {
    const { balanced } = verifyInputs();
    const primary = jsonl(freeze.scoredInputs[primaryModel].path);
    assert.equal(primary.length, freeze.scoredInputs[primaryModel].queryCount);
    const primaryById = new Map(primary.map((query) => [query.id, query]));
    const matched = balanced.map(({ id }) => primaryById.get(id));
    const manifest = jsonl('eval2/camera_ready/benchmark/reference_manifest.jsonl');
    const references = new Map(manifest.map((reference) => [reference.id, reference]));
    assert.equal(references.size, manifest.length);
    assert.equal(primaryById.size, primary.length);
    assert.equal(manifest.length, primary.length);
    for (const query of primary) assert.equal(references.get(query.id).humanAmbiguous, query.humanAmbiguous, query.id);

    const allRuns = {};
    const primaryRuns = {};
    const sources = {};
    for (const condition of Object.keys(conditions)) {
        for (const [size, queries] of [['120b', primary], ['20b', matched]]) {
            const name = `${size} ${condition}`;
            const run = loadRun(size, condition, queries);
            allRuns[name] = run.outcomes;
            if (size === '120b') primaryRuns[name] = run.outcomes;
            sources[name] = run.inputs;
        }
    }
    return {
        protocol: freeze.protocol, confidence: 0.95, bootstrapSamples, bootstrapSeed, sources,
        full120b: cohort(primary, primaryRuns, references,
            [['120b C0b', '120b C2'], ['120b C0a', '120b C2'], ['120b C0a', '120b C0b']]),
        matchedModels: cohort(matched, allRuns, references,
            Object.keys(conditions).map((condition) => [`120b ${condition}`, `20b ${condition}`])),
    };
}

const percent = (value) => (100 * value).toFixed(1);
const binaryCell = ({ n, events, ci95 }) => n
    ? `\\shortstack[r]{${events}/${n} \\\\ [${ci95.map(percent).join(', ')}]}` : '--';
const numericCell = ({ estimate }) => estimate.toFixed(2);

function table(caption, header, rows) {
    return [
        '\\begin{table}[t]', '\\centering', '\\small', `\\caption{${caption}}`,
        `\\begin{tabular}{l${'r'.repeat(header.length - 1)}}`, '\\hline',
        ...[header, ...rows].map((row, index) => `${row.join(' & ')} \\\\${index ? '' : '\n\\hline'}`),
        '\\hline', '\\end{tabular}', '\\end{table}', '',
    ].join('\n');
}

function latex(report) {
    const tables = [];
    for (const [label, group] of [['120B full cohort', report.full120b], ['Matched 25-query subset', report.matchedModels]]) {
        tables.push(table(`${label}. Counts/denominators and 95\\% Wilson intervals in percent.`,
            ['Run', 'Silent', 'Unnecessary', 'Unresolved', 'Shape match'],
            Object.entries(group.byRun).map(([name, { metrics }]) => [name,
                ...['silentAssumption', 'unnecessaryQuestion', 'unresolved', 'referenceShapeMatch']
                    .map((metric) => binaryCell(metrics[metric]))])));
        tables.push(table(`${label}. Means per completed query. Generation responses and tokens exclude probes and failed attempts.`,
            ['Run', 'Turns', 'Wall s', 'Tokens', 'Responses'],
            Object.entries(group.byRun).map(([name, { metrics }]) => [name,
                ...['turns', 'wallSeconds', 'totalTokens', 'reportedGenerationResponses']
                    .map((metric) => numericCell(metrics[metric]))])));
        const endpoints = {
            silentAssumption: 'Silent (all)', silentLexical: 'Silent (lexical)', silentParaphrase: 'Silent (paraphrase)',
            unnecessaryQuestion: 'Unnecessary',
        };
        tables.push(table(`${label}. Paired changes in percentage points, conservative 95\\% intervals and exact McNemar tests.`,
            ['Contrast and stratum', '$n$', '$\\Delta$ [95\\% CI]', '$p$'],
            group.paired.flatMap(({ before, after, metrics }) => Object.entries(endpoints).map(([metric, stratum]) => {
                const { n, difference, ci95, mcnemarP } = metrics[metric];
                return [`${before} to ${after}, ${stratum}`, n,
                    n ? `${percent(difference)} [${ci95.map(percent).join(', ')}]` : '--',
                    n ? mcnemarP.toPrecision(3) : '--'];
            }))));
    }
    return '% Generated by verification/analyzePhase21.js\n\n' + tables.join('\n');
}

if (require.main === module) {
    const report = analyze();
    const outputs = { 'summary.json': JSON.stringify(report, null, 4) + '\n', 'tables.tex': latex(report) };
    const outputDir = path.join(results, 'analysis');
    if (process.argv.includes('--write')) fs.mkdirSync(outputDir, { recursive: true });
    for (const [name, contents] of Object.entries(outputs)) {
        const file = path.join(outputDir, name);
        if (process.argv.includes('--write')) fs.writeFileSync(file, contents);
        assert.equal(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), contents, name);
    }
    console.log('Verified Phase 21 summary and LaTeX tables.');
}
