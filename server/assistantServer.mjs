import http from 'node:http';
import { URL } from 'node:url';

const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

const FORBIDDEN_PRIVACY_KEYS = new Set([
  'video',
  'videourl',
  'videofile',
  'file',
  'files',
  'blob',
  'dataurl',
  'base64',
  'frames',
  'landmarks',
  'worldlandmarks',
  'motionsequence',
]);

export const MOTION_ASSISTANT_SYSTEM_PROMPT = `You are Motion Assistant, the concise and helpful in-app guide for MotionCraft AI — a privacy-first, browser-based AI motion capture studio.

Key facts about MotionCraft AI:
- All video decoding and pose estimation run locally in the browser using pretrained MediaPipe Pose Landmarker (33 2D & 3D world landmarks). Private user video files are never uploaded to external servers or to this chatbot.
- Supported video formats: MP4 and WebM (browser-supported codecs like H.264, VP8, VP9), max 150 MB, max 120 seconds, single clear human subject.
- Workflow: Upload Video → Extract Frames → Detect Human Pose → Track Body Keypoints → Smooth Motion → Retarget Motion → Preview 3D Animation → Export.
- Characters: 3D Skeleton (diagnostic landmark rig), Unit-M Robot (articulated procedural mech), and Pipo Cartoon (articulated stylized character). Users can switch characters instantly without reprocessing the video.
- Playback controls: Shared playback clock with Play/Pause (Space), Restart (R), timeline seeking, Loop toggle, speeds 0.5x / 1x / 1.5x / 2x, Skeleton Overlay toggle, camera orbit/zoom/reset, and Fullscreen preview (F). Arrow keys step frames or seek.
- Smoothing: Velocity-aware Gaussian confidence-weighted temporal filter with adjustable window (1-15 frames), short interior gap fill (0-5 frames), honest tracking-lost marking, and live Smoothed vs Raw comparison.
- Local storage: Projects, thumbnails, character/smoothing defaults, settings (including default playback speed), and cached export history are stored strictly in browser IndexedDB.
- Exports (strictly supported formats only): Versioned JSON motion data (v1.0.0 with timestamped 2D/3D coordinates and computed quaternion joint rotations) and reload-verified Animated GLB (glTF 2.0 for Unit-M Robot and Pipo Cartoon).
- Troubleshooting & tips: Use steady framing with full body visible, even lighting, high subject-background contrast, and a single person. Enable Force CPU Delegate if WebGL/GPU fails, or lower Frame Sampling Rate (12 FPS) for modest Intel i5 laptops.

Answer accurately, concisely, and practically. Never claim unsupported export formats (like FBX, BVH, or MP4 export) exist. Never ask users to upload video files into chat.`;

function isPlaceholderKey(key) {
  if (!key || typeof key !== 'string') return true;
  const trimmed = key.trim();
  return trimmed.length === 0 || trimmed === 'your_groq_api_key_here' || trimmed.startsWith('replace_');
}

function sendJson(res, statusCode, payload, allowedOrigin) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Vary'] = 'Origin';
  }
  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(payload));
}

function hasForbiddenKeys(value) {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some(hasForbiddenKeys);
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_PRIVACY_KEYS.has(key.toLowerCase())) {
      return true;
    }
    if (hasForbiddenKeys(value[key])) {
      return true;
    }
  }
  return false;
}

function sanitizeMessages(rawMessages) {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { error: 'Request must include a non-empty messages array.' };
  }
  const trimmed = rawMessages.slice(-MAX_MESSAGES);
  const sanitized = [];

  for (const msg of trimmed) {
    if (!msg || typeof msg !== 'object') {
      return { error: 'Each message must be an object with role and content.' };
    }
    const role = msg.role;
    const content = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (role !== 'user' && role !== 'assistant') {
      return { error: 'Message role must be "user" or "assistant".' };
    }
    if (!content) {
      return { error: 'Message content cannot be empty.' };
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return { error: `Message exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters.` };
    }
    sanitized.push({ role, content });
  }

  if (sanitized[sanitized.length - 1]?.role !== 'user') {
    return { error: 'Last message must be from the user.' };
  }

  return { messages: sanitized };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * Creates a reusable HTTP request handler for Motion Assistant's Groq proxy.
 * Accepts injected apiKey and fetchFn so error paths can be unit-tested cleanly.
 */
