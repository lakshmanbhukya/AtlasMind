'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { version, examples } = require('./v1.json');

const sources = [
    'benchmark/test_split.jsonl',
    'benchmark/independent_test_set.jsonl',
    'benchmark/e2e_subset.jsonl',
    'benchmark/balanced_sample.jsonl',
    'camera_ready/benchmark/queries.jsonl',
];
const threshold = 0.6;
const stop = new Set('a an and are by for from in is it of on or the to was where which with find get give list report retrieve show'.split(' '));

function words(text) {
    return text.normalize('NFKC').toLowerCase().match(/[a-z]+|\d+/g) || [];
}

function tokens(text) {
    return new Set(words(text).filter((word) => !stop.has(word)).map((word) => {
        return /^\d+$/.test(word) ? '#' : word.replace(/s$/, '');
    }));
}

function auditExamples() {
    assert.equal(new Set(examples.map(({ id }) => id)).size, examples.length);
    const queries = new Map();
    const sourceCounts = {};
    for (const source of sources) {
        const rows = fs.readFileSync(path.resolve(__dirname, '../..', source), 'utf8')
            .trim().split(/\r?\n/).map(JSON.parse);
        sourceCounts[source] = rows.length;
        for (const { id, text } of rows) {
            assert.ok(id && text, `Missing ID or text in ${source}`);
            queries.set(`${id}: ${text}`, { id, text });
        }
    }

    const matches = examples.map(({ id, natural_language: text }) => {
        const expected = tokens(text);
        const candidates = [...queries.values(), ...examples.filter((example) => example.id !== id)
            .map((example) => ({ id: example.id, text: example.natural_language }))];
        const nearest = candidates.map((query) => {
            assert.notEqual(words(text).join(' '), words(query.text).join(' '), `${id} duplicates ${query.id}`);
            const actual = tokens(query.text);
            const common = [...expected].filter((token) => actual.has(token)).length;
            const similarity = common / (expected.size + actual.size - common);
            assert.ok(similarity < threshold, `${id} is too similar to ${query.id}: ${similarity}`);
            return { ...query, similarity };
        }).sort((left, right) => right.similarity - left.similarity);
        return { id, nearest: nearest.slice(0, 3) };
    });
    return { version, sourceCounts, uniqueQueries: queries.size, threshold, matches };
}

if (require.main === module) {
    console.log(JSON.stringify(auditExamples(), null, 2));
}

module.exports = { auditExamples };
