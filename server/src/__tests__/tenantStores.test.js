'use strict';

/**
 * Tenant stores fail closed: a missing connectionId never widens a query to
 * all tenants, and every filter carries the caller's connectionId.
 */

const { ObjectId } = require('mongodb');

jest.mock('../db/connection', () => ({ getDb: jest.fn() }));
jest.mock('../services/userDbPool', () => ({ getUserDb: jest.fn() }));

const { getDb } = require('../db/connection');
const queryHistoryStore = require('../stores/queryHistoryStore');
const dashboardStore = require('../stores/dashboardStore');
const { TenantRequiredError } = require('../stores/tenant');

function fakeCollection() {
    const cursor = {
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        project: jest.fn().mockReturnThis(),
        toArray: jest.fn().mockResolvedValue([]),
    };
    return {
        cursor,
        find: jest.fn().mockReturnValue(cursor),
        findOne: jest.fn().mockResolvedValue(null),
        insertOne: jest.fn().mockResolvedValue({ insertedId: new ObjectId() }),
        updateOne: jest.fn().mockResolvedValue({ matchedCount: 0 }),
        deleteOne: jest.fn().mockResolvedValue({ deletedCount: 0 }),
        findOneAndUpdate: jest.fn().mockResolvedValue(null),
    };
}

let coll;
beforeEach(() => {
    coll = fakeCollection();
    getDb.mockReturnValue({ collection: jest.fn().mockReturnValue(coll) });
});

describe.each([undefined, null, ''])('connectionId = %p', (missing) => {
    test.each([
        ['history listRecent', () => queryHistoryStore.listRecent(missing)],
        ['history search', () => queryHistoryStore.search(missing, 'orders')],
        ['history getSnapshot', () => queryHistoryStore.getSnapshot(missing, new ObjectId().toString())],
        ['history rename', () => queryHistoryStore.rename(missing, new ObjectId().toString(), 'n')],
        ['history remove', () => queryHistoryStore.remove(missing, new ObjectId().toString())],
        ['dashboard list', () => dashboardStore.list(missing)],
        ['dashboard pin', () => dashboardStore.pin(missing, { query: 'q', pipeline: [{ $match: {} }], collection: 'c' })],
        ['dashboard remove', () => dashboardStore.remove(missing, new ObjectId().toString())],
        ['dashboard refresh', () => dashboardStore.refresh(missing, new ObjectId().toString())],
        ['dashboard share', () => dashboardStore.share(missing, new ObjectId().toString())],
        ['dashboard unshare', () => dashboardStore.unshare(missing, new ObjectId().toString())],
    ])('%s throws TenantRequiredError and touches nothing', async (_label, call) => {
        await expect(call()).rejects.toBeInstanceOf(TenantRequiredError);
        expect(coll.find).not.toHaveBeenCalled();
        expect(coll.findOne).not.toHaveBeenCalled();
        expect(coll.findOneAndUpdate).not.toHaveBeenCalled();
        expect(coll.updateOne).not.toHaveBeenCalled();
        expect(coll.deleteOne).not.toHaveBeenCalled();
        expect(coll.insertOne).not.toHaveBeenCalled();
    });

    test('history record drops the entry instead of storing it untenanted', async () => {
        await expect(queryHistoryStore.record({ connectionId: missing, naturalLanguage: 'q' })).resolves.toBe(false);
        expect(coll.insertOne).not.toHaveBeenCalled();
    });
});

