# MotionCraft AI

A browser-first, privacy-preserving AI motion capture studio that transforms real human movements from uploaded MP4/WebM videos into interactive 3D skeleton, robot, and cartoon character animations.

All video decoding, frame extraction, MediaPipe pose inference, smoothing, retargeting, and 3D playback run locally in the browser—user videos never leave your device.

---

## Core Workflow

```text
Upload Video → Extract Frames → Detect Human Pose → Track Body Keypoints
             → Smooth Motion → Retarget Motion → Preview 3D Animation → Export
```

---

## Features

- **Real Local Pose Capture:** Pretrained MediaPipe Pose Landmarker (`@mediapipe/tasks-vision@1.5.0`, self-hosted WASM + `pose_landmarker_lite/float16/1`) detects 33 2D image landmarks and 33 metric 3D world landmarks per frame with strictly increasing processing timestamps and automatic CPU (`XNNPACK`) fallback.
- **Velocity-Aware Motion Smoothing:** Confidence-weighted Gaussian temporal filtering reduces jitter without flattening natural speed. Interpolates short interior gaps (`0–5` frames), honestly marks longer gaps as `tracking-lost`, retains untouched `rawFrames`, and offers a live **Smoothed vs Raw** toggle.
- **Interactive 3D Preview & Character Retargeting (4 Options):**
  - **Unit-M Robot** — original articulated procedural mech.
  - **Shibu Cartoon** — CC0-licensed rigged, textured, and skinned stylized 3D cartoon (`public/models/cartoon-shibu.glb`, Sendagaya Shibu, 54 bones).
  - **3D Skeleton** — high-performance instanced diagnostic skeleton (2 draw calls).
  - **Realistic Human** — MIT-licensed realistic rigged, textured, and skinned 3D humanoid (`public/models/realistic-human.glb`, Microsoft Rocketbox, 80-bone Biped rig, `917 KB`).
  - Instant character switching without reprocessing the source video.
- **Synchronized Playback Controls:** Shared single-`rAF` playback clock with Play/Pause (`Space`), Restart (`R`), timeline seeking, tenth-second current/total time readouts, loop toggle, speed controls (`0.5×`, `1×`, `1.5×`, `2×`), skeleton overlay toggle, camera orbit/zoom/reset, and fullscreen preview (`F`).
- **Local Project Management (IndexedDB):** Create, save (with JPEG thumbnails), open (`/studio?project=<id>`), rename, search, and delete projects with confirmation dialogs. Dashboard overview statistics reflect real IndexedDB counts.
- **Verified Exports (Supported Formats Only):**
  - **JSON Motion Data (`v1.0.0`):** Timestamped 2D/3D landmarks, smoothing diagnostics, `boneHierarchy`, and computed local-space quaternion joint rotations.
  - **Animated GLB (`glTF 2.0`):** Exported for **Unit-M Robot**, **Shibu Cartoon**, and **Realistic Human** with embedded `AnimationClip` tracks and automatically reloaded/verified with `GLTFLoader` before download.
- **Motion Assistant Chatbot:** Globally accessible floating assistant with **Local FAQ fallback mode** (covering features, video limits, workflow, rigs, playback, export, troubleshooting, and tracking tips) and optional server-side **Groq AI integration** (`server/assistantServer.mjs`). Explicitly distinguishes `AI-Powered · Groq` from `Local FAQ Fallback`, persists conversation history in `localStorage`, and blocks private video/landmark payloads.
- **Settings & Local Data Management:** Processing quality (FPS, width, model variant, pixel ratio cap, CPU fallback), default playback speed, default smoothing profile, live IndexedDB counts/usage estimate, and confirmed cleanup actions.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Vite 6 (`6.4.6`) |
| Styling & UI | Tailwind CSS v4, Radix UI primitives, CVA, Framer Motion, Lucide React |
| Computer Vision | `@mediapipe/tasks-vision` `1.5.0` (self-hosted WASM + lite float16 model) |
| 3D Rendering & Export | Three.js `0.188`, React Three Fiber, Drei, `GLTFExporter`, `GLTFLoader` |
| Local Storage | IndexedDB via `idb` (`projects`, `exports`, `settings`) + `localStorage` UI prefs |
| Optional AI Proxy | Zero-dependency Node.js HTTP server (`server/assistantServer.mjs`) + Groq API |
| Testing | Node built-in test runner (`node:test`) + headless Chrome Playwright verification |

