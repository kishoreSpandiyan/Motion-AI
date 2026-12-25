import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYBACK_SPEED_OPTIONS,
  advancePlaybackTime,
  clampPlaybackTime,
  findNearestFrameIndex,
  formatPlaybackTime,
} from '../src/features/viewer3d/playbackClock.ts';

describe('playbackClock', () => {
  it('exposes exact requested playback speed options', () => {
    assert.deepEqual([...PLAYBACK_SPEED_OPTIONS], [0.5, 1, 1.5, 2]);
  });

  it('clamps timestamps safely within [0, durationMs]', () => {
    assert.equal(clampPlaybackTime(-250, 5000), 0);
    assert.equal(clampPlaybackTime(1200, 5000), 1200);
    assert.equal(clampPlaybackTime(9999, 5000), 5000);
    assert.equal(clampPlaybackTime(Number.NaN, 5000), 0);
    assert.equal(clampPlaybackTime(500, 0), 0);
  });

  it('finds nearest frame index accurately via binary search', () => {
    const frames = [
      { timestampMs: 0 },
      { timestampMs: 100 },
      { timestampMs: 250 },
      { timestampMs: 500 },
    ];
    assert.equal(findNearestFrameIndex([], 100), -1);
    assert.equal(findNearestFrameIndex(frames, -50), 0);
    assert.equal(findNearestFrameIndex(frames, 0), 0);
    assert.equal(findNearestFrameIndex(frames, 40), 0);
    assert.equal(findNearestFrameIndex(frames, 60), 1);
    assert.equal(findNearestFrameIndex(frames, 175), 2);
    assert.equal(findNearestFrameIndex(frames, 400), 3);
    assert.equal(findNearestFrameIndex(frames, 9000), 3);
  });

  it('advances playback clock proportionally across 0.5x, 1x, 1.5x, and 2x speeds', () => {
    assert.deepEqual(advancePlaybackTime(1000, 200, 5000, 0.5, false), {
      nextTimeMs: 1100,
      reachedEnd: false,
      looped: false,
    });
    assert.deepEqual(advancePlaybackTime(1000, 200, 5000, 1, false), {
      nextTimeMs: 1200,
      reachedEnd: false,
      looped: false,
    });
    assert.deepEqual(advancePlaybackTime(1000, 200, 5000, 1.5, false), {
      nextTimeMs: 1300,
      reachedEnd: false,
      looped: false,
    });
    assert.deepEqual(advancePlaybackTime(1000, 200, 5000, 2, false), {
      nextTimeMs: 1400,
      reachedEnd: false,
      looped: false,
    });
  });

  it('handles looping wrap-around and non-loop end clamping cleanly', () => {
    const looped = advancePlaybackTime(950, 150, 1000, 1, true);
    assert.equal(looped.looped, true);
    assert.equal(looped.reachedEnd, false);
    assert.equal(looped.nextTimeMs, 100);

    const stopped = advancePlaybackTime(950, 150, 1000, 1, false);
    assert.equal(stopped.looped, false);
    assert.equal(stopped.reachedEnd, true);
    assert.equal(stopped.nextTimeMs, 1000);

    const pausedDelta = advancePlaybackTime(400, 0, 1000, 2, true);
    assert.equal(pausedDelta.nextTimeMs, 400);
    assert.equal(pausedDelta.reachedEnd, false);
    assert.equal(pausedDelta.looped, false);
  });

  it('formats playback timestamps with tenth-second precision safely', () => {
    assert.equal(formatPlaybackTime(0), '0:00.0');
    assert.equal(formatPlaybackTime(-100), '0:00.0');
    assert.equal(formatPlaybackTime(Number.NaN), '0:00.0');
    assert.equal(formatPlaybackTime(6230), '0:06.2');
    assert.equal(formatPlaybackTime(72550), '1:12.5');
  });
});
