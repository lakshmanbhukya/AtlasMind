// Run with mongosh against a disposable local MongoDB instance, from the repository root.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const directory = 'eval2/camera_ready/benchmark';
const readRows = (name) => fs.readFileSync(`${directory}/${name}`, 'utf8')
    .trim().split(/\r?\n/).map((line) => EJSON.parse(line, { relaxed: true }));
const queries = new Map(readRows('queries.jsonl').map((query) => [query.id, query]));
const references = readRows('reference_manifest.jsonl');
const fixture = db.getSiblingDB(`phase05_${new ObjectId().toHexString()}`);

function item(name, price, quantity, tags = []) {
    return { name, price: NumberDecimal(price), quantity, tags };
}

fixture.sales.insertMany([
    {
        _id: 'both', saleDate: ISODate('2015-03-23T00:00:00Z'), couponUsed: true,
        purchaseMethod: 'Online', storeLocation: 'Denver',
        customer: { age: 42, gender: 'M', satisfaction: 4 },
        items: [
            item('pens', '1.50', 30, ['school']), item('notepads', '2', 2),
            item('envelopes', '19.95', 8), item('printer paper', '40.01', 1, ['travel']),
            item('backpack', '50', 8), item('binder', '3', 1),
        ],
    },
    {
        _id: 'decoy', saleDate: ISODate('2015-03-24T00:00:00Z'), couponUsed: false,
        purchaseMethod: 'Online', storeLocation: 'Denver',
        customer: { age: 24, gender: 'F', satisfaction: 2 },
        items: [item('envelopes', '1', 1), item('backpack', '19.95', 8), item('pens', '1.50', 4)],
    },
    {
        _id: 'edge', saleDate: ISODate('2015-03-23T23:59:59.999Z'),
        customer: { age: 42, gender: 'F', satisfaction: 4 },
        items: [item('printer paper', '40.01', 1)],
    },
    {
        _id: 'before', saleDate: ISODate('2015-03-22T23:59:59.999Z'),
        items: [item('pens', '1.50', 1), { name: 'missing price', quantity: 2 }],
    },
]);
fixture.transactions.insertMany([
    { _id: 'a', transaction_count: 3, transactions: [
        { symbol: 'bbb', amount: 6 }, { symbol: 'aaa', amount: 5 }, { symbol: 'bbb', amount: 6 },
    ] },
    { _id: 'b', transaction_count: 1, transactions: [{ symbol: 'aaa', amount: 10 }] },
]);
fixture.movies.insertMany([
    { _id: 'series', type: 'series', title: 'Series', imdb: { rating: 10 } },
    { _id: 'rated', type: 'movie', title: 'Rated', imdb: { rating: 7.5 }, awards: { wins: 0 } },
    { _id: 'award', type: 'movie', title: 'Award', imdb: { rating: 6.5 }, awards: { wins: 15 } },
    { _id: 'unrated', type: 'movie', title: 'Unrated', imdb: { rating: '' } },
]);

const results = new Map();
assert.strictEqual(references.length, 100);
assert.strictEqual(new Set(references.map((reference) => reference.id)).size, queries.size);
for (const reference of references) {
    const query = queries.get(reference.id);
    assert.equal(reference.humanAmbiguous, query.humanAmbiguous);
    assert.equal(reference.collection, query.scope[0]);
    if (reference.status === 'unscored') {
        assert.ok(reference.unscoredReason && reference.partialTarget);
        assert.equal(reference.expected, null);
        assert.equal(reference.simulationIntent, null);
        continue;
    }
    assert.equal(Boolean(reference.simulationIntent), query.humanAmbiguous);
    const rows = fixture.getCollection(reference.collection).aggregate(reference.expected.pipeline).toArray();
    assert.ok(rows.length > 0, `${reference.id} should match the fixture`);
    if (reference.expected.ordering === 'ranked') {
        assert.ok(rows.length <= reference.expected.limit, reference.id);
        const values = rows.map((row) => Number(row.metricValue.toString()));
        const ascending = reference.expected.direction === 'asc';
        assert.ok(values.every((value, i) => i === 0 || (ascending ? values[i - 1] <= value : values[i - 1] >= value)),
            reference.id);
    }
    results.set(reference.id, rows);
}
assert.equal(results.size, 81);

function values(id, field) {
    return Array.from(results.get(id), (row) => row[field]);
}

assert.deepEqual(values('supplies-0003', '_id').sort(), ['both', 'edge']);
assert.deepEqual(values('supplies-0004', '_id').sort(), ['both', 'edge']);
assert.deepEqual(values('supplies-0005', '_id').sort(), ['both', 'edge']);
assert.deepEqual(values('supplies-0006', '_id').sort(), ['both', 'edge']);
for (const id of ['0007', '0008', '0009', '0010', '0011', '0012', '0015', '0017']) {
    assert.deepEqual(values(`supplies-${id}`, '_id'), ['both'], id);
}
assert.deepEqual(values('supplies-0014', '_id').sort(), ['both', 'edge']);
assert.deepEqual(values('supplies-0016', '_id'), ['both']);
assert.deepEqual(values('supplies-0023', 'product'), ['pens', 'envelopes', 'backpack']);
assert.deepEqual(values('supplies-0026', 'product'), ['backpack', 'printer paper', 'printer paper']);
assert.deepEqual(values('supplies-0044', 'product'), ['backpack']);
assert.deepEqual(values('supplies-0045', 'product'), ['envelopes']);
assert.deepEqual(values('supplies-0063', 'product').slice(0, 2), ['backpack', 'envelopes']);
assert.deepEqual(values('supplies-0064', 'product').slice(0, 2), ['pens', 'backpack']);
assert.deepEqual(values('supplies-0076', 'product').slice(0, 2), ['binder', 'notepads']);
assert.deepEqual(values('supplies-0079', 'product').slice(0, 2), ['backpack', 'envelopes']);
assert.deepEqual(values('analytics-0183', 'symbol'), ['aaa', 'bbb']);
assert.deepEqual(values('analytics-0183', 'metricValue'), [15, 12]);
assert.deepEqual(values('analytics-0184', 'metricValue'), [10, 6, 6, 5]);
assert.deepEqual(values('mflix-0312', 'movieId'), ['rated', 'award']);

print('Verified 81 reference pipelines against synthetic MongoDB fixtures and 19 explicit exclusions.');
