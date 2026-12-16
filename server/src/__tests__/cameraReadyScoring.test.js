'use strict';

const { BSON, MongoClient, ObjectId } = require('mongodb');
const { getReference, scorePipeline, scoreExecution } = require('../../../eval2/camera_ready/score');

const { Decimal128, EJSON } = BSON;
const purchaseId = 'supplies-0016';
const rankId = 'supplies-0026';
const unavailableId = 'supplies-0074';
const executed = (rows) => ({ status: 'executed', rows });

function comparison(candidateRows, referenceRows) {
    return {
        source: 'fixed_mongodb',
        snapshotId: 'comparison-fixture-v1',
        candidate: executed(candidateRows),
        reference: executed(referenceRows),
    };
}

function itemRow(saleId, itemIndex, metricValue) {
    return { saleId, itemIndex, metricValue };
}

describe('camera-ready pipeline comparison', () => {
    test('replaces a nonempty fallback with the reviewed filter', () => {
        expect(scorePipeline(purchaseId, [{ $match: { 'customer.satisfaction': 4 } }]).status).toBe('differs');
        expect(scorePipeline(purchaseId, [{ $match: { storeLocation: 'Boulder', 'customer.satisfaction': 4 } }]).status)
            .toBe('differs');
        expect(scorePipeline(purchaseId, [{ $limit: 10 }]).status).toBe('differs');
        expect(scorePipeline(purchaseId, [])).toEqual({ status: 'missing', reason: 'no_pipeline' });
        expect(scorePipeline(purchaseId, [null]).status).toBe('invalid');
    });

    test('accepts equivalent conjunctions and typed dates', () => {
        expect(scorePipeline(purchaseId, [
            { $match: { 'customer.satisfaction': { $eq: 4 } } },
            { $match: { $and: [{ storeLocation: 'Denver' }] } },
        ]).status).toBe('matched');
        const dateId = 'supplies-0005';
        expect(scorePipeline(dateId, EJSON.deserialize(getReference(dateId).expected.pipeline)).status)
            .toBe('matched');
    });

    test('preserves ranking direction and sort key precedence', () => {
        const pipeline = getReference(rankId).expected.pipeline;
        expect(scorePipeline(rankId, pipeline).status).toBe('matched');
        const sort = pipeline.find((stage) => stage.$sort);
        sort.$sort = { saleId: 1, metricValue: -1, itemIndex: 1 };
        expect(scorePipeline(rankId, pipeline).status).toBe('differs');
        sort.$sort = { metricValue: 1, saleId: 1, itemIndex: 1 };
        expect(scorePipeline(rankId, pipeline).status).toBe('differs');
    });

    test('reports exclusions and rejects an unknown query ID', () => {
        const reason = getReference(unavailableId).unscoredReason;
        expect(scorePipeline(unavailableId, [{ $limit: 10 }])).toEqual({ status: 'unscored', reason });
        expect(scoreExecution(unavailableId, comparison([], []))).toEqual({ status: 'unscored', reason });
        expect(() => scorePipeline('unknown', [])).toThrow(RangeError);
    });
});

