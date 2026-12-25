import type { CharacterId } from '../../types/character.ts';

export type CameraPresetId = 'default' | 'front' | 'back' | 'left' | 'right';

export interface CameraTargetSpec {
  target: [number, number, number];
  distance: number;
  elevation: number;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export const MIN_CAMERA_DISTANCE = 1.25;
export const MAX_CAMERA_DISTANCE = 7.5;
export const MIN_POLAR_ANGLE = 0.12;
export const MAX_POLAR_ANGLE = Math.PI / 2 - 0.04;

/**
 * Character-calibrated orbit targets so every rig stays centered vertically
 * across 360° horizontal rotation without clipping or drifting off-center.
 */
export const CHARACTER_CAMERA_SPECS: Record<CharacterId, CameraTargetSpec> = {
  robot: { target: [0, 0.78, 0], distance: 3.95, elevation: 0.42 },
  cartoon: { target: [0, 0.74, 0], distance: 3.55, elevation: 0.38 },
  skeleton: { target: [0, 0.76, 0], distance: 3.75, elevation: 0.4 },
  realistic: { target: [0, 0.78, 0], distance: 3.65, elevation: 0.4 },
};

/**
 * Computes a world-space camera position & orbit target for the requested view preset,
 * clamped safely above the floor plane (y >= 0.25 m) and within distance limits.
 */
export function getCameraPoseForPreset(
  preset: CameraPresetId,
  characterId: CharacterId,
): CameraPose {
  const spec = CHARACTER_CAMERA_SPECS[characterId] ?? CHARACTER_CAMERA_SPECS.skeleton;
  const dist = Math.max(MIN_CAMERA_DISTANCE, Math.min(MAX_CAMERA_DISTANCE, spec.distance));
  const target: [number, number, number] = [...spec.target];
  const baseY = Math.max(0.25, target[1] + spec.elevation);

  switch (preset) {
    case 'front':
      return {
        position: [0, Math.max(0.25, target[1] + 0.16), dist],
        target,
      };
    case 'back':
      return {
        position: [0, Math.max(0.25, target[1] + 0.16), -dist],
        target,
      };
    case 'right':
      return {
        position: [dist, Math.max(0.25, target[1] + 0.16), 0],
        target,
      };
    case 'left':
      return {
        position: [-dist, Math.max(0.25, target[1] + 0.16), 0],
        target,
      };
    case 'default':
    default: {
      // Establishing 3/4 view (~32° azimuth) showing depth & posture clearly
      const azimuth = (32 * Math.PI) / 180;
      const horizontal = dist * Math.cos(0.18);
      return {
        position: [
          Number((horizontal * Math.sin(azimuth)).toFixed(4)),
          Number(baseY.toFixed(4)),
          Number((horizontal * Math.cos(azimuth)).toFixed(4)),
        ],
        target,
      };
    }
  }
}

export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}
