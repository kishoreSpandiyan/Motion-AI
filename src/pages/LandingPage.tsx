import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Box,
  Download,
  Menu,
  Play,
  ScanLine,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { APP_NAME, CHARACTERS, ROUTES } from '@/lib/constants';
import type { CharacterId } from '@/types';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/layout';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '@/components/ui';
import { FaqAccordion } from '@/components/landing/FaqAccordion';
import { RigIllustration } from '@/components/landing/RigIllustration';

const HeroHumanoidCanvas = lazy(() => import('@/components/landing/HeroHumanoidCanvas'));

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
];

const FEATURES = [
  {
    icon: ScanLine,
    title: 'AI Motion Capture',
    description:
      'Extract 33 body landmarks and metric 3D world coordinates from MP4 or WebM videos using pretrained MediaPipe Pose Landmarker—directly in your browser.',
  },
  {
    icon: Box,
    title: '3D Character Animation',
    description:
      'Drive interactive Three.js rigs from real tracked pose sequences with smooth playback and laptop-friendly rendering.',
  },
  {
    icon: Users,
    title: 'Multiple Character Styles',
    description:
      'Preview and switch between a diagnostic 3D Skeleton, the geometric Unit-M Robot, and the skinned CC0 Shibu Cartoon character.',
  },
  {
    icon: Download,
    title: 'Motion Export',
    description:
      'Export versioned JSON motion data with joint rotations and reload-verified animated GLB clips for Robot and Cartoon rigs.',
  },
];

const STEPS = [
  {
    number: '01',
    icon: Upload,
    title: 'Upload',
    description: 'Select a local MP4 or WebM video showing a human subject.',
  },
  {
    number: '02',
    icon: ScanLine,
    title: 'Detect',
    description: 'Track 33 body landmarks per frame privately in your browser.',
  },
  {
    number: '03',
    icon: Box,
    title: 'Animate',
    description: 'Smooth motion and retarget onto skeleton, robot, or cartoon rigs.',
  },
  {
    number: '04',
    icon: Download,
    title: 'Export',
    description: 'Download structured JSON sequences or verified GLB clips.',
  },
];