---

## Prerequisites

- **Node.js** `>= 22` (tested on Node `v24.11.1` for native TypeScript unit test execution via `node --test`)
- **npm** `>= 10`
- A modern desktop/mobile browser with WebGL and IndexedDB support (Chrome, Edge, Firefox, Safari)
- *(Optional)* A Groq API key if you want AI-powered Motion Assistant replies instead of the built-in Local FAQ fallback

---

## Installation & Local Startup

```bash
# 1. Install dependencies
npm install

# 2. Start the frontend development server (http://localhost:5173)
npm run dev
```

### Optional: Enable Groq AI Mode for Motion Assistant

```bash
# 1. Copy environment template and set your server-side key
cp .env.example .env
# Edit .env and replace GROQ_API_KEY with your real key

# 2. Start the lightweight server-side API proxy (http://localhost:8787)
# PowerShell:
$env:GROQ_API_KEY="your_actual_key"; npm run assistant-server

# Bash / macOS / Linux:
GROQ_API_KEY="your_actual_key" npm run assistant-server
```

Vite proxies `/api/assistant` automatically to `http://localhost:8787`. If the server is not running or `GROQ_API_KEY` is unset, Motion Assistant seamlessly operates in **Local FAQ Fallback** mode.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server (`http://localhost:5173`) |
| `npm run assistant-server` | Start optional local Groq proxy server (`http://localhost:8787`) |
| `npm test` | Run all automated unit tests (`node --test tests/*.test.mjs`) |
| `npm run typecheck` | Run strict TypeScript check (`tsc -b --noEmit`) |
| `npm run build` | Type-check and build production bundle into `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |

---

## Environment Variables

Defined in [`.env.example`](./.env.example) (placeholders only — never commit real secrets and never prefix secrets with `VITE_`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | *(empty)* | Server-side Groq API key (kept strictly off the frontend) |
| `GROQ_MODEL` | `llama-3.1-8b-instant` | Groq chat completion model |
| `ASSISTANT_PORT` | `8787` | Port for `server/assistantServer.mjs` |
| `ASSISTANT_ALLOWED_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for browser requests |

---

## Architecture Overview

```text
├── public/
│   ├── images/demo-pose-capture.png   # Verified frame from Wikimedia File:Burpee.webm
│   ├── mediapipe/
│   │   ├── models/pose_landmarker_lite.task
│   │   └── wasm/                      # Pinned @mediapipe/tasks-vision@1.5.0 WASM files
│   └── models/ASSET_LICENSES.md       # Original procedural 3D asset license record
├── server/
│   └── assistantServer.mjs            # Zero-dependency Groq proxy with privacy guardrails
├── src/
│   ├── components/                    # Design system UI, layout shell, landing visuals
│   ├── features/
│   │   ├── assistant/                 # Motion Assistant UI, FAQ fallback, client service
│   │   ├── export/                    # Versioned JSON exporter & reload-verified GLB exporter
│   │   ├── pose/                      # MediaPipe runner, overlay renderer, sequence pipeline
│   │   ├── retargeting/               # Temporal smoothing engine & quaternion retargeting
│   │   ├── video/                     # Validation, cooperative frame extractor, thumbnails
│   │   └── viewer3d/                  # Skeleton, Robot, Cartoon rigs, shared playback clock
│   ├── lib/                           # Constants, IndexedDB wrapper, formatting utilities
│   ├── pages/                         # Landing, Dashboard, Studio, Projects, Exports, Settings, Help, 404
│   └── types/                         # Strict TypeScript definitions
└── tests/                             # Node unit test suites (7 files, 33 tests)
```

---

## User Guide

