import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Box,
  Download,
  Play,
  Sparkles,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { APP_NAME, ROUTES } from '@/lib/constants';
import type { CharacterId } from '@/types';
import { cn } from '@/lib/utils';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { FaqAccordion } from '@/components/landing/FaqAccordion';
import { RigIllustration } from '@/components/landing/RigIllustration';
import { SplineSceneHero } from '@/components/landing/SplineSceneHero';
import { CollapsibleLandingNav } from '@/components/landing/CollapsibleLandingNav';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Instant Motion Capture',
    description:
      'Upload a normal video clip and watch the AI follow every step, jump, wave, and turn automatically—right in your browser.',
  },
  {
    icon: Box,
    title: 'Smooth 3D Character Animation',
    description:
      'Preview your captured movement from any angle with natural flow, soft studio lighting, and easy speed controls.',
  },
  {
    icon: Users,
    title: 'Multiple Character Styles',
    description:
      'Switch anytime between a Classic Skeleton, Friendly Robot, Shibu Cartoon, or Realistic Human without starting over.',
  },
  {
    icon: Download,
    title: 'Ready-to-Share Exports',
    description:
      'Download crisp HD videos to share anywhere, or save 3D animation files for your favorite creative tools.',
  },
];

const STEPS = [
  {
    number: '01',
    icon: Upload,
    title: 'Upload a Video',
    description: 'Pick any short video showing a person moving clearly.',
  },
  {
    number: '02',
    icon: Wand2,
    title: 'Capture Movement',
    description: 'Our AI reads natural body motion right on your device.',
  },
  {
    number: '03',
    icon: Box,
    title: 'Choose a Character',
    description: 'Preview the same motion on robot, cartoon, skeleton, or human styles.',
  },
  {
    number: '04',
    icon: Download,
    title: 'Export & Share',
    description: 'Download a polished video or 3D animation file in one click.',
  },
];

const FRIENDLY_CHARACTERS: Array<{
  id: CharacterId;
  name: string;
  tagline: string;
  description: string;
}> = [
  {
    id: 'skeleton',
    name: 'Classic Skeleton',
    tagline: 'Clean & clear',
    description:
      'A sleek full-body motion outline that makes every pose, bend, and step easy to see and refine.',
  },
  {
    id: 'robot',
    name: 'Friendly Robot',
    tagline: 'Playful & bold',
    description:
      'A charming modern robot companion—great for gaming clips, tutorials, and fun social videos.',
  },
  {
    id: 'cartoon',
    name: 'Shibu Cartoon',
    tagline: 'Expressive & stylized',
    description:
      'A colorful animated cartoon character crafted for storytelling, shorts, and creative projects.',
  },
  {
    id: 'realistic',
    name: 'Realistic Human',
    tagline: 'Natural & lifelike',
    description:
      'An athletic, lifelike human figure for previewing natural posture, dance, fitness, and everyday motion.',
  },
];

