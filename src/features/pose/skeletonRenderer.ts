import { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { PoseLandmark } from '@/types';

interface RenderRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SkeletonDrawOptions {
  minVisibility?: number;
  showIndices?: boolean;
  pixelRatioCap?: number;
  /** Optional decoded video frame to paint behind the skeleton during live extraction (avoids double video seeks). */
  backgroundFrame?: HTMLCanvasElement | null;
}

/**
 * Computes the rendered image rectangle inside a container that uses object-contain.
 */
export function computeContainedRect(
  containerWidth: number,
  containerHeight: number,
  mediaWidth: number,
  mediaHeight: number,
): RenderRect {
  if (containerWidth <= 0 || containerHeight <= 0 || mediaWidth <= 0 || mediaHeight <= 0) {
    return { x: 0, y: 0, width: containerWidth, height: containerHeight };
  }

  const containerRatio = containerWidth / containerHeight;
  const mediaRatio = mediaWidth / mediaHeight;

  if (mediaRatio > containerRatio) {
    const width = containerWidth;
    const height = containerWidth / mediaRatio;
    return { x: 0, y: (containerHeight - height) / 2, width, height };
  }

  const height = containerHeight;
  const width = containerHeight * mediaRatio;
  return { x: (containerWidth - width) / 2, y: 0, width, height };
}

export function clearOverlayCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

export function drawPoseOverlay(
  canvas: HTMLCanvasElement,
  landmarks: PoseLandmark[],
  mediaWidth: number,
  mediaHeight: number,
  options: SkeletonDrawOptions = {},
): void {
  const { minVisibility = 0.5, pixelRatioCap = 1.5, backgroundFrame = null } = options;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, pixelRatioCap);
  const targetWidth = Math.max(1, Math.round(rect.width * dpr));
  const targetHeight = Math.max(1, Math.round(rect.height * dpr));

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const mediaRect = computeContainedRect(rect.width, rect.height, mediaWidth, mediaHeight);

  if (backgroundFrame) {
    ctx.drawImage(backgroundFrame, mediaRect.x, mediaRect.y, mediaRect.width, mediaRect.height);
  }

  if (landmarks.length !== 33) {
    ctx.restore();
    return;
  }

  const toScreen = (lm: PoseLandmark) => ({
    x: mediaRect.x + lm.x * mediaRect.width,
    y: mediaRect.y + lm.y * mediaRect.height,
    visibility: lm.visibility ?? 1,
  });

  const screenPoints = landmarks.map(toScreen);

  // Draw skeletal connections
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const conn of PoseLandmarker.POSE_CONNECTIONS) {
    const a = screenPoints[conn.start];
    const b = screenPoints[conn.end];
    if (!a || !b) continue;

    const minPairVis = Math.min(a.visibility, b.visibility);
    if (minPairVis < Math.min(0.25, minVisibility * 0.5)) continue;

    const isHigh = minPairVis >= minVisibility;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = isHigh ? 2.6 : 1.6;
    ctx.strokeStyle = isHigh ? 'rgba(124, 58, 237, 0.92)' : 'rgba(167, 139, 250, 0.55)';
    ctx.stroke();
  }

  // Draw landmark joints
  for (let i = 0; i < screenPoints.length; i += 1) {
    const pt = screenPoints[i];
    if (!pt) continue;
    if (pt.visibility < 0.2) continue;

    const isHigh = pt.visibility >= minVisibility;
    const radius = isHigh ? 4.2 : 3.0;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
    if (isHigh) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#7C3AED';
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
      ctx.stroke();
    }
  }

  ctx.restore();
}
