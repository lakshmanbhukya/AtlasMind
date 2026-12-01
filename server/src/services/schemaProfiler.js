// @ts-check
const { isUserCollection } = require('../db/systemCollections');
const log = require('../utils/logger').logger.child({ module: 'schemaProfiler' });

// Skip collections whose name contains 'embed' (evaluation default; cannot be overridden by options)
const EMBED_SKIP_RE = /embed/i;

// Calls without a connectionId never share catalog or probe state.
const schemaCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CONCURRENT_PROBES = 8;

function canProfile(name) {
    return isUserCollection(name) && !EMBED_SKIP_RE.test(name);
}

// ── Metric Candidate ────────────────────────────────────────────────────────
// Tests the *last segment* of a dot-path (e.g. "customer.id" → test "id").
// id-like: id, _id, *Id, *_id, *ID (patterns: id, _id, *Id, *_id, *ID)
// year-like: year, *Year, *_year
const ID_LIKE_LAST_SEG_RE   = /^_?id$|Id$|_id$|ID$/;
const YEAR_LIKE_LAST_SEG_RE = /^year$|Year$|_year$/;

/**
 * Returns true when the field name is a plausible numeric metric.
 * Tests the last dot-path segment to handle nested paths like "customer.id".
 * Excludes id-like and year-like field names.
 * @param {string} fieldName
 * @returns {boolean}
 */
function isMetricCandidate(fieldName) {
    if (typeof fieldName !== 'string') return false;
    const seg = fieldName.includes('.')
        ? fieldName.split('.').pop()
        : fieldName;
    if (ID_LIKE_LAST_SEG_RE.test(seg))   return false;
    if (YEAR_LIKE_LAST_SEG_RE.test(seg)) return false;
    return true;
}

/**
 * Infer the JavaScript type of a BSON value.
 * @param {*} value
 * @returns {string}
 */
function inferType(value) {
    if (value === null || value === undefined) return 'null';
    if (value instanceof Date) return 'date';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object' && value._bsontype === 'ObjectId') return 'objectId';
    if (typeof value === 'object' && value._bsontype === 'Decimal128') return 'decimal';
    if (typeof value === 'object' && value._bsontype === 'Int32')  return 'number';
    if (typeof value === 'object' && value._bsontype === 'Long')   return 'number';
    if (typeof value === 'object' && value._bsontype === 'Double') return 'number';
    return typeof value;
}

/**
 * Flatten a plain sub-document into dot-path keys (max depth 3 segments, e.g. "a.b.c").
 * Skips arrays, Date objects, and BSON typed objects.
 *
 * @param {string} parentKey - e.g. "a"
 * @param {*} subDoc - nested object value
 * @param {Map<string,Record<string, any>>} fieldMap
 * @param {number} subLevel - nesting level relative to parent (1 for "a.b", 2 for "a.b.c")
 */
function flattenSubDoc(parentKey, subDoc, fieldMap, subLevel) {
    // subLevel 1 yields 2-segment keys ("a.b")
    // subLevel 2 yields 3-segment keys ("a.b.c")
    // subLevel 3 would yield 4-segment keys ("a.b.c.d") and is halted
    if (subLevel > 2) return;
    if (!subDoc || typeof subDoc !== 'object') return;
    if (Array.isArray(subDoc) || subDoc instanceof Date) return;
    if (subDoc._bsontype) return;

    for (const [k, v] of Object.entries(subDoc)) {
        const dotKey = `${parentKey}.${k}`;
        const type = inferType(v);
        if (!fieldMap.has(dotKey)) {
            fieldMap.set(dotKey, {
                name: dotKey,
                type,
                sample: v instanceof Date
                    ? v.toISOString()
                    : (typeof v === 'object' ? JSON.stringify(v).slice(0, 50) : v),
            });
        }
        if (type === 'object') {
            flattenSubDoc(dotKey, v, fieldMap, subLevel + 1);
        }
    }
}

/**
 * Recursively extract sub-fields from an array of objects.
 * Returns fields in dot-notation: "items[].price", "items[].name", etc.
 *
 * @param {string} parentKey - e.g. "items"
 * @param {Array} arrayValue  - the actual array from the sampled document
 * @param {Map<string,Record<string, any>>} fieldMap - the shared fieldMap to insert into
 */