describe('queries are filtered by the caller', () => {
    test('history saves use a storage deadline and report a failed insert', async () => {
        const entry = { connectionId: 'tenant-a', naturalLanguage: 'q' };
        coll.insertOne.mockRejectedValueOnce(new Error('timed out'));

        await expect(queryHistoryStore.record(entry)).resolves.toBe(false);
        expect(coll.insertOne).toHaveBeenCalledWith(expect.objectContaining(entry), { timeoutMS: 2000 });
    });

    test('a history edit can create an entry within the same tenant', async () => {
        const entry = { connectionId: 'tenant-a', naturalLanguage: 'q', isEdit: true };
        coll.findOneAndUpdate.mockResolvedValueOnce({ _id: new ObjectId() });

        await expect(queryHistoryStore.record(entry)).resolves.toBe(true);
        expect(coll.findOneAndUpdate).toHaveBeenCalledWith(
            { connectionId: 'tenant-a', naturalLanguage: 'q' },
            { $set: expect.objectContaining(entry), $setOnInsert: { timestamp: expect.any(Date) } },
            expect.objectContaining({ upsert: true, timeoutMS: 2000 })
        );
    });

    test('history list, rename and remove filter on connectionId', async () => {
        const id = new ObjectId();
        await queryHistoryStore.listRecent('tenant-a');
        await queryHistoryStore.rename('tenant-a', id.toString(), 'new name');
        await queryHistoryStore.remove('tenant-a', id.toString());

        expect(coll.find).toHaveBeenCalledWith({ connectionId: 'tenant-a' });
        expect(coll.updateOne.mock.calls[0][0]).toEqual({ _id: id, connectionId: 'tenant-a' });
        expect(coll.deleteOne.mock.calls[0][0]).toEqual({ _id: id, connectionId: 'tenant-a' });
    });

    test('an invalid history id is "not found", not a 500', async () => {
        await expect(queryHistoryStore.rename('tenant-a', 'not-an-id', 'x')).resolves.toBe(false);
        await expect(queryHistoryStore.remove('tenant-a', 'not-an-id')).resolves.toBe(false);
    });

    test('history list shapes rows and marks the newest active', async () => {
        const now = Date.parse('2026-11-06T12:00:00Z');
        coll.cursor.toArray.mockResolvedValue([
            { _id: new ObjectId(), naturalLanguage: 'a', timestamp: new Date(now - 5 * 60000) },
            { _id: new ObjectId(), naturalLanguage: 'b', timestamp: new Date(now - 26 * 3600000) },
        ]);
        const items = await queryHistoryStore.listRecent('tenant-a', { now });
        expect(items.map((i) => [i.query, i.time, i.active])).toEqual([
            ['a', '5 min ago', true],
            ['b', 'Yesterday', false],
        ]);
        expect(coll.cursor.project).toHaveBeenCalledWith({
            _id: 1, naturalLanguage: 1, name: 1, timestamp: 1, collection: 1, resultCount: 1, chartType: 1, pinned: 1,
        });
        expect(items[0]).not.toHaveProperty('pipeline');
        expect(items[0]).not.toHaveProperty('results');
    });

    test('history search matches a literal term against questions and titles before limiting results', async () => {
        const id = new ObjectId();
        coll.cursor.toArray.mockResolvedValueOnce([
            { _id: id, naturalLanguage: 'Orders (Q4)', name: 'Year-end report', pinned: true },
        ]);

        const rows = await queryHistoryStore.search('tenant-a', '(Q4)');

        const literal = { $regex: '\\(Q4\\)', $options: 'i' };
        expect(coll.find).toHaveBeenCalledWith({
            connectionId: 'tenant-a',
            $or: [{ naturalLanguage: literal }, { name: literal }],
        }, { timeoutMS: 2000 });
        expect(coll.cursor.sort).toHaveBeenCalledWith({ timestamp: -1, _id: -1 });
        expect(coll.cursor.limit).toHaveBeenCalledWith(50);
        expect(rows).toEqual([expect.objectContaining({ id: id.toString(), query: 'Year-end report', pinned: true, active: false })]);
        expect(rows[0]).not.toHaveProperty('results');
    });

    test('history snapshot is tenant-filtered and retains the original result count', async () => {
        const id = new ObjectId();
        coll.findOne.mockResolvedValueOnce({
            _id: id, naturalLanguage: 'Renamed order report', pinned: true, resultCount: 345,
            results: Array.from({ length: 100 }, (_, index) => ({ index })),
            generatedPipeline: [{ $match: {} }],
        });
        const item = await queryHistoryStore.getSnapshot('tenant-a', id.toString());
        expect(coll.findOne).toHaveBeenCalledWith({ _id: id, connectionId: 'tenant-a' }, {
            projection: expect.objectContaining({ results: 1, generatedPipeline: 1 }),
        });
        expect(item).toMatchObject({
            query: 'Renamed order report', pinned: true, resultCount: 345,
            snapshotTruncated: true, pipeline: [{ $match: {} }],
        });
        expect(item.results).toHaveLength(100);
        await expect(queryHistoryStore.getSnapshot('tenant-b', id.toString())).resolves.toBeNull();
        await expect(queryHistoryStore.getSnapshot('tenant-a', 'bad-id')).resolves.toBeNull();
        expect(coll.findOne).toHaveBeenCalledTimes(2);
    });

    test('older history with no count replays the saved rows', async () => {
        const id = new ObjectId();
        coll.findOne.mockResolvedValueOnce({ _id: id, results: [{ total: 1 }] });
        await expect(queryHistoryStore.getSnapshot('tenant-a', id.toString())).resolves.toMatchObject({
            resultCount: 1, snapshotTruncated: false, results: [{ total: 1 }],
        });
    });

    test('dashboard refresh only loads a pin owned by the caller', async () => {
        const id = new ObjectId();
        await expect(dashboardStore.refresh('tenant-a', id.toString())).resolves.toBeNull();
        expect(coll.findOne).toHaveBeenCalledWith({ _id: id, connectionId: 'tenant-a' });
    });

    test('shared view looks up by share token and projects only display fields', async () => {
        const token = 'a'.repeat(32);
        await dashboardStore.getShared(token);
        const [filter, options] = coll.findOne.mock.calls[0];
        expect(filter).toEqual({ shareToken: token });
        expect(options.projection).toEqual({
            _id: 0,
            name: { $ifNull: ['$name', '$query'] },
            results: 1,
            chartType: 1,
        });
    });

    test.each([
        ['an ObjectId string', new ObjectId().toString()],
        ['a short token', 'abc'],
        ['a token with bad characters', `${'a'.repeat(31)}$`],
        ['a non-string', { $ne: null }],
        ['undefined', undefined],
    ])('shared view rejects %s without a DB call', async (_label, token) => {
        await expect(dashboardStore.getShared(token)).resolves.toBeNull();
        expect(coll.findOne).not.toHaveBeenCalled();
    });

    test("share is tenant-filtered and returns null for another tenant's pin", async () => {
        const id = new ObjectId();
        await expect(dashboardStore.share('tenant-a', id.toString())).resolves.toBeNull();
        expect(coll.findOneAndUpdate.mock.calls[0][0]).toEqual({ _id: id, connectionId: 'tenant-a' });
    });

    test("unshare is tenant-filtered and returns false for another tenant's pin", async () => {
        const id = new ObjectId();
        await expect(dashboardStore.unshare('tenant-a', id.toString())).resolves.toBe(false);
        expect(coll.updateOne).toHaveBeenCalledWith(
            { _id: id, connectionId: 'tenant-a' },
            { $unset: { shareToken: '' } }
        );
    });

    test('unshare with an invalid id is "not found" without a DB call', async () => {
        await expect(dashboardStore.unshare('tenant-a', 'not-an-id')).resolves.toBe(false);
        expect(coll.updateOne).not.toHaveBeenCalled();
    });

    test('concurrent shares reuse a token and revocation invalidates it', async () => {
        // Small stateful fake: one pin document, honouring the filters the store sends.
        const id = new ObjectId();
        const doc = { _id: id, connectionId: 'tenant-a', name: 'pin' };
        const matches = (filter) => Object.entries(filter).every(([k, v]) =>
            (v instanceof ObjectId ? v.equals(doc[k]) : doc[k] === v));
        coll.findOne.mockImplementation(async (filter) => (matches(filter) ? { ...doc } : null));
        coll.findOneAndUpdate.mockImplementation(async (filter, update) => {
            if (!matches(filter)) return null;
            const [existing, candidate] = update[0].$set.shareToken.$ifNull;
            expect(existing).toBe('$shareToken');
            doc.shareToken ??= candidate;
            return { shareToken: doc.shareToken };
        });
        coll.updateOne.mockImplementation(async (filter, update) => {
            if (!matches(filter)) return { matchedCount: 0 };
            Object.assign(doc, update.$set || {});
            Object.keys(update.$unset || {}).forEach((k) => delete doc[k]);
            return { matchedCount: 1 };
        });

        const [{ shareToken }, second] = await Promise.all([
            dashboardStore.share('tenant-a', id.toString()),
            dashboardStore.share('tenant-a', id.toString()),
        ]);
        expect(shareToken).toMatch(dashboardStore.SHARE_TOKEN_PATTERN);
        expect(second).toEqual({ shareToken });
        expect(coll.findOneAndUpdate.mock.calls[0][2]).toEqual({
            projection: { shareToken: 1, _id: 0 },
            returnDocument: 'after',
        });
        await expect(dashboardStore.getShared(shareToken)).resolves.toMatchObject({ name: 'pin' });

        await expect(dashboardStore.unshare('tenant-b', id.toString())).resolves.toBe(false);
        await expect(dashboardStore.getShared(shareToken)).resolves.toMatchObject({ name: 'pin' });

        await expect(dashboardStore.unshare('tenant-a', id.toString())).resolves.toBe(true);
        await expect(dashboardStore.getShared(shareToken)).resolves.toBeNull();
        const reshared = await dashboardStore.share('tenant-a', id.toString());
        expect(reshared.shareToken).not.toBe(shareToken);
    });

    test('list exposes a shared flag but never the share token', async () => {
        coll.cursor.toArray.mockResolvedValue([
            { _id: new ObjectId(), connectionId: 'tenant-a', shareToken: 'c'.repeat(32) },
            { _id: new ObjectId(), connectionId: 'tenant-a' },
        ]);
        const pins = await dashboardStore.list('tenant-a');
        expect(pins.map((p) => p.shared)).toEqual([true, false]);
        expect(pins.every((p) => !('shareToken' in p))).toBe(true);
    });

    test('share with an invalid id is "not found" without a DB call', async () => {
        await expect(dashboardStore.share('tenant-a', 'not-an-id')).resolves.toBeNull();
        expect(coll.findOneAndUpdate).not.toHaveBeenCalled();
    });
});
