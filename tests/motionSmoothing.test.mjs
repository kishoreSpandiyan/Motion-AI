import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applySmoothingToSequence,
  computeSequenceJitter,
  smoothPoseFrames,
} from '../src/features/retargeting/motionSmoothing.ts';
import {
  buildMotionSequence,
  validateMotionSequence,
} from '../src/features/pose/sequenceBuilder.ts';

function createPoseLandmarks(baseX, baseY, baseZ = 0, visibility = 0.95) {
  return Array.from({ length: 33 }, (_, i) => ({
    x: baseX + i * 0.002,
    y: baseY + i * 0.003,
    z: baseZ,
    visibility,
    presence: 0.99,
  }));
}

function makeFrame(index, timestampMs, landmarks, worldLandmarks = landmarks, detected = true) {
  return {
    frameIndex: index,
    timestampMs,
    processingTimestampMs: timestampMs === 0 ? 1 : timestampMs,
    detected,
    confidence: detected ? 0.95 : 0,
    landmarks: detected ? landmarks : [],
    worldLandmarks: detected ? worldLandmarks : [],
  };
}

test('reduces high-frequency landmark jitter while preserving duration and timestamps', () => {
  const frames = [];
  for (let i = 0; i < 20; i += 1) {
    const smoothTrendX = 0.4 + i * 0.005;
    const jitter = i % 2 === 0 ? 0.018 : -0.018;
    frames.push(makeFrame(i, i * 67, createPoseLandmarks(smoothTrendX + jitter, 0.5)));
  }

  const beforeJitter = computeSequenceJitter(frames);
  const { frames: smoothed, stats } = smoothPoseFrames(frames, {
    enabled: true,
    windowSize: 5,
    minVisibility: 0.5,
    maxGapFrames: 3,
  });

  assert.ok(stats.jitterAfter < beforeJitter * 0.5, `expected strong jitter reduction (${beforeJitter} -> ${stats.jitterAfter})`);
  assert.ok(stats.jitterReductionPercent > 50);

  // Timestamps and indices preserved identically
  for (let i = 0; i < frames.length; i += 1) {
    assert.equal(smoothed[i].frameIndex, frames[i].frameIndex);
    assert.equal(smoothed[i].timestampMs, frames[i].timestampMs);
    assert.equal(smoothed[i].processingTimestampMs, frames[i].processingTimestampMs);
  }
});

test('velocity-aware blending preserves rapid natural movement better than naive flat average', () => {
  // Fast jump pulse at frame 5
  const frames = [];
  for (let i = 0; i < 11; i += 1) {
    const y = i === 5 ? 0.15 : 0.6;
    frames.push(makeFrame(i, i * 67, createPoseLandmarks(0.5, y)));
  }

  const { frames: smoothed } = smoothPoseFrames(frames, {
    enabled: true,
    windowSize: 5,
    minVisibility: 0.5,
    maxGapFrames: 3,
  });

  // Flat 5-frame average would be (4*0.6 + 0.15)/5 = 0.51; velocity-aware blend should move noticeably closer to 0.15
  const peakY = smoothed[5].landmarks[0].y;
  assert.ok(peakY < 0.35, `expected rapid peak to be substantially preserved (got ${peakY})`);
});

test('interpolates short interior gaps proportionally and marks longer or boundary gaps as tracking-lost', () => {
  const frames = [
    // Leading missing frame (must NOT extrapolate)
    makeFrame(0, 0, [], [], false),
    // Valid anchors around a 2-frame interior gap (<= 3 -> interpolate)
    makeFrame(1, 100, createPoseLandmarks(0.2, 0.2)),
    makeFrame(2, 200, [], [], false),
    makeFrame(3, 300, [], [], false),
    makeFrame(4, 400, createPoseLandmarks(0.5, 0.5)),
    // 4-frame interior gap (> maxGapFrames=3 -> tracking-lost)
    makeFrame(5, 500, [], [], false),
    makeFrame(6, 600, [], [], false),
    makeFrame(7, 700, [], [], false),
    makeFrame(8, 800, [], [], false),
    makeFrame(9, 900, createPoseLandmarks(0.6, 0.6)),
    // Trailing missing frame (must NOT extrapolate)
    makeFrame(10, 1000, [], [], false),
  ];

  const { frames: out, stats } = smoothPoseFrames(frames, {
    enabled: true,
    windowSize: 1, // Isolate gap interpolation math cleanly
    minVisibility: 0.5,
    maxGapFrames: 3,
  });

  // Leading & trailing stay tracking-lost
  assert.equal(out[0].detected, false);
  assert.equal(out[0].trackingStatus, 'tracking-lost');
  assert.equal(out[10].detected, false);
  assert.equal(out[10].trackingStatus, 'tracking-lost');

  // Short interior gap interpolated proportionally (1/3 and 2/3 between 0.2 and 0.5)
  assert.equal(out[2].detected, true);
  assert.equal(out[2].interpolated, true);
  assert.equal(out[2].trackingStatus, 'interpolated');
  assert.ok(Math.abs(out[2].landmarks[0].x - 0.3) < 1e-4);
  assert.ok(Math.abs(out[3].landmarks[0].x - 0.4) < 1e-4);
  assert.ok(out[2].landmarks[0].visibility < frames[1].landmarks[0].visibility);

  // Longer 4-frame gap stays honestly lost
  for (let i = 5; i <= 8; i += 1) {
    assert.equal(out[i].detected, false);
    assert.equal(out[i].trackingStatus, 'tracking-lost');
    assert.equal(out[i].landmarks.length, 0);
  }

  assert.equal(stats.interpolatedFrames, 2);
  assert.equal(stats.unrecoveredGapFrames, 6); // 1 leading + 4 long gap + 1 trailing
});

