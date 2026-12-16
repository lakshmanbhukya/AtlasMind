'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { runBenchmarkComparison } = require('../../eval2/runners/run_benchmark_comparison');
const { jsonModeCache } = require('../../server/src/services/quotaLimiter');

const model = 'chat-authored-exploratory';
const subsetPath = path.resolve(__dirname, '../../eval2/benchmark/balanced_sample.jsonl');
const resultsDir = path.join(__dirname, 'results');
const queries = fs.readFileSync(subsetPath, 'utf8').trim().split(/\r?\n/).map(JSON.parse);

// Chat-authored choices for forced answers and for the initial clarification decision.
const rankingChoices = {
    '0063': ['revenue', 'Should highest sales mean total sales revenue or units sold?'],
    '0064': ['revenue', 'How should I measure product performance, by total revenue or units sold?'],
    '0065': ['revenue', null],
    '0066': ['units', 'Should biggest sellers be ranked by units sold or total revenue?'],
    '0067': ['revenue', 'What should define best performance, total revenue or units sold?'],
    '0086': ['revenue', 'Should I rank the leading items by total revenue or units sold?'],
    '0088': ['revenue', 'What makes an item stand out for this report, revenue or units sold?'],
    '0089': ['revenue', 'Should strongest results mean total revenue or units sold?'],
    '0094': ['units', 'Should key products be identified by total revenue or units sold?'],
    '0096': ['revenue', 'Should products be ranked by total revenue or units sold?'],
};

const itemRanks = {
    '0043': ['price', -1, 1],
    '0044': ['price', -1, 1],
    '0045': ['price', 1, 1],
    '0046': ['price', -1, 1],
    '0047': ['price', 1, 1],
    '0023': ['quantity', -1, 3],
    '0024': ['price', 1, 4],
    '0025': ['quantity', -1, 5],
    '0026': ['price', -1, 3],
    '0027': ['price', 1, 2],
};

const purchaseFilters = {
    '0003': { 'customer.age': 42 },
    '0004': { 'customer.satisfaction': 4 },
    '0005': { saleDate: { $gte: { $date: '2015-03-23T00:00:00.000Z' }, $lt: { $date: '2015-03-24T00:00:00.000Z' } } },
    '0006': { 'items.name': 'printer paper' },
    '0007': { 'items.name': { $all: ['pens', 'notepad'] } },
};

function productRanking(metric) {
    const field = metric === 'revenue' ? 'totalRevenue' : 'totalQuantity';
    const quantity = { $ifNull: ['$items.quantity', 0] };
    const contribution = metric === 'revenue'
        ? { $multiply: [{ $ifNull: ['$items.price', 0] }, quantity] }
        : quantity;
    return [
        { $unwind: '$items' },
        { $group: { _id: '$items.name', [field]: { $sum: contribution } } },
        { $sort: { [field]: -1, _id: 1 } },
        { $limit: 10 },
        { $project: { _id: 0, product: '$_id', [field]: 1 } },
    ];
}

function reply(query, system, prompt) {
    const id = query.id.slice('supplies-'.length);
    const followUp = prompt.slice(query.text.length);
    const ranking = rankingChoices[id];
    let pipeline;
    let explanation;
    if (ranking) {
        const [defaultMetric, question] = ranking;
        if (!followUp && question && !system.includes('## FINAL QUERY MODE (REQUIRED)')) {
            return {
                needsClarification: true,
                questions: [{
                    id: 'metric',
                    question,
                    options: [
                        { label: 'Total sales revenue', value: 'items[].price' },
                        { label: 'Units sold', value: 'items[].quantity' },
                    ],
                }],
            };
        }
        const metric = /items(?:\[\])?\.quantity|units sold|quantity sold/i.test(followUp)
            ? 'units'
            : /items(?:\[\])?\.price|revenue/i.test(followUp) ? 'revenue' : defaultMetric;
        pipeline = productRanking(metric);
        explanation = metric === 'revenue'
            ? 'Rank products by the total of unit price multiplied by quantity.'
            : 'Rank products by total units sold.';
    } else if (itemRanks[id]) {
        const [field, direction, limit] = itemRanks[id];
        pipeline = [
            { $unwind: '$items' },
            { $sort: { ['items.' + field]: direction, 'items.name': 1 } },
            { $limit: limit },
            { $project: { _id: 0, item: '$items.name', [field]: '$items.' + field } },
        ];
        explanation = 'Sort individual purchased items by ' + field + ' and return the requested number.';
    } else {
        assert.ok(purchaseFilters[id], 'No authored reply for ' + query.id);
        pipeline = [{ $match: purchaseFilters[id] }, { $limit: 100 }];
        explanation = 'Return purchases matching the requested filter.';
    }
    return { collection: 'sales', chartType: 'table', pipeline, explanation };
}

async function main() {
    assert.equal(queries.length, 25);
    assert.equal(new Set(queries.map(query => query.id)).size, 25);
    const lookup = new Map(queries.map(query => [query.text, query]));
    const calls = [];
    jsonModeCache.set(model, true);
    const client = { chat: { completions: { async create({ model: requested, messages }) {
        assert.equal(requested, model);
        const system = messages.find(message => message.role === 'system').content;
        const prompt = messages.find(message => message.role === 'user').content;
        const query = lookup.get(prompt.split('\n\n')[0]);
        assert.ok(query, 'Unexpected benchmark request: ' + prompt);
        const response = reply(query, system, prompt);
        calls.push({
            queryId: query.id,
            message: prompt,
            systemPromptSha256: createHash('sha256').update(system).digest('hex'),
            mode: system.includes('## FINAL QUERY MODE (REQUIRED)') ? 'final' : 'clarification_allowed',
            response,
        });
        return { model, choices: [{ message: { content: JSON.stringify(response) }, finish_reason: 'stop' }] };
    } } } };
    try {
        await runBenchmarkComparison({ model, client, subsetPath, resultsDir, resume: true });
    } finally {
        if (calls.length) {
            fs.appendFileSync(path.join(resultsDir, 'chat_response_trace.jsonl'),
                calls.map(call => JSON.stringify(call)).join('\n') + '\n');
        }
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
