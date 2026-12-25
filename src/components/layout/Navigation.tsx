import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export interface NavLinkItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

interface SidebarNavProps {
  items: NavLinkItem[];
  collapsed?: boolean;
  label?: string;
  className?: string;
}

export function SidebarNav({
  items,
  collapsed = false,
  label = 'Workspace navigation',
  className,
}: SidebarNavProps) {
  const { pathname } = useLocation();

  return (
    <nav className={cn('space-y-1', className)} aria-label={label}>
      {items.map(({ label: itemLabel, to, icon: Icon }) => {
        const isActive = pathname === to;
        const linkClass = cn(
          'flex items-center rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
          collapsed ? 'mx-auto h-10 w-10 justify-center' : 'gap-3 px-3 py-2.5',
          isActive
            ? 'bg-surface text-accent-foreground ring-1 ring-inset ring-border-accent'
            : 'text-muted-foreground hover:bg-surface/65 hover:text-foreground',
        );

        const linkElement = (
          <Link
            key={to}
            to={to}
            aria-current={isActive ? 'page' : undefined}
            aria-label={collapsed ? itemLabel : undefined}
            className={linkClass}
          >
            <Icon
              className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : 'text-zinc-500')}
              aria-hidden="true"
            />
            {!collapsed ? <span className="truncate">{itemLabel}</span> : null}
          </Link>
        );

        if (collapsed) {
          return (
            <Tooltip key={to}>
              <TooltipTrigger asChild>{linkElement}</TooltipTrigger>
              <TooltipContent side="right">{itemLabel}</TooltipContent>
            </Tooltip>
          );
        }

        return linkElement;
      })}
    </nav>
  );
}

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center gap-1.5 text-xs', className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5">
              {index > 0 ? (
                <ChevronRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              ) : null}
              {item.to && !isLast ? (
                <Link
                  to={item.to}
                  className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={cn(isLast ? 'font-medium text-foreground' : 'text-muted-foreground')}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
