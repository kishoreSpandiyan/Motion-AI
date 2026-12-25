import { WORKFLOW_STAGES } from '@/lib/constants';
import type { WorkflowStageId } from '@/types';
import { cn } from '@/lib/utils';

interface WorkflowStepperProps {
  activeStage?: WorkflowStageId;
  compact?: boolean;
  className?: string;
}

export function WorkflowStepper({ activeStage, compact = false, className }: WorkflowStepperProps) {
  return (
    <ol
      className={cn(
        compact
          ? 'flex flex-wrap items-center gap-2'
          : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4',
        className,
      )}
      aria-label="Motion capture workflow stages"
    >
      {WORKFLOW_STAGES.map((stage, index) => {
        const isActive = stage.id === activeStage;
        if (compact) {
          return (
            <li
              key={stage.id}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground',
              )}
            >
              <span className={cn('text-[11px] opacity-75', isActive && 'opacity-90')}>
                {index + 1}.
              </span>
              {stage.shortLabel}
            </li>
          );
        }

        return (
          <li
            key={stage.id}
            className={cn(
              'rounded-xl border p-4 transition-colors',
              isActive
                ? 'border-primary bg-surface'
                : 'border-border bg-background hover:border-border-accent hover:bg-surface/40',
            )}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-surface text-xs font-semibold text-primary ring-1 ring-border-accent">
                {index + 1}
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Step {index + 1}
              </span>
            </div>
            <h4 className="mt-3 text-sm font-semibold text-foreground">{stage.label}</h4>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {stage.description}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
