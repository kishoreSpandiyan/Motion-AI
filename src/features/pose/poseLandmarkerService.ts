import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { PoseDelegate, PoseLandmark, PoseLoadProgress } from '@/types';
import {
  POSE_MODEL_ASSET_URL,
  POSE_MODEL_EXPECTED_BYTES,
  POSE_WASM_ROOT,
} from './constants';

export interface PoseServiceOptions {
  allowCpuFallback?: boolean;
  forceCpu?: boolean;
  minPoseDetectionConfidence?: number;
  minPosePresenceConfidence?: number;
  minTrackingConfidence?: number;
  onProgress?: (progress: PoseLoadProgress) => void;
}

export interface FramePoseDetection {
  detected: boolean;
  landmarks: PoseLandmark[];
  worldLandmarks: PoseLandmark[];
  processingTimestampMs: number;
  inferenceMs: number;
}

let cachedModelBuffer: Uint8Array | null = null;
let cachedLandmarker: PoseLandmarker | null = null;
let activeDelegate: PoseDelegate | null = null;
let activeOptionsKey = '';
let lastMonotonicTimestampMs = 0;

async function fetchModelWithProgress(
  onProgress?: (progress: PoseLoadProgress) => void,
): Promise<Uint8Array> {
  if (cachedModelBuffer) {
    onProgress?.({
      stage: 'downloading-model',
      message: 'Using cached pose_landmarker_lite model',
      loadedBytes: cachedModelBuffer.byteLength,
      totalBytes: cachedModelBuffer.byteLength,
      percent: 65,
    });
    return cachedModelBuffer;
  }

  const response = await fetch(POSE_MODEL_ASSET_URL);
  if (!response.ok) {
    throw new Error(
      `Failed to load local pose model (${response.status} ${response.statusText}) from ${POSE_MODEL_ASSET_URL}.`,
    );
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader
    ? Number(contentLengthHeader)
    : POSE_MODEL_EXPECTED_BYTES;

  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    cachedModelBuffer = buffer;
    onProgress?.({
      stage: 'downloading-model',
      message: 'Loaded pose_landmarker_lite model',
      loadedBytes: buffer.byteLength,
      totalBytes: buffer.byteLength,
      percent: 65,
    });
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loadedBytes += value.byteLength;
      const fraction = totalBytes > 0 ? Math.min(1, loadedBytes / totalBytes) : 0;
      onProgress?.({
        stage: 'downloading-model',
        message: 'Downloading pose_landmarker_lite model locally…',
        loadedBytes,
        totalBytes,
        percent: Math.round(fraction * 65),
      });
    }
  }

  const merged = new Uint8Array(loadedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  cachedModelBuffer = merged;
  return merged;
}

function buildOptionsKey(options: Required<Pick<PoseServiceOptions, 'forceCpu' | 'allowCpuFallback' | 'minPoseDetectionConfidence' | 'minPosePresenceConfidence' | 'minTrackingConfidence'>>): string {
  return JSON.stringify(options);
}

