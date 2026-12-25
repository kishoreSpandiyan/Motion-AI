import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { PoseFrame } from '@/types';
import {
  advancePlaybackTime,
  clampPlaybackTime,
  findNearestFrameIndex,
  type PlaybackSpeed,
} from './playbackClock';

export interface UsePlaybackClockOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  frames: PoseFrame[];
  mediaDurationMs: number;
  hasVideo: boolean;
  initialSpeed?: PlaybackSpeed;
  initialLoop?: boolean;
}

export interface UsePlaybackClockResult {
  currentTimeMs: number;
  durationMs: number;
  activeFrameIndex: number;
  isPlaying: boolean;
  loopEnabled: boolean;
  playbackSpeed: PlaybackSpeed;
  play: () => Promise<void>;
  pause: () => void;
  togglePlayback: () => Promise<void>;
  restart: () => void;
  seek: (timeMs: number, options?: { pause?: boolean }) => void;
  stepFrame: (delta: number) => void;
  setLoopEnabled: (next: boolean | ((prev: boolean) => boolean)) => void;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  reset: () => void;
  handleVideoPlay: () => void;
  handleVideoPause: () => void;
  handleVideoEnded: () => void;
  handleVideoLoadedMetadata: () => void;
}

/**
 * Minimum spacing (ms) between throttled UI time-readout updates during playback.
 * Keeps React re-renders light (~30 Hz max) while activeFrameIndex updates immediately
 * whenever the nearest tracked pose frame changes.
 */
const TIME_UI_THROTTLE_MS = 33;

/**
 * Single authoritative playback clock synchronizing the original <video> element,
 * timeline scrubber, pose overlay canvas, and 3D character viewport.
 *
 * Guarantees:
 * - Strictly ONE active requestAnimationFrame loop at any time.
 * - Zero running animation frames while paused.
 * - Preserves playback time & frame index across character switches and Raw/Smoothed toggles.
 * - Cleanly supports both video-synced playback and sequence-only fallback playback.
 */
