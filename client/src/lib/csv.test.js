import { expect, test } from 'vitest';
import { arrayToCsv } from './csv';

test('exports all fields in first-seen order and quotes headers and cells', () => {
  const rows = [
    { 'Region, name': 'East\rCoast', amount: -10 },
    { 'Region, name': '"West"', note: 'normal text', amount: null },
    { amount: 0, note: '=1+1' },
  ];

  expect(arrayToCsv(rows)).toBe(
    '"Region, name",amount,note\r\n"East\rCoast",-10,\r\n"""West""",,normal text\r\n,0,\'=1+1'
  );
});
