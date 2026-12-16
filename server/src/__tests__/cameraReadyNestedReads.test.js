'use strict';

const { validatePipeline } = require('../services/safetyGuard');

describe('Camera-ready nested read compatibility', () => {
    const totals = [
        { $match: { completed: true } },
        { $group: { _id: '$region', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
        { $limit: 5 },
    ];
    const history = { $unionWith: { coll: 'archive', pipeline: totals } };
    const byRegion = { $facet: { leaders: totals, count: [{ $count: 'orders' }] } };

    test.each([
        ['facet inside a union', { $unionWith: { coll: 'archive', pipeline: [byRegion] } }],
        ['facet inside a lookup', { $lookup: { from: 'orders', as: 'stats', pipeline: [byRegion] } }],
        ['union inside a lookup', { $lookup: { from: 'orders', as: 'history', pipeline: [history] } }],
    ])('preserves %s and the requested result limit', (_, stage) => {
        const pipeline = [structuredClone(stage), { $limit: 10 }];
        const result = validatePipeline(pipeline, {
            targetCollection: 'customers',
            allowedCollections: ['customers', 'orders', 'archive'],
        });
        expect(result.safe).toBe(true);
        expect(result.pipeline).toEqual([stage, { $limit: 10 }]);
    });
});