test('suppresses low-confidence outlier spikes and sanitizes NaN / Infinity coordinates', () => {
  const frames = [
    makeFrame(0, 0, createPoseLandmarks(0.5, 0.5, 0, 0.95)),
    makeFrame(1, 67, createPoseLandmarks(0.5, 0.5, 0, 0.95)),
    // Low-confidence wild spike on frame 2
    makeFrame(2, 134, createPoseLandmarks(0.95, 0.95, 0, 0.1)),
    // Invalid NaN / Infinity landmark on frame 3 (must be sanitized & excluded)
    makeFrame(
      3,
      201,
      createPoseLandmarks(0.5, 0.5, 0, 0.95).map((lm, idx) =>
        idx === 0 ? { x: Number.NaN, y: Number.POSITIVE_INFINITY, z: 0, visibility: 0.9 } : lm,
      ),
    ),
    makeFrame(4, 268, createPoseLandmarks(0.5, 0.5, 0, 0.95)),
  ];

  const { frames: out, stats } = smoothPoseFrames(frames, {
    enabled: true,
    windowSize: 5,
    minVisibility: 0.5,
    maxGapFrames: 3,
  });

  assert.ok(stats.sanitizedLandmarks >= 2);
  // All output coordinates must be finite
  for (const frame of out) {
    if (!frame.detected) continue;
    for (const lm of frame.landmarks) {
      assert.ok(Number.isFinite(lm.x) && Number.isFinite(lm.y) && Number.isFinite(lm.z));
    }
  }
  // Low-confidence spike at frame 2 pulled back near true 0.5 position
  assert.ok(out[2].landmarks[0].x < 0.62, `expected low-confidence spike suppressed (got ${out[2].landmarks[0].x})`);
});

test('applySmoothingToSequence retains untouched rawFrames and allows toggling off cleanly', () => {
  const raw = [];
  for (let i = 0; i < 10; i += 1) {
    const jitter = i % 2 === 0 ? 0.02 : -0.02;
    raw.push(makeFrame(i, i * 67, createPoseLandmarks(0.4 + jitter, 0.5)));
  }
  const originalNoseX0 = raw[0].landmarks[0].x;

  const baseSeq = buildMotionSequence({
    metadata: {
      fileName: 'test.webm',
      fileSize: 1000,
      mimeType: 'video/webm',
      durationMs: 603,
      width: 640,
      height: 360,
      estimatedFps: 30,
    },
    smoothing: { enabled: true, windowSize: 5, minVisibility: 0.5, maxGapFrames: 3 },
    processing: {
      extractionFps: 15,
      processingWidth: 480,
      processingHeight: 270,
      delegate: 'CPU',
      modelName: 'pose_landmarker_lite',
      modelVersion: 'float16/1',
      wasmPackageVersion: '1.5.0',
      minConfidence: 0.5,
      averageInferenceMs: 100,
      elapsedMs: 1000,
    },
    frames: raw,
  });

  const smoothed = applySmoothingToSequence(baseSeq, {
    enabled: true,
    windowSize: 5,
    minVisibility: 0.5,
    maxGapFrames: 3,
  });

  assert.ok(smoothed.rawFrames);
  assert.equal(smoothed.rawFrames[0].landmarks[0].x, originalNoseX0);
  assert.notEqual(smoothed.frames[0].landmarks[0].x, originalNoseX0);
  assert.equal(smoothed.durationMs, baseSeq.durationMs);
  assert.equal(validateMotionSequence(smoothed).valid, true);

  // Re-applying with enabled: false restores untouched raw coordinates
  const restored = applySmoothingToSequence(smoothed, {
    enabled: false,
    windowSize: 5,
    minVisibility: 0.5,
    maxGapFrames: 3,
  });
  assert.equal(restored.frames[0].landmarks[0].x, originalNoseX0);
  assert.equal(restored.smoothingStats.jitterReductionPercent, 0);
});
