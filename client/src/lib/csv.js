/**
 * CSV export helpers for query results (client-side, no server round trip).
 */
import { flattenValue, resultColumns } from './turnFormat';

function escapeCell(value) {
  const flat = flattenValue(value);
  let text = String(flat ?? '');
  if (typeof flat === 'string' && /^(?:\s*[=+\-@]|[\t\r\n])/.test(text)) {
    text = `'${text}`;
  }
  return /[,"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Convert query results to spreadsheet-safe CSV. */
export function arrayToCsv(results) {
  if (!results || results.length === 0) return '';
  const headers = resultColumns(results);
  const rows = results.map((row) => headers.map((key) => row && Object.hasOwn(row, key) ? escapeCell(row[key]) : '').join(','));
  return [headers.map(escapeCell).join(','), ...rows].join('\r\n');
}

/** Trigger a browser download of `results` as a CSV file. */
export function downloadCsv(results, filename = `atlasmind-export-${Date.now()}.csv`) {
  if (!results?.length) return;
  const blob = new Blob([arrayToCsv(results)], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
