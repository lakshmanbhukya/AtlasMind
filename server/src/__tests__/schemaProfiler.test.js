'use strict';

const { isMetricCandidate, profileSchema, invalidateSchemaCache, formatFieldNamesOnly } = require('../services/schemaProfiler');

describe('A1: schemaProfiler', () => {
    describe('collection probe limits and partial results', () => {
        const names = Array.from({ length: 24 }, (_, index) => `orders_${index}`);
        let db;
        let peak;
        let failing;

        beforeEach(() => {
            invalidateSchemaCache();
            let active = 0;
            peak = 0;
            failing = new Set();
            db = {
                databaseName: 'probe-test',
                listCollections: jest.fn(() => ({ toArray: async () => names.map((name) => ({ name })) })),
                collection: jest.fn((name) => ({
                    estimatedDocumentCount: async () => 1,
                    aggregate: () => ({ toArray: async () => {
                        active += 1;
                        peak = Math.max(peak, active);
                        await new Promise(setImmediate);
                        active -= 1;
                        if (failing.has(name)) throw new Error('collection unavailable');
                        return [{ amount: 1 }];
                    } }),
                })),
            };
        });

        test('overlapping requests share probes and stay within eight active collections', async () => {
            const options = { connectionId: 'tenant-a' };
            const [full, scoped, concurrent] = await Promise.all([
                profileSchema(db, options),
                profileSchema(db, { ...options, collections: names.slice(0, 3) }),
                profileSchema(db, options),
            ]);
            expect(db.listCollections).toHaveBeenCalledTimes(1);
            expect(db.collection).toHaveBeenCalledTimes(names.length);
            expect(peak).toBe(8);
            expect(full.collections).toHaveLength(names.length);
            expect(scoped.collections.map((collection) => collection.name)).toEqual(names.slice(0, 3));
            expect(concurrent).toEqual(full);
            await profileSchema(db, options);
            expect(db.collection).toHaveBeenCalledTimes(names.length);
        });

        test('a cold scope probes only selected collections and retries a failed collection', async () => {
            const [available, unavailable] = names;
            failing.add(unavailable);
            const options = { connectionId: 'tenant-a', collections: [available, unavailable] };
            const partial = await profileSchema(db, options);
            expect(db.collection.mock.calls).toEqual([[available], [unavailable]]);
            expect(partial.collections.map((collection) => collection.name)).toEqual([available]);
            expect(partial.unavailableCollections).toEqual([unavailable]);
            failing.clear();
            const recovered = await profileSchema(db, options);
            expect(db.collection.mock.calls).toEqual([[available], [unavailable], [unavailable]]);
            expect(recovered.unavailableCollections).toEqual([]);
        });
    });

    // ── isMetricCandidate ────────────────────────────────────────────────────
    describe('isMetricCandidate', () => {
        test('accepts plain metric names', () => {
            expect(isMetricCandidate('revenue')).toBe(true);
            expect(isMetricCandidate('sales_amount')).toBe(true);
            expect(isMetricCandidate('price')).toBe(true);
            expect(isMetricCandidate('total')).toBe(true);
        });

        test('rejects id-like names (plain)', () => {
            expect(isMetricCandidate('id')).toBe(false);
            expect(isMetricCandidate('_id')).toBe(false);
            expect(isMetricCandidate('customerId')).toBe(false);
            expect(isMetricCandidate('customer_id')).toBe(false);
            expect(isMetricCandidate('customerID')).toBe(false);
            expect(isMetricCandidate('orderId')).toBe(false);
        });

        test('rejects id-like on last dot-path segment (customer.id, order.customerId)', () => {
            expect(isMetricCandidate('customer.id')).toBe(false);
            expect(isMetricCandidate('order.customerId')).toBe(false);
            expect(isMetricCandidate('nested.deep.userId')).toBe(false);
        });

        test('rejects year-like names (plain)', () => {
            expect(isMetricCandidate('year')).toBe(false);
            expect(isMetricCandidate('fiscalYear')).toBe(false);
            expect(isMetricCandidate('fiscal_year')).toBe(false);
        });

        test('rejects year-like on last dot-path segment (released.year)', () => {
            expect(isMetricCandidate('released.year')).toBe(false);
            expect(isMetricCandidate('stats.fiscalYear')).toBe(false);
        });

        test('accepts dot-path metrics when last segment is fine', () => {
            expect(isMetricCandidate('order.total')).toBe(true);
            expect(isMetricCandidate('product.price')).toBe(true);
        });

        test('rejects non-string input', () => {
            expect(isMetricCandidate(null)).toBe(false);
            expect(isMetricCandidate(123)).toBe(false);
        });
    });

    // ── profileSchema — embed skip ──────────────────────────────────────────
    describe('profileSchema — embed-collection skip', () => {
        afterEach(() => invalidateSchemaCache());

        test('skips collections whose name contains "embed"', async () => {
            // Mock DB
            const mockDb = {
                databaseName: 'test_embed_db',
                listCollections: () => ({
                    toArray: async () => [
                        { name: 'orders' },
                        { name: 'product_embeds' },
                        { name: 'embeddings' },
                        { name: 'customers' },
                    ],
                }),
                collection: () => ({
                    estimatedDocumentCount: async () => 10,
                    aggregate: () => ({ toArray: async () => [] }),
                }),
            };

            const schema = await profileSchema(mockDb, { forceRefresh: true });
            const collectionNames = schema.collections.map((c) => c.name);
            expect(collectionNames).toContain('orders');
            expect(collectionNames).toContain('customers');
            expect(collectionNames).not.toContain('product_embeds');
            expect(collectionNames).not.toContain('embeddings');
        });
    });

    // ── profileSchema — sampleSize cache key ────────────────────────────────
    describe('profileSchema — sampleSize cache isolation', () => {
        afterEach(() => invalidateSchemaCache());

        test('different sampleSize values use separate cache keys', async () => {
            let capturedSizes = [];
            const mockDb = {
                databaseName: 'test_size_db',
                listCollections: () => ({ toArray: async () => [{ name: 'orders' }] }),
                collection: () => ({
                    estimatedDocumentCount: async () => 5,
                    aggregate: (pipeline = []) => ({
                        toArray: async () => {
                            if (pipeline[0] && pipeline[0].$sample) {
                                capturedSizes.push(pipeline[0].$sample.size);
                            }
                            return [];
                        },
                    }),
                }),
            };

            await profileSchema(mockDb, { forceRefresh: true, sampleSize: 5 });
            await profileSchema(mockDb, { forceRefresh: false, sampleSize: 10 }); // different key → fresh fetch

            expect(capturedSizes).toContain(5);
            expect(capturedSizes).toContain(10);
        });
    });

    // ── flattenSubDoc — via profileSchema ───────────────────────────────────
    describe('profileSchema — sub-document flattening', () => {
        afterEach(() => invalidateSchemaCache());

        test('flattens plain nested objects into dot-path fields', async () => {
            const mockDoc = {
                _id: 'oid1',
                revenue: 100,
                address: { city: 'Boston', zip: 2101 },
            };
            const mockDb = {
                databaseName: 'test_flatten_db',
                listCollections: () => ({ toArray: async () => [{ name: 'stores' }] }),
                collection: () => ({
                    estimatedDocumentCount: async () => 1,
                    aggregate: () => ({ toArray: async () => [mockDoc] }),
                }),
            };

            const schema = await profileSchema(mockDb, { forceRefresh: true });
            const fields = schema.collections[0].fields.map((f) => f.name);
            expect(fields).toContain('revenue');
            expect(fields).toContain('address.city');
            expect(fields).toContain('address.zip');
        });

        test('does not flatten beyond depth 3', async () => {
            const mockDoc = {
                _id: 'oid2',
                a: { b: { c: { d: { tooDeep: 99 } } } },
            };
            const mockDb = {
                databaseName: 'test_depth_db',
                listCollections: () => ({ toArray: async () => [{ name: 'items' }] }),
                collection: () => ({
                    estimatedDocumentCount: async () => 1,
                    aggregate: () => ({ toArray: async () => [mockDoc] }),
                }),
            };

            const schema = await profileSchema(mockDb, { forceRefresh: true });
            const fields = schema.collections[0].fields.map((f) => f.name);
            expect(fields).toContain('a.b');
            expect(fields).toContain('a.b.c');
            expect(fields).not.toContain('a.b.c.d');
            expect(fields).not.toContain('a.b.c.d.tooDeep');
        });

        test('does not flatten arrays or Date objects inside sub-docs', async () => {
            const mockDoc = {
                _id: 'oid3',
                meta: { tags: ['a', 'b'], createdAt: new Date() },
            };
            const mockDb = {
                databaseName: 'test_array_date_db',
                listCollections: () => ({ toArray: async () => [{ name: 'posts' }] }),
                collection: () => ({
                    estimatedDocumentCount: async () => 1,
                    aggregate: () => ({ toArray: async () => [mockDoc] }),
                }),
            };

            const schema = await profileSchema(mockDb, { forceRefresh: true });
            const fields = schema.collections[0].fields.map((f) => f.name);
            expect(fields).not.toContain('meta.tags.0');
        });
    });

    // ── inferType — BSON numeric types ──────────────────────────────────────
    describe('BSON numeric type inference via profileSchema', () => {
        afterEach(() => invalidateSchemaCache());

        test('infers Int32, Long, Double as "number" and Decimal128 as "decimal"', async () => {
            const mockDoc = {
                _id: 'oid4',
                qty:   { _bsontype: 'Int32',  valueOf: () => 5,   toString: () => '5'   },
                large: { _bsontype: 'Long',   valueOf: () => 999, toString: () => '999' },
                rate:  { _bsontype: 'Double', valueOf: () => 1.5, toString: () => '1.5' },
                amt:   { _bsontype: 'Decimal128', valueOf: () => 10.5, toString: () => '10.5' },
            };
            const mockDb = {
                databaseName: 'test_bson_db',
                listCollections: () => ({ toArray: async () => [{ name: 'metrics' }] }),
                collection: () => ({
                    estimatedDocumentCount: async () => 1,
                    aggregate: () => ({ toArray: async () => [mockDoc] }),
                }),
            };

            const schema = await profileSchema(mockDb, { forceRefresh: true });
            const fieldMap = Object.fromEntries(schema.collections[0].fields.map((f) => [f.name, f]));
            expect(fieldMap.qty.type).toBe('number');
            expect(fieldMap.large.type).toBe('number');
            expect(fieldMap.rate.type).toBe('number');
            expect(fieldMap.amt.type).toBe('decimal');
        });

        test('handles null and undefined field values safely without throwing', async () => {
            const mockDoc = {
                _id: 'oid5',
                notes: null,
                missingVal: undefined,
            };
            const mockDb = {
                databaseName: 'test_null_db',
                listCollections: () => ({ toArray: async () => [{ name: 'items' }] }),
                collection: () => ({
                    estimatedDocumentCount: async () => 1,
                    aggregate: () => ({ toArray: async () => [mockDoc] }),
                }),
            };

            const schema = await profileSchema(mockDb, { forceRefresh: true });
            const fieldMap = Object.fromEntries(schema.collections[0].fields.map((f) => [f.name, f]));
            expect(fieldMap.notes.type).toBe('null');
        });
    });

    // ── formatFieldNamesOnly — ablation context format ───────────────────────
    describe('formatFieldNamesOnly', () => {
        test('formats collection and field names only without types, samples, or relationship hints', () => {
            const schema = {
                database: 'retail_db',
                collections: [
                    {
                        name: 'orders',
                        fields: [
                            { name: 'order_id', type: 'string', sample: 'ord-1' },
                            { name: 'amount', type: 'number', sample: 100 },
                        ],
                    },
                    {
                        name: 'customers',
                        fields: [
                            { name: 'customer_id', type: 'string', sample: 'cust-1' },
                            { name: 'name', type: 'string', sample: 'Alice' },
                        ],
                    },
                ],
            };

            const formatted = formatFieldNamesOnly(schema);
            expect(formatted).toContain('Database: retail_db');
            expect(formatted).toContain('Collection: orders');
            expect(formatted).toContain('Fields: order_id, amount');
            expect(formatted).toContain('Collection: customers');
            expect(formatted).toContain('Fields: customer_id, name');
            expect(formatted).not.toContain('sample:');
            expect(formatted).not.toContain('(number)');
            expect(formatted).not.toContain('Likely relationships');
        });

        test('returns empty string on null or undefined input', () => {
            expect(formatFieldNamesOnly(null)).toBe('');
            expect(formatFieldNamesOnly(undefined)).toBe('');
        });
    });

    // ── Schema snapshot option (ExperimentConfig.schemaSnapshot) ─────────────
    describe('profileSchema — snapshot option', () => {
        const snapshot = {
            snap_db: {
                database: 'snap_db',
                collections: [
                    { name: 'col1', fields: [{ name: 'f1', type: 'number' }] },
                    { name: 'col2', fields: [{ name: 'f2', type: 'string' }] },
                ],
            },
        };

        afterEach(() => {
            invalidateSchemaCache();
        });

        test('returns the snapshot for the database instead of profiling', async () => {
            const mockDb = { databaseName: 'snap_db', listCollections: () => ({ toArray: async () => [] }) };
            const schema = await profileSchema(mockDb, { snapshot });

            expect(schema.database).toBe('snap_db');
            expect(schema.collections.map((c) => c.name)).toEqual(['col1', 'col2']);
        });

        test('filters snapshot collections when collections are provided', async () => {
            const mockDb = { databaseName: 'snap_db', listCollections: () => ({ toArray: async () => [] }) };
            const schema = await profileSchema(mockDb, { snapshot, collections: ['col1'] });

            expect(schema.collections.map((c) => c.name)).toEqual(['col1']);
        });

        test('throws when the snapshot has no entry for the database', async () => {
            const mockDb = { databaseName: 'other_db', listCollections: () => ({ toArray: async () => [] }) };
            await expect(profileSchema(mockDb, { snapshot })).rejects.toThrow('no schema snapshot for other_db');
        });

        test('ignores EVAL_* environment variables entirely', async () => {
            process.env.EVAL_MODE = '1';
            process.env.EVAL_SCHEMA_SNAPSHOT = '/does/not/exist.json';
            try {
                const mockDb = {
                    databaseName: 'snap_db',
                    listCollections: () => ({ toArray: async () => [{ name: 'live_col' }] }),
                    collection: () => ({
                        estimatedDocumentCount: async () => 1,
                        aggregate: () => ({ toArray: async () => [{ live_field: 123 }] }),
                    }),
                };
                const schema = await profileSchema(mockDb);
                expect(schema.collections.map((c) => c.name)).toEqual(['live_col']);
            } finally {
                delete process.env.EVAL_MODE;
                delete process.env.EVAL_SCHEMA_SNAPSHOT;
            }
        });
    });
});

