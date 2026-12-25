import { cn } from '@/lib/utils';

export interface ProgressProps {
  /** Value between 0 and max. Omit for indeterminate loading bar. */
  value?: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  size?: 'sm' | 'md';
  tone?: 'primary' | 'success';
  className?: string;
}

export function Progress({
  value,
  max = 100,
  label,
  showValue = false,
  size = 'md',
  tone = 'primary',
  className,
}: ProgressProps) {
  const isIndeterminate = value === undefined;
  const clamped = isIndeterminate ? 0 : Math.max(0, Math.min(max, value));
  const percent = max > 0 ? Math.round((clamped / max) * 100) : 0;

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label || showValue ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="font-medium text-foreground">{label}</span> : <span />}
          {showValue && !isIndeterminate ? (
            <span className="tabular-nums text-muted-foreground">{percent}%</span>
          ) : null}
        </div>
      ) : null}

      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={isIndeterminate ? undefined : clamped}
        className={cn(
          'w-full overflow-hidden rounded-full bg-surface ring-1 ring-inset ring-border-accent/60',
          size === 'sm' ? 'h-1.5' : 'h-2',
        )}
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-200',
            tone === 'success' ? 'bg-success' : 'bg-primary',
            isIndeterminate && 'w-1/3 animate-progress-indeterminate',
          )}
          style={isIndeterminate ? undefined : { width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
