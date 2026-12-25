import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { getLocalFaqReply, SUGGESTED_QUESTIONS } from '../src/features/assistant/faqAssistant.ts';
import { createAssistantRequestHandler } from '../server/assistantServer.mjs';

async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('Motion Assistant FAQ fallback', () => {
  it('answers all suggested questions with relevant topics', () => {
    for (const q of SUGGESTED_QUESTIONS) {
      const res = getLocalFaqReply(q);
      assert.ok(res.reply.length > 40, `Expected detailed answer for "${q}"`);
      assert.notEqual(res.topic, 'General Help', `Expected matched topic for "${q}"`);
    }
  });

  it('covers greetings, troubleshooting, privacy, and unknown questions honestly', () => {
    assert.equal(getLocalFaqReply('hello').topic, 'Welcome');
    assert.equal(getLocalFaqReply('pose detection missing frames slow cpu').topic, 'Pose Detection Troubleshooting');
    assert.equal(getLocalFaqReply('tips to improve tracking accuracy and lighting').topic, 'Tracking Accuracy Tips');
    assert.equal(getLocalFaqReply('is my video private and stored in indexeddb?').topic, 'MotionCraft AI Features');
    const unknown = getLocalFaqReply('what is the weather on mars tomorrow?');
    assert.equal(unknown.topic, 'General Help');
    assert.match(unknown.reply, /GROQ_API_KEY/);
  });
});

describe('Motion Assistant server-side Groq endpoint', () => {
  it('reports fallback-only mode when GROQ_API_KEY is missing or placeholder', async () => {
    await withServer(
      createAssistantRequestHandler({ apiKey: 'your_groq_api_key_here' }),
      async (baseUrl) => {
        const health = await (await fetch(`${baseUrl}/api/assistant/health`)).json();
        assert.equal(health.configured, false);
        assert.equal(health.mode, 'fallback-only');

        const res = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
        });
        assert.equal(res.status, 503);
        const body = await res.json();
        assert.equal(body.error, 'GROQ_NOT_CONFIGURED');
        assert.equal(body.fallbackRecommended, true);
      },
    );
  });

  it('blocks private video/landmark payloads and invalid content types', async () => {
    await withServer(
      createAssistantRequestHandler({ apiKey: 'gsk_test_fake_key_123456' }),
      async (baseUrl) => {
        const privacyRes = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: 'Analyze this' }],
            video: 'binary-data',
          }),
        });
        assert.equal(privacyRes.status, 400);
        assert.equal((await privacyRes.json()).error, 'PRIVACY_VIOLATION');

        const nestedPrivacyRes = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: 'Analyze this' }],
            meta: { landmarks: [] },
          }),
        });
        assert.equal(nestedPrivacyRes.status, 400);
        assert.equal((await nestedPrivacyRes.json()).error, 'PRIVACY_VIOLATION');

        const badType = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'multipart/form-data' },
          body: 'fake-upload',
        });
        assert.equal(badType.status, 415);
      },
    );
  });

  it('returns Groq AI response on success and never leaks API key', async () => {
    const fakeKey = 'gsk_secret_should_never_leak_987';
    let capturedAuth = '';
    const mockFetch = async (_url, init) => {
      capturedAuth = init.headers.Authorization;
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'MP4 and WebM up to 150 MB are supported.' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    await withServer(
      createAssistantRequestHandler({
        apiKey: fakeKey,
        model: 'llama-3.1-8b-instant',
        fetchFn: mockFetch,
      }),
      async (baseUrl) => {
        const health = await (await fetch(`${baseUrl}/api/assistant/health`)).json();
        assert.equal(health.configured, true);
        assert.equal(health.mode, 'groq');

        const res = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: 'What formats?' }],
          }),
        });
        assert.equal(res.status, 200);
        assert.equal(capturedAuth, `Bearer ${fakeKey}`);
        const text = await res.text();
        assert.equal(text.includes(fakeKey), false);
        const body = JSON.parse(text);
        assert.equal(body.mode, 'groq');
        assert.equal(body.reply, 'MP4 and WebM up to 150 MB are supported.');
      },
    );
  });

  it('handles Groq rate limits (429) and upstream errors (502) cleanly', async () => {
    await withServer(
      createAssistantRequestHandler({
        apiKey: 'gsk_test_key',
        fetchFn: async () => new Response('rate limit', { status: 429 }),
      }),
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
        });
        assert.equal(res.status, 429);
        assert.equal((await res.json()).error, 'RATE_LIMITED');
      },
    );

    await withServer(
      createAssistantRequestHandler({
        apiKey: 'gsk_test_key',
        fetchFn: async () => {
          throw new Error('network down');
        },
      }),
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
        });
        assert.equal(res.status, 502);
        assert.equal((await res.json()).error, 'UPSTREAM_UNREACHABLE');
      },
    );
  });
});
