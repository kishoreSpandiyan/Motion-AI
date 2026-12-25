import type {
  MotionSequence,
  PoseFrame,
  PoseLandmark,
  SmoothingConfig,
  SmoothingStats,
} from '../../types/motion.ts';

const LANDMARK_COUNT = 33;
const DEFAULT_MAX_GAP_FRAMES = 3;

export interface SmoothFramesResult {
  frames: PoseFrame[];
  stats: SmoothingStats;
}

function isFiniteLandmark(lm: PoseLandmark | undefined): lm is PoseLandmark {
  return (
    lm !== undefined &&
    Number.isFinite(lm.x) &&
    Number.isFinite(lm.y) &&
    Number.isFinite(lm.z)
  );
}

function cloneLandmark(lm: PoseLandmark): PoseLandmark {
  return {
    x: lm.x,
    y: lm.y,
    z: lm.z,
    ...(lm.visibility !== undefined && Number.isFinite(lm.visibility)
      ? { visibility: lm.visibility }
      : {}),
    ...(lm.presence !== undefined && Number.isFinite(lm.presence)
      ? { presence: lm.presence }
      : {}),
  };
}

function cloneFrame(frame: PoseFrame): PoseFrame {
  return {
    ...frame,
    landmarks: frame.landmarks.map(cloneLandmark),
    worldLandmarks: frame.worldLandmarks.map(cloneLandmark),
  };
}

function normalizeWindowSize(windowSize: number): number {
  const clamped = Math.max(1, Math.min(15, Math.round(windowSize || 1)));
  return clamped % 2 === 0 ? clamped + 1 : clamped;
}

