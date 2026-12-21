'use strict';

const SYSTEM_COLLECTIONS = new Set([
    'few_shot_examples',
    'query_history',
    'dashboards',
    'user_connections',
    'workspaces',
    'approval_tokens',
    'system.views',
]);

/**
 * Validate requested collection scope against the user's real DB collections.
 *
 * @param {import('mongodb').Db} userDb
 * @param {string[]|undefined|null} collections
 * @param {object} [options={}]
 * @param {boolean} [options.dropMissing=false]
 * @returns {Promise<{ valid: boolean, error?: { status: number, code: string, message: string }, effectiveScope: string[], allUserCollections: string[] }>}
 */
async function validateRequestedCollections(userDb, collections, options = {}) {
    const dbCollections = await userDb.listCollections().toArray();
    const allUserCollections = dbCollections
        .map((c) => c.name)
        .filter((name) => !SYSTEM_COLLECTIONS.has(name) && !name.startsWith('system.'));
    const userCollSet = new Set(allUserCollections);

    if (collections === undefined || collections === null) {
        return { valid: true, effectiveScope: allUserCollections, allUserCollections };
    }

    if (!Array.isArray(collections)) {
        return {
            valid: false,
            error: {
                status: 400,
                code: 'validation_error',
                message: '"collections" must be an array of collection names',
            },
            effectiveScope: allUserCollections,
            allUserCollections,
        };
    }

    if (collections.length === 0) {
        return { valid: true, effectiveScope: allUserCollections, allUserCollections };
    }

    const { dropMissing = false } = options;

    for (const name of collections) {
        if (typeof name !== 'string' || !name.trim()) {
            return {
                valid: false,
                error: {
                    status: 400,
                    code: 'validation_error',
                    message: 'Each collection in "collections" must be a non-empty string',
                },
                effectiveScope: allUserCollections,
                allUserCollections,
            };
        }
        if (!userCollSet.has(name) && !dropMissing) {
            return {
                valid: false,
                error: {
                    status: 400,
                    code: 'validation_error',
                    message: `Unknown collection: "${name}"`,
                },
                effectiveScope: allUserCollections,
                allUserCollections,
            };
        }
    }

    const filteredCollections = dropMissing
        ? collections.filter((c) => userCollSet.has(c))
        : collections;

    const effectiveScope = filteredCollections.length > 0
        ? Array.from(new Set(filteredCollections))
        : allUserCollections;

    return { valid: true, effectiveScope, allUserCollections };
}

module.exports = { validateRequestedCollections };
