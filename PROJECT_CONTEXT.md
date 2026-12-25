# MotionCraft AI — Project Context

## Overview
**MotionCraft AI** is a browser-first, privacy-preserving AI motion capture web application that transforms real human movements from uploaded videos into interactive 3D skeleton, robot, and cartoon character animations.

## Core Workflow
```
Upload Video → Extract Frames → Detect Human Pose → Track Body Keypoints → Smooth Motion → Retarget Motion → Preview 3D Animation → Export
```

## Technology Stack
- **Frontend:** React 19, TypeScript (strict, no `baseUrl`), Vite 6 (`6.4.6` chosen for clean Windows compatibility without Rolldown native binary blocks)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui conventions (Radix primitives, CVA, clsx, tailwind-merge), Framer Motion, Lucide React
- **Computer Vision:** MediaPipe Pose Landmarker (`@mediapipe/tasks-vision`) — pretrained, runs client-side
- **3D Rendering:** Three.js, React Three Fiber, React Three Drei
- **Storage:** IndexedDB (`idb`) for local project records, motion sequences, export logs, and settings
- **Optional Assistant:** Groq-powered floating chatbot connected strictly via a secure backend proxy (never exposing API keys in frontend code)

## Design System
| Token | Value |
| --- | --- |
| Primary | `#7C3AED` |
| Secondary | `#A78BFA` |
| Background | `#FFFFFF` |
| Surface | `#F5F3FF` |
| Text | `#18181B` |
| Font | `Plus Jakarta Sans` (fallback: `Inter`, system sans-serif) |

**Design Principles:**
- Original, minimalistic, premium AI SaaS aesthetic.
- Generous whitespace, hairline borders, subtle shadows, consistent typography.
- No clutter, excessive gradients, fake statistics, or simulated AI results.
- Respect `prefers-reduced-motion` via Framer Motion `<MotionConfig reducedMotion="user">`.
- Responsive across desktop, tablet, and mobile viewports.

## Application Pages
1. **Landing Page** (`/`) — Product overview, honest workflow breakdown, privacy-first value proposition, direct CTA to Motion Studio & Dashboard.
2. **Dashboard** (`/dashboard`) — Live IndexedDB-backed workspace counts, quick actions, and workflow readiness overview.
3. **Motion Studio** (`/studio`) — Primary workspace shell structured for video input, pose tracking, smoothing controls, 3D viewport, character switching, and playback sync.
4. **My Projects** (`/projects`) — Local IndexedDB project library with real empty state.
5. **Exports** (`/exports`) — Export history (JSON / GLB) backed by IndexedDB.
6. **Settings** (`/settings`) — Persistent local defaults (character, smoothing, i5-laptop performance caps, optional backend URL for Groq chatbot).

## Architectural Rules & Constraints
- No custom AI model training.
- All video decoding and pose estimation runs locally in the browser; user videos are never uploaded externally.
- Performance tuned for ordinary Intel i5 laptops (configurable frame extraction FPS, downscaled processing resolution, lite model option, pixel ratio cap).
- Zero API keys stored or bundled in frontend code.
- Only original procedural or properly licensed 3D assets.
- Never fabricate AI detection results, animation curves, or dashboard metrics.
- Every visible control must either perform a real action or be clearly disabled with context.
- Strong TypeScript typing, strict mode, modular feature-folder architecture.

## Folder Structure
```text
src/
├── components/
│   ├── common/      # Reusable domain-neutral UI (EmptyState, StatusBadge, WorkflowStepper)
│   ├── layout/      # AppLayout, Sidebar, MobileNav, BrandLogo, PageHeader
│   └── ui/          # shadcn/ui primitives (button, card, badge, input, separator, switch, tooltip)
├── features/        # Feature modules populated in Phases 2–6
│   ├── assistant/   # Optional floating AI chatbot drawer (disabled until backend configured)
│   ├── export/      # JSON & GLB exporters (Phase 5)
│   ├── pose/        # MediaPipe Pose Landmarker runner (Phase 2)
│   ├── retargeting/ # Smoothing & joint retargeting math (Phase 3)
│   ├── video/       # Video validation & frame extraction (Phase 2)
│   └── viewer3d/    # Three.js / R3F scene & procedural rigs (Phase 3–4)
├── lib/             # Constants, IndexedDB wrapper, formatting/class utilities
├── pages/           # Route-level page components
└── types/           # Strict TypeScript interfaces for motion, characters, projects, settings
```

## Planned Phase Roadmap
1. **Phase 1 (Current):** Foundation — project setup, dependencies, design system, TypeScript config, routing, layout shell, IndexedDB schema, Settings persistence, documentation.
2. **Phase 2:** Real video upload/validation, frame extraction, MediaPipe Pose Landmarker integration, live landmark overlay & keypoint tracking.
3. **Phase 3:** Motion smoothing, sequence generation, IndexedDB project saving, interactive 3D skeleton viewer with synchronized playback.
4. **Phase 4:** Procedural Robot and Cartoon character rigs, motion retargeting, character switching.
5. **Phase 5:** JSON motion export, verified animated GLB export, export history management, project management polish.
6. **Phase 6:** Optional secure backend proxy for Groq chatbot, end-to-end polish, performance audit on modest hardware.
