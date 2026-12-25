export interface FaqEntry {
  id: string;
  topic: string;
  keywords: string[];
  phrases: string[];
  answer: string;
}

export const SUGGESTED_QUESTIONS: readonly string[] = [
  'What video formats and limits are supported?',
  'How does the motion capture workflow work?',
  'Which character rigs can I switch between?',
  'How do I export JSON or animated GLB files?',
  'How can I improve pose tracking accuracy?',
  'Pose detection is missing frames — what should I check?',
];

export const FAQ_ENTRIES: readonly FaqEntry[] = [
  {
    id: 'video-requirements',
    topic: 'Video Requirements',
    keywords: ['video', 'format', 'formats', 'mp4', 'webm', 'mov', 'size', 'limit', 'duration', 'length', 'codec', 'mb', 'seconds', 'upload'],
    phrases: ['video format', 'video requirement', 'file size', 'max duration', 'supported video'],
    answer:
      'MotionCraft AI accepts browser-supported **MP4** and **WebM** videos (such as H.264, VP8, or VP9) up to **150 MB** and **120 seconds** long. Use a clip showing **one clear human subject**—everything is decoded locally in your browser and never uploaded externally.',
  },
  {
    id: 'workflow',
    topic: 'Motion Capture Workflow',
    keywords: ['workflow', 'steps', 'process', 'pipeline', 'start', 'work', 'how', 'generate'],
    phrases: ['how does it work', 'motion capture workflow', 'step by step', 'getting started'],
    answer:
      'The studio follows 8 local steps:\n1. **Upload Video** (validate MP4/WebM)\n2. **Extract Frames** (configurable 12–30 FPS)\n3. **Detect Human Pose** (MediaPipe Pose Landmarker)\n4. **Track Body Keypoints** (33 2D & 3D world landmarks)\n5. **Smooth Motion** (velocity-aware Gaussian filter)\n6. **Retarget Motion** (quaternion joint rotations)\n7. **Preview 3D Animation** (synchronized video + 3D stage)\n8. **Export** (versioned JSON or verified animated GLB).',
  },
  {
    id: 'characters',
    topic: 'Character Selection',
    keywords: ['character', 'characters', 'rig', 'rigs', 'robot', 'cartoon', 'skeleton', 'realistic', 'human', 'switch', 'shibu', 'unit-m', 'model', 'models'],
    phrases: ['character rig', 'switch character', 'unit-m robot', 'realistic human', 'shibu cartoon'],
    answer:
      'You can switch instantly between four rigs without reprocessing your video or losing playback position:\n• **Unit-M Robot** — articulated procedural mech (supports GLB export)\n• **Shibu Cartoon** — CC0-licensed skinned stylized 3D cartoon (supports GLB export)\n• **3D Skeleton** — diagnostic joint/bone rig for checking tracking accuracy\n• **Realistic Human** — MIT-licensed realistic skinned 3D humanoid (supports GLB export).',
  },
  {
    id: 'playback',
    topic: 'Animation Playback',
    keywords: ['play', 'pause', 'playback', 'speed', 'loop', 'restart', 'seek', 'scrub', 'timeline', 'fullscreen', 'camera', 'orbit', 'zoom', 'reset', 'overlay', 'shortcut', 'shortcuts'],
    phrases: ['playback control', 'playback speed', 'keyboard shortcut', 'reset camera', 'skeleton overlay'],
    answer:
      'Motion Studio uses a single shared playback clock to keep the video and 3D rig synchronized:\n• **Play/Pause** (`Space`), **Restart** (`R`), **Fullscreen Preview** (`F`)\n• **Arrow keys** step frame-by-frame while paused or seek ±1s during playback\n• **Speed buttons:** `0.5×`, `1×`, `1.5×`, `2×`\n• **Loop toggle**, **Timeline scrubber**, and **Skeleton Overlay toggle**\n• **3D Camera:** drag to orbit, scroll to zoom, or click the reset icon in the top-right corner.',
  },
  {
    id: 'export',
    topic: 'Motion Export',
    keywords: ['export', 'exports', 'download', 'json', 'glb', 'gltf', 'blender', 'unity', 'fbx', 'bvh', 'verified', 'rotation', 'rotations'],
    phrases: ['export json', 'export glb', 'animated glb', 'motion export', 'export history'],
    answer:
      'MotionCraft AI supports two verified export formats:\n• **JSON Motion Data (`v1.0.0`):** Timestamped 2D/3D landmarks, smoothing diagnostics, bone hierarchy, and computed quaternion joint rotations.\n• **Animated GLB (`glTF 2.0`):** Available for **Unit-M Robot**, **Shibu Cartoon**, and **Realistic Human**. Every GLB is automatically reloaded and verified with `GLTFLoader` before download.\n\nAll exports are logged on the **Exports** page for offline re-download when storage quota permits. Unsupported formats like FBX or BVH are not offered.',
  },
  {
    id: 'troubleshooting',
    topic: 'Pose Detection Troubleshooting',
    keywords: ['troubleshoot', 'error', 'fail', 'failed', 'missing', 'lost', 'slow', 'lag', 'cpu', 'gpu', 'wasm', 'crash', 'stuck', 'tracking-lost', 'blank', 'codec'],
    phrases: ['missing detection', 'missing frames', 'not detecting', 'pose detection failed', 'tracking lost'],
    answer:
      'If pose detection misses frames or runs slowly:\n1. Turn on **Force CPU Delegate** in Motion Studio if WebGL/GPU initialization fails.\n2. Lower **Frame Sampling Rate** to **12 FPS** for smoother laptop performance.\n3. Increase **Short Gap Fill** (`2–5 frames`) in Motion Smoothing to bridge brief occlusions—longer gaps remain honestly marked `tracking-lost`.\n4. Confirm your video uses a browser-playable codec (H.264 MP4 or VP8/VP9 WebM) and isn’t corrupt.\n5. Use **Cancel → Retry** if a run stalls.',
  },
  {
    id: 'accuracy',
    topic: 'Tracking Accuracy Tips',
    keywords: ['accuracy', 'tip', 'tips', 'better', 'improve', 'jitter', 'smooth', 'smoothing', 'lighting', 'camera', 'clothes', 'angle', 'occlusion'],
    phrases: ['better tracking', 'improve accuracy', 'reduce jitter', 'best results'],
    answer:
      'For cleaner 3D motion capture:\n• Keep the **full body inside the frame** (head to feet) with steady camera placement.\n• Record in **even, bright lighting** with strong contrast between clothing and background.\n• Avoid baggy clothing, severe motion blur, or other people crossing behind the subject.\n• Tune **Motion Smoothing** (`Window 5–9 frames`, `Min Visibility 0.5`) and toggle **Smoothed vs Raw** to check jitter reduction without over-smoothing fast moves.',
  },
  {
    id: 'features',
    topic: 'MotionCraft AI Features',
    keywords: ['feature', 'features', 'about', 'privacy', 'private', 'local', 'indexeddb', 'offline', 'save', 'project', 'projects', 'storage', 'settings'],
    phrases: ['what is motioncraft', 'privacy', 'local storage', 'saved project'],
    answer:
      'MotionCraft AI is a **local-first, privacy-preserving** web motion capture studio:\n• Real **MediaPipe Pose Landmarker** running strictly in your browser\n• **Motion smoothing** with raw data retention & live comparison\n• Interactive **3D Skeleton, Robot, and Cartoon** character playback\n• Local **IndexedDB** project management (thumbnails, rename, search, reopen, delete)\n• Versioned **JSON** & reload-verified **GLB** exports\n• Persistent **Settings** for quality, playback speed, smoothing, and local data cleanup.\n\nYour videos are never uploaded to external servers or this chatbot.',
  },
];

