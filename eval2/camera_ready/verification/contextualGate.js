'use strict';

const { extractNumericFields, queryAlreadyNamesSpecificField } = require('../../../server/src/services/ambiguityGate');

// Detection only. Freeze these rules before inspecting the two evaluation databases.
const grouping = /\b(count|number|how many|average|total|distribution|group|per|each|by)\b/;
const unspecifiedBins = /\b(age (groups?|brackets?|bands?)|points? in time|time (periods?|intervals?|buckets?))\b/;
const specifiedBins = /\b(\d+|hourly|daily|weekly|monthly|yearly|hour|day|week|month|year)\b/;
const prominence = /\b(leading|standout|stood out|key|led overall|strongest|outstanding|excelled|performed well|performed better|performed poorly|outperformed)\b/;
const selection = /\b(show|list|find|display|identify|which|who|what|give|rank|return|select|get)\b/;

function contextualReason(text, schema, diagnostics) {
    if (diagnostics.reason !== 'no_vague_term') return null;
    const lower = text.toLowerCase();
    if (grouping.test(lower) && unspecifiedBins.test(lower) && !specifiedBins.test(lower)) {
        return 'missing_interval';
    }
    if (selection.test(lower) && prominence.test(lower)
        && !queryAlreadyNamesSpecificField(lower, extractNumericFields(schema), true)) {
        return 'unspecified_ranking_metric';
    }
    return null;
}

module.exports = { contextualReason };
