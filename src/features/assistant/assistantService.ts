import { getLocalFaqReply } from './faqAssistant';

export type AssistantMessageSource = 'groq' | 'fallback';

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: AssistantMessageSource;
  topic?: string;
}

export interface AssistantReplyResult {
  reply: string;
  mode: AssistantMessageSource;
  model?: string;
  topic?: string;
  notice?: string;
}

export interface AssistantHealthStatus {
  mode: 'groq' | 'fallback';
  model?: string;
  reason?: string;
}

const REQUEST_TIMEOUT_MS = 10000;

function resolveEndpoint(configuredEndpoint?: string): string {
  const trimmed = (configuredEndpoint ?? '').trim();
  if (!trimmed) return '/api/assistant';
  return trimmed.replace(/\/+$/, '');
}

function deriveHealthUrl(endpoint: string): string {
  if (endpoint.endsWith('/health')) return endpoint;
  return `${endpoint}/health`;
}

export async function checkAssistantHealth(
  configuredEndpoint?: string,
): Promise<AssistantHealthStatus> {
  const endpoint = resolveEndpoint(configuredEndpoint);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(deriveHealthUrl(endpoint), {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { mode: 'fallback', reason: `Server returned HTTP ${res.status}.` };
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return { mode: 'fallback', reason: 'Assistant server not running.' };
    }
    const data = (await res.json()) as { configured?: boolean; model?: string | null };
    if (data.configured) {
      return { mode: 'groq', model: data.model ?? undefined };
    }
    return {
      mode: 'fallback',
      reason: 'GROQ_API_KEY not configured on server.',
    };
  } catch {
    return { mode: 'fallback', reason: 'Assistant server offline — using local FAQ.' };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Sends text-only conversation history to the configured server-side Groq proxy.
 * Never transmits user video files, blobs, frames, or landmark payloads.
 * Falls back cleanly and transparently to the local FAQ assistant if unavailable.
 */
export async function sendAssistantMessage(params: {
  history: AssistantChatMessage[];
  configuredEndpoint?: string;
}): Promise<AssistantReplyResult> {
  const { history, configuredEndpoint } = params;
  const lastUserMessage = [...history].reverse().find((m) => m.role === 'user')?.content ?? '';
  const endpoint = resolveEndpoint(configuredEndpoint);

  // Strictly text-only payload (last 12 turns max)
  const payload = {
    messages: history.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    })),
  };

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok) {
      const faq = getLocalFaqReply(lastUserMessage);
      let notice = `API unavailable (HTTP ${res.status}) — answered with local FAQ.`;
      if (res.status === 503) {
        notice = 'Groq API key not configured on server — answered with local FAQ.';
      } else if (res.status === 429) {
        notice = 'Groq API rate limit reached — answered with local FAQ.';
      } else if (res.status === 404) {
        notice = 'Assistant server not running — answered with local FAQ.';
      }
      return {
        reply: faq.reply,
        mode: 'fallback',
        topic: faq.topic,
        notice,
      };
    }

    if (!contentType.includes('application/json')) {
      const faq = getLocalFaqReply(lastUserMessage);
      return {
        reply: faq.reply,
        mode: 'fallback',
        topic: faq.topic,
        notice: 'Assistant server returned non-JSON response — answered with local FAQ.',
      };
    }

    const data = (await res.json()) as { reply?: string; model?: string; mode?: string };
    const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
    if (!reply) {
      const faq = getLocalFaqReply(lastUserMessage);
      return {
        reply: faq.reply,
        mode: 'fallback',
        topic: faq.topic,
        notice: 'Empty AI response — answered with local FAQ.',
      };
    }

    return {
      reply,
      mode: 'groq',
      model: data.model,
    };
  } catch (err) {
    const faq = getLocalFaqReply(lastUserMessage);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      reply: faq.reply,
      mode: 'fallback',
      topic: faq.topic,
      notice: isTimeout
        ? 'AI server timed out — answered with local FAQ.'
        : 'AI server unreachable — answered with local FAQ.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
