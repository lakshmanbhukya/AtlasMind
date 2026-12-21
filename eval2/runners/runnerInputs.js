'use strict';

const fs = require('fs');

function readJsonl(filename) {
    return fs.readFileSync(filename, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
}

function validateSingleApiKey(env = process.env) {
    const apiKey = env.GROQ_API_KEY;
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
        throw new Error('GROQ_API_KEY environment variable is missing.');
    }
    if (env.GROQ_API_KEYS) {
        throw new Error('Single API key required. Key rotation / multiple keys via GROQ_API_KEYS are strictly prohibited.');
    }
    if (apiKey.includes(',') || apiKey.includes(';') || apiKey.includes(' ')) {
        throw new Error('Single API key required. Comma-separated or multiple keys in GROQ_API_KEY are strictly prohibited.');
    }
    return apiKey.trim();
}

module.exports = { readJsonl, validateSingleApiKey };
