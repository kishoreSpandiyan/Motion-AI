import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Are my uploaded videos sent to an external server?',
    answer:
      'No. Video decoding, frame extraction, and MediaPipe Pose Landmarker inference all run locally inside your browser. Your video files never leave your device.',
  },
  {
    question: 'Which video formats and lengths are supported?',
    answer:
      'MotionCraft AI accepts browser-decodable MP4 (H.264) and WebM (VP8/VP9) clips up to 150 MB and 120 seconds, keeping processing responsive on everyday laptops.',
  },
  {
    question: 'Will it run smoothly on a standard Intel i5 laptop?',
    answer:
      'Yes. It uses the lightweight float16 pose model, downscaled frame extraction width (480 px default), tunable FPS caps, and automatic CPU (XNNPACK) fallback when WebGL GPU acceleration is unavailable.',
  },
  {
    question: 'Can I export animations to Blender or game engines?',
    answer:
      'Yes. You can export versioned JSON motion data (v1.0.0 with timestamped 2D/3D landmarks and computed quaternion joint rotations) or reload-verified animated GLB (glTF 2.0) files for Unit-M Robot and Shibu Cartoon.',
  },
  {
    question: 'Do I need an account or API key?',
    answer:
      'No account or API key is required. Projects, exports, and settings stay local in IndexedDB, and Motion Assistant works immediately in Local FAQ mode. Optional AI-powered answers use a server-side Groq endpoint configured via .env.',
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-border rounded-2xl border border-border bg-white shadow-[var(--shadow-xs)]">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx;
        const panelId = `faq-panel-${idx}`;
        const triggerId = `faq-trigger-${idx}`;

        return (
          <div key={item.question}>
            <h3>
              <button
                id={triggerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-sm font-semibold text-foreground transition-colors hover:bg-surface/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:text-[15px]"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-primary transition-transform duration-200',
                    isOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>

            <AnimatePresence initial={false}>
              {isOpen ? (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">
                    {item.answer}
                  </p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
