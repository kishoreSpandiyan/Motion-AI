/**
 * Pinned MediaPipe runtime and model versions for reproducible browser inference.
 */
export const MEDIAPIPE_PACKAGE_VERSION = '1.5.0';
export const POSE_MODEL_NAME = 'pose_landmarker_lite';
export const POSE_MODEL_VERSION = 'float16/1';
export const POSE_MODEL_EXPECTED_BYTES = 5_777_746;
export const POSE_MODEL_SHA256 =
  '59929E1D1EE95287735DDD833B19CF4AC46D29BC7AFDDBBF6753C459690D574A';

/** Self-hosted WASM files copied from @mediapipe/tasks-vision@1.5.0 */
export const POSE_WASM_ROOT = '/mediapipe/wasm';

/** Self-hosted pinned lite model (downloaded from official MediaPipe storage) */
export const POSE_MODEL_ASSET_URL = '/mediapipe/models/pose_landmarker_lite.task';

export const POSE_LANDMARK_NAMES = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index',
] as const;

export const KEY_INSPECTOR_INDICES = [
  0, // nose
  11, // left_shoulder
  12, // right_shoulder
  13, // left_elbow
  14, // right_elbow
  15, // left_wrist
  16, // right_wrist
  23, // left_hip
  24, // right_hip
  25, // left_knee
  26, // right_knee
  27, // left_ankle
  28, // right_ankle
] as const;