function extractArraySubFields(parentKey, arrayValue, fieldMap) {
    if (!Array.isArray(arrayValue) || arrayValue.length === 0) return;
    const firstElem = arrayValue[0];
    if (!firstElem || typeof firstElem !== 'object' || Array.isArray(firstElem)) return;

    for (const [subKey, subValue] of Object.entries(firstElem)) {
        const compositeKey = `${parentKey}[].${subKey}`;
        if (!fieldMap.has(compositeKey)) {
            fieldMap.set(compositeKey, {
                name: compositeKey,
                type: inferType(subValue),
                sample: subValue instanceof Date
                    ? subValue.toISOString()
                    : (typeof subValue === 'object' ? JSON.stringify(subValue).slice(0, 50) : subValue),
                // Mark as a nested array field so the LLM knows to $unwind the parent first
                isArrayItem: true,
                parentArray: parentKey,
            });
        }
    }
}

/**
 * Profile a single collection: count docs, sample fields with types.
 * @param {import('mongodb').Db} db
 * @param {string} collectionName
 * @param {object} [options]
 * @param {number} [options.sampleSize=5]
 * @returns {Promise<Record<string, any>>}
 */
async function profileCollection(db, collectionName, { sampleSize = 5 } = {}) {
    const collection = db.collection(collectionName);

    // Get document count
    const documentCount = await collection.estimatedDocumentCount();

    // Sample documents to extract field names, types, and sample values
    const sampleDocs = await collection.aggregate([{ $sample: { size: sampleSize } }]).toArray();

    const fieldMap = new Map();

    for (const doc of sampleDocs) {
        for (const [key, value] of Object.entries(doc)) {
            if (key === '_id') continue; // Skip _id field

            if (!fieldMap.has(key)) {
                fieldMap.set(key, {
                    name: key,
                    type: inferType(value),
                    sample: value instanceof Date
                        ? value.toISOString()
                        : (typeof value === 'object' && !Array.isArray(value) && !value?._bsontype
                            ? JSON.stringify(value).slice(0, 50)
                            : value),
                });
            }

            // Flatten plain sub-documents (max depth 3)
            if (inferType(value) === 'object') {
                flattenSubDoc(key, value, fieldMap, 1);
            }

            // Recurse into arrays of objects to expose sub-fields to the LLM
            if (Array.isArray(value) && value.length > 0) {
                extractArraySubFields(key, value, fieldMap);
            }
        }
    }

    // Truncate long sample values for prompt efficiency
    const fields = Array.from(fieldMap.values()).map((field) => ({
        ...field,
        sample: typeof field.sample === 'string' && field.sample.length > 60
            ? field.sample.substring(0, 60) + '...'
            : field.sample,
    }));

    return {
        name: collectionName,
        documentCount,
        fields,
        sampleDocumentCount: sampleDocs.length,
    };
}

async function collectionCatalog(state, db, forceRefresh, wanted) {
    if (state.listing) return state.listing;
    if (!forceRefresh && state.catalog?.expiresAt > Date.now() &&
        (!wanted || [...wanted].every((name) => state.catalog.names.has(name)))) {
        return state.catalog.names;
    }

    state.listing = (async () => {
        const collections = await db.listCollections({}, { nameOnly: true }).toArray();
        const names = new Set(collections.map((collection) => collection.name).filter(canProfile));
        state.catalog = { names, expiresAt: Date.now() + CACHE_TTL_MS };
        for (const name of state.profiles.keys()) {
            if (!names.has(name)) state.profiles.delete(name);
        }
        return names;
    })();
    try {
        return await state.listing;
    } finally {
        state.listing = null;
    }
}

function getCollectionProfile(state, db, name, sampleSize, forceRefresh) {
    if (state.pending.has(name)) return state.pending.get(name);
    const cached = state.profiles.get(name);
    if (!forceRefresh && cached?.expiresAt > Date.now()) return cached.profile;

    const pending = new Promise((resolve) => {
        const probe = async () => {
            state.active += 1;
            try {
                const profile = await profileCollection(db, name, { sampleSize });
                state.profiledAt = new Date().toISOString();
                state.profiles.set(name, { profile, expiresAt: Date.now() + CACHE_TTL_MS });
                resolve(profile);
            } catch (error) {
                state.profiles.delete(name);
                log.warn({ err: error, collection: name }, 'Collection schema probe failed');
                resolve(null);
            } finally {
                state.pending.delete(name);
                state.active -= 1;
                state.queue.shift()?.();
            }
        };
        if (state.active < MAX_CONCURRENT_PROBES) probe();
        else state.queue.push(probe);
    });
    state.pending.set(name, pending);
    return pending;
}

