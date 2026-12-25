import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  MessageSquareText,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import { loadSettings } from '@/lib/db';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SUGGESTED_QUESTIONS } from './faqAssistant';
import {
  checkAssistantHealth,
  sendAssistantMessage,
  type AssistantChatMessage,
  type AssistantMessageSource,
} from './assistantService';

const HISTORY_STORAGE_KEY = 'motioncraft-assistant-history-v1';
const MAX_STORED_MESSAGES = 40;

function readStoredHistory(): AssistantChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is AssistantChatMessage =>
          m &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          typeof m.timestamp === 'string',
      )
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function writeStoredHistory(messages: AssistantChatMessage[]): void {
  try {
    window.localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)),
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Safe inline markdown renderer (supports **bold** and `code`, including code inside bold; zero HTML injection).
 */
function renderCodeSegments(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={`${keyPrefix}-${idx}`}
          className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] font-normal text-primary ring-1 ring-border"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={`${keyPrefix}-${idx}`}>{part}</span>;
  });
}

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {renderCodeSegments(part.slice(2, -2), `b-${idx}`)}
        </strong>
      );
    }
    return <span key={idx}>{renderCodeSegments(part, `t-${idx}`)}</span>;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" aria-hidden="true" />;
        return <p key={i}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

export function AssistantDrawer() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>(readStoredHistory);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [backendEndpoint, setBackendEndpoint] = useState<string>('');
  const [activeMode, setActiveMode] = useState<AssistantMessageSource>('fallback');
  const [activeModel, setActiveModel] = useState<string | undefined>(undefined);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Persist conversation history across navigation & reloads
  useEffect(() => {
    writeStoredHistory(messages);
  }, [messages]);

  // Auto-scroll to latest message when opened or messages update
  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, loading]);

  // Check backend health & load configured endpoint whenever drawer opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const refreshStatus = async () => {
      let endpoint = '';
      try {
        const settings = await loadSettings();
        endpoint = settings.assistant.backendEndpoint ?? '';
      } catch {
        endpoint = '';
      }
      if (cancelled) return;
      setBackendEndpoint(endpoint);

      const health = await checkAssistantHealth(endpoint);
      if (cancelled) return;
      setActiveMode(health.mode);
      setActiveModel(health.model);
      setStatusNotice(health.mode === 'fallback' ? health.reason ?? null : null);
    };

    void refreshStatus();
    window.setTimeout(() => inputRef.current?.focus(), 120);

    return () => {
      cancelled = true;
    };
  }, [open]);

  // Close drawer cleanly on Escape
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open]);

  async function handleSend(textOverride?: string) {
    const text = (textOverride ?? inputValue).trim();
    if (!text || loading) return;

    const userMsg: AssistantChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputValue('');
    setLoading(true);

    try {
      const result = await sendAssistantMessage({
        history: nextHistory,
        configuredEndpoint: backendEndpoint,
      });

      setActiveMode(result.mode);
      if (result.model) setActiveModel(result.model);
      setStatusNotice(result.notice ?? null);

      const assistantMsg: AssistantChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result.reply,
        timestamp: new Date().toISOString(),
        source: result.mode,
        topic: result.topic,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setLoading(false);
    }
  }

  function handleClearConversation() {
    setMessages([]);
    setStatusNotice(null);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end sm:bottom-5 sm:right-5">
      <AnimatePresence>
        {open ? (
          <motion.section
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Motion Assistant"
            data-testid="assistant-window"
            className="mb-3 flex h-[min(580px,calc(100dvh-5.5rem))] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-[0_16px_48px_rgba(24,24,27,0.14)]"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-2 border-b border-border bg-surface/75 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-[var(--shadow-xs)]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-foreground">
                    Motion Assistant
                  </h2>
                  <div
                    className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium"
                    data-testid="assistant-mode-indicator"
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        activeMode === 'groq' ? 'bg-success' : 'bg-secondary',
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate text-muted-foreground">
                      {activeMode === 'groq'
                        ? `AI-Powered · Groq${activeModel ? ` (${activeModel})` : ''}`
                        : 'Local FAQ Fallback'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {messages.length > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={handleClearConversation}
                    aria-label="Clear conversation"
                    title="Clear conversation"
                    data-testid="assistant-clear-btn"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </header>

            {/* Optional Fallback Status Notice */}
            {activeMode === 'fallback' && statusNotice ? (
              <div
                className="flex items-center justify-between gap-2 border-b border-border bg-[#FAF9FF] px-4 py-2 text-[11px] text-muted-foreground"
                data-testid="assistant-fallback-banner"
              >
                <span className="truncate">{statusNotice}</span>
                <Link
                  to={ROUTES.settings}
                  onClick={() => setOpen(false)}
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                >
                  <Settings className="h-3 w-3" aria-hidden="true" />
                  Setup
                </Link>
              </div>
            ) : null}

            {/* Message Scroll Area */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border-accent bg-surface/65 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-primary ring-1 ring-border-accent">
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                        <p className="font-semibold text-foreground">
                          Ask anything about MotionCraft AI
                        </p>
                        <p>
                          I can help with video limits, pose capture steps, character rigs, playback
                          shortcuts, JSON/GLB exports, and tracking accuracy.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Suggested questions
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {SUGGESTED_QUESTIONS.map((question) => (
                        <button
                          key={question}
                          type="button"
                          onClick={() => void handleSend(question)}
                          className="rounded-xl border border-border bg-white px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-border-accent hover:bg-surface/70 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex flex-col gap-1',
                          isUser ? 'items-end' : 'items-start',
                        )}
                        data-testid={isUser ? 'assistant-msg-user' : 'assistant-msg-bot'}
                      >
                        <div
                          className={cn(
                            'max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-[var(--shadow-xs)]',
                            isUser
                              ? 'rounded-br-sm bg-primary text-white'
                              : 'rounded-bl-sm border border-border bg-surface/65 text-foreground',
                          )}
                        >
                          {isUser ? (
                            <p className="text-[13px] leading-relaxed">{msg.content}</p>
                          ) : (
                            <FormattedMessage content={msg.content} />
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground">
                          {!isUser && msg.source ? (
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 font-medium',
                                msg.source === 'groq'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-surface text-primary',
                              )}
                            >
                              {msg.source === 'groq' ? 'Groq AI' : 'Local FAQ'}
                            </span>
                          ) : null}
                          <span>{formatMessageTime(msg.timestamp)}</span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Typing / Loading Indicator */}
                  {loading ? (
                    <div
                      className="flex items-start gap-2"
                      aria-live="polite"
                      aria-label="Motion Assistant is typing"
                      data-testid="assistant-typing-indicator"
                    >
                      <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-border bg-surface/65 px-3.5 py-3">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                      </div>
                    </div>
                  ) : null}
                </>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer & Privacy Notice */}
            <div className="border-t border-border bg-white p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex items-center gap-2"
              >
                <Input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={loading}
                  maxLength={1000}
                  placeholder="Ask about MotionCraft AI…"
                  aria-label="Assistant message input"
                  data-testid="assistant-input"
                  className="h-9 text-xs"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!inputValue.trim() || loading}
                  aria-label="Send message"
                  data-testid="assistant-send-btn"
                  className="h-9 w-9 shrink-0"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </Button>
              </form>
              <p className="mt-2 flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                <ShieldCheck className="h-3 w-3 text-primary/70" aria-hidden="true" />
                Text-only chat · Private videos never leave your browser
              </p>
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {/* Floating Purple Chatbot Button */}
      <Button
        onClick={() => setOpen((prev) => !prev)}
        size="icon"
        data-testid="assistant-fab"
        className="h-12 w-12 rounded-full bg-primary text-white shadow-[0_8px_24px_rgba(124,58,237,0.32)] transition-transform hover:scale-[1.03]"
        aria-expanded={open}
        aria-label={open ? 'Close Motion Assistant' : 'Open Motion Assistant'}
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
