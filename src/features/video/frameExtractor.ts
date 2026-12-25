export interface ExtractedFrame {
  frameIndex: number;
  /** Video presentation timestamp relative to clip start (ms). */
  videoTimeMs: number;
  /** Offscreen canvas containing the decoded video frame at processing resolution. */
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface FrameExtractionOptions {
  targetFps: number;
  maxWidth: number;
  signal?: AbortSignal;
  seekTimeoutMs?: number;
  onFrame: (frame: ExtractedFrame, totalFrames: number) => Promise<void> | void;
}

export interface FrameExtractionSummary {
  framesExtracted: number;
  totalFrames: number;
  processingWidth: number;
  processingHeight: number;
  cancelled: boolean;
}

function makeEven(value: number): number {
  const rounded = Math.max(2, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function computeProcessingDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number,
): { width: number; height: number } {
  if (sourceWidth <= maxWidth) {
    return { width: makeEven(sourceWidth), height: makeEven(sourceHeight) };
  }
  const scale = maxWidth / sourceWidth;
  return {
    width: makeEven(maxWidth),
    height: makeEven(sourceHeight * scale),
  };
}

function waitForEvent(
  target: HTMLVideoElement,
  eventName: keyof HTMLMediaElementEventMap,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Frame extraction aborted', 'AbortError'));
      return;
    }

    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timer);
      target.removeEventListener(eventName, handleDone);
      target.removeEventListener('error', handleError);
      signal?.removeEventListener('abort', handleAbort);
    };

    const handleDone = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const handleError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Failed to decode video frame during extraction.'));
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException('Frame extraction aborted', 'AbortError'));
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Timed out waiting for video event "${eventName}".`));
    }, timeoutMs);

    target.addEventListener(eventName, handleDone, { once: true });
    target.addEventListener('error', handleError, { once: true });
    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

async function seekVideo(
  video: HTMLVideoElement,
  targetSeconds: number,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) {
    throw new DOMException('Frame extraction aborted', 'AbortError');
  }

  const clamped = Math.max(0, Math.min(targetSeconds, Math.max(0, video.duration - 0.01)));
  if (Math.abs(video.currentTime - clamped) < 0.001 && video.readyState >= 2) {
    return;
  }

  const seekPromise = waitForEvent(video, 'seeked', timeoutMs, signal);
  video.currentTime = clamped;
  await seekPromise;

  if (video.readyState < 2) {
    await waitForEvent(video, 'loadeddata', timeoutMs, signal);
  }
}

interface SchedulerWithYield {
  yield?: () => Promise<void>;
}

/**
 * Cooperatively yields to the browser event loop so UI updates, scrolling,
 * and cancel clicks stay responsive during long client-side video processing.
 */
async function cooperativeYield(): Promise<void> {
  const navScheduler = (globalThis as { scheduler?: SchedulerWithYield }).scheduler;
  if (navScheduler && typeof navScheduler.yield === 'function') {
    await navScheduler.yield();
    return;
  }
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

export async function extractVideoFrames(
  videoUrl: string,
  options: FrameExtractionOptions,
): Promise<FrameExtractionSummary> {
  const { targetFps, maxWidth, signal, seekTimeoutMs = 10000, onFrame } = options;

  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.src = videoUrl;

  let canvas: HTMLCanvasElement | null = null;
  let processingWidth = 0;
  let processingHeight = 0;
  let totalFrames = 0;
  let framesExtracted = 0;

  try {
    if (video.readyState < 2) {
      await waitForEvent(video, 'loadeddata', seekTimeoutMs, signal);
    }

    const durationSec = video.duration;
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new Error('Video duration is invalid for frame extraction.');
    }

    const dims = computeProcessingDimensions(video.videoWidth, video.videoHeight, maxWidth);
    processingWidth = dims.width;
    processingHeight = dims.height;

    canvas = document.createElement('canvas');
    canvas.width = processingWidth;
    canvas.height = processingHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context for frame extraction.');
    }

    const stepSec = 1 / Math.max(1, targetFps);
    const maxSampleTime = Math.max(0, durationSec - 0.02);
    totalFrames = Math.max(1, Math.floor(maxSampleTime / stepSec) + 1);

    for (let i = 0; i < totalFrames; i += 1) {
      if (signal?.aborted) {
        return {
          framesExtracted,
          totalFrames,
          processingWidth,
          processingHeight,
          cancelled: true,
        };
      }

      const targetSec = Math.min(i * stepSec, maxSampleTime);
      await seekVideo(video, targetSec, seekTimeoutMs, signal);

      ctx.drawImage(video, 0, 0, processingWidth, processingHeight);
      const videoTimeMs = Math.round(video.currentTime * 1000);

      await onFrame(
        {
          frameIndex: i,
          videoTimeMs,
          canvas,
          width: processingWidth,
          height: processingHeight,
        },
        totalFrames,
      );

      framesExtracted += 1;

      // Cooperatively yield so React updates & cancellation stay responsive
      await cooperativeYield();
    }

    return {
      framesExtracted,
      totalFrames,
      processingWidth,
      processingHeight,
      cancelled: false,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return {
        framesExtracted,
        totalFrames,
        processingWidth,
        processingHeight,
        cancelled: true,
      };
    }
    throw error;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
      canvas = null;
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}
