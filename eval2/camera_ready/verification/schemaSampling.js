'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { analyzeAmbiguity } = require('../../../server/src/services/ambiguityGate');
const { profileSchema } = require('../../../server/src/services/schemaProfiler');

const root = path.resolve(__dirname, '../../..');
const resultDir = path.join(__dirname, '../results/schema-sampling');
const snapshotPath = path.join(resultDir, 'document-shapes-v1.json');
const labelsPath = path.join(root, 'eval2/benchmark/test_split.jsonl');
const collectionScopes = {
    sample_supplies: ['sales'],
    sample_analytics: ['accounts', 'customers', 'transactions'],
    sample_mflix: ['comments', 'movies', 'theaters', 'users'],
};
const poolSize = 150;
const seeds = Array.from({ length: 20 }, (_, index) => index + 1);
const sampleSizes = [3, 5, 10, 20];
const digest = (value) => createHash('sha256').update(value).digest('hex');

// Keep the first array item and the nested paths the profiler can see. Replace
// values with type-preserving placeholders before writing the frozen pool.
function redact(value, depth = 0) {
    if (value === null) return null;
    if (value instanceof Date) return { $type: 'date' };
    if (value?._bsontype) return { $type: value._bsontype };
    if (Array.isArray(value)) return depth < 3 ? value.slice(0, 1).map((item) => redact(item, depth + 1)) : [];
    if (typeof value === 'object') {
        const fields = depth < 3
            ? Object.entries(value).filter(([key]) => depth !== 0 || key !== '_id')
                .map(([key, field]) => [key, redact(field, depth + 1)])
            : [];
        return { $fields: fields };
    }
    return { $type: typeof value };
}

function restore(shape) {
    if (shape === null) return null;
    if (Array.isArray(shape)) return shape.map(restore);
    if (shape.$fields) return Object.fromEntries(shape.$fields.map(([key, value]) => [key, restore(value)]));
    switch (shape.$type) {
        case 'date': return new Date(0);
        case 'number': return 0;
        case 'string': return '';
        case 'boolean': return false;
        case 'undefined': return undefined;
        default: return { _bsontype: shape.$type };
    }
}

function memoryDb(databaseName, documents) {
    return {
        databaseName,
        listCollections: () => ({ toArray: async () => collectionScopes[databaseName].map((name) => ({ name })) }),
        collection: (name) => ({
            estimatedDocumentCount: async () => documents[name].length,
            aggregate: ([{ $sample }]) => ({ toArray: async () => documents[name].slice(0, $sample.size) }),
        }),
    };
}

async function profile(database, documents, sampleSize) {
    return profileSchema(memoryDb(database, documents), { sampleSize, forceRefresh: true });
}

function fieldSignature(schema) {
    return schema.collections.map(({ name, fields }) => ({
        name,
        fields: fields.map(({ name, type, sample, isArrayItem, parentArray }) => ({
            name, type, numericSample: typeof sample === 'number', isArrayItem, parentArray,
        })),
    }));
}

function maskCustomerDictionary(documents) {
    const aliases = new Map();
    for (const document of documents) {
        const dictionary = document.$fields.find(([name]) => name === 'tier_and_details')?.[1]?.$fields ?? [];
        for (const entry of dictionary) {
            const key = entry[0];
            if (!aliases.has(key)) aliases.set(key, `entry_${aliases.size + 1}`);
            entry[0] = aliases.get(key);
        }
    }
}

async function capture() {
    const { MongoClient, BSON } = require('../../../server/node_modules/mongodb');
    const uri = process.env.ATLAS_SCHEMA_SAMPLING_URI;
    assert.ok(uri, 'ATLAS_SCHEMA_SAMPLING_URI is required to capture a pool');
    const client = new MongoClient(uri, { appName: 'AtlasMind Phase 12 read-only capture', serverSelectionTimeoutMS: 10000 });
    const databases = {};
    try {
        for (const [database, collections] of Object.entries(collectionScopes)) {
            const documents = {};
            for (const name of collections) {
                const raw = await client.db(database).collection(name)
                    .aggregate([{ $sample: { size: poolSize } }], { maxTimeMS: 30000 }).toArray();
                assert.equal(raw.length, poolSize, `${database}.${name} pool size`);
                assert.equal(new Set(raw.map(({ _id }) => BSON.EJSON.stringify(_id))).size, poolSize);
                documents[name] = raw;
            }
            const shapes = Object.fromEntries(Object.entries(documents)
                .map(([name, rows]) => [name, rows.map((row) => redact(row))]));
            const restored = Object.fromEntries(Object.entries(shapes)
                .map(([name, rows]) => [name, rows.map(restore)]));
            // Compare each source document with its redacted representation.
            // This also checks type differences that a full-pool union could hide.
            for (let index = 0; index < poolSize; index++) {
                const oneRow = (pools) => Object.fromEntries(collections.map((name) => [name, [pools[name][index]]]));
                assert.deepEqual(fieldSignature(await profile(database, oneRow(restored), 1)),
                    fieldSignature(await profile(database, oneRow(documents), 1)), `${database} row ${index}`);
            }
            if (database === 'sample_analytics') maskCustomerDictionary(shapes.customers);
            databases[database] = shapes;
        }
    } finally {
        await client.close();
    }
    const snapshot = {
        source: 'Current authorized MongoDB sample collections. Captured as a separate extension.',
        capturedAt: new Date().toISOString(),
        poolSize,
        databases,
    };
    fs.writeFileSync(snapshotPath, `${JSON.stringify(snapshot)}\n`, { flag: 'wx' });
}