export function LandingPage() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeRig, setActiveRig] = useState<CharacterId>('robot');
  const selectedRigMeta = CHARACTERS.find((c) => c.id === activeRig) ?? CHARACTERS[1]!;

  return (
    <div id="home" className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo to={ROUTES.landing} />

          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-sm transition-colors hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to={ROUTES.studio}>
                Launch Studio
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        <AnimatePresence>
          {mobileNavOpen ? (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              aria-label="Mobile navigation"
              className="overflow-hidden border-t border-border bg-white md:hidden"
            >
              <div className="space-y-1 px-4 py-3">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="pt-2">
                  <Button asChild className="w-full">
                    <Link to={ROUTES.studio} onClick={() => setMobileNavOpen(false)}>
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

      <main>
        {/* Hero Section */}
        <section className="border-b border-border bg-background">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6 lg:col-span-6"
            >
              <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[56px]">
                Bring human motion to life.
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                Transform real-world human movements into stunning 3D character animations with AI.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link to={ROUTES.studio}>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Start Creating
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <a href="#how-it-works">How It Works</a>
                </Button>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Browser-side MediaPipe pose tracking · Videos stay on your device · No account
                required
              </p>
            </motion.div>

            {/* Original Interactive 3D Humanoid Visual */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <div className="relative overflow-hidden rounded-2xl border border-border-accent bg-surface shadow-[var(--shadow-sm)]">
                <div className="h-[340px] w-full sm:h-[420px]">
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full items-center justify-center p-8">
                        <Skeleton className="h-64 w-48 rounded-2xl bg-white/80" />
                      </div>
                    }
                  >
                    <HeroHumanoidCanvas />
                  </Suspense>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-accent bg-white px-4 py-2.5 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Procedural 3D humanoid preview
                  </span>
                  <span>Drag to rotate · Original rig asset</span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Features</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Everything needed for browser-based motion capture
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Engineered for privacy, clarity, and smooth performance on everyday laptops.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, description }, index) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.24, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card interactive className="h-full bg-white">
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-y border-border bg-surface/55"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                How It Works
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Upload → Detect → Animate → Export
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                A transparent four-stage workflow running directly in your browser.
              </p>
            </div>

            <div className="relative mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ number, icon: Icon, title, description }, idx) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.24, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="relative flex flex-col rounded-2xl border border-border bg-white p-6 shadow-[var(--shadow-xs)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                      {number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-foreground">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Demonstration Section (Honest, Accurately Labeled) */}
        <section id="demo" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Demonstration
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              From real human video to target 3D character rigs
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Real MediaPipe pose detection output alongside our interactive procedural character
              rigs.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Real Verified Human Motion Capture */}
            <Card className="overflow-hidden lg:col-span-7">
              <div className="border-b border-border bg-surface/40 px-6 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Verified Human Pose Detection Output
                  </h3>
                  <span className="text-xs font-medium text-primary">Live browser capture</span>
                </div>
              </div>
              <div className="bg-zinc-950">
                <img
                  src="/images/demo-pose-capture.png"
                  alt="Real MediaPipe Pose Landmarker overlay detected on a person performing a burpee exercise"
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />
              </div>
              <CardContent className="pt-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Source clip: <span className="font-medium text-foreground">File:Burpee.webm</span>{' '}
                  (Wikimedia Commons, 480×270 @ 15 FPS). Measured with pinned{' '}
                  <span className="font-medium text-foreground">pose_landmarker_lite/float16/1</span>{' '}
                  (CPU XNNPACK delegate): 183 / 183 frames detected, 33 2D &amp; 3D world landmarks
                  per frame.
                </p>
              </CardContent>
            </Card>

            {/* Target Procedural Rig Concepts */}
            <Card className="flex flex-col justify-between lg:col-span-5">
              <div>
                <div className="border-b border-border bg-surface/40 px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Target 3D Rig Styles
                    </h3>
                    <span className="text-xs font-medium text-muted-foreground">
                      Concept preview
                    </span>
                  </div>
                </div>

                <CardContent className="space-y-5 pt-6">
                  <div className="flex items-center justify-center rounded-xl border border-border-accent bg-surface/60 p-4">
                    <RigIllustration characterId={activeRig} />
                  </div>

                  <div className="flex flex-wrap gap-2" role="group" aria-label="Select character rig style">
                    {CHARACTERS.map((character) => {
                      const isActive = character.id === activeRig;
                      return (
                        <button
                          key={character.id}
                          type="button"
                          onClick={() => setActiveRig(character.id)}
                          aria-pressed={isActive}
                          className={cn(
                            'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-white text-muted-foreground hover:border-border-accent hover:text-foreground',
                          )}
                        >
                          {character.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">{selectedRigMeta.name}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {selectedRigMeta.description}
                    </p>
                  </div>
                </CardContent>
              </div>
            </Card>
          </div>
        </section>

        {/* FAQs */}
        <section id="faq" className="border-t border-border bg-surface/40">
          <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">FAQ</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Common questions
              </h2>
            </div>
            <div className="mt-10">
              <FaqAccordion />
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-border-accent bg-surface px-6 py-14 text-center shadow-[var(--shadow-xs)] sm:px-12">
            <h2 className="mx-auto max-w-xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Start capturing real movement in your browser.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Upload an MP4 or WebM clip and inspect real 33-point human pose tracking locally—no
              sign-up or cloud video upload needed.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link to={ROUTES.studio}>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Start Creating
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="bg-white">
                <Link to={ROUTES.dashboard}>Open Dashboard</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-foreground">{APP_NAME}</span>
            <span>·</span>
            <span>Local-first browser AI motion capture</span>
          </div>
          <nav className="flex flex-wrap items-center gap-5" aria-label="Footer navigation">
            <a href="#home" className="hover:text-foreground">
              Home
            </a>
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground">
              How It Works
            </a>
            <Link to={ROUTES.studio} className="hover:text-foreground">
              Launch Studio
            </Link>
            <Link to={ROUTES.dashboard} className="hover:text-foreground">
              Dashboard
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
