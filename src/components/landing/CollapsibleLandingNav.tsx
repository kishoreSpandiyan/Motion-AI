import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronDown, ChevronUp, Menu, X } from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/layout';
import { Button } from '@/components/ui';

export interface LandingNavLink {
  label: string;
  href: string;
}

interface CollapsibleLandingNavProps {
  links: LandingNavLink[];
}

export function CollapsibleLandingNav({ links }: CollapsibleLandingNavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [manuallyCollapsed, setManuallyCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>(links[0]?.href ?? '#home');

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 56);
      if (y <= 24) {
        setActiveHref('#home');
      } else {
        const sections = links
          .map((l) => ({
            href: l.href,
            el: document.querySelector(l.href),
          }))
          .filter((s): s is { href: string; el: Element } => Boolean(s.el));

        for (let i = sections.length - 1; i >= 0; i--) {
          const rect = sections[i]!.el.getBoundingClientRect();
          if (rect.top <= 160) {
            setActiveHref(sections[i]!.href);
            break;
          }
        }
      }
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [links]);

  const isCompact = scrolled;

  if (manuallyCollapsed) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
        <motion.button
          type="button"
          initial={{ opacity: 0, y: -12, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.92 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setManuallyCollapsed(false)}
          aria-label="Expand navigation bar"
          data-testid="expand-navbar-btn"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#DDD6FE] bg-white/90 px-3.5 py-2 text-xs font-medium text-[#18181B] shadow-[0_10px_30px_rgba(124,58,237,0.16)] backdrop-blur-xl transition-colors hover:border-primary/50 hover:bg-white"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary text-white">
            <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
              <circle cx="12" cy="5.5" r="2.2" fill="currentColor" />
              <path
                d="M12 8v6.2m0 0-4 5.3m4-5.3 4 5.3M6.5 11.2 12 12.6l5.5-1.4"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>Menu</span>
          <ChevronDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        </motion.button>
      </div>
    );
  }

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-out',
        isCompact ? 'px-4 pt-3 sm:px-6' : 'px-0 pt-0',
      )}
      data-testid="landing-navbar"
      data-compact={isCompact ? 'true' : 'false'}
    >
      <div
        className={cn(
          'mx-auto flex items-center justify-between gap-3 transition-all duration-300 ease-out',
          isCompact
            ? 'h-13 max-w-3xl rounded-full border border-[#DDD6FE] bg-white/88 px-3.5 shadow-[0_12px_36px_rgba(124,58,237,0.14),0_2px_8px_rgba(24,24,27,0.05)] backdrop-blur-xl sm:px-4'
            : 'h-16 w-full border-b border-[#EDE9FE] bg-white/78 px-4 backdrop-blur-md sm:px-8 lg:px-12',
        )}
      >
        <BrandLogo to={ROUTES.landing} compact={isCompact} />

        {/* Desktop Pill Nav */}
        <nav
          className="hidden items-center gap-1 rounded-full border border-[#DDD6FE] bg-[#F5F3FF]/90 p-1 md:flex"
          aria-label="Primary navigation"
        >
          {links.map((item) => {
            const isActive = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setActiveHref(item.href)}
                className={cn(
                  'relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  isActive ? 'text-white' : 'text-[#52525B] hover:text-[#18181B]',
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="landing-nav-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 z-0 rounded-full bg-primary shadow-[0_2px_10px_rgba(124,58,237,0.35)]"
                  />
                ) : null}
                <span className="relative z-10">{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <Button
            asChild
            size="sm"
            className={cn(
              'hidden rounded-full bg-primary text-white shadow-[0_4px_14px_rgba(124,58,237,0.28)] hover:bg-primary-hover sm:inline-flex',
              isCompact ? 'h-8 px-3.5 text-xs' : 'h-9 px-4 text-xs',
            )}
          >
            <Link to={ROUTES.studio}>
              Launch Studio
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>

          {/* Desktop manual collapse toggle */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setManuallyCollapsed(true);
            }}
            aria-label="Collapse navigation bar"
            title="Collapse navbar"
            data-testid="collapse-navbar-btn"
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-[#DDD6FE] bg-[#F5F3FF]/80 text-[#52525B] transition-colors hover:border-primary/50 hover:bg-[#EDE9FE] hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
          >
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Mobile Drawer Trigger */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full text-[#18181B] hover:bg-[#F5F3FF] hover:text-primary md:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Collapsible Drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <motion.nav
            initial={{ height: 0, opacity: 0, y: -6 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Mobile navigation"
            className={cn(
              'mx-auto mt-2 overflow-hidden rounded-2xl border border-[#DDD6FE] bg-white/95 shadow-[0_18px_40px_rgba(124,58,237,0.14)] backdrop-blur-xl md:hidden',
              isCompact ? 'max-w-3xl' : 'mx-4',
            )}
          >
            <div className="space-y-1 p-3">
              {links.map((item) => {
                const isActive = activeHref === item.href;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      setActiveHref(item.href);
                      setMobileOpen(false);
                    }}
                    className={cn(
                      'block rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-[#F5F3FF] text-primary ring-1 ring-[#DDD6FE]'
                        : 'text-[#52525B] hover:bg-[#F5F3FF]/70 hover:text-[#18181B]',
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}
              <div className="pt-2">
                <Button asChild className="w-full rounded-full bg-primary text-white hover:bg-primary-hover">
                  <Link to={ROUTES.studio} onClick={() => setMobileOpen(false)}>
                    Launch Studio
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
