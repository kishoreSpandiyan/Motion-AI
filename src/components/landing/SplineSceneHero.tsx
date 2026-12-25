import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, ShieldCheck } from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import { Button, Skeleton, SplineScene, Spotlight } from '@/components/ui';

const HeroHumanoidCanvas = lazy(() => import('@/components/landing/HeroHumanoidCanvas'));

const SPLINE_SCENE_URL = 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode';

export function SplineSceneHero() {
  return (
    <section className="relative flex min-h-screen w-full overflow-hidden border-b border-[#EDE9FE] bg-gradient-to-br from-[#FFFFFF] via-[#F5F3FF] to-[#EDE9FE] pt-16">
      {/* Soft lavender spotlight ambience unifying the entire home page */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(167,139,250,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(124,58,237,0.16),transparent_55%)]"
        aria-hidden="true"
      />

      <Spotlight
        className="-top-40 left-0 md:-top-24 md:left-48 lg:left-64"
        fill="#A78BFA"
      />

      <div className="relative z-10 flex w-full flex-col lg:flex-row">
        {/* Left creator-focused copy */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-1 flex-col justify-center space-y-6 px-6 py-14 sm:px-10 sm:py-16 lg:max-w-[50%] lg:py-20 lg:pl-[max(2rem,calc((100vw-76rem)/2+2rem))] lg:pr-10"
        >
          <span className="inline-flex w-fit items-center rounded-full border border-[#DDD6FE] bg-white/90 px-3.5 py-1 text-xs font-semibold text-primary shadow-[0_2px_10px_rgba(124,58,237,0.08)]">
            AI Video-to-3D Studio
          </span>

          <h1 className="text-4xl font-semibold leading-[1.06] tracking-tight text-[#18181B] sm:text-5xl lg:text-6xl xl:text-[64px]">
            Bring human motion{' '}
            <span className="bg-gradient-to-r from-[#7C3AED] to-[#A78BFA] bg-clip-text text-transparent">
              to life.
            </span>
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-[#52525B] sm:text-lg">
            Turn any video of someone moving into smooth, expressive 3D character animation in
            minutes—no suits, sensors, or experience needed.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-primary px-7 text-white shadow-[0_6px_20px_rgba(124,58,237,0.28)] hover:bg-primary-hover"
            >
              <Link to={ROUTES.studio}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Start Creating
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-full border-[#DDD6FE] bg-white/90 px-7 text-[#18181B] shadow-[var(--shadow-xs)] hover:border-primary/40 hover:bg-white hover:text-primary"
            >
              <a href="#how-it-works">How It Works</a>
            </Button>
          </div>

          <p className="inline-flex items-center gap-2 text-xs leading-relaxed text-[#52525B]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Your videos never leave your device—everything runs safely right in your browser.</span>
          </p>
        </motion.div>

        {/* Right edge-to-edge interactive 3D Spline robot scene with local fallback */}
        <div className="relative min-h-[340px] flex-1 sm:min-h-[420px] lg:min-h-[calc(100vh-4rem)]">
          <SplineScene
            scene={SPLINE_SCENE_URL}
            className="h-full w-full"
            fallback={
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center p-8">
                    <Skeleton className="h-64 w-48 rounded-2xl bg-white/80" />
                  </div>
                }
              >
                <HeroHumanoidCanvas />
              </Suspense>
            }
          />
        </div>
      </div>
    </section>
  );
}
