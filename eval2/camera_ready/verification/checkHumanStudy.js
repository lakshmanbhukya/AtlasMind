'use strict';

const assert = require('node:assert/strict');
const { sales, tasks, sequences } = require('../benchmark/human-study-v1.json');

function winner(city, revenue) {
    const totals = new Map();
    for (const sale of sales.filter(row => row.storeLocation === city)) {
        for (const { name, quantity, price } of sale.items) {
            const value = quantity * (revenue ? price : 1);
            totals.set(name, (totals.get(name) || 0) + value);
        }
    }
    const sorted = [...totals].sort((a, b) => b[1] - a[1]);
    assert.ok(sorted[0][1] > sorted[1][1]);
    return sorted[0][0];
}

function counts(city, product) {
    const rows = sales.filter(row => row.storeLocation === city);
    const quantities = rows.map(row => row.items.reduce((sum, item) =>
        sum + (item.name === product ? item.quantity : 0), 0));
    return [String(quantities.filter(n => n > 0).length), String(quantities.reduce((a, b) => a + b, 0))];
}

const answers = {
    A1: winner('Denver', false), A2: winner('Denver', true),
    A3: counts('Boston', 'pen')[0], A4: counts('Boston', 'pad')[1],
    B1: winner('London', true), B2: winner('London', false),
    B3: counts('Seattle', 'clip')[1], B4: counts('Seattle', 'file')[0],
};
assert.deepEqual(Object.keys(tasks).sort(), Object.keys(answers).sort());
for (const [id, answer] of Object.entries(answers)) assert.equal(tasks[id][3], answer, id);
for (const block of ['A', 'B']) {
    assert.deepEqual([1, 2, 3, 4].map(i => tasks[block + i][0]), ['lexical', 'paraphrase', 'grain', 'clear']);
}
assert.equal(sequences.length, 4);
for (const sequence of sequences) {
    assert.deepEqual(sequence.map(pair => pair[0]).sort(), ['C0b', 'C2']);
    assert.deepEqual(sequence.map(pair => pair[1]).sort(), ['A', 'B']);
}
for (const period of [0, 1]) {
    assert.equal(new Set(sequences.map(sequence => sequence[period].join('-'))).size, 4);
}
console.log('Verified 8 synthetic answers and 4 balanced sequences. No participant observations.');