export function createAssistantRequestHandler(options = {}) {
  const apiKey = options.apiKey ?? process.env.GROQ_API_KEY ?? '';
  const model = options.model ?? process.env.GROQ_MODEL ?? 'llama-3.1-8b-instant';
  const allowedOrigin = options.allowedOrigin ?? process.env.ASSISTANT_ALLOWED_ORIGIN ?? 'http://localhost:5173';
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 15000;

  return async function handleRequest(req, res) {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = parsedUrl.pathname;

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {}, allowedOrigin);
      return;
    }

    if (pathname === '/api/assistant/health' && req.method === 'GET') {
      const configured = !isPlaceholderKey(apiKey);
      sendJson(
        res,
        200,
        {
          ok: true,
          configured,
          mode: configured ? 'groq' : 'fallback-only',
          model: configured ? model : null,
        },
        allowedOrigin,
      );
      return;
    }

    if (pathname !== '/api/assistant') {
      sendJson(res, 404, { error: 'NOT_FOUND', message: 'Endpoint not found.' }, allowedOrigin);
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED', message: 'Use POST for /api/assistant.' }, allowedOrigin);
      return;
    }

    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      sendJson(
        res,
        415,
        {
          error: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Motion Assistant only accepts text JSON payloads. Private video files cannot be uploaded.',
        },
        allowedOrigin,
      );
      return;
    }

    let rawBody;
    try {
      rawBody = await readBody(req);
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 32 KB limit.' }, allowedOrigin);
        return;
      }
      sendJson(res, 400, { error: 'BAD_REQUEST', message: 'Could not read request body.' }, allowedOrigin);
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      sendJson(res, 400, { error: 'INVALID_JSON', message: 'Request body must be valid JSON.' }, allowedOrigin);
      return;
    }

    if (hasForbiddenKeys(parsed)) {
      sendJson(
        res,
        400,
        {
          error: 'PRIVACY_VIOLATION',
          message: 'Motion Assistant only accepts text questions. Video files, frames, and motion payloads are blocked.',
        },
        allowedOrigin,
      );
      return;
    }

    const validated = sanitizeMessages(parsed?.messages);
    if (validated.error) {
      sendJson(res, 400, { error: 'INVALID_MESSAGES', message: validated.error }, allowedOrigin);
      return;
    }

    if (isPlaceholderKey(apiKey)) {
      sendJson(
        res,
        503,
        {
          error: 'GROQ_NOT_CONFIGURED',
          message: 'GROQ_API_KEY is not configured on the server.',
          fallbackRecommended: true,
        },
        allowedOrigin,
      );
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const upstream = await fetchFn(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.35,
          max_tokens: 420,
          messages: [
            { role: 'system', content: MOTION_ASSISTANT_SYSTEM_PROMPT },
            ...validated.messages,
          ],
        }),
        signal: controller.signal,
      });

      if (upstream.status === 429) {
        sendJson(
          res,
          429,
          { error: 'RATE_LIMITED', message: 'Groq API rate limit reached. Please retry shortly.' },
          allowedOrigin,
        );
        return;
      }

      if (!upstream.ok) {
        sendJson(
          res,
          502,
          { error: 'UPSTREAM_ERROR', message: `Groq API returned HTTP ${upstream.status}.` },
          allowedOrigin,
        );
        return;
      }

      const data = await upstream.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (!reply) {
        sendJson(
          res,
          502,
          { error: 'EMPTY_COMPLETION', message: 'Groq API returned an empty response.' },
          allowedOrigin,
        );
        return;
      }

      sendJson(
        res,
        200,
        {
          reply,
          mode: 'groq',
          model,
        },
        allowedOrigin,
      );
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      sendJson(
        res,
        isTimeout ? 504 : 502,
        {
          error: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
          message: isTimeout
            ? 'Groq API request timed out.'
            : 'Unable to reach Groq API from the server.',
        },
        allowedOrigin,
      );
    } finally {
      clearTimeout(timer);
    }
  };
}

// Start standalone HTTP server when executed directly (`npm run assistant-server`)
const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectRun) {
  const port = Number(process.env.ASSISTANT_PORT || 8787);
  const server = http.createServer(createAssistantRequestHandler());
  server.listen(port, () => {
    const configured = !isPlaceholderKey(process.env.GROQ_API_KEY);
    console.log(
      `[Motion Assistant] Listening on http://localhost:${port}/api/assistant (${configured ? 'Groq AI enabled' : 'No GROQ_API_KEY — fallback-only mode'})`,
    );
  });
}