async function buildProfile(state, db, wanted, sampleSize, forceRefresh) {
    const catalog = await collectionCatalog(state, db, forceRefresh, wanted);
    const names = wanted ? [...catalog].filter((name) => wanted.has(name)) : [...catalog];
    const profiles = await Promise.all(names.map((name) => getCollectionProfile(state, db, name, sampleSize, forceRefresh)));
    const unavailableCollections = names.filter((_name, index) => !profiles[index]);
    if (wanted) unavailableCollections.push(...[...wanted].filter((name) => !catalog.has(name)));
    return {
        database: db.databaseName,
        collections: profiles.filter(Boolean),
        unavailableCollections,
        profiledAt: state.profiledAt,
    };
}

/**
 * Profile the requested user-facing collections. Overlapping calls share probes
 * and successful profiles are cached for 5 minutes per tenant.
 * Prefer services/tenantSchema.getSchema(connectionId) from routes.
 * @param {import('mongodb').Db} db
 * @param {object} [options]
 * @param {string} [options.connectionId] Tenant identity; required for caching
 * @param {boolean} [options.forceRefresh=false] Bypass the cache
 * @param {number} [options.sampleSize=5] Number of sample documents per collection
 * @param {string[]} [options.collections] Limit profiling to these collections
 * @param {Record<string, any>} [options.snapshot] `{ [databaseName]: schema }` returned instead of live profiling
 *        (supplied by an ExperimentConfig; see services/experiment.js)
 * @returns {Promise<Record<string, any>>}
 */
async function profileSchema(db, options = {}) {
    if (!db || typeof db.listCollections !== 'function') {
        throw new TypeError('profileSchema requires a database handle');
    }
    const { connectionId, forceRefresh, snapshot } = options;
    const sampleSize = options.sampleSize || 5;
    const wanted = Array.isArray(options.collections) ? new Set(options.collections.filter(canProfile)) : null;
    const dbName = db.databaseName;

    if (snapshot) {
        const snap = snapshot[dbName];
        if (!snap) throw new Error(`no schema snapshot for ${dbName}`);
        if (!Array.isArray(options.collections)) return snap;
        const scope = new Set(options.collections);
        return {
            ...snap,
            collections: snap.collections.filter((c) => scope.has(c.name)),
            unavailableCollections: (snap.unavailableCollections || []).filter((name) => scope.has(name)),
        };
    }

    const cacheKey = connectionId ? JSON.stringify([connectionId, dbName, sampleSize]) : null;
    let state = cacheKey && schemaCache.get(cacheKey);
    if (!state) {
        state = {
            database: dbName, catalog: null, listing: null, profiles: new Map(),
            pending: new Map(), requests: new Map(), queue: [], active: 0, profiledAt: new Date().toISOString(),
        };
        if (cacheKey) schemaCache.set(cacheKey, state);
    }

    const requestKey = JSON.stringify([Boolean(forceRefresh), wanted && [...wanted].sort()]);
    if (state.requests.has(requestKey)) return state.requests.get(requestKey);
    const request = buildProfile(state, db, wanted, sampleSize, forceRefresh);
    state.requests.set(requestKey, request);
    try {
        return await request;
    } finally {
        state.requests.delete(requestKey);
    }
}

/**
 * Infer probable foreign-key style relationships between collections in scope.
 * Looks for fields ending in Id, _id, etc., matching another collection's name.
 *
 * @param {Array<Record<string, any>>} collections - Array of profiled collection objects
 * @returns {string[]} List of relationship hints (e.g. "orders.customerId -> customers._id")
 */
