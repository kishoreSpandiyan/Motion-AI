import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clapperboard,
  Download,
  FolderKanban,
  HelpCircle,
  Home,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { APP_PHASE, ROUTES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { BrandLogo } from './BrandLogo';
import { SidebarNav, type NavLinkItem } from './Navigation';
import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';

const SIDEBAR_STORAGE_KEY = 'motioncraft-sidebar-collapsed';

const NAV_ITEMS: NavLinkItem[] = [
  { label: 'Overview', to: ROUTES.dashboard, icon: LayoutDashboard },
  { label: 'Motion Studio', to: ROUTES.studio, icon: Clapperboard },
  { label: 'My Projects', to: ROUTES.projects, icon: FolderKanban },
  { label: 'Exports', to: ROUTES.exports, icon: Download },
  { label: 'Settings', to: ROUTES.settings, icon: Settings },
  { label: 'Help', to: ROUTES.help, icon: HelpCircle },
];

const ROUTE_TITLES: Record<string, string> = {
  [ROUTES.dashboard]: 'Overview',
  [ROUTES.studio]: 'Motion Studio',
  [ROUTES.projects]: 'My Projects',
  [ROUTES.exports]: 'Exports',
  [ROUTES.settings]: 'Settings',
  [ROUTES.help]: 'Help',
};

function readInitialCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialCollapsed);
  const location = useLocation();

  const currentPageTitle = ROUTE_TITLES[location.pathname] ?? 'Workspace';

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border',
          collapsed ? 'justify-center px-2' : 'justify-between px-5',
        )}
      >
        <BrandLogo to={ROUTES.landing} compact={collapsed} />
        {isMobile ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      <SidebarNav
        items={NAV_ITEMS}
        collapsed={collapsed}
        className={cn('flex-1', collapsed ? 'p-2' : 'p-3')}
      />

      <div className={cn('border-t border-border', collapsed ? 'p-2' : 'p-4')}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent"
                tabIndex={0}
                aria-label="Local-first privacy active"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">
              Local-First Privacy · Videos stay on your device
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="rounded-xl border border-border-accent bg-surface p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Local-First Privacy</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Videos stay on your device. Pose estimation runs locally in your browser.
            </p>
            <p className="mt-2.5 text-[11px] font-medium text-muted-foreground">{APP_PHASE}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-[var(--shadow-md)]"
      >
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border bg-white transition-[width] duration-200 ease-out lg:fixed lg:inset-y-0 lg:flex lg:flex-col',
          sidebarCollapsed ? 'w-[72px]' : 'w-64',
        )}
        aria-label="Sidebar"
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-40 bg-zinc-950/35 lg:hidden"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border bg-white shadow-[var(--shadow-lg)] lg:hidden"
              aria-label="Mobile navigation"
            >
              {renderSidebarContent(false, true)}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-[padding-left] duration-200 ease-out',
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64',
        )}
      >
        {/* Persistent Crisp Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-white px-4 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile menu toggle */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>

            {/* Desktop collapse toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="hidden lg:inline-flex"
                  onClick={() => setSidebarCollapsed((prev) => !prev)}
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-pressed={sidebarCollapsed}
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              </TooltipContent>
            </Tooltip>

            <span className="hidden h-5 w-px bg-border lg:block" aria-hidden="true" />

            <span className="truncate text-sm font-semibold text-foreground sm:text-[15px]">
              {currentPageTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button asChild variant="ghost" size="icon" aria-label="Back to landing page">
                  <Link to={ROUTES.landing}>
                    <Home className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Home</TooltipContent>
            </Tooltip>

            <Button asChild size="sm">
              <Link to={ROUTES.studio}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">New Project</span>
                <span className="sm:hidden">New</span>
              </Link>
            </Button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 focus:outline-none sm:px-6 lg:px-10 lg:py-10"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