function meanVisibility(landmarks: PoseLandmark[]): number {
  let sum = 0;
  let count = 0;
  for (const lm of landmarks) {
    if (typeof lm.visibility === 'number' && Number.isFinite(lm.visibility)) {
      sum += lm.visibility;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 0;
}

/**
 * Measures temporal jitter as the mean magnitude of discrete acceleration
 * (second finite difference) across consecutive valid detected triplets.
 */
export function computeSequenceJitter(frames: PoseFrame[]): number {
  let totalAccel = 0;
  let sampleCount = 0;

  for (let i = 1; i < frames.length - 1; i += 1) {
    const prev = frames[i - 1]!;
    const curr = frames[i]!;
    const next = frames[i + 1]!;
    if (
      !prev.detected ||
      !curr.detected ||
      !next.detected ||
      prev.landmarks.length !== LANDMARK_COUNT ||
      curr.landmarks.length !== LANDMARK_COUNT ||
      next.landmarks.length !== LANDMARK_COUNT
    ) {
      continue;
    }

    for (let j = 0; j < LANDMARK_COUNT; j += 1) {
      const a = prev.landmarks[j];
      const b = curr.landmarks[j];
      const c = next.landmarks[j];
      if (!isFiniteLandmark(a) || !isFiniteLandmark(b) || !isFiniteLandmark(c)) continue;

      const ax = c.x - 2 * b.x + a.x;
      const ay = c.y - 2 * b.y + a.y;
      const az = c.z - 2 * b.z + a.z;
      totalAccel += Math.sqrt(ax * ax + ay * ay + az * az);
      sampleCount += 1;
    }
  }

  return sampleCount > 0 ? totalAccel / sampleCount : 0;
}

function sanitizeLandmarkArray(
  landmarks: PoseLandmark[],
): { sanitized: PoseLandmark[]; invalidCount: number } {
  if (landmarks.length !== LANDMARK_COUNT) {
    return { sanitized: [], invalidCount: landmarks.length > 0 ? landmarks.length : 0 };
  }

  let invalidCount = 0;
  const sanitized = landmarks.map((lm) => {
    if (!isFiniteLandmark(lm)) {
      invalidCount += 1;
      return { x: Number.NaN, y: Number.NaN, z: Number.NaN, visibility: 0, presence: 0 };
    }
    return cloneLandmark(lm);
  });

  return { sanitized, invalidCount };
}

function interpolateLandmarkArray(
  prevArr: PoseLandmark[],
  nextArr: PoseLandmark[],
  alpha: number,
): PoseLandmark[] {
  if (prevArr.length !== LANDMARK_COUNT || nextArr.length !== LANDMARK_COUNT) {
    return [];
  }
  const result: PoseLandmark[] = [];
  for (let j = 0; j < LANDMARK_COUNT; j += 1) {
    const a = prevArr[j];
    const b = nextArr[j];
    if (!isFiniteLandmark(a) || !isFiniteLandmark(b)) {
      return [];
    }
    const visA = typeof a.visibility === 'number' && Number.isFinite(a.visibility) ? a.visibility : 0.5;
    const visB = typeof b.visibility === 'number' && Number.isFinite(b.visibility) ? b.visibility : 0.5;
    const presA = typeof a.presence === 'number' && Number.isFinite(a.presence) ? a.presence : visA;
    const presB = typeof b.presence === 'number' && Number.isFinite(b.presence) ? b.presence : visB;

    // Attenuate interpolated visibility honestly so consumers know it was bridged
    const attenuatedVis = Math.min(visA, visB) * 0.65;
    const attenuatedPres = Math.min(presA, presB) * 0.75;

    result.push({
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha,
      z: a.z + (b.z - a.z) * alpha,
      visibility: attenuatedVis,
      presence: attenuatedPres,
    });
  }
  return result;
}

function smoothLandmarkSpace(
  frames: PoseFrame[],
  accessor: (frame: PoseFrame) => PoseLandmark[],
  windowSize: number,
  minVisibility: number,
  velocityThreshold: number,
): PoseLandmark[][] {
  const half = Math.floor(windowSize / 2);
  const sigma = Math.max(0.75, half / 1.5);
  const twoSigmaSq = 2 * sigma * sigma;

  return frames.map((frame, i) => {
    const centerArr = accessor(frame);
    if (!frame.detected || centerArr.length !== LANDMARK_COUNT) {
      return [];
    }

    const out: PoseLandmark[] = new Array(LANDMARK_COUNT);
    for (let j = 0; j < LANDMARK_COUNT; j += 1) {
      const center = centerArr[j];
      const centerValid = isFiniteLandmark(center);
      const centerVis =
        centerValid && typeof center.visibility === 'number' && Number.isFinite(center.visibility)
          ? center.visibility
          : centerValid
            ? 0.5
            : 0;

      let weightSum = 0;
      let sx = 0;
      let sy = 0;
      let sz = 0;

      for (let k = Math.max(0, i - half); k <= Math.min(frames.length - 1, i + half); k += 1) {
        const neighborFrame = frames[k]!;
        if (!neighborFrame.detected) continue;
        const neighborArr = accessor(neighborFrame);
        if (neighborArr.length !== LANDMARK_COUNT) continue;
        const neighbor = neighborArr[j];
        if (!isFiniteLandmark(neighbor)) continue;

        const dist = k - i;
        const gaussian = Math.exp(-(dist * dist) / twoSigmaSq);
        const vis =
          typeof neighbor.visibility === 'number' && Number.isFinite(neighbor.visibility)
            ? neighbor.visibility
            : 0.5;

        // Heavily down-weight low-confidence landmarks so noisy outliers don't pull good frames
        const confWeight =
          vis >= minVisibility
            ? 0.2 + 0.8 * vis
            : Math.max(0.02, vis * 0.12);

        const weight = gaussian * confWeight;
        sx += neighbor.x * weight;
        sy += neighbor.y * weight;
        sz += neighbor.z * weight;
        weightSum += weight;
      }

      if (weightSum <= 0) {
        out[j] = centerValid
          ? cloneLandmark(center)
          : { x: 0, y: 0, z: 0, visibility: 0, presence: 0 };
        continue;
      }

      const filteredX = sx / weightSum;
      const filteredY = sy / weightSum;
      const filteredZ = sz / weightSum;

      // Velocity-aware blend: preserve snappy natural movement while killing stationary jitter
      if (centerValid && centerVis >= minVisibility) {
        let maxSpeed = 0;
        if (i > 0 && frames[i - 1]!.detected) {
          const prevLm = accessor(frames[i - 1]!)[j];
          if (isFiniteLandmark(prevLm)) {
            maxSpeed = Math.max(
              maxSpeed,
              Math.hypot(center.x - prevLm.x, center.y - prevLm.y, center.z - prevLm.z),
            );
          }
        }
        if (i < frames.length - 1 && frames[i + 1]!.detected) {
          const nextLm = accessor(frames[i + 1]!)[j];
          if (isFiniteLandmark(nextLm)) {
            maxSpeed = Math.max(
              maxSpeed,
              Math.hypot(nextLm.x - center.x, nextLm.y - center.y, nextLm.z - center.z),
            );
          }
        }

        // At low speed -> blend 100% filtered; at high speed -> retain more of raw position
        const rawBlend = Math.min(0.65, Math.max(0, (maxSpeed - velocityThreshold) / (velocityThreshold * 3)));
        out[j] = {
          x: filteredX * (1 - rawBlend) + center.x * rawBlend,
          y: filteredY * (1 - rawBlend) + center.y * rawBlend,
          z: filteredZ * (1 - rawBlend) + center.z * rawBlend,
          ...(center.visibility !== undefined ? { visibility: center.visibility } : {}),
          ...(center.presence !== undefined ? { presence: center.presence } : {}),
        };
      } else {
        out[j] = {
          x: filteredX,
          y: filteredY,
          z: filteredZ,
          ...(centerValid && center.visibility !== undefined
            ? { visibility: center.visibility }
            : { visibility: centerVis }),
          ...(centerValid && center.presence !== undefined ? { presence: center.presence } : {}),
        };
      }
    }

    return out;
  });
}

/**
 * Dedicated temporal smoothing engine for captured body landmarks.
 * - Preserves frameIndex, timestampMs, processingTimestampMs, and sequence duration.
 * - Interpolates only short interior missing gaps (<= maxGapFrames) proportionally to timestamps.
 * - Leaves longer gaps and leading/trailing missing frames explicitly marked as tracking-lost.
 * - Down-weights low-confidence landmarks and excludes invalid non-finite coordinates.
 * - Applies Gaussian + velocity-aware temporal filtering to reduce jitter without flattening real motion.
 */
export function smoothPoseFrames(
  rawFrames: PoseFrame[],
  config: SmoothingConfig,
): SmoothFramesResult {
  const windowSize = normalizeWindowSize(config.windowSize);
  const minVisibility = Math.max(0.05, Math.min(0.95, config.minVisibility));
  const maxGapFrames = Math.max(
    0,
    Math.min(6, Math.round(config.maxGapFrames ?? DEFAULT_MAX_GAP_FRAMES)),
  );

  // Clone and sanitize raw inputs without mutating caller data
  let sanitizedLandmarks = 0;
  const working: PoseFrame[] = rawFrames.map((frame) => {
    const imgSan = sanitizeLandmarkArray(frame.landmarks);
    const worldSan = sanitizeLandmarkArray(frame.worldLandmarks);
    sanitizedLandmarks += imgSan.invalidCount + worldSan.invalidCount;

    const allImageInvalid =
      frame.detected && imgSan.sanitized.length === LANDMARK_COUNT && imgSan.invalidCount === LANDMARK_COUNT;

    if (!frame.detected || imgSan.sanitized.length !== LANDMARK_COUNT || allImageInvalid) {
      return {
        ...frame,
        detected: false,
        interpolated: false,
        trackingStatus: 'tracking-lost' as const,
        confidence: 0,
        landmarks: [],
        worldLandmarks: [],
      };
    }

    return {
      ...frame,
      detected: true,
      interpolated: false,
      trackingStatus: 'detected' as const,
      confidence: meanVisibility(imgSan.sanitized),
      landmarks: imgSan.sanitized,
      worldLandmarks: worldSan.sanitized.length === LANDMARK_COUNT ? worldSan.sanitized : [],
    };
  });

  const jitterBefore = computeSequenceJitter(working);

  if (!config.enabled) {
    const unrecovered = working.filter((f) => !f.detected).length;
    return {
      frames: working,
      stats: {
        enabled: false,
        windowSize,
        minVisibility,
        maxGapFrames,
        interpolatedFrames: 0,
        unrecoveredGapFrames: unrecovered,
        sanitizedLandmarks,
        jitterBefore,
        jitterAfter: jitterBefore,
        jitterReductionPercent: 0,
      },
    };
  }

  // Step 1: Interpolate ONLY short interior missing gaps (bounded by real detections on both sides)
  let interpolatedFrames = 0;
  let unrecoveredGapFrames = 0;

  let idx = 0;
  while (idx < working.length) {
    if (working[idx]!.detected) {
      idx += 1;
      continue;
    }

    const gapStart = idx;
    while (idx < working.length && !working[idx]!.detected) {
      idx += 1;
    }
    const gapEnd = idx - 1;
    const gapLength = gapEnd - gapStart + 1;

    const prevFrame = gapStart > 0 ? working[gapStart - 1]! : null;
    const nextFrame = idx < working.length ? working[idx]! : null;
    const canInterpolate =
      prevFrame !== null &&
      nextFrame !== null &&
      prevFrame.detected &&
      nextFrame.detected &&
      gapLength <= maxGapFrames &&
      nextFrame.timestampMs > prevFrame.timestampMs;

    if (!canInterpolate) {
      unrecoveredGapFrames += gapLength;
      continue;
    }

    const totalDelta = nextFrame.timestampMs - prevFrame.timestampMs;
    for (let g = gapStart; g <= gapEnd; g += 1) {
      const targetFrame = working[g]!;
      const alpha = Math.max(
        0,
        Math.min(1, (targetFrame.timestampMs - prevFrame.timestampMs) / totalDelta),
      );

      const interpImage = interpolateLandmarkArray(prevFrame.landmarks, nextFrame.landmarks, alpha);
      if (interpImage.length !== LANDMARK_COUNT) {
        unrecoveredGapFrames += 1;
        continue;
      }

      const interpWorld =
        prevFrame.worldLandmarks.length === LANDMARK_COUNT &&
        nextFrame.worldLandmarks.length === LANDMARK_COUNT
          ? interpolateLandmarkArray(prevFrame.worldLandmarks, nextFrame.worldLandmarks, alpha)
          : [];

      working[g] = {
        ...targetFrame,
        detected: true,
        interpolated: true,
        trackingStatus: 'interpolated',
        confidence: meanVisibility(interpImage),
        landmarks: interpImage,
        worldLandmarks: interpWorld,
      };
      interpolatedFrames += 1;
    }
  }

  // Step 2: Apply velocity-aware Gaussian temporal smoothing if windowSize > 1
  let finalFrames = working;
  if (windowSize > 1) {
    const smoothedImage = smoothLandmarkSpace(
      working,
      (f) => f.landmarks,
      windowSize,
      minVisibility,
      0.045, // normalized image-space per-frame speed threshold
    );
    const smoothedWorld = smoothLandmarkSpace(
      working,
      (f) => f.worldLandmarks,
      windowSize,
      minVisibility,
      0.08, // metric world-space (meters/frame) speed threshold
    );

    finalFrames = working.map((frame, i) => {
      if (!frame.detected) {
        return frame;
      }
      const nextImage = smoothedImage[i]!;
      const nextWorld = smoothedWorld[i]!;
      return {
        ...frame,
        landmarks: nextImage,
        worldLandmarks: nextWorld,
        confidence: meanVisibility(nextImage),
      };
    });
  }

  const jitterAfter = computeSequenceJitter(finalFrames);
  const reduction =
    jitterBefore > 0
      ? Math.max(0, Math.min(100, ((jitterBefore - jitterAfter) / jitterBefore) * 100))
      : 0;

  return {
    frames: finalFrames,
    stats: {
      enabled: true,
      windowSize,
      minVisibility,
      maxGapFrames,
      interpolatedFrames,
      unrecoveredGapFrames,
      sanitizedLandmarks,
      jitterBefore,
      jitterAfter,
      jitterReductionPercent: Number(reduction.toFixed(1)),
    },
  };
}

/**
 * Applies temporal smoothing to a MotionSequence while always retaining
 * the untouched original captures in `rawFrames` and preserving timestamps/duration.
 */
export function applySmoothingToSequence(
  sequence: MotionSequence,
  config: SmoothingConfig,
): MotionSequence {
  const sourceRaw = (sequence.rawFrames ?? sequence.frames).map(cloneFrame);
  const { frames: processedFrames, stats } = smoothPoseFrames(sourceRaw, config);

  const detectedCount = processedFrames.filter((f) => f.detected).length;
  const missingCount = processedFrames.length - detectedCount;
  const hasWorld = processedFrames.some((f) => f.worldLandmarks.length === LANDMARK_COUNT);

  let visSum = 0;
  let visCount = 0;
  for (const frame of processedFrames) {
    if (frame.detected && typeof frame.confidence === 'number') {
      visSum += frame.confidence;
      visCount += 1;
    }
  }

  return {
    ...sequence,
    smoothing: {
      enabled: stats.enabled,
      windowSize: stats.windowSize,
      minVisibility: stats.minVisibility,
      maxGapFrames: stats.maxGapFrames,
    },
    frames: processedFrames,
    rawFrames: sourceRaw,
    smoothingStats: stats,
    detectedFrameCount: detectedCount,
    missingFrameCount: missingCount,
    quality: {
      totalFrames: processedFrames.length,
      detectedFrames: detectedCount,
      missingFrames: missingCount,
      detectionRate: processedFrames.length > 0 ? detectedCount / processedFrames.length : 0,
      meanVisibility: visCount > 0 ? visSum / visCount : 0,
      hasWorldLandmarks: hasWorld,
    },
  };
}