describe('camera-ready result comparison', () => {
    test('requires fixed MongoDB provenance and distinguishes unavailable from empty', () => {
        const evidence = comparison([], []);
        expect(scoreExecution(purchaseId, { ...evidence, source: 'mock' }).reason)
            .toBe('fixed_mongodb_execution_required');
        expect(scoreExecution(purchaseId, { ...evidence, candidate: null }).reason)
            .toBe('candidate_results_unavailable');
        expect(scoreExecution(purchaseId, { ...evidence, reference: { status: 'timeout' } }).reason)
            .toBe('reference_results_unavailable');
        expect(scoreExecution(purchaseId, evidence).status).toBe('passed');
        expect(scoreExecution(purchaseId, comparison([], [{ _id: 'sale' }])).status).toBe('failed');
    });

    test('compares purchase identity regardless of input order and reports missing identities', () => {
        const expected = [{ _id: 'a' }, { _id: 'b' }];
        expect(scoreExecution(purchaseId, comparison(expected.toReversed(), expected)).status).toBe('passed');
        expect(scoreExecution(purchaseId, comparison([{ _id: 'a' }, { _id: 'a' }], expected)).reason)
            .toBe('duplicate_candidate_identity');
        expect(scoreExecution(purchaseId, comparison([{ _id: 'a' }, { _id: 'c' }], expected)).reason)
            .toBe('purchase_membership_mismatch');
        expect(scoreExecution(purchaseId, comparison([{ amount: 4 }], expected)).reason)
            .toBe('candidate_rows_missing_canonical_fields');
    });

    test('accepts reordered ties and exactly equivalent Decimal128 and numeric metrics', () => {
        const expected = [
            itemRow('a', 0, Decimal128.fromString('50.00')),
            itemRow('b', 0, 20),
            itemRow('c', 0, 20),
        ];
        const equivalent = [itemRow('a', 0, 50), expected[2], expected[1]];
        expect(scoreExecution(rankId, comparison(equivalent, expected)).status).toBe('passed');
        expect(scoreExecution(rankId, comparison(equivalent.toReversed(), expected)).reason)
            .toBe('ranking_metric_or_order_mismatch');
        expect(scoreExecution(rankId, comparison(equivalent.slice(0, 2), expected)).reason)
            .toBe('row_count_mismatch');
    });

    test('requires evidence for alternate identities tied at the cutoff', () => {
        const expected = [itemRow('a', 0, 50), itemRow('b', 0, 40), itemRow('c', 0, 20)];
        const alternate = [expected[0], expected[1], itemRow('d', 0, 20)];
        expect(scoreExecution(rankId, comparison(alternate, expected)).reason).toBe('boundary_ties_unavailable');
        const expanded = comparison(alternate, [...expected, alternate[2]]);
        expect(scoreExecution(rankId, expanded).status).toBe('passed');
        const complete = comparison(alternate, expected);
        complete.reference.includesBoundaryTies = true;
        expect(scoreExecution(rankId, complete).reason).toBe('ranked_identity_mismatch');
    });
});

const fixtureUri = process.env.ATLASMIND_SCORING_FIXTURE_URI;
const testWithMongo = fixtureUri ? test : test.skip;

testWithMongo('compares real outputs for same-item filters, equivalent queries, and rankings', async () => {
    const client = new MongoClient(fixtureUri, { serverSelectionTimeoutMS: 5000 });
    const snapshotId = `phase06_${new ObjectId().toHexString()}`;
    const sales = client.db(snapshotId).collection('sales');
    const item = (name, price) => ({ name, price: Decimal128.fromString(price) });

    try {
        await sales.insertMany([
            { _id: 'match', items: [item('envelopes', '19.95'), item('binder', '30')] },
            { _id: 'cross-item', items: [item('envelopes', '2'), item('paper', '19.95')] },
            { _id: 'other', items: [item('book', '3')] },
        ]);
        const compare = async (queryId, pipeline) => {
            const gold = EJSON.deserialize(getReference(queryId).expected.pipeline);
            const candidateRows = await sales.aggregate(pipeline).toArray();
            const referenceRows = await sales.aggregate(gold).toArray();
            return scoreExecution(queryId, { ...comparison(candidateRows, referenceRows), snapshotId });
        };

        const filterId = 'supplies-0009';
        const price = Decimal128.fromString('19.95');
        const wrong = [{ $match: { 'items.name': 'envelopes', 'items.price': price } }];
        const equivalent = [
            { $match: { items: { $elemMatch: { price, name: 'envelopes' } } } },
            { $project: { _id: 1 } },
        ];
        expect((await compare(filterId, wrong)).reason).toBe('row_count_mismatch');
        expect(scorePipeline(filterId, equivalent).status).toBe('differs');
        expect((await compare(filterId, equivalent)).status).toBe('passed');
        expect((await compare(filterId, [{ $match: { _id: 'absent' } }])).reason).toBe('row_count_mismatch');

        const original = getReference(rankId).expected.pipeline;
        const reversed = [...original, { $sort: { metricValue: 1, saleId: 1, itemIndex: 1 } }];
        expect((await compare(rankId, original)).status).toBe('passed');
        expect((await compare(rankId, reversed)).reason).toBe('ranking_metric_or_order_mismatch');
    } finally {
        await client.close();
    }
}, 20000);
