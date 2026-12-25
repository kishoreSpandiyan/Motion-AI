import type { PoseFrame } from '../../types/motion.ts';

export const PLAYBACK_SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

export type PlaybackSpeed = (typeof PLAYBACK_SPEED_OPTIONS)[number];

export interface PlaybackAdvanceResult {
  nextTimeMs: number;
  reachedEnd: boolean;
  looped: boolean;
}

/**
 * Clamps a playback timestamp cleanly into [0, durationMs].
 * Guards against NaN, Infinity, and negative inputs.
 */
export function clampPlaybackTime(timeMs: number, durationMs: number): number {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  if (!Number.isFinite(timeMs) || timeMs <= 0) return 0;
  if (timeMs >= safeDuration) return safeDuration;
  return timeMs;
}

/**
 * Finds the index of the PoseFrame whose timestampMs is closest to targetTimeMs.
 * Uses binary search (O(log n)) and returns -1 for empty frame arrays.
 */
export function findNearestFrameIndex(
  frames: ReadonlyArray<Pick<PoseFrame, 'timestampMs'>>,
  targetTimeMs: number,
): number {
  const len = frames.length;
  if (len === 0) return -1;
  if (!Number.isFinite(targetTimeMs) || targetTimeMs <= frames[0]!.timestampMs) return 0;
  if (targetTimeMs >= frames[len - 1]!.timestampMs) return len - 1;

  let low = 0;
  let high = len - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (frames[mid]!.timestampMs < targetTimeMs) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  if (low > 0) {
    const prevDiff = Math.abs(targetTimeMs - frames[low - 1]!.timestampMs);
    const currDiff = Math.abs(frames[low]!.timestampMs - targetTimeMs);
    if (prevDiff < currDiff) return low - 1;
  }
  return low;
}

/**
 * Advances a monotonic playback clock by deltaMs scaled by speed.
 * Handles looping wrap-around and end-of-sequence clamping deterministically.
 */
export function advancePlaybackTime(
  currentTimeMs: number,
  deltaMs: number,
  durationMs: number,
  speed: number,
  loop: boolean,
): PlaybackAdvanceResult {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  if (safeDuration <= 0) {
    return { nextTimeMs: 0, reachedEnd: true, looped: false };
  }

  const safeCurrent = clampPlaybackTime(currentTimeMs, safeDuration);
  const safeDelta = Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0;
  const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;

  const candidate = safeCurrent + safeDelta * safeSpeed;

  if (candidate >= safeDuration) {
    if (loop) {
      return {
        nextTimeMs: candidate % safeDuration,
        reachedEnd: false,
        looped: true,
      };
    }
    return {
      nextTimeMs: safeDuration,
      reachedEnd: true,
      looped: false,
    };
  }

  return {
    nextTimeMs: candidate,
    reachedEnd: false,
    looped: false,
  };
}

/**
 * Formats a playback timestamp with tenth-second precision (m:ss.d)
 * for accurate timeline seeking and speed verification.
 */
export function formatPlaybackTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00.0';
  const tenthsTotal = Math.floor(ms / 100);
  const tenths = tenthsTotal % 10;
  const totalSeconds = Math.floor(tenthsTotal / 10);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}.${tenths}`;
}