export interface LocalFaqReply {
  reply: string;
  topic: string;
}

/**
 * Deterministic local FAQ matcher used whenever the Groq server endpoint is
 * unconfigured, unreachable, or returns an error.
 */
export function getLocalFaqReply(question: string): LocalFaqReply {
  const normalized = question.toLowerCase().trim();

  if (!normalized) {
    return {
      topic: 'Getting Started',
      reply:
        'Ask me about **video requirements**, the **motion capture workflow**, **character rigs**, **playback controls**, **JSON/GLB exports**, or **tracking accuracy tips**.',
    };
  }

  // Quick greeting handling
  if (/^(hi|hello|hey|help|good\s+(morning|afternoon|evening))\b/.test(normalized) && normalized.length < 24) {
    return {
      topic: 'Welcome',
      reply:
        'Hi! I’m **Motion Assistant** running in **Local FAQ mode**. I can help with video formats, pose capture steps, character switching, playback shortcuts, JSON/GLB exports, and tracking troubleshooting. Tap a suggested question below or type your own!',
    };
  }

  const tokens = normalized.split(/[^a-z0-9-]+/).filter(Boolean);
  let bestEntry: FaqEntry | null = null;
  let bestScore = 0;

  for (const entry of FAQ_ENTRIES) {
    let score = 0;
    for (const phrase of entry.phrases) {
      if (normalized.includes(phrase)) {
        score += 5;
      }
    }
    for (const keyword of entry.keywords) {
      if (tokens.includes(keyword)) {
        score += 2;
      } else if (keyword.length >= 4 && normalized.includes(keyword)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore >= 2) {
    return {
      topic: bestEntry.topic,
      reply: bestEntry.answer,
    };
  }

  return {
    topic: 'General Help',
    reply:
      'I couldn’t find an exact FAQ match for that question. Try asking about:\n• **Video requirements** (MP4/WebM, size, duration)\n• **Motion capture workflow**\n• **Character selection** (Skeleton, Robot, Cartoon)\n• **Playback controls & shortcuts**\n• **JSON & animated GLB exports**\n• **Pose troubleshooting & accuracy tips**.\n\nTo enable open-ended AI answers, configure `GROQ_API_KEY` on the optional server endpoint (`npm run assistant-server`).',
  };
}
