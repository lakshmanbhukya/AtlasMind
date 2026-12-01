import { CircleAlert } from 'lucide-react';
import { cn } from '../../lib/utils';
import { focusRing } from '../ui/vg/primitives';

export default function LoadProblem({ message, onRetry, retryLabel, busy }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
      <p role="alert" className="flex items-center gap-2 text-vg-red">
        <CircleAlert size={15} className="shrink-0" aria-hidden="true" />
        {message}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={busy} className={cn('rounded text-vg-accent underline disabled:opacity-50', focusRing)}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