function inferRelationships(collections) {
    if (!Array.isArray(collections) || collections.length <= 1) {
        return [];
    }

    const hints = [];
    // Map collection base names (e.g. "customers" -> "customer", "products" -> "product")
    const colMap = new Map();
    for (const col of collections) {
        if (!col || !col.name) continue;
        const nameLower = col.name.toLowerCase();
        // exact name
        colMap.set(nameLower, col.name);
        // singular without trailing 's'
        if (nameLower.endsWith('s')) {
            colMap.set(nameLower.slice(0, -1), col.name);
        }
        // singular without trailing 'es' (e.g. boxes -> box)
        if (nameLower.endsWith('es')) {
            colMap.set(nameLower.slice(0, -2), col.name);
        }
    }

    for (const sourceCol of collections) {
        if (!sourceCol || !sourceCol.fields) continue;
        for (const field of sourceCol.fields) {
            const fieldName = field.name;
            const fieldLower = fieldName.toLowerCase();

            // Match patterns like customerId, customer_id, product_id, productId
            let stem = null;
            if (fieldLower.endsWith('_id') && fieldLower.length > 3) {
                stem = fieldLower.slice(0, -3);
            } else if (fieldLower.endsWith('id') && fieldLower.length > 2 && fieldLower !== '_id') {
                stem = fieldLower.slice(0, -2);
            }

            if (stem && colMap.has(stem)) {
                const targetColName = colMap.get(stem);
                if (targetColName !== sourceCol.name) {
                    hints.push(`${sourceCol.name}.${fieldName} -> ${targetColName}._id`);
                }
            }
        }
    }

    return hints;
}

/**
 * Format an already-profiled schema object into the minified text format used for LLM context.
 * @param {Record<string, any>} schema - Result of profileSchema()
 * @returns {string}
 */
function formatMinifiedSchema(schema) {
    if (!schema) return '';
    const lines = [`Database: ${schema.database || ''}`];

    for (const col of schema.collections || []) {
        lines.push(`\nCollection: ${col.name} (${col.documentCount || 0} docs)`);
        lines.push('Fields:');

        const topLevel = (col.fields || []).filter((f) => !f.isArrayItem);
        const nested   = (col.fields || []).filter((f) => f.isArrayItem);

        for (const field of topLevel) {
            const sampleStr = typeof field.sample === 'object'
                ? JSON.stringify(field.sample)
                : String(field.sample ?? '');
            lines.push(`  - ${field.name} (${field.type}) e.g. ${sampleStr}`);
        }

        if (nested.length > 0) {
            lines.push('  Array sub-fields (use $unwind on parent array before grouping):');
            for (const field of nested) {
                const sampleStr = typeof field.sample === 'object'
                    ? JSON.stringify(field.sample)
                    : String(field.sample ?? '');
                lines.push(`    - ${field.name} (${field.type}) e.g. ${sampleStr}`);
            }
        }
    }

    const hints = inferRelationships(schema.collections || []);
    if (hints.length > 0) {
        lines.push('\nLikely relationships (inferred hints, not facts):');
        for (const hint of hints) {
            lines.push(`- ${hint}`);
        }
    }

    return lines.join('\n');
}

/**
 * Format an already-profiled schema object into a stripped text format
 * containing collection names and field names only (no types, samples, or hints).
 * Used for schema-context ablations (ExperimentConfig.disableSchemaContext).
 * @param {Record<string, any>} schema - Result of profileSchema()
 * @returns {string}
 */
function formatFieldNamesOnly(schema) {
    if (!schema) return '';
    const lines = [`Database: ${schema.database || ''}`];

    for (const col of schema.collections || []) {
        lines.push(`\nCollection: ${col.name}`);
        const fieldNames = (col.fields || []).map((f) => f.name).join(', ');
        lines.push(`Fields: ${fieldNames}`);
    }

    return lines.join('\n');
}

/**
 * Minify the database schema into a compact, LLM-friendly string format.
 * Caches results per database for 5 minutes.
 *
 * @param {import('mongodb').Db} db
 * @param {Record<string, any>} [options]
 * @returns {Promise<string>}
 */
async function getMinifiedSchema(db, options = {}) {
    const schema = await profileSchema(db, options);
    return formatMinifiedSchema(schema);
}

/**
 * Invalidate the schema cache (e.g., after seeding).
 * @param {string} [dbName] - If undefined, clears all.
 */
function invalidateSchemaCache(dbName) {
    if (dbName) {
        for (const [key, state] of schemaCache) {
            if (state.database === dbName) {
                schemaCache.delete(key);
            }
        }
    } else {
        schemaCache.clear();
    }
}

module.exports = {
    profileSchema,
    formatMinifiedSchema,
    formatFieldNamesOnly,
    getMinifiedSchema,
    invalidateSchemaCache,
    inferRelationships,
    isMetricCandidate,
};
