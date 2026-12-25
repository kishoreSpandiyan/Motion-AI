import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildMotionSequence,
  computeLandmarkMeanConfidence,
  computeMotionFingerprint,
  computeMotionQualityMetrics,
  validateMotionSequence,
} from '../src/features/pose/sequenceBuilder.ts';

function makeLandmarks(offsetX = 0, offsetY = 0, visibility = 0.9) {
  return Array.from({ length: 33 }, (_, i) => ({
    x: 0.3 + offsetX + i * 0.005,
    y: 0.2 + offsetY + i * 0.008,
    z: -0.05 + i * 0.002,
    visibility,
    presence: 0.98,
  }));
}

function makeSequence(frames, fileName = 'clip-a.webm') {
  return buildMotionSequence({
    metadata: {
      fileName,
      fileSize: 500_000,
      mimeType: 'video/webm',
      durationMs: 2000,
      width: 640,
      height: 360,
      estimatedFps: 30,
    },
    smoothing: { enabled: true, windowSize: 5, minVisibility: 0.5 },
    processing: {
      extractionFps: 15,
      processingWidth: 480,
      processingHeight: 270,
      delegate: 'CPU',
      modelName: 'pose_landmarker_lite',
      modelVersion: 'float16/1',
      wasmPackageVersion: '1.5.0',
      minConfidence: 0.5,
      averageInferenceMs: 120,
      elapsedMs: 1500,
    },
    frames,
  });
}

test('computeLandmarkMeanConfidence computes accurate visibility average', () => {
  assert.equal(computeLandmarkMeanConfidence([]), 0);
  const landmarks = [
    { x: 0, y: 0, z: 0, visibility: 0.8 },
    { x: 0, y: 0, z: 0, visibility: 0.4 },
    { x: 0, y: 0, z: 0, visibility: undefined },
  ];
  assert.ok(Math.abs(computeLandmarkMeanConfidence(landmarks) - 0.6) < 1e-6);
});

test('buildMotionSequence populates versioned schema and honest quality metrics', () => {
  const frames = [
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: true,
      confidence: 0.9,
      landmarks: makeLandmarks(0, 0, 0.9),
      worldLandmarks: makeLandmarks(0, 0, 0.9),
    },
    {
      frameIndex: 1,
      timestampMs: 67,
      processingTimestampMs: 67,
      detected: false,
      confidence: 0,
      landmarks: [],
      worldLandmarks: [],
    },
    {
      frameIndex: 2,
      timestampMs: 133,
      processingTimestampMs: 133,
      detected: true,
      confidence: 0.7,
      landmarks: makeLandmarks(0.1, 0.05, 0.7),
      worldLandmarks: makeLandmarks(0.1, 0.05, 0.7),
    },
  ];

  const seq = makeSequence(frames);
  assert.equal(seq.schema, 'motioncraft.motion-sequence');
  assert.equal(seq.version, '1.1.0');
  assert.equal(seq.frameCount, 3);
  assert.equal(seq.detectedFrameCount, 2);
  assert.equal(seq.missingFrameCount, 1);
  assert.ok(seq.quality);
  assert.ok(Math.abs(seq.quality.detectionRate - 2 / 3) < 1e-6);
  assert.ok(Math.abs(seq.quality.meanVisibility - 0.8) < 1e-6);
  assert.equal(seq.quality.hasWorldLandmarks, true);

  const validation = validateMotionSequence(seq);
  assert.equal(validation.valid, true);
  assert.deepEqual(validation.errors, []);
});

test('validateMotionSequence rejects non-monotonic timestamps and placeholder landmarks', () => {
  const badTimestampSeq = makeSequence([
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 100,
      detected: true,
      landmarks: makeLandmarks(),
      worldLandmarks: [],
    },
    {
      frameIndex: 1,
      timestampMs: 67,
      processingTimestampMs: 100, // NOT strictly increasing
      detected: true,
      landmarks: makeLandmarks(),
      worldLandmarks: [],
    },
  ]);
  assert.equal(validateMotionSequence(badTimestampSeq).valid, false);

  const placeholderSeq = makeSequence([
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: false,
      landmarks: makeLandmarks(), // forbidden on undetected frame
      worldLandmarks: [],
    },
  ]);
  assert.equal(validateMotionSequence(placeholderSeq).valid, false);
});

test('computeMotionQualityMetrics handles 0 detected frames cleanly', () => {
  const metrics = computeMotionQualityMetrics([
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: false,
      landmarks: [],
      worldLandmarks: [],
    },
  ]);
  assert.equal(metrics.detectionRate, 0);
  assert.equal(metrics.meanVisibility, 0);
  assert.equal(metrics.hasWorldLandmarks, false);
});

test('computeMotionFingerprint differentiates distinct trajectories', () => {
  const seqA = makeSequence([
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: true,
      landmarks: makeLandmarks(0, 0),
      worldLandmarks: [],
    },
    {
      frameIndex: 1,
      timestampMs: 67,
      processingTimestampMs: 67,
      detected: true,
      landmarks: makeLandmarks(0.02, 0.05),
      worldLandmarks: [],
    },
  ]);
  const seqB = makeSequence([
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: true,
      landmarks: makeLandmarks(0.25, 0.15),
      worldLandmarks: [],
    },
    {
      frameIndex: 1,
      timestampMs: 67,
      processingTimestampMs: 67,
      detected: true,
      landmarks: makeLandmarks(0.28, 0.25),
      worldLandmarks: [],
    },
  ]);

  const fpA = computeMotionFingerprint(seqA);
  const fpB = computeMotionFingerprint(seqB);
  assert.notEqual(fpA.sampleSignature, fpB.sampleSignature);
  assert.notEqual(fpA.meanNoseX, fpB.meanNoseX);
  assert.notEqual(fpA.hipYRange, fpB.hipYRange);
});