export function usePlaybackClock({
  videoRef,
  frames,
  mediaDurationMs,
  hasVideo,
  initialSpeed = 1,
  initialLoop = true,
}: UsePlaybackClockOptions): UsePlaybackClockResult {
  const [measuredVideoDurationMs, setMeasuredVideoDurationMs] = useState<number>(0);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(0);
  const [activeFrameIndex, setActiveFrameIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [loopEnabled, setLoopEnabledState] = useState<boolean>(initialLoop);
  const [playbackSpeed, setPlaybackSpeedState] = useState<PlaybackSpeed>(initialSpeed);

  // Canonical duration derived from measured video duration, validated metadata, or captured frames.
  const sequenceDurationMs = frames.length > 0 ? frames[frames.length - 1]!.timestampMs : 0;
  const durationMs =
    hasVideo && measuredVideoDurationMs > 0
      ? measuredVideoDurationMs
      : mediaDurationMs > 0
        ? mediaDurationMs
        : sequenceDurationMs;

  // Refs prevent duplicate rAF loops and stale closures inside the single animation tick.
  const rafIdRef = useRef<number | null>(null);
  const lastPerfNowRef = useRef<number>(0);
  const lastReportedTimeRef = useRef<number>(0);
  const lastFrameIndexRef = useRef<number>(-1);
  const currentTimeRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const loopRef = useRef<boolean>(initialLoop);
  const speedRef = useRef<PlaybackSpeed>(initialSpeed);
  const durationRef = useRef<number>(durationMs);
  const framesRef = useRef<PoseFrame[]>(frames);
  const hasVideoRef = useRef<boolean>(hasVideo);

  durationRef.current = durationMs;
  framesRef.current = frames;
  hasVideoRef.current = hasVideo;

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastPerfNowRef.current = 0;
  }, []);

  const commitTime = useCallback((timeMs: number, forceTimeUi: boolean) => {
    const clamped = clampPlaybackTime(timeMs, durationRef.current);
    currentTimeRef.current = clamped;

    const nearest = findNearestFrameIndex(framesRef.current, clamped);
    const frameChanged = nearest !== lastFrameIndexRef.current;
    if (frameChanged) {
      lastFrameIndexRef.current = nearest;
      setActiveFrameIndex(nearest);
    }

    if (
      forceTimeUi ||
      frameChanged ||
      Math.abs(clamped - lastReportedTimeRef.current) >= TIME_UI_THROTTLE_MS
    ) {
      lastReportedTimeRef.current = clamped;
      setCurrentTimeMs(clamped);
    }
  }, []);

  const startLoop = useCallback(() => {
    // Hard guard: never spawn a duplicate requestAnimationFrame loop.
    if (rafIdRef.current !== null) return;
    lastPerfNowRef.current = performance.now();

    const tick = (now: number) => {
      if (!isPlayingRef.current) {
        rafIdRef.current = null;
        return;
      }

      const deltaMs = lastPerfNowRef.current > 0 ? Math.max(0, now - lastPerfNowRef.current) : 0;
      lastPerfNowRef.current = now;

      const el = videoRef.current;
      const totalDuration = durationRef.current;

      if (hasVideoRef.current && el) {
        const videoTimeMs = el.currentTime * 1000;
        if (el.ended || (!loopRef.current && totalDuration > 0 && videoTimeMs >= totalDuration - 8)) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          commitTime(totalDuration, true);
          rafIdRef.current = null;
          return;
        }
        commitTime(videoTimeMs, false);
      } else {
        const step = advancePlaybackTime(
          currentTimeRef.current,
          deltaMs,
          totalDuration,
          speedRef.current,
          loopRef.current,
        );
        commitTime(step.nextTimeMs, step.reachedEnd || step.looped);
        if (step.reachedEnd) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          rafIdRef.current = null;
          return;
        }
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [commitTime, videoRef]);

  const pause = useCallback(() => {
    const el = videoRef.current;
    isPlayingRef.current = false;
    stopLoop();
    if (el && !el.paused) {
      el.pause();
    }
    setIsPlaying(false);
    commitTime(el && hasVideoRef.current ? el.currentTime * 1000 : currentTimeRef.current, true);
  }, [commitTime, stopLoop, videoRef]);

  const play = useCallback(async () => {
    const el = videoRef.current;
    const totalDuration = durationRef.current;
    if (totalDuration <= 0 && !el) return;

    // If parked at the very end, cleanly restart from 0 before playing again.
    const atEnd = totalDuration > 0 && currentTimeRef.current >= totalDuration - 20;
    if (atEnd) {
      currentTimeRef.current = 0;
      if (el) {
        el.currentTime = 0;
      }
      commitTime(0, true);
    }

    if (hasVideoRef.current && el) {
      try {
        el.playbackRate = speedRef.current;
        el.loop = loopRef.current;
        await el.play();
        // Guard against the video already finishing/pausing before the play() promise resolves
        if (el.ended || el.paused) {
          isPlayingRef.current = false;
          stopLoop();
          setIsPlaying(false);
          if (el.ended) {
            commitTime(durationRef.current, true);
          }
          return;
        }
        isPlayingRef.current = true;
        setIsPlaying(true);
        startLoop();
      } catch {
        isPlayingRef.current = false;
        stopLoop();
        setIsPlaying(false);
      }
      return;
    }

    isPlayingRef.current = true;
    setIsPlaying(true);
    startLoop();
  }, [commitTime, startLoop, stopLoop, videoRef]);

  const togglePlayback = useCallback(async () => {
    if (isPlayingRef.current) {
      pause();
    } else {
      await play();
    }
  }, [pause, play]);

  const seek = useCallback(
    (timeMs: number, options?: { pause?: boolean }) => {
      const clamped = clampPlaybackTime(timeMs, durationRef.current);
      const shouldPause =
        options?.pause === true ||
        (!loopRef.current && durationRef.current > 0 && clamped >= durationRef.current);

      if (shouldPause && isPlayingRef.current) {
        isPlayingRef.current = false;
        stopLoop();
        setIsPlaying(false);
      }

      const el = videoRef.current;
      if (hasVideoRef.current && el) {
        if (shouldPause && !el.paused) {
          el.pause();
        }
        try {
          el.currentTime = clamped / 1000;
        } catch {
          // Ignore seek errors before metadata finishes loading
        }
      }

      commitTime(clamped, true);
    },
    [commitTime, stopLoop, videoRef],
  );

  const restart = useCallback(() => {
    seek(0, { pause: true });
  }, [seek]);

  const stepFrame = useCallback(
    (delta: number) => {
      const list = framesRef.current;
      if (list.length === 0) {
        seek(currentTimeRef.current + delta * 100, { pause: true });
        return;
      }
      const baseIndex =
        lastFrameIndexRef.current >= 0
          ? lastFrameIndexRef.current
          : findNearestFrameIndex(list, currentTimeRef.current);
      const nextIndex = Math.max(0, Math.min(list.length - 1, baseIndex + delta));
      seek(list[nextIndex]!.timestampMs, { pause: true });
    },
    [seek],
  );

  const setLoopEnabled = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setLoopEnabledState((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        loopRef.current = resolved;
        const el = videoRef.current;
        if (el) {
          el.loop = resolved;
        }
        return resolved;
      });
    },
    [videoRef],
  );

  const setPlaybackSpeed = useCallback(
    (speed: PlaybackSpeed) => {
      speedRef.current = speed;
      setPlaybackSpeedState(speed);
      const el = videoRef.current;
      if (el) {
        el.playbackRate = speed;
      }
    },
    [videoRef],
  );

  const reset = useCallback(() => {
    isPlayingRef.current = false;
    stopLoop();
    setIsPlaying(false);
    setMeasuredVideoDurationMs(0);
    currentTimeRef.current = 0;
    lastReportedTimeRef.current = 0;
    lastFrameIndexRef.current = -1;
    setCurrentTimeMs(0);
    setActiveFrameIndex(-1);
  }, [stopLoop]);

  const handleVideoLoadedMetadata = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setMeasuredVideoDurationMs(Math.round(el.duration * 1000));
    }
    el.loop = loopRef.current;
    el.playbackRate = speedRef.current;
  }, [videoRef]);

  const handleVideoPlay = useCallback(() => {
    if (!isPlayingRef.current) {
      isPlayingRef.current = true;
      setIsPlaying(true);
    }
    startLoop();
  }, [startLoop]);

  const handleVideoPause = useCallback(() => {
    const el = videoRef.current;
    if (el && el.ended) return; // Handled by handleVideoEnded
    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
    }
    stopLoop();
    if (el) {
      commitTime(el.currentTime * 1000, true);
    }
  }, [commitTime, stopLoop, videoRef]);

  const handleVideoEnded = useCallback(() => {
    isPlayingRef.current = false;
    stopLoop();
    setIsPlaying(false);
    commitTime(durationRef.current, true);
  }, [commitTime, stopLoop]);

  // Keep activeFrameIndex synced when switching between Raw / Smoothed or regenerating frames
  // WITHOUT resetting currentTimeMs or interrupting playback.
  useEffect(() => {
    if (frames.length === 0) {
      if (lastFrameIndexRef.current !== -1) {
        lastFrameIndexRef.current = -1;
        setActiveFrameIndex(-1);
      }
      return;
    }
    const nearest = findNearestFrameIndex(frames, currentTimeRef.current);
    if (nearest !== lastFrameIndexRef.current) {
      lastFrameIndexRef.current = nearest;
      setActiveFrameIndex(nearest);
    }
  }, [frames]);

  // Cleanup on unmount
  useEffect(() => stopLoop, [stopLoop]);

  return {
    currentTimeMs,
    durationMs,
    activeFrameIndex,
    isPlaying,
    loopEnabled,
    playbackSpeed,
    play,
    pause,
    togglePlayback,
    restart,
    seek,
    stepFrame,
    setLoopEnabled,
    setPlaybackSpeed,
    reset,
    handleVideoPlay,
    handleVideoPause,
    handleVideoEnded,
    handleVideoLoadedMetadata,
  };
}
