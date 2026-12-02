import { flattenValue, formatNumber, resultColumns } from '../lib/turnFormat';
import { cn } from '../lib/utils';

function cellText(value) {
  if (value == null) return '—';
  if (typeof value === 'number') return formatNumber(value);
  return String(flattenValue(value));
}

export default function ResultTable({ results, className }) {
  const columns = resultColumns(results);
  return (
    <div className={cn('max-h-[360px] overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-vg-accent', className)} tabIndex={0} role="region" aria-label="Result rows">
      <table className="w-full text-[13px] border-collapse">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className={cn('sticky top-0 bg-vg-surface font-medium text-[12px] text-vg-text-3 px-4 h-9 border-b border-vg-line-soft whitespace-nowrap', typeof results[0]?.[column] === 'number' ? 'text-right' : 'text-left')}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {results.map((row, index) => (
            <tr key={index} className="border-b border-vg-line-soft last:border-0 hover:bg-vg-surface-2/60">
              {columns.map((column) => {
                const value = row && Object.hasOwn(row, column) ? row[column] : undefined;
                return (
                  <td key={column} className={cn('px-4 h-9 whitespace-nowrap', typeof value === 'number' ? 'font-code text-[12.5px] text-vg-text text-right' : 'text-vg-text-2')}>
                    {cellText(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
