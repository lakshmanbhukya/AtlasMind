'use strict';

const { MongoClient, ObjectId } = require('mongodb');
const { validatePipeline } = require('../services/safetyGuard');
const { auditExamples } = require('../../../eval2/camera_ready/examples/audit');
const { selectExamples } = require('../../../eval2/camera_ready/examples/select');
const { examples } = require('../../../eval2/camera_ready/examples/v1.json');

test('frozen examples pass the benchmark leakage screen and read-only pipeline validation', () => {
    expect(auditExamples()).toMatchObject({ uniqueQueries: 355, version: 'camera-ready-few-shot-v1' });
    for (const { collection, mql_pipeline } of examples) {
        expect(validatePipeline(mql_pipeline, {
            allowedCollections: [collection], targetCollection: collection,
        })).toMatchObject({ safe: true });
    }
    expect(selectExamples('sample_mflix', ['movies', 'sales']).map(({ id }) => id))
        .toEqual(['shot-mflix-coproductions', 'shot-mflix-missing-poster']);
    expect(selectExamples('sample_mflix', ['sales'])).toEqual([]);
});

const fixtureUri = process.env.ATLASMIND_SCORING_FIXTURE_URI;
const testWithMongo = fixtureUri ? test : test.skip;

testWithMongo('all six examples produce the intended results on MongoDB fixture rows', async () => {
    const client = new MongoClient(fixtureUri, { serverSelectionTimeoutMS: 5000 });
    const db = client.db(`few_shot_v1_${new ObjectId().toHexString()}`);
    try {
        await client.connect();
        await db.collection('sales').insertMany([
            { saleDate: new Date('2024-01-07T14:00:00Z'), items: [{ tags: [] }, { tags: ['school'] }, { name: 'missing tags' }] },
            { saleDate: new Date('2024-01-08T01:00:00Z'), items: [{ tags: [] }] },
            { saleDate: new Date('2024-01-08T19:00:00Z'), items: [] },
            { items: [] },
        ]);
        await db.collection('transactions').insertMany([
            {
                _id: 'a', account_id: 1, transactions: [{ symbol: 'xyz' }, { symbol: 'abc' }, { symbol: 'xyz' }],
                bucket_start_date: new Date('2024-01-07T19:00:00Z'), bucket_end_date: new Date('2024-01-10T01:00:00Z'),
            },
            { _id: 'b', account_id: 1, transactions: [] },
        ]);
        await db.collection('movies').insertMany([
            { title: 'Joint Film', type: 'movie', countries: ['USA', 'UK', 'Canada'] },
            { title: 'Repeat', type: 'movie', countries: ['USA', 'USA', 'UK'], poster: null },
            { title: 'No Countries', type: 'movie', poster: 'poster.jpg' },
            { title: 'Series', type: 'series', countries: ['USA', 'Canada', 'UK'] },
        ]);
        const expected = {
            'shot-supplies-weekday': [{ _id: 1, receipts: 1 }, { _id: 2, receipts: 2 }],
            'shot-supplies-untagged-lines': [{ untaggedLines: 2 }],
            'shot-analytics-distinct-symbols': [
                { _id: 'a', account_id: 1, distinctSymbols: 2 }, { _id: 'b', account_id: 1, distinctSymbols: 0 },
            ],
            'shot-analytics-bucket-days': [{ _id: 'a', elapsedDays: 2 }],
            'shot-mflix-coproductions': [{ title: 'Joint Film' }],
            'shot-mflix-missing-poster': [{ filmsWithoutPosterField: 1 }],
        };
        for (const { id, collection, mql_pipeline } of examples) {
            const rows = await db.collection(collection).aggregate(mql_pipeline).toArray();
            expect(rows).toEqual(expected[id]);
        }
    } finally {
        try {
            await db.dropDatabase();
        } finally {
            await client.close();
        }
    }
});