function seededOrder(documents, salt) {
    return documents.map((document, index) => ({ document, key: digest(`${salt}:${index}`) }))
        .sort((a, b) => a.key < b.key ? -1 : Number(a.key > b.key))
        .map(({ document }) => document);
}

const fieldPaths = ({ collections }) => new Set(collections.flatMap(({ name, fields }) =>
    fields.map((field) => JSON.stringify([name, field.name.replace(/^tier_and_details\.entry_\d+(?=\.|$)/, 'tier_and_details.*')]))));

async function analyze() {
    assert.ok(!process.env.EVAL_SCHEMA_SNAPSHOT, 'The sweep requires profiling the sampled documents');
    const snapshotBytes = fs.readFileSync(snapshotPath);
    const labels = fs.readFileSync(labelsPath);
    const snapshot = JSON.parse(snapshotBytes);
    const queries = labels.toString('utf8').trim().split(/\r?\n/).map(JSON.parse);
    const scored = queries.filter(({ category }) => category !== 'OOS_UNSCORED');
    assert.equal(new Set(queries.map(({ id }) => id)).size, 330);
    assert.equal(queries.length, 330);
    assert.equal(scored.length, 318);
    assert.equal(scored.filter(({ humanAmbiguous, scopeCapable }) => humanAmbiguous && scopeCapable).length, 69);
    const pools = {};
    const reference = {};
    for (const [database, collections] of Object.entries(collectionScopes)) {
        pools[database] = Object.fromEntries(collections.map((name) => {
            const shapes = snapshot.databases[database][name];
            assert.equal(shapes.length, poolSize);
            return [name, shapes.map(restore)];
        }));
        reference[database] = fieldPaths(await profile(database, pools[database], poolSize));
    }
    const totalPaths = Object.values(reference).reduce((total, paths) => total + paths.size, 0);
    const settings = [];
    for (const seed of seeds) {
        const ordered = Object.fromEntries(Object.entries(pools).map(([database, collections]) => [
            database, Object.fromEntries(Object.entries(collections).map(([name, documents]) =>
                [name, seededOrder(documents, `${seed}:${database}:${name}`)])),
        ]));
        for (const sampleSize of sampleSizes) {
            const schemas = {};
            const start = performance.now();
            for (const [database, documents] of Object.entries(ordered)) {
                schemas[database] = await profile(database, documents, sampleSize);
            }
            const profilingMs = performance.now() - start;
            const coverageByDatabase = Object.fromEntries(Object.entries(schemas).map(([database, schema]) => {
                const paths = fieldPaths(schema);
                assert.ok([...paths].every((field) => reference[database].has(field)));
                return [database, { observed: paths.size, pool: reference[database].size }];
            }));
            const counts = { TP: 0, FP: 0, TN: 0, FN: 0 };
            const startGate = performance.now();
            for (const { text, dataset, scope, humanAmbiguous, scopeCapable, category } of queries) {
                const collections = schemas[dataset].collections.filter(({ name }) => scope.includes(name));
                assert.equal(collections.length, scope.length);
                const { result, diagnostics } = analyzeAmbiguity(text, { collections }, { useDefaultSettings: true });
                assert.equal(diagnostics.proximityThreshold, 3);
                if (category === 'OOS_UNSCORED') continue;
                const positive = humanAmbiguous && scopeCapable;
                const ask = result?.needsClarification;
                counts[positive ? (ask ? 'TP' : 'FN') : (ask ? 'FP' : 'TN')]++;
            }
            const gateMsPerQuery = (performance.now() - startGate) / queries.length;
            const { TP, FP, TN, FN } = counts;
            settings.push({
                seed, sampleSize, coverageByDatabase, confusionMatrix: counts,
                fieldCoverage: Object.values(coverageByDatabase).reduce((sum, row) => sum + row.observed, 0) / totalPaths,
                recall: TP / (TP + FN),
                precision: TP + FP ? TP / (TP + FP) : null,
                f1: 2 * TP / (2 * TP + FP + FN),
                unnecessaryClarificationRate: FP / (FP + TN),
                profilingMs, gateMsPerQuery,
            });
        }
    }
    const metrics = ['fieldCoverage', 'recall', 'precision', 'f1', 'unnecessaryClarificationRate', 'profilingMs', 'gateMsPerQuery'];
    const summary = Object.fromEntries(sampleSizes.map((sampleSize) => [
        sampleSize, Object.fromEntries(metrics.map((metric) => {
            const values = settings.filter((row) => row.sampleSize === sampleSize)
                .map((row) => row[metric]).filter(Number.isFinite);
            return [metric, values.length ? {
                mean: values.reduce((sum, value) => sum + value, 0) / values.length,
                min: Math.min(...values), max: Math.max(...values),
            } : null];
        })),
    ]));
    const implementation = ['eval2/camera_ready/verification/schemaSampling.js',
        'server/src/services/schemaProfiler.js', 'server/src/services/ambiguityGate.js']
        .map((filename) => [filename, digest(fs.readFileSync(path.join(root, filename), 'utf8').replace(/\r\n/g, '\n'))]);
    return { snapshotSha256: digest(snapshotBytes), labelsSha256: digest(labels), implementation: Object.fromEntries(implementation),
        poolSize, seeds, referenceSampleSize: 5,
        proximityThreshold: 3, replayedQueries: queries.length, scoredQueries: scored.length, summary, settings };
}

async function main() {
    delete process.env.EVAL_SCHEMA_SNAPSHOT;
    if (process.argv.includes('--capture')) await capture();
    process.stdout.write(`${JSON.stringify(await analyze(), null, 4)}\n`);
}

main().catch((error) => {
    // Driver messages and stacks can include connection details.
    console.error(error instanceof assert.AssertionError ? error.message : error.name);
    process.exitCode = 1;
});
