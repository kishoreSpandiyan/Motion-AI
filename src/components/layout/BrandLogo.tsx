import { Link } from 'react-router-dom';
import { APP_NAME, ROUTES } from '@/lib/constants';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  to?: string;
  compact?: boolean;
  inverted?: boolean;
  className?: string;
}

export function BrandLogo({
  to = ROUTES.landing,
  compact = false,
  inverted = false,
  className,
}: BrandLogoProps) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className,
      )}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-xs">
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <circle cx="12" cy="5.5" r="2.2" fill="currentColor" />
          <path
            d="M12 8v6.2m0 0-4 5.3m4-5.3 4 5.3M6.5 11.2 12 12.6l5.5-1.4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact ? (
        <span
          className={cn(
            'text-[15px] font-semibold tracking-tight',
            inverted ? 'text-white' : 'text-foreground',
          )}
        >
          {APP_NAME}
        </span>
      ) : null}
    </Link>
  );
}
