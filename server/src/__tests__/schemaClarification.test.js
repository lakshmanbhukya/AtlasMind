const { simulateClarificationResponse } = require('../../../eval2/runners/clarificationSimulator');
const intentions = require('../../../eval2/benchmark/hidden_intentions.json');
const { sample_supplies: schema } = require('../../../eval2/schemas/schemas_snapshot.json');
const { validateClarifications } = require('../services/ambiguityGate');

test.each(['0086', '0088', '0089', '0094', '0096'])('supplies-%s uses a valid schema field', suffix => {
    const intended = intentions['supplies-' + suffix];
    for (const options of [[], [{ value: 'revenue', label: 'Revenue' }], [{ value: 'quantity' }]]) {
        const { response } = simulateClarificationResponse({ intended, question: { id: 'metric', options } });
        const result = validateClarifications([response], schema);
        expect(result.valid).toBe(true);
        expect(result.sanitized[0].value).toBe('items[].price');
    }
});

test('schema fields follow the hidden intent and respect the clarification budget', () => {
    const intended = intentions['supplies-0064'];
    const answer = simulateClarificationResponse({ intended, question: { id: 'metric' } });
    expect(answer.response.value).toBe('items[].quantity');
    expect(answer.clarificationText).toBe(intended.intendedInterpretation);
    expect(simulateClarificationResponse({ intended, turnIndex: 1 }).unresolved).toBe(true);
});
