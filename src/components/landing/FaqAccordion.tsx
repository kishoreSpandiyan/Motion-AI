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
    question: 'Do my videos stay private?',
    answer:
      'Yes. Your videos never leave your device—everything runs safely right in your browser.',
  },
  {
    question: 'What kind of videos work best?',
    answer:
      'Clear MP4 or WebM clips up to 2 minutes showing one person moving in good lighting give the smoothest results.',
  },
  {
    question: 'Will it run smoothly on a regular laptop?',
    answer:
      'Yes. MotionCraft AI is designed to feel fast and responsive on everyday laptops with no special hardware needed.',
  },
  {
    question: 'Can I share or use my animations elsewhere?',
    answer:
      'Yes! Download crisp HD MP4 videos for social sharing, or export 3D animation files ready for Blender, game engines, and video editors.',
  },
  {
    question: 'Do I need to sign up or pay?',
    answer:
      'No sign-up, account, or payment is required. Open the studio, upload a clip, and start creating right away.',
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-[#EDE9FE] overflow-hidden rounded-2xl border border-[#EDE9FE] bg-white shadow-[0_6px_24px_rgba(124,58,237,0.06)]">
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
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-sm font-semibold text-[#18181B] transition-colors hover:bg-[#F5F3FF]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:text-[15px]"
              >
                <span>{item.question}</span>
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5F3FF] text-primary transition-transform duration-200',
                    isOpen && 'rotate-180 bg-primary text-white',
                  )}
                  aria-hidden="true"
                >
                  <ChevronDown className="h-4 w-4" />
                </span>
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
                  <p className="px-6 pb-5 text-sm leading-relaxed text-[#52525B]">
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