export async function ensurePoseLandmarker(
  options: PoseServiceOptions = {},
): Promise<{ landmarker: PoseLandmarker; delegate: PoseDelegate }> {
  const normalized = {
    forceCpu: options.forceCpu ?? false,
    allowCpuFallback: options.allowCpuFallback ?? true,
    minPoseDetectionConfidence: options.minPoseDetectionConfidence ?? 0.5,
    minPosePresenceConfidence: options.minPosePresenceConfidence ?? 0.5,
    minTrackingConfidence: options.minTrackingConfidence ?? 0.5,
  };

  const nextKey = buildOptionsKey(normalized);
  if (cachedLandmarker && activeDelegate && activeOptionsKey === nextKey) {
    options.onProgress?.({
      stage: 'ready',
      message: `Pose Landmarker ready (${activeDelegate})`,
      percent: 100,
    });
    return { landmarker: cachedLandmarker, delegate: activeDelegate };
  }

  disposePoseLandmarker();

  const modelBytes = await fetchModelWithProgress(options.onProgress);

  options.onProgress?.({
    stage: 'initializing-runtime',
    message: 'Initializing MediaPipe WASM runtime…',
    percent: 75,
  });

  const vision = await FilesetResolver.forVisionTasks(POSE_WASM_ROOT);

  const tryCreate = async (delegate: PoseDelegate): Promise<PoseLandmarker> => {
    options.onProgress?.({
      stage: 'initializing-runtime',
      message: `Starting Pose Landmarker (${delegate} delegate)…`,
      percent: delegate === 'GPU' ? 85 : 92,
    });

    // Pass a copy because MediaPipe transfers or mutates buffers in some runtimes
    const modelCopy = modelBytes.slice();

    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetBuffer: modelCopy,
        delegate,
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: normalized.minPoseDetectionConfidence,
      minPosePresenceConfidence: normalized.minPosePresenceConfidence,
      minTrackingConfidence: normalized.minTrackingConfidence,
      outputSegmentationMasks: false,
    });
  };

  let created: PoseLandmarker | null = null;
  let chosenDelegate: PoseDelegate = 'CPU';

  if (normalized.forceCpu) {
    created = await tryCreate('CPU');
    chosenDelegate = 'CPU';
  } else {
    try {
      created = await tryCreate('GPU');
      chosenDelegate = 'GPU';
    } catch (gpuError) {
      if (!normalized.allowCpuFallback) {
        throw gpuError;
      }
      console.warn('[MotionCraft AI] GPU delegate unavailable, falling back to CPU:', gpuError);
      created = await tryCreate('CPU');
      chosenDelegate = 'CPU';
    }
  }

  cachedLandmarker = created;
  activeDelegate = chosenDelegate;
  activeOptionsKey = nextKey;
  lastMonotonicTimestampMs = 0;

  options.onProgress?.({
    stage: 'ready',
    message: `Pose Landmarker ready (${chosenDelegate})`,
    percent: 100,
  });

  return { landmarker: created, delegate: chosenDelegate };
}

/**
 * Computes a strictly increasing timestamp guaranteed never to collide or regress
 * across MediaPipe VIDEO-mode calls for the active PoseLandmarker instance.
 */
export function nextMonotonicTimestamp(requestedTimestampMs: number): number {
  const rounded = Math.max(0, Math.round(requestedTimestampMs));
  const next = rounded > lastMonotonicTimestampMs ? rounded : lastMonotonicTimestampMs + 1;
  lastMonotonicTimestampMs = next;
  return next;
}

export function detectPoseOnCanvas(
  landmarker: PoseLandmarker,
  canvas: HTMLCanvasElement,
  requestedTimestampMs: number,
): FramePoseDetection {
  const processingTimestampMs = nextMonotonicTimestamp(requestedTimestampMs);
  const start = performance.now();
  const result = landmarker.detectForVideo(canvas, processingTimestampMs);
  const inferenceMs = performance.now() - start;

  const firstPose = result.landmarks?.[0] ?? [];
  const firstWorldPose = result.worldLandmarks?.[0] ?? [];
  const detected = firstPose.length === 33;

  return {
    detected,
    landmarks: detected
      ? firstPose.map((lm) => ({
          x: lm.x,
          y: lm.y,
          z: lm.z,
          visibility: lm.visibility,
          presence: lm.presence,
        }))
      : [],
    worldLandmarks:
      detected && firstWorldPose.length === 33
        ? firstWorldPose.map((lm) => ({
            x: lm.x,
            y: lm.y,
            z: lm.z,
            visibility: lm.visibility,
            presence: lm.presence,
          }))
        : [],
    processingTimestampMs,
    inferenceMs,
  };
}

export function disposePoseLandmarker(releaseModelCache = false): void {
  if (cachedLandmarker) {
    try {
      cachedLandmarker.close();
    } catch {
      // Ignore cleanup errors during teardown
    }
    cachedLandmarker = null;
  }
  if (releaseModelCache) {
    cachedModelBuffer = null;
  }
  activeDelegate = null;
  activeOptionsKey = '';
  lastMonotonicTimestampMs = 0;
}
