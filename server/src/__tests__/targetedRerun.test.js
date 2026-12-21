'use strict';

const { EventEmitter } = require('node:events');
const https = require('node:https');
const { runTargetedRerun } = require('../../../eval2/runners/run_targeted_reeval');

describe('A5: Targeted Rerun & Estimation Guard', () => {
    test('without --confirm, safely returns estimates and does not invoke LLMs', async () => {
        const originalArgv = process.argv;
        const modelIds = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
        const request = jest.spyOn(https, 'request').mockImplementation((options, callback) => {
            const req = new EventEmitter();
            req.end = () => {
                const response = new EventEmitter();
                callback(response);
                response.emit('data', JSON.stringify({ data: modelIds.map(id => ({ id })) }));
                response.emit('end');
            };
            return req;
        });
        process.argv = ['node', 'run_targeted_reeval.js'];

        try {
            const res = await runTargetedRerun({ env: { GROQ_API_KEY: 'test-key' } });
            expect(res.confirmed).toBe(false);
            expect(res.totalPrimaryCalls).toBe(187);
            expect(res.totalPrimaryTokens).toBe(187 * 1900);
            expect(res.gpt20bLive).toBe(true);
            expect(res.qwenLive).toBe(true);
            expect(request).toHaveBeenCalledTimes(2);
            for (const [options] of request.mock.calls) {
                expect(options).toMatchObject({ hostname: 'api.groq.com', method: 'GET', path: '/openai/v1/models' });
            }
        } finally {
            process.argv = originalArgv;
            request.mockRestore();
        }
    }, 15000);
});
