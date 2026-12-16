'use strict';

const { version, examples } = require('./v1.json');

function selectExamples(dataset, collections) {
    return examples.filter((example) => example.dataset === dataset && collections.includes(example.collection)).slice(0, 3);
}

module.exports = { version, selectExamples };