export function LandingPage() {
  const [activeCharacter, setActiveCharacter] = useState<CharacterId>('realistic');
  const selectedCharacter =
    FRIENDLY_CHARACTERS.find((c) => c.id === activeCharacter) ?? FRIENDLY_CHARACTERS[0]!;

  return (
    <div id="home" className="min-h-screen bg-[#FFFFFF] text-[#18181B]">
      <CollapsibleLandingNav links={NAV_LINKS} />

      <main>
        {/* Full-bleed Unified Lavender Hero with Interactive 3D Robot */}
        <SplineSceneHero />

        {/* Features Section */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-primary">
              Features
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
              Everything you need to animate real movement
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#52525B] sm:text-base">
              Designed for creators, educators, and storytellers—private, fast, and effortless on
              everyday laptops.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, description }, index) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.25, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card
                  interactive
                  className="h-full rounded-2xl border-[#EDE9FE] bg-white shadow-[0_2px_12px_rgba(124,58,237,0.05)] hover:border-[#DDD6FE] hover:shadow-[0_10px_28px_rgba(124,58,237,0.1)]"
                >
                  <CardHeader className="space-y-3 p-7">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] text-primary ring-1 ring-[#DDD6FE]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="text-lg text-[#18181B]">{title}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed text-[#52525B]">
                      {description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </motion.div>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-[#EDE9FE] bg-gradient-to-b from-[#FAF9FF] via-[#F5F3FF]/75 to-[#FFFFFF]"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-full border border-[#DDD6FE] bg-white px-3 py-1 text-xs font-semibold text-primary shadow-[var(--shadow-xs)]">
                How It Works
              </span>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
                Four simple steps from clip to character
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#52525B] sm:text-base">
                Go from a phone video to a ready-to-share 3D animation without complicated software.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ number, icon: Icon, title, description }, idx) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.25, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col rounded-2xl border border-[#EDE9FE] bg-white p-6 shadow-[0_2px_12px_rgba(124,58,237,0.05)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] text-primary ring-1 ring-[#DDD6FE]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                      {number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-[#18181B]">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#52525B]">{description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Character Showcase & Real Video Transformation */}
        <section id="demo" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-primary">
              Character Showcase
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
              Real Video → 3D Character Motion
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#52525B] sm:text-base">
              See how everyday movement comes alive across four distinct character styles.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Simple Real Video → Motion Visual */}
            <Card className="overflow-hidden rounded-2xl border-[#EDE9FE] bg-white shadow-[0_6px_24px_rgba(124,58,237,0.06)] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9FE] bg-gradient-to-r from-[#FAF9FF] to-[#F5F3FF] px-6 py-4">
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Real Video → 3D Character Motion
                </h3>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-primary ring-1 ring-[#DDD6FE]">
                  Captured in browser
                </span>
              </div>
              <div className="bg-[#18181B]">
                <img
                  src="/images/demo-pose-capture.png"
                  alt="Person moving in a real video with body motion accurately captured for 3D character animation"
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />
              </div>
              <CardContent className="p-6">
                <p className="text-sm leading-relaxed text-[#52525B]">
                  Every jump, stretch, and turn from your video is smoothly transferred to your
                  chosen 3D character—ready to inspect from 360 degrees or share in HD.
                </p>
              </CardContent>
            </Card>

            {/* Friendly Character Style Picker */}
            <Card className="flex flex-col justify-between overflow-hidden rounded-2xl border-[#EDE9FE] bg-white shadow-[0_6px_24px_rgba(124,58,237,0.06)] lg:col-span-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE9FE] bg-gradient-to-r from-[#FAF9FF] to-[#F5F3FF] px-6 py-4">
                  <h3 className="text-sm font-semibold text-[#18181B]">
                    Choose Your Character Style
                  </h3>
                  <span className="text-xs font-medium text-primary">
                    {selectedCharacter.tagline}
                  </span>
                </div>

                <CardContent className="space-y-5 p-6">
                  <div className="flex items-center justify-center rounded-2xl border border-[#DDD6FE] bg-gradient-to-b from-[#FFFFFF] to-[#F5F3FF] p-5 shadow-inner">
                    <RigIllustration characterId={activeCharacter} />
                  </div>

                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Choose character style"
                  >
                    {FRIENDLY_CHARACTERS.map((character) => {
                      const isActive = character.id === activeCharacter;
                      return (
                        <button
                          key={character.id}
                          type="button"
                          onClick={() => setActiveCharacter(character.id)}
                          aria-pressed={isActive}
                          className={cn(
                            'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'border-primary bg-primary text-white shadow-[0_4px_12px_rgba(124,58,237,0.28)]'
                              : 'border-[#DDD6FE] bg-white text-[#52525B] hover:border-primary/40 hover:bg-[#F5F3FF] hover:text-primary',
                          )}
                        >
                          {character.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-base font-semibold text-[#18181B]">
                      {selectedCharacter.name}
                    </p>
                    <p className="text-sm leading-relaxed text-[#52525B]">
                      {selectedCharacter.description}
                    </p>
                  </div>
                </CardContent>
              </div>
            </Card>
          </div>
        </section>

        {/* FAQ Section */}
        <section
          id="faq"
          className="border-t border-[#EDE9FE] bg-gradient-to-b from-[#FAF9FF] to-[#FFFFFF]"
        >
          <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
            <div className="text-center">
              <span className="inline-flex items-center rounded-full border border-[#DDD6FE] bg-white px-3 py-1 text-xs font-semibold text-primary shadow-[var(--shadow-xs)]">
                FAQ
              </span>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
                Questions, answered simply
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#52525B] sm:text-base">
                Everything you need to know before animating your first video.
              </p>
            </div>
            <div className="mt-10">
              <FaqAccordion />
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-[#DDD6FE] bg-gradient-to-br from-[#FFFFFF] via-[#F5F3FF] to-[#EDE9FE] px-6 py-16 text-center shadow-[0_12px_40px_rgba(124,58,237,0.1)] sm:px-12 sm:py-20">
            <div
              className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-[#A78BFA]/20 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative z-10">
              <span className="inline-flex items-center rounded-full border border-[#DDD6FE] bg-white/90 px-3.5 py-1 text-xs font-semibold text-primary shadow-[var(--shadow-xs)]">
                Free &amp; Private
              </span>
              <h2 className="mx-auto mt-5 max-w-xl text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
                Ready to bring your ideas into motion?
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#52525B] sm:text-base">
                Upload a video and create your first 3D animation in minutes. Your videos never
                leave your device—everything runs safely right in your browser.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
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
                  className="rounded-full border-[#DDD6FE] bg-white px-7 text-[#18181B] hover:border-primary/40 hover:text-primary"
                >
                  <Link to={ROUTES.dashboard}>
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Unified Footer */}
      <footer className="border-t border-[#EDE9FE] bg-[#FAF9FF]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 text-xs text-[#52525B] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#18181B]">{APP_NAME}</span>
            <span className="text-[#C4B5FD]">·</span>
            <span>Private video-to-3D animation right in your browser</span>
          </div>
          <nav className="flex flex-wrap items-center gap-6 font-medium" aria-label="Footer navigation">
            <a href="#home" className="transition-colors hover:text-primary">
              Home
            </a>
            <a href="#features" className="transition-colors hover:text-primary">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-primary">
              How It Works
            </a>
            <Link to={ROUTES.studio} className="transition-colors hover:text-primary">
              Launch Studio
            </Link>
            <Link to={ROUTES.dashboard} className="transition-colors hover:text-primary">
              Dashboard
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