1. **Upload a video:** Open **Motion Studio** (`/studio`) and drop a browser-decodable **MP4 (H.264)** or **WebM (VP8/VP9)** clip (max **150 MB**, max **120 seconds**, single clear human subject).
2. **Generate Motion:** Choose a **Frame Sampling Rate** (`12 FPS` recommended for modest laptops; enable **Force CPU Delegate** if WebGL fails), then click **Generate Motion**. Use **Cancel** or **Retry** anytime.
3. **Tune Smoothing:** Adjust **Intensity Window** (`1–15` frames) and **Short Gap Fill** (`0–5` frames). Toggle **Smoothed / Raw** to inspect real jitter reduction.
4. **Preview & Switch Characters:** Click **Robot**, **Cartoon**, or **Skeleton** to switch instantly without reprocessing. Use **Play/Pause** (`Space`), **Restart** (`R`), timeline scrubber, loop toggle, speed buttons (`0.5×–2×`), **Overlay** toggle, camera orbit/zoom/reset, and **Fullscreen** (`F`).
5. **Save Project:** Click **Save Project** to persist the motion sequence, JPEG thumbnail, character, and smoothing settings inside IndexedDB. Reopen, rename, search, or delete projects from **My Projects** (`/projects`).
6. **Export Motion:** Click **Export Motion** to download:
   - **JSON Motion Data (`v1.0.0`)** with timestamped landmarks & quaternion joint rotations.
   - **Animated GLB (`glTF 2.0`)** for **Unit-M Robot** or **Pipo Cartoon** (automatically reloaded and verified before download).
   View and re-download cached exports on **Exports** (`/exports`).
7. **Manage Data & Settings:** Adjust processing defaults, default playback speed, smoothing defaults, and clear local IndexedDB data from **Settings** (`/settings`).

---

## Tested Features & Honest Limitations

### Verified Features
- **Automated unit tests (`npm test`):** `33 / 33` passing covering sequence validation, temporal smoothing, 3D skeleton math, quaternion retargeting, shared playback clock, JSON export schema/rotations, FAQ fallback, and server-side Groq endpoint security/error handling.
- **TypeScript & production build:** `npm run typecheck` (`0` errors) and `npm run build` with code-split chunks (`StudioPreviewCanvas`, `HeroHumanoidCanvas`, lazy-loaded `glbExporter`, `three.module`).
- **Browser verification (headless Google Chrome):** Verified MediaPipe pose detection on real `burpee.webm` and `echo.mp4` clips, smoothing jitter reduction (`-58.4%` at window 5 / `-64.0%` at window 9), animated 3D Skeleton, retargeted Robot & Cartoon poses, playback synchronization (seek, speed `0.5×–2×`, loop ON wrap-around, loop OFF end-stop, restart, camera orbit/zoom/reset, fullscreen), IndexedDB persistence across page refreshes, JSON export (`v1.0.0` with joint rotations), reload-verified GLB export (`307 KB`, `28 meshes`, `14 tracks`, `12.08s`), Motion Assistant Local FAQ & mocked Groq AI modes, and multi-viewport responsiveness.

### Known Limitations
- **Procedural 3D rigs only:** No third-party external `.glb` rigs are bundled; all character models are original procedural assets documented in [`public/models/ASSET_LICENSES.md`](./public/models/ASSET_LICENSES.md).
- **Standalone video test coverage:** Automated browser verification used `burpee.webm` (standing, plank, crouch, arm-reach) and `echo.mp4` (H.264 detection/missing-frame diff). Separate standalone walking/dancing clips could not be downloaded during testing due to Wikimedia Commons rate limiting (`HTTP 429`); arm-raising and leg-stepping math are covered by unit tests.
- **Standing foot pitch:** In side profile on `burpee.webm`, Robot and Cartoon feet pitch slightly toes-down (~35–40°) because the captured `ankle → footIndex` vector dips slightly relative to the `(0, 0, 1)` rest direction.
- **Non-H.264 MP4 codecs:** Stock browsers reject `mp4v` / unsupported codecs during metadata validation; re-encode to H.264 MP4 or VP8/VP9 WebM if rejected.
- **Browser storage quota:** Large export blobs fall back to metadata-only history records when browser IndexedDB quota is exceeded (direct download still completes).
- **ESLint not installed:** Static checks rely on strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) and `node --test` to avoid extra tooling bloat.
- **Local-only:** No deployment configuration or external hosting is included by design.
