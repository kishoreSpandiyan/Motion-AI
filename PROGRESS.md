# MotionCraft AI — Progress Log

## Realistic Human Anatomical Upgrade, Comparison Mode & MP4 Video Export (Completed)
Date: 2026-12-25

### Completed Tasks
- **Anatomical 20-Bone Biped Retargeting (`src/features/retargeting/bipedRetargeting.ts`, `tests/bipedRetargeting.test.mjs`):**
  - Expanded from 18 to **20 mapped anatomical bones** by adding **`leftHand` (`Bip01 L Hand`)** and **`rightHand` (`Bip01 R Hand`)** driven from MediaPipe wrist → index/pinky palm midpoint (`15→mid(19,17)`, `16→mid(20,18)`) with conservative `±42°` wrist clamping and forearm-axis fallback when fingers are low confidence.
  - **Fixed bowed-down head/neck posture:** Blended tracked `earMid - shoulderMid` vector with torso up (`0.38` tracked / `0.62` upright neutral) and clamped neck (`22°`) and head (`34°`) rotation ranges so standing/walking subjects maintain poised eye level while tracking real tilts and nods.
  - **Added subtle clavicle elevation follow:** Lifts `L/R Clavicle` smoothly (`14%` up to `14°`) when arms rise above horizontal, preventing pinched shoulders on overhead raises.
  - **Added physiological flexion cone guards (`clampFlexionDir`):** Keeps elbows (`≤145°`), knees (`≤148°`), and wrists (`≤42°`) inside anatomically plausible limits against noisy MediaPipe depth spikes.
  - Tightened ankle/foot pitch clamping (`[-0.28, +0.32]`) for flatter ground contact and reduced floating/sliding.
  - Automatically increases GLB export animation tracks from 19 to **21 tracks** (`Bip01_Pelvis.position` + 20 bone quaternions).
- **Realistic Skin, Hair, Finger Posture & Studio PBR Lighting (`src/features/viewer3d/SkinnedAthlete3D.tsx`, `src/features/viewer3d/StudioPreviewCanvas.tsx`):**
  - Kept `public/models/realistic-human.glb` (MIT License, Microsoft Rocketbox `f013`, `917 KB`, 80-bone Biped continuous skinned mesh with normal maps and 29 facial bones locked cleanly to bind rest pose — zero fabricated facial animation).
  - Upgraded PBR material tuning: preserved embedded `normalMap` (`normalScale: 0.85`), balanced skin roughness (`0.56` head, `0.64` body, `metalness: 0.02`), `envMapIntensity` sheen, and switched `f013_opacity` ponytail hair to crisp masked cutout (`alphaTest: 0.36`, `depthWrite: true`, `DoubleSide`) to eliminate alpha depth-sorting halos.
  - Added subtle static anatomical resting finger curl (`Finger1`–`Finger4` phalanges curled softly `0.14–0.26 rad`) so hands look relaxed and sculpted without fabricating gesture animation.
  - Added offline procedural studio `<Environment resolution={128} frames={1}>` with `<Lightformer>` panels, upgraded directional shadow map (`1024×1024`), warm key + cool fill + lavender rim lighting.
  - Exposed live read-only camera snapshot getter (`onCameraSnapshotGetter`) so MP4 export captures the user's exact 360° camera angle.
- **Synchronized Original Video vs Generated Animation Comparison (`src/pages/MotionStudioPage.tsx`):**
  - Clear **`Original Video`** (left) and **`Generated Animation`** (right) headers with matching live synced timestamp badges (`data-testid="original-sync-time"`, `data-testid="generated-sync-time"`).
  - Added **Mirror (L/R)** orientation toggle (`data-testid="toggle-mirror-btn"`) flipping both video and skeleton overlay together for front-facing webcam/phone uploads.
  - Preserved shared timeline, speed (`0.5x/1x/1.5x/2x`), Play/Pause/Restart/Loop, seeking, skeleton overlay toggle, fullscreen mode, and interactive 360° camera viewer.
- **Real Client-Side H.264 MP4 Video Export (`src/features/export/mp4Exporter.ts`, `src/types/project.ts`, `src/pages/ExportsPage.tsx`):**
  - Installed **`mp4-muxer@5.2.2`** (MIT, pure JS, zero native deps); lazy-loaded chunk (`41.83 kB` / `13.70 kB` gzip).
  - Supports **720p HD (`1280×720`)** and **1080p Full HD (`1920×1080`)** at **`30 FPS`** across all 4 characters (`Realistic Human`, `Cartoon`, `Robot`, `Skeleton`), deterministically rendered frame-by-frame with exact duration, timing, and active 3D camera angle.
  - Uses WebCodecs `VideoEncoder` with H.264 codec probing, backpressure guard (`encodeQueueSize > 8`) for Intel i5 laptops, live progress bar, cancel button, and ISO BMFF `ftyp` header verification.
  - Added `MP4 Video` alongside `JSON Motion Data` and `Animated GLB` in both the Motion Studio **Export Motion** dialog and the **Exports** page (with IndexedDB export history persistence).
  - Fixed verification banner label so MP4 exports display **`"MP4 video verified & downloaded"`** instead of JSON text.

### Verification Results
- **Unit Tests (`npm test`):** **`44 / 44` passed** (7 suites, including updated 20-bone `bipedRetargeting` test).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `10.83s` (`StudioPreviewCanvas`: `33.60 kB`, `mp4Exporter`: `41.83 kB`, `glbExporter`: `51.19 kB`, `bipedRetargeting`: `85.23 kB`, `three.module`: `765.09 kB`, main JS: `914.53 kB`).
- **Chrome Verification (`verify_realistic_upgrade.mjs` & `verify_final_realistic.mjs`):**
  - **Comparison & Mirror:** Verified `Original Video` and `Generated Animation` headers, identical synced timestamps (`0:00.0 === 0:00.0`), and functional `Mirror` L/R toggle.
  - **Visual Inspection (`final_realistic_front.png`, `final_realistic_closeup.png`, `mp4_decoded_frame.png`):** Verified upright poised head/neck, smooth continuous skin across shoulders/elbows/wrists/hips/knees/ankles, relaxed curled hands with wristwatch, crisp ponytail cutout, soft studio `<Environment>` lighting, and zero spherical joints or gaps.
  - **Real H.264 MP4 Export & Native Decode:** Exported **`realistic-mp4-test-realistic-human-720p.mp4`** (`531,760 bytes`, valid `ftyp` container header, `1280×720 @ 30 FPS`, `75 frames`, `2.50s`), **decoded natively in Chrome `<video>`** (`{"width":1280,"height":720,"duration":2.499983}`), verified `"MP4 video verified & downloaded"` text on a fresh 1.00s export (`182 KB`), and confirmed Export History card shows `MP4` + `Verified` badge.
  - **`0` console errors**, **`0` page errors**.

### Honest Remaining Limitations
- **3D Model Fidelity vs. Reference Renders:** No authorized commercial 4K MetaHuman/Blender artist asset or image-to-3D generator is available in this environment. `realistic-human.glb` (Microsoft Rocketbox `f013`, MIT License, 8.5k triangles) is a genuine smooth continuous 80-bone skinned human wearing a grey athletic tank top and charcoal cargo pants rather than a photorealistic black crop top + leggings hero sculpt. Dropping a higher-poly commercially licensed glTF 2.0 `.glb` matching the Biped node names into `public/models/realistic-human.glb` upgrades visuals instantly with zero code changes.
- **Hand & Face Landmarkers:** MediaPipe Hand Landmarker and Face Landmarker are intentionally not bundled yet to keep browser memory lightweight on Intel i5 laptops; hands use wrist direction (`±42°`) plus static relaxed neutral finger curl, and facial bones remain cleanly at neutral rest pose rather than fabricating expressions.
- **MP4 Browser Support & Headless Inference:** MP4 export uses WebCodecs `VideoEncoder` (supported in Chrome/Edge; browsers without H.264 WebCodecs receive a clear error message rather than a mislabeled WebM file). Standalone walking/dancing `.mp4` live MediaPipe CPU re-inference timed out under software SwiftShader without forcing CPU delegate; `person-walking.mp4` decoding is also skipped in headless Chromium builds lacking proprietary H.264 decode, while real `burpee.webm` captured frames and all 20-bone retargeting math are thoroughly verified.

---

## Interactive 360° 3D Preview Viewer (Completed)
Date: 2026-12-25

### Completed Tasks
- **Camera Preset & Bounds Module (`src/features/viewer3d/cameraPresets.ts`):**
  - Pure TypeScript module (zero React/DOM deps) defining `CameraPresetId` (`default`, `front`, `back`, `left`, `right`), floor-safe polar limits (`MIN_POLAR_ANGLE = 0.12`, `MAX_POLAR_ANGLE = Math.PI / 2 - 0.04`), distance clamps (`1.25 m`–`7.5 m`), `easeOutCubic()`, and character-calibrated orbit specs (`CHARACTER_CAMERA_SPECS`) for all 4 characters (`robot`, `cartoon`, `skeleton`, `realistic`).
  - Calibrated orbit targets (`y = 0.74–0.78`) and distances (`3.55–3.95 m`) so characters stay centered head-to-toe above the floating bottom control bar on desktop and mobile.
- **Interactive 360° Viewer Engine (`src/features/viewer3d/StudioPreviewCanvas.tsx`):**
  - Uses Drei `OrbitControls` to orbit the camera around the character without altering animated skeleton transforms.
  - Enabled smooth camera damping (`dampingFactor={0.08}`), bounded vertical rotation (prevents going beneath the `y = 0` floor), disabled panning (`enablePan={false}`) to keep the character centered, scroll-wheel zoom, and mobile touch gestures (`TOUCH.ROTATE` + `TOUCH.DOLLY_ROTATE` pinch zoom) with `touch-none` on the viewport container.
  - Added `CameraRigController` with smooth `0.42s` `easeOutCubic` transitions between presets that immediately cancel on manual user drag/touch/wheel.
  - Added floating white-and-purple `[data-testid="view-360-bar"]` (shown when 360° View is active) with **Front / Right / Back / Left** preset pills and optional **Auto** 360° rotation toggle (`autoRotateSpeed={1.8}`).
  - Stops automatic rotation cleanly when 360° View is toggled off, when a preset is selected, or when either Reset View button (`toolbar-reset-view-btn` or inner `reset-camera-btn`) is clicked.
- **3D Preview Toolbar Controls (`src/pages/MotionStudioPage.tsx`):**
  - Added **`360° View`** toggle button (`[data-testid="toggle-360-btn"]`, orbit icon, highlighted primary purple when active) and **`Reset View`** button (`[data-testid="toolbar-reset-view-btn"]`) in the 3D Preview card header.
  - Changed the card header from fixed `h-12` to `min-h-12 py-2` to prevent vertical clipping on narrow mobile screens.
- **Unit Tests (`tests/cameraPresets.test.mjs`):** Added 3 tests covering cardinal preset floor/distance safety for all 4 characters, polar angle limits, and `easeOutCubic` monotonicity.

### Verification Results
- **Unit Tests (`npm test`):** **`44 / 44` passed** (`465.9 ms`, 7 suites).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `9.50s` (`StudioPreviewCanvas`: `37.52 kB`, `glbExporter`: `50.18 kB`, `bipedRetargeting`: `84.15 kB`, `three.module`: `765.05 kB`, main JS: `908.22 kB`).
- **Chrome Verification (`verify_360_viewer.mjs` on real `burpee.webm` 146-frame capture):**
  - Initial state (`aria-pressed="false"`, bar hidden) → toggled ON (`aria-pressed="true"`, bar visible with `Front / Right / Back / Left` + `Auto`).
  - All 4 cardinal preset renders confirmed distinct (`front`, `right`, `back`, `left`).
  - Mouse drag rotation rotated camera and cleared active preset highlight; wheel zoom updated camera distance.
  - Auto-rotate orbited smoothly while animation was **paused** (playback clock stayed paused) and while **playing**.
  - Toolbar **Reset View** while playing preserved playback position (`0:01.2 → 0:02.4`) and stopped auto-rotate (`autoRotate=false`); inner viewport reset button matched identically.
  - Compatible across all 4 characters with exact playback position preserved (`0:02.2`): `Shibu Cartoon`, `Real 3D skeleton`, `Realistic Human`, `Unit-M Robot`.
  - Mobile `390×844`: `overflow: false` (`390 === 390`), `headerHeight: 48`, `toggleClipped: false`, `barFitsViewport: true`.
  - **`0` console errors**, **`0` page errors**.

### Honest Notes
- Physical mobile touch pinch/drag hardware gestures were validated via OrbitControls `touches` configuration (`ONE: TOUCH.ROTATE`, `TWO: TOUCH.DOLLY_ROTATE`), `touch-none` CSS lock, and mouse drag/wheel automation in headless Chrome rather than on a physical touchscreen device.
- `burpee.webm` captures the subject side-on facing `-X`, so world-space **Front (`+Z`)** shows the profile while **Left (`-X`)** faces the subject; front-facing uploads align with **Front**.

---

## Added 4th Character Option: Realistic Human (Completed)
Date: 2026-12-25

### Completed Tasks
- **4 Distinct Character Options Preserved & Active (`src/types/character.ts`, `src/lib/constants.ts`, `src/pages/MotionStudioPage.tsx`, `src/features/viewer3d/StudioPreviewCanvas.tsx`):**
  1. **Robot** (`Unit-M Robot`) — Original articulated procedural mech (`ArticulatedCharacter3D.tsx`).
  2. **Cartoon** (`Shibu Cartoon`) — CC0-licensed rigged, textured, and skinned stylized 3D cartoon (`public/models/cartoon-shibu.glb`, `SkinnedCartoon3D.tsx`, 54 bones, large expressive eyes, layered indigo hair, uniform).
  3. **Skeleton** (`3D Skeleton`) — High-performance instanced 33-landmark diagnostic skeleton (`AnimatedSkeleton3D.tsx`).
  4. **Realistic Human** (`realistic-human.glb`) — MIT-licensed realistic rigged, textured, and skinned 3D female humanoid (`public/models/realistic-human.glb`, Microsoft Rocketbox `sports-female-02`, **`917.4 KB`**, 80-bone Biped skeleton, dark ponytail, natural female face, athletic tank top, charcoal cargo pants, wristwatch, white sneakers, unified smooth skinned mesh).
- **Updated Asset License Record (`public/models/ASSET_LICENSES.md`):** Preserves verbatim MIT notice for `realistic-human.glb` (`Copyright (c) 2020 Microsoft`) and CC0 1.0 metadata for `cartoon-shibu.glb`.
- **Export Support (`src/features/export/glbExporter.ts`):** Supports reload-verified Animated GLB export for **Unit-M Robot**, **Shibu Cartoon**, and **Realistic Human** (plus versioned JSON export for all 4).
- **UI Copy:** Updated Landing Page, Exports Page, FAQ Accordion, and Motion Assistant FAQ knowledge base for all 4 characters.

### Verification Results
- **Unit Tests (`npm test`):** **`41 / 41` passed** (`491.2 ms`, 6 suites).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `9.84s` (`StudioPreviewCanvas`: `33.37 kB`, `glbExporter`: `50.18 kB`, `bipedRetargeting`: `84.15 kB`, `three.module`: `765.05 kB`, main JS: `907.19 kB`).
- **Chrome Verification (`verify_4characters.mjs` on real `burpee.webm` 146-frame capture):**
  - Exact toolbar order verified: `["Robot", "Cartoon", "Skeleton", "Realistic Human"]`.
  - Instant switching preserved exact playback time (`0:06.2`): `Robot → "Unit-M Robot" | Cartoon → "Shibu Cartoon" | Skeleton → "Real 3D skeleton" | Realistic Human → "Realistic Human"`.
  - **Realistic Human GLB Export & Reload Verification:** `four-character-demo-realistic-human-animated.glb` (`872 KB`), **`Reload verified · 3 meshes, 19 tracks, 12.08s`**.
  - **Mobile `390×844` overflow check with 4 tabs:** `false`.
  - **`0` console errors**, **`0` page errors**.

### Honest Notes & Asset Requirements
- No authorized image-to-3D tool is available in this environment (only 2D image generation). `realistic-human.glb` (`sports-female-02`, MIT License) closely matches the reference's realistic proportions, dark ponytail, charcoal cargo pants, wristwatch, and white sneakers, while wearing a light-grey athletic tank top rather than a black crop top. To substitute an exact black-crop-top + jogger custom scan/MetaHuman/sculpt later, drop a rigged glTF 2.0 `.glb` with commercial license into `public/models/realistic-human.glb` matching the Biped node names (or update `BIPED_NODE_NAMES`).
- Standalone walking/dancing clips were not re-downloaded due to Wikimedia Commons rate limiting (`HTTP 429`); visual browser verification used real `burpee.webm` frames, and arm-raising/leg-stepping/occluded-arm math are covered by unit tests.

---

## Upgraded Athletic 3D Human Character — Maya Athlete GLB (Completed)
Date: 2026-12-25

### Completed Tasks
- **MIT-Licensed Athletic Skinned 3D Asset (`public/models/cartoon-athlete.glb`, `public/models/ASSET_LICENSES.md`):**
  - Replaced the earlier anime schoolgirl (`cartoon-shibu.glb`, `16.26 MB`, removed) with **Maya Athlete** (`sports-female-02.glb`, **Microsoft Rocketbox Avatar Library**, `f013`, **`917.4 KB`** — 17× smaller for fast Intel i5 loading).
  - Visual match to user reference image: dark ponytail hair, smooth natural face (eyes, eyebrows, nose, mouth, ears), athletic grey tank top, dark charcoal cargo pants with pockets, wristwatch, white/silver sneakers, properly modeled hands/fingers, and unified smoothly skinned body mesh (`8,580` triangles, 3 materials, 5 embedded WebP textures).
  - Embedded GLB metadata explicitly verifies **`MIT License`** (`Copyright (c) 2020 Microsoft`), permitting commercial use and redistribution with notice preserved in `ASSET_LICENSES.md`.
- **Universal Rest-World Delta Retargeter (`src/features/retargeting/bipedRetargeting.ts`):**
  - Built a coordinate-convention-independent retargeter handling 3ds Max `Bip01`'s non-identity bind rotations (`Bip01 Pelvis` → `Bip01 Spine` → `Spine1`/`Spine2`/`Neck`/`Head`/`L & R Clavicle`/`UpperArm`/`Forearm`/`Thigh`/`Calf`/`Foot` — 18 bones total).
  - Caught & fixed two real-world bugs during verification:
    1. `GLTFLoader` sanitizes spaces in node names into underscores (`Bip01_Pelvis`, `Bip01_L_UpperArm`); added `findBipedNode()` lookup matching both raw and sanitized names.
    2. Exact `Bip01` parent hierarchy (`L/R Thigh` parented under `Spine`, `L/R UpperArm` parented under `L/R Clavicle` → `Neck`) had to be tracked verbatim so clavicle bind rotations (~160°) do not flip arms overhead.
  - Added horizontal-clamped foot directions and torso-relative arms-down fallback for occluded upper arms.
- **Skinned GLB Runtime Renderer (`src/features/viewer3d/SkinnedAthlete3D.tsx`, `StudioPreviewCanvas.tsx`):**
  - Uses Three.js built-in `MeshoptDecoder` + module-cached `GLTFLoader` for instant switching between **Unit-M Robot**, **Maya Athlete**, and **3D Skeleton**.
  - Tunes PBR materials (`f013_body`, `f013_head`, `f013_opacity`) for soft studio lighting and grounds exact posed bone contacts (`Toe0`, `Foot`, `Hand`, `Calf`, `Pelvis`) squarely on `y = 0`.
- **Export Support (`src/features/export/glbExporter.ts`):** Exporting `cartoon` loads `cartoon-athlete.glb` via `MeshoptDecoder`, embeds 19 keyframed animation tracks (`Bip01_Pelvis.position` + 18 bone quaternions), exports binary GLB, and reloads/verifies via `GLTFLoader`.
- **UI & Unit Tests:** Updated labels across `constants.ts`, `MotionStudioPage.tsx`, `ExportsPage.tsx`, `LandingPage.tsx`, `FaqAccordion.tsx`, and `faqAssistant.ts` (preserving **Unit-M Robot** and **3D Skeleton** untouched). Added 4 unit tests in `tests/bipedRetargeting.test.mjs`.

### Verification Results
- **Unit Tests (`npm test`):** **`41 / 41` passed** (`674.2 ms`, 6 suites).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `17.84s` (`StudioPreviewCanvas`: `30.06 kB`, `glbExporter`: `48.43 kB`, `bipedRetargeting`: `79.18 kB`, `three.module`: `765.05 kB`, main JS: `906.44 kB`).
- **Chrome Visual, Retargeting & Export Verification (`verify_maya_athlete.mjs` on real `burpee.webm` 146-frame sequence):**
  - Visually inspected all 4 screenshots (`maya_standing.png`, `maya_front_orbit.png`, `maya_plank.png`, `maya_crouch.png`): natural standing posture with flat white sneakers, front face/ponytail/tank/cargo/wristwatch details, grounded plank, and bent-knee forward-reaching crouch all match real captured movement cleanly with zero primitive parts or flipped limbs.
  - Instant switching preserved exact playback time (`0:06.2 === 0:06.2`).
  - **Animated GLB Export & Reload Verification:** `maya-athlete-real-motion-maya-athlete-animated.glb` (`872 KB`), **`Reload verified · 3 meshes, 19 tracks, 12.08s`**.
  - **`0` console errors**, **`0` page errors**.

### Honest Notes & Limitations
- While `sports-female-02.glb` matches the reference image closely (ponytail, athletic top, dark cargo pants, wristwatch, white sneakers, natural human proportions), its tank top is light grey rather than black crop top and its render style is realistic-stylized game quality (8,580 triangles).
- Standalone walking and dancing clips were still unavailable for download in this environment due to Wikimedia Commons rate limiting (`HTTP 429`); visual browser verification used real `burpee.webm` frames, and arm-raising, stepping, and occluded-arm math are covered by unit tests in `tests/bipedRetargeting.test.mjs`.

---

## Upgraded Skinned 3D Cartoon Character — Shibu Cartoon GLB (Completed)
Date: 2026-12-24

### Completed Tasks
- **CC0 Skinned 3D Asset Installed Locally (`public/models/cartoon-shibu.glb`, `public/models/ASSET_LICENSES.md`):**
  - Replaced the primitive procedural cartoon character (`Pipo Cartoon`) with **Sendagaya Shibu** (`VRoid Studio` legacy beta sample by pixiv Inc., sourced via `madjin/vrm-samples`), embedded metadata explicitly verified as **`CC0 1.0 Universal`** (`commercialUssageName: "Allow"`, `allowedUserName: "Everyone"`).
  - Asset details: valid binary glTF 2.0 (`16.26 MB`), **54 humanoid bones** (`J_Bip_C_Hips` root, spine, chest, upperChest, neck, head, shoulders, arms, hands, 30 finger bones, legs, feet, toes, eyes), **3 skinned meshes** (`Face.baked`, `Body.baked`, `Hair001.baked`), **16 materials**, **28 embedded textures** (large expressive eyes, eyebrows, eyelashes, sculpted face normal map, layered stylized indigo hair with specular/normal maps, textured tops, pleated skirt, ribbon accessory, socks, and shoes).
- **Dedicated VRM/GLB Hierarchical Retargeter (`src/features/retargeting/vrmRetargeting.ts`):**
  - Maps MediaPipe `worldLandmarks` into VRM 0.x right-handed coordinates (`-x, -y, z`) with exact T-pose rest vectors measured from `cartoon-shibu.glb`.
  - Distributes torso bend naturally across `spine` (45%) and `chest` (55%), head tilt across `neck` (40%) and `head` (60%), and drives arms/legs/feet with clamped local-space quaternions (feet projected flat horizontally so soles stay level when standing).
  - **Occluded-arm fix:** Caught during visual verification that occluded arms falling back to identity on a T-pose rig stick out sideways; updated fallback to rotate occluded upper arms naturally downward alongside the torso.
- **Skinned GLB Runtime Renderer (`src/features/viewer3d/SkinnedCartoon3D.tsx`, `StudioPreviewCanvas.tsx`):**
  - Loads `/models/cartoon-shibu.glb` once via module-cached `GLTFLoader` (auto code-split chunk `52.20 kB` / `16.03 kB` gzip) so switching `Robot ↔ Cartoon ↔ Skeleton` is instant with zero re-downloads.
  - Upgrades `KHR_materials_unlit` materials to soft studio-lit `MeshStandardMaterial` with tinted emissive fill (preserving rich deep navy-indigo hair, bright expressive eyes, and soft shadows).
  - Applies subtle relaxed finger curl pose and grounds the character using **exact posed bone ground-contact points** (`ToeBase`, `Foot`, `Hand`, `LowerLeg`, `Hips`) instead of unposed `SkinnedMesh` `Box3`, fixing floating during planks/crouches.
- **Cartoon GLB Export Updated (`src/features/export/glbExporter.ts`):** Exporting `cartoon` now loads `cartoon-shibu.glb`, attaches keyframed `AnimationClip` tracks (`J_Bip_C_Hips.position` with posed bone-contact grounding + all 15 humanoid bone quaternions), exports via `GLTFExporter`, and reloads/verifies via `GLTFLoader`.
- **UI Copy & Unit Tests:** Renamed `Pipo Cartoon` → `Shibu Cartoon` across `constants.ts`, `MotionStudioPage.tsx`, `ExportsPage.tsx`, `LandingPage.tsx`, `FaqAccordion.tsx`, and `faqAssistant.ts` (preserving **Unit-M Robot** and **3D Skeleton** untouched). Added 4 unit tests in `tests/vrmRetargeting.test.mjs`.

### Verification Results
- **Unit Tests (`npm test`):** **`37 / 37` passed** (`1253.6 ms`, 8 suites).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `21.33s` (`StudioPreviewCanvas`: `29.97 kB`, `glbExporter`: `47.60 kB`, `GLTFLoader`: `52.20 kB`, `HeroHumanoidCanvas`: `65.64 kB`, `ContactShadows`: `201.19 kB`, `three.module`: `765.05 kB`, main JS: `906.42 kB`).
- **Chrome Visual & Functional Verification (`verify_cartoon_shibu.mjs` on real `burpee.webm` 146-frame sequence):**
  - Visually inspected `shibu_standing_fullscreen.png`, `shibu_front_orbit.png`, `shibu_plank.png`, and `shibu_crouch.png`: deep glossy indigo hair, expressive face/eyes/ribbon, uniform, hands & shoes grounded squarely on `y = 0`, both occluded arms relaxed naturally downward, plank hands & toes touching floor with crisp shadow, crouched knees & forward reach aligned accurately.
  - Confirmed instant switching (`0:06.2 === 0:06.2` across `Unit-M Robot → Real 3D skeleton → Shibu Cartoon`).
  - Confirmed sequence-only playback advanced cleanly (`0:06.2 → 0:07.9`).
  - **`0` console errors**, **`0` page errors**.

### Honest Notes & Limitations
- No second reference image was attached to the prompt message; **Sendagaya Shibu** was selected from verified CC0 1.0 Universal VRoid sample models with embedded commercial-use metadata.
- Standalone walking and dancing videos could not be downloaded in this environment due to Wikimedia Commons rate limiting (`HTTP 429`). Visual verification used real captured `burpee.webm` frames (standing, plank, crouch, arm-reach); arm-raising, leg-stepping, and occluded-arm math are verified by unit tests in `tests/vrmRetargeting.test.mjs`.
- `public/models/cartoon-shibu.glb` is `16.26 MB` raw (cached locally after first load; `GLTFLoader` is code-split so landing/other pages never load it).

---

## Final QA, Performance, Security & UI/UX Audit (Completed — v1.0.0 Ready)
Date: 2026-12-24

### Completed Audit & Fixes
- **Stale Copy & Release Alignment:**
  - Updated `APP_VERSION` to `1.0.0` (`package.json`, `src/lib/constants.ts`) and `APP_PHASE` to `Local-First Studio`.
  - Removed outdated Phase 2 / Phase 5 roadmap wording from `src/pages/LandingPage.tsx`, `src/components/landing/FaqAccordion.tsx`, and `src/pages/HelpPage.tsx` so all copy accurately reflects shipped features.
  - Added `"test": "node --test tests/*.test.mjs"` script to `package.json`.
- **Malformed Data Hardening (`src/pages/MotionStudioPage.tsx`):** Added structural validation when reopening saved projects from IndexedDB (`Array.isArray(seq.frames)`, finite `durationMs`, defined `smoothing`) so corrupted records surface an honest warning instead of crashing.
- **Security Audit:**
  - Confirmed zero outbound third-party upload URLs in `src/`.
  - Confirmed zero `gsk_` API keys or `api.groq.com` endpoints exist in the built `dist/assets/*.js` bundles.
  - Confirmed `.env.example` holds placeholder values only and `server/assistantServer.mjs` blocks video/binary/landmark keys (`400 PRIVACY_VIOLATION`).
  - Confirmed zero `dangerouslySetInnerHTML`, `TODO`, `FIXME`, or stray `console.log` statements in `src/`.
- **Performance & Dependency Audit:**
  - Verified all **18 / 18** runtime dependencies in `package.json` are actively imported (zero unused dependencies).
  - Verified clean code-splitting (`StudioPreviewCanvas`: `26.53 kB`, `HeroHumanoidCanvas`: `65.64 kB`, lazy-loaded `glbExporter`: `91.71 kB`, `ContactShadows`: `201.18 kB`, `three.module`: `765.05 kB`).
  - Verified resource cleanup paths: `URL.revokeObjectURL`, offscreen `canvas.width = 0; canvas.height = 0`, `disposePoseLandmarker()`, single-`rAF` guard + cleanup in `usePlaybackClock`, single `ResizeObserver`, and Three.js geometry/material disposal in `glbExporter`.
- **Final Documentation (`README.md`):** Created complete `README.md` covering overview, workflow, features, stack, prerequisites, installation & local startup (including optional Groq server), scripts, environment variables, architecture, user guide, tested features, and honest known limitations.

### Final Verification Matrix
- **Automated Unit Tests (`npm test`):** **`33 / 33` passed** (`525.4 ms`, 7 test suites).
- **TypeScript Strict Check (`npm run typecheck`):** **`0` errors** (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- **Production Build (`npm run build`):** Passed in **`9.61s`** (`dist/` ready for local execution).
- **Production Preview Browser Audit (`verify_final_audit.mjs` on `vite preview`):**
  - Checked all 8 routes (`/`, `/dashboard`, `/studio`, `/projects`, `/exports`, `/settings`, `/help`, `/unknown-404`) across **Desktop (`1440×900`)**, **Tablet (`768×1024`)**, and **Mobile (`390×844`)** (24 route×viewport checks).
  - Confirmed global **Motion Assistant** FAB present on every route and viewport.
  - Confirmed invalid file upload (`invalid-notes.txt`) cleanly rejected with alert banner.
  - Confirmed **0** stale phase strings on `/` and `/help`.
  - Confirmed **`0` horizontal overflows**, **`0` console errors**, **`0` page errors**.
- **Prior End-to-End MediaPipe, 3D, Playback, IndexedDB & Export Suites:** All previously verified on real `burpee.webm` and `echo.mp4` videos (see sections below).

### Honest Limitations & Notes
- **ESLint:** Not installed in the project to avoid extra tooling bloat; static analysis relies on strict TypeScript compiler checks (`tsc -b --noEmit`).
- **External `.glb` rigs:** Original procedural rigs (`Unit-M Robot`, `Pipo Cartoon`, `3D Skeleton`) are bundled (`public/models/ASSET_LICENSES.md`).
- **Video test coverage:** Automated browser verification used `burpee.webm` and `echo.mp4`; standalone walking/dancing clips could not be downloaded due to Wikimedia Commons rate limiting (`HTTP 429`). Arm-raising & leg-stepping math are covered by unit tests.
- **No deployment:** No hosting/deployment configs were added by design.

---

## Global Motion Assistant Chatbot & Groq Server Proxy (Completed)
Date: 2026-12-24

### Completed Tasks
- **Secure Server-Side Groq API Endpoint (`server/assistantServer.mjs`, `.env.example`, `package.json`, `vite.config.ts`):**
  - Implemented zero-dependency Node HTTP proxy exposing `GET /api/assistant/health` and `POST /api/assistant`, reading `GROQ_API_KEY` and `GROQ_MODEL` strictly from server environment variables (never exposed in frontend bundles).
  - Enforced strict privacy validation blocking any payload containing video/binary/landmark keys (`video`, `videoUrl`, `file`, `blob`, `dataUrl`, `base64`, `frames`, `landmarks`, `worldLandmarks`, `motionSequence`) with HTTP `400 PRIVACY_VIOLATION`, plus `415` non-JSON rejection, `413` 32 KB limit, and `15s` upstream timeout.
  - Returns clean HTTP status codes for missing/placeholder API keys (`503 GROQ_NOT_CONFIGURED`), rate limits (`429 RATE_LIMITED`), and upstream failures (`502` / `504`) without leaking credentials.
  - Added `.env.example` with placeholder values only, `npm run assistant-server` script, and Vite dev proxy for `/api/assistant` → `http://localhost:8787`.
- **Local FAQ Assistant Fallback (`src/features/assistant/faqAssistant.ts`):**
  - Covers all 8 MotionCraft AI domains: features/privacy, video requirements, 8-step workflow, character rigs, playback controls & shortcuts, JSON/GLB exports, pose detection troubleshooting, and tracking accuracy tips.
  - Exports 6 clickable `SUGGESTED_QUESTIONS` and deterministic keyword/phrase scoring for `getLocalFaqReply()`.
- **Client Service (`src/features/assistant/assistantService.ts`):**
  - Sends strictly text-only conversation history (`last 12 turns`), performs health checks, and falls back transparently to `getLocalFaqReply()` with an honest notice whenever the server is offline, unconfigured, rate-limited, or errors.
- **Globally Accessible Motion Assistant UI (`src/features/assistant/AssistantDrawer.tsx`, `src/App.tsx`):**
  - Hoisted a single `<AssistantDrawer />` instance into `src/App.tsx` (removing duplicates from `AppLayout.tsx` and `LandingPage.tsx`) so it persists seamlessly across every route including `/`, `/dashboard`, `/studio`, `/projects`, `/exports`, `/settings`, `/help`, and 404.
  - Floating purple button, expandable responsive white-and-purple chat window (`calc(100vw - 2rem)` mobile fit), distinct user/assistant bubbles with safe inline markdown formatting (supports `` `code` `` inside `**bold**`, zero HTML injection), animated 3-dot typing indicator, suggested questions, persistent `localStorage` conversation history, Clear Conversation action, and explicit **AI-Powered · Groq** vs **Local FAQ Fallback** header indicator + per-message source tags (`Groq AI` vs `Local FAQ`).
  - Updated `src/pages/SettingsPage.tsx` assistant setup copy and bumped `APP_VERSION` to `0.6.0`.
- **Unit Tests (`tests/assistant.test.mjs`):** Added 6 unit tests verifying FAQ matching across all suggested questions & topics, placeholder/missing key `503` behavior, privacy blocking of video/landmark payloads & non-JSON `415`, successful mocked Groq call without leaking API key, and `429` / `502` error handling.

### Verification Results
- **Unit Tests (`node --test` across all 7 suites):** **`33 / 33` passed** (`520.3 ms`).
- **Headless Chrome Verification (`verify_assistant.mjs`):**
  - Verified global FAB on `/`, Local FAQ Fallback header indicator + notice banner, suggested question & typed question flows, conversation persistence across route navigation and `page.reload()`, **AI-Powered · Groq (`llama-3.1-8b-instant`)** mode distinction, HTTP `502` automatic fallback with notice, mobile `390×844` layout (`horizontal overflow: false`), and Clear Conversation reset.
  - Visually inspected all 4 screenshots (`assistant_welcome_fallback.png`, `assistant_conversation.png`, `assistant_groq_mode.png`, `assistant_mobile.png`), spotted nested `` `code` `` inside `**bold**` rendering literally, and fixed `renderInlineFormatting()` in `AssistantDrawer.tsx`.
  - **`0` page errors**.
- **Type Check & Production Build:** Verified with `npm run typecheck && npm run build` (0 errors; see task output).

### Deployment Note
- No external service was deployed. Copy `.env.example` to `.env`, set `GROQ_API_KEY`, and run `npm run assistant-server` locally whenever AI-powered Groq mode is desired.

---

## Local Project Management, Exports & Settings (Completed)
Date: 2026-12-24

### Completed Tasks
- **IndexedDB Storage Layer (`src/lib/db.ts`, `src/types/project.ts`, `src/types/settings.ts`, `src/lib/constants.ts`):**
  - Added full CRUD helpers: `getProjectById()`, `renameProject()`, `markProjectExported()`, `deleteProject()`, `saveExportRecord()`, `getExportById()`, `deleteExportRecord()`, `clearAllExports()`, `clearAllProjects()`, `clearAllLocalData()`, and `estimateLocalStorageUsage()`.
  - Added `isQuotaExceededError()` handling so export records fall back gracefully to metadata-only (`blobStored: false`) if browser storage quota is exceeded, while still delivering the browser download.
  - Added backward-compatible `defaultPlaybackSpeed` (`0.5 | 1 | 1.5 | 2`) and `maxGapFrames` merging inside `loadSettings()`, plus `ExportRecord` fields (`schemaVersion`, `verified`, `verificationSummary`, `blob`, `blobStored`).
  - Updated `APP_VERSION` to `0.5.0` and `APP_PHASE` to `Phase 5 — Storage & Export`.
- **Real Video Thumbnail Capture (`src/features/video/thumbnail.ts`):** Added `captureVideoThumbnail()` compressing the decoded frame to JPEG with explicit offscreen canvas cleanup.
- **Versioned JSON & Reload-Verified Animated GLB Export (`src/features/export/`):**
  - `jsonExporter.ts`: Builds versioned `motioncraft.motion-export` v`1.0.0` JSON containing timestamped 2D/3D pose landmarks, smoothing diagnostics, `boneHierarchy`, and computed local-space quaternion `jointRotations` (honestly omitted on tracking-lost frames).
  - `glbExporter.ts` (lazy-loaded code-split chunk `91.71 kB` / `26.97 kB` gzip): Exports original articulated **Unit-M Robot** and **Pipo Cartoon** rigs with embedded `AnimationClip` (`bone_hips.position` grounded via `Box3` + `QuaternionKeyframeTrack` for all mapped bones) using `GLTFExporter`, **reloads and verifies** the generated binary via `GLTFLoader` (`meshCount > 0`, `animationCount >= 1`, `trackCount > 0`, valid duration), and disposes temporary geometries/materials in `finally`.
  - `downloadHelper.ts`: Triggers safe Blob downloads with temporary object URL revocation.
- **My Projects (`src/pages/ProjectsPage.tsx`):** Added Create Project dialog, real-time Search (name/description/video/status/character), real thumbnail cards, actual status (`Draft` / `Completed` / `Exported`), creation date, character & smoothing readout, Open in Studio (`/studio?project=<id>`), Rename dialog, and Delete confirmation dialog.
- **Dashboard (`src/pages/DashboardPage.tsx`):** Connected live IndexedDB overview metrics and recent project cards (with real thumbnails, status, creation date, and click-to-open links into Motion Studio).
- **Exports Page (`src/pages/ExportsPage.tsx`):** Shows **strictly supported formats only** (`JSON Motion Data` and `Animated GLB`), real export history metadata, `Verified` badges, working Download action (from cached Blob, honest `"Not cached"` fallback if quota prevented caching), and Delete confirmation dialog.
- **Settings Page (`src/pages/SettingsPage.tsx`):** Added **Default Playback Speed** (`0.5×`, `1×`, `1.5×`, `2×`), `Gap Fill`, Processing Quality controls, and **Local Data Management** showing live IndexedDB counts, `navigator.storage.estimate()` usage/quota, and confirmed `Clear Export History` / `Clear All Local Data` actions.
- **Motion Studio Integration (`src/pages/MotionStudioPage.tsx`, `src/features/pose/useMotionPipeline.ts`):** Added `?project=<id>` loading (`loadSequence`), thumbnail capture + in-place project updates on save, `defaultPlaybackSpeed` initialization, and the **Export Motion** dialog (JSON + reload-verified GLB with honest rig requirement prompt when `3D Skeleton` is active).
- **Unit Tests (`tests/jsonExporter.test.mjs`):** Added unit tests covering filename sanitization, versioned schema output, unit-length quaternion joint rotations, missing-frame omission, and JSON round-tripping.

### Verification Results
- **Unit Tests (`node --test` across all 6 suites):** **`27 / 27` passed** (`226.9 ms`).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `7.26s` (`index.html`: `1.03 kB` / `0.57 kB` gzip, CSS: `54.86 kB` / `10.00 kB` gzip, `StudioPreviewCanvas`: `26.53 kB` / `7.18 kB` gzip, `HeroHumanoidCanvas`: `65.64 kB` / `22.09 kB` gzip, `glbExporter`: `91.71 kB` / `26.97 kB` gzip, `ContactShadows`: `201.18 kB` / `63.35 kB` gzip, `three.module`: `765.05 kB` / `196.27 kB` gzip, main JS: `887.88 kB` / `279.65 kB` gzip).
- **Full Headless Chrome End-to-End Verification (`verify_phase5.mjs`, `burpee.webm` @ `12 FPS`, CPU):**
  - Generated real motion, saved project with real thumbnail to IndexedDB.
  - **JSON Export:** `burpee-persistence-check-robot-motion.json` (`motioncraft.motion-export@1.0.0`, `146` frames, `146` with computed joint rotations, `2.3 MB`).
  - **GLB Export & Reload Verification:** `burpee-persistence-check-robot-animated.glb` (`314,704` bytes, magic `"glTF"`, `Reload verified · 28 meshes, 14 tracks, 12.08s`).
  - **Browser Refresh Persistence:** `/dashboard` showed `1` total / `1` completed / `2` exports with real thumbnail; `/projects` search (`emptyOnMiss=true`, `matchVisible=true`) and rename (`Burpee Renamed Verified`) persisted across `page.reload()`; reopening in `/studio?project=<id>` restored `Unit-M Robot` sequence cleanly; `/exports` showed `2` `Verified` records and re-downloaded `.glb` cleanly; `/settings` showed `1`/`2` counts, `3.2 MB of 10 GB quota`, and persisted `defaultPlaybackSpeed=1.5` across reload; deleting project with confirmation restored empty state.
  - Visually inspected all 5 screenshots (`phase5_export_dialog.png`, `phase5_dashboard.png`, `phase5_projects.png`, `phase5_exports.png`, `phase5_settings.png`); **`0` real console errors**, **`0` page errors**.

---

## Complete Animation Playback Controls & Shared Clock (Completed)
Date: 2026-12-24

### Completed Tasks
- **Pure Playback Clock Math (`src/features/viewer3d/playbackClock.ts`):**
  - Exported exact `PLAYBACK_SPEED_OPTIONS` (`[0.5, 1, 1.5, 2]`), `clampPlaybackTime()`, binary-search `findNearestFrameIndex()`, deterministic `advancePlaybackTime()` (loop wrap-around & end clamping), and tenth-second `formatPlaybackTime()` (`m:ss.d`).
- **Single Authoritative Shared Clock Hook (`src/features/viewer3d/usePlaybackClock.ts`):**
  - Enforces strictly **one** `requestAnimationFrame` loop guarded by `rafIdRef`, stopping completely when paused, ended, restarted, reset, or unmounted.
  - Synchronizes `<video>`, timeline scrubber, pose overlay canvas, and 3D viewport via a single source of truth (with `performance.now()` delta fallback when sequence-only playback runs without a `<video>` element).
  - Throttles UI time-readout updates (~30 Hz max) while updating `activeFrameIndex` immediately only on frame changes; reconciles external media events cleanly without spawning duplicate loops.
  - Fixed a real end-of-video race condition caught during verification where `await el.play()` resolving after a short near-end clip ended could overwrite `isPlaying = false` back to `true`.
  - Preserves exact playback position, speed, loop state, and camera orbit when switching between **Robot**, **Cartoon**, and **Skeleton** or toggling **Smoothed / Raw**.
- **Motion Studio Controls & Performance Fixes (`src/pages/MotionStudioPage.tsx`, `src/features/viewer3d/StudioPreviewCanvas.tsx`):**
  - Wired **Play/Pause**, **Restart**, **Timeline seeking**, tenth-second **Current time / Total duration**, **Loop playback**, segmented **Speed controls (`0.5×`, `1×`, `1.5×`, `2×`)**, **Skeleton overlay toggle** (`aria-pressed`), **Camera orbit / zoom / reset**, and **Fullscreen preview** (native Fullscreen API with CSS fixed-overlay fallback, character switcher, and Escape/Exit Fullscreen button).
  - Added keyboard shortcuts (`Space`: play/pause, `R`: restart, `F`: fullscreen, `ArrowLeft`/`ArrowRight`: step frame or seek ±1s) ignoring form inputs.
  - Fixed two existing bugs: `compareRaw` playback desync (now tracks `activeFramesList`) and per-frame `ResizeObserver` teardown (now attaches once via refs).
  - Wrapped `StudioPreviewCanvas` in `React.memo` and kept it properly code-split by importing `usePlaybackClock`/`playbackClock` directly rather than through the `viewer3d` barrel.
- **Unit Tests (`tests/playbackClock.test.mjs`):** Added 6 unit tests covering speed options, timestamp clamping, binary-search nearest frame lookup, `0.5x`/`1x`/`1.5x`/`2x` advancement, loop wrap-around / end clamping / pause freeze, and `formatPlaybackTime()` precision.

### Verification Results
- **Unit Tests (`node --test tests/sequenceBuilder.test.mjs tests/motionSmoothing.test.mjs tests/skeletonMath.test.mjs tests/poseRetargeting.test.mjs tests/playbackClock.test.mjs`):** **`25 / 25` passed** (`1172.2 ms`).
- **Real Motion Headless Chrome Verification (`burpee.webm` @ `12 FPS`, CPU delegate):**
  - **Total duration:** `0:12.1`
  - **Timeline seeking:** `6200ms` → `UI=0:06.2`, `video=6.20s`, `Frame 75 / 146`
  - **Character switching preserves position:** `Robot` (`"Unit-M Robot"`), `Cartoon` (`"Pipo Cartoon"`), and `Skeleton` (`"Real 3D skeleton"`) all stayed identically on `0:06.2` / `Frame 75 / 146`.
  - **Skeleton overlay toggle:** `aria-pressed` flipped `true → false → true`.
  - **Speed controls:** `0.5×`, `1×`, `1.5×`, `2×` all set `aria-pressed=true` and matching `video.playbackRate`.
  - **Play @ `2×` & Pause freeze:** Advanced `1.00s` during software-rendered burst (`paused=false`); pausing froze identically (`9.327 === 9.327`).
  - **Loop ON wrap-around:** Near-end playback wrapped cleanly to `0.00s` with `paused=false, loop=true`.
  - **Loop OFF stop-at-end:** Near-end playback settled cleanly at `UI=0:12.1`, `video=12.16s/12.16s`, `paused=true`, `ended=true`, button `"Play"`.
  - **Restart:** Reset to `UI=0:00.0`, `video=0.00s`, `Frame 1 / 146`, `paused=true`.
  - **Camera orbit, zoom & reset + Fullscreen preview:** Verified visually (`playback_controls_stage.png`, `playback_fullscreen.png`); fullscreen `aria-pressed` toggled `true → false`.
  - **`0` real console errors**, **`0` page errors**.
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `20.52s` (`index.html`: `1.03 kB` / `0.57 kB` gzip, CSS: `54.19 kB` / `9.88 kB` gzip, `StudioPreviewCanvas`: `31.73 kB` / `8.81 kB` gzip, `HeroHumanoidCanvas`: `65.60 kB` / `22.08 kB` gzip, main JS: `851.60 kB` / `270.73 kB` gzip, `ContactShadows`: `967.52 kB` / `260.01 kB` gzip).

### Minor Observation
- Existing sidebar privacy card footer still displays `"Phase 2 — Pose Proof of Concept"` (left unchanged outside playback scope; candidate for final copy polish).

---

## Motion Retargeting — Robot & Cartoon Characters (Completed)
Date: 2026-12-24

### Completed Tasks
- **Asset License Record (`public/models/ASSET_LICENSES.md`):** Documented all 4 original procedural 3D assets (`skeleton`, `robot`, `cartoon`, `hero-humanoid`) and explicitly recorded that no third-party `.glb` models are bundled because no verified, legally licensed, compatible Mixamo/glTF `.glb` assets exist locally in the workspace.
- **Quaternion Motion Retargeting Engine (`src/features/retargeting/poseRetargeting.ts`, `index.ts`):**
  - Defined explicit `HUMANOID_BONE_MAPPINGS` for a standardized hierarchy (`hips` → `spine` → `head`, `left/rightUpperArm` → `left/rightForeArm`, `left/rightUpperLeg` → `left/rightLowerLeg` → `left/rightFoot`).
  - Converts MediaPipe `worldLandmarks` (X right, Y down, Z away) into Three.js coordinates (Y up, Z toward camera).
  - Builds an orthonormal hip root basis (`right = normalize(leftHip - rightHip)`, `up = shoulderMid - hipMid`, `forward = right × up`) for stable front-facing and side-profile orientation.
  - Computes local-space shortest-arc quaternions (`dirLocal = rotate(invert(parentWorld), dirWorld)`, `quatFromUnitVectors(restDir, dirLocal, maxAngleRad)`) respecting parent coordinate frames and rest pose.
  - Enforces angle/twist clamping (`head` 75°, `spine` 85°, `elbow` 160°, `knee` 155°, `foot` 75°) plus NaN and zero-length guards falling back safely to identity rest pose.
- **Articulated Procedural Characters (`src/features/viewer3d/ArticulatedCharacter3D.tsx`, `index.ts`):**
  - Built original articulated **Unit-M Robot** and **Pipo Cartoon** rigs sharing the exact standardized `Group` bone hierarchy.
  - Applies `retargetPoseFrame()` quaternions synchronously in `useLayoutEffect` and grounds the lowest posed vertex onto `y = 0` via `Box3` + `updateMatrixWorld(true)`.
- **Live Character Switching & UI (`src/features/viewer3d/StudioPreviewCanvas.tsx`, `src/lib/constants.ts`, `src/pages/MotionStudioPage.tsx`, `src/pages/LandingPage.tsx`):**
  - Wired `AnimatedSkeleton3D` and `ArticulatedCharacter3D` to the exact same captured `frame` prop so switching between **Robot**, **Cartoon**, and **Skeleton** happens instantly without reprocessing the source video.
  - Updated live viewport status chip (`Unit-M Robot`, `Pipo Cartoon`, `Real 3D skeleton`, `Interpolated · ...`, `Tracking lost`) and marked all three characters `Active` in `CHARACTERS`.
  - Removed placeholder `(Phase 4)` labels from Motion Studio and cleaned up the Landing Page demonstration card copy.
- **Unit Tests (`tests/poseRetargeting.test.mjs`):** Added 4 unit tests covering shortest-arc quaternion math, angle clamping and NaN normalization, standing-pose unit-length validation across all mapped bones, arm-raise and leg-step directional deltas, and safe fallback on missing/occluded limbs.

### Verification Results
- **Unit Tests (`node --test tests/sequenceBuilder.test.mjs tests/motionSmoothing.test.mjs tests/skeletonMath.test.mjs tests/poseRetargeting.test.mjs`):** **`19 / 19` passed** (`315.5 ms`).
- **Real Motion Headless Chrome Verification (`burpee.webm` @ `12 FPS`, CPU delegate):**
  - Verified live viewport status chips across all three rigs and keyframes: **Robot** (`0ms`, `6200ms`, `7400ms` → `"Unit-M Robot"`), **Cartoon** (`0ms`, `6200ms`, `7400ms` → `"Pipo Cartoon"`), and **Skeleton** (`6200ms` → `"Real 3D skeleton"`).
  - Visually inspected all 6 captured screenshots (`standing`, `plank`, `crouch` for both Robot and Cartoon): upright orientation, grounded contacts, horizontal plank angle, bent-knee crouch, and arm reach match the real athlete movement.
  - Confirmed `Save Project` remained enabled after instant character switching (no video reprocessing).
  - **`0` real console errors**, **`0` page errors**.
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `11.25s` (`index.html`: `1.03 kB` / `0.57 kB` gzip, CSS: `54.22 kB` / `9.88 kB` gzip, `StudioPreviewCanvas`: `31.68 kB` / `8.79 kB` gzip, `HeroHumanoidCanvas`: `65.60 kB` / `22.08 kB` gzip, main JS: `843.22 kB` / `268.31 kB` gzip, `ContactShadows`: `967.52 kB` / `260.01 kB` gzip).

### Known Limitations & Honest Notes
- **External `.glb` models:** No external Mixamo/glTF `.glb` rigs are bundled; all characters use original procedural articulated rigs documented in `public/models/ASSET_LICENSES.md`.
- **Video coverage:** Standalone walking and dancing videos could not be downloaded in this environment due to Wikimedia Commons rate limiting (`HTTP 429`). Browser visual verification used `burpee.webm` (standing, plank, crouch, and arm-reach), while arm-raising and leg-stepping quaternion math are verified by unit tests in `tests/poseRetargeting.test.mjs`.
- **Standing foot pitch:** In standing side profile, Robot and Cartoon feet pitch slightly toes-down (~35–40°) because the real captured `ankle → footIndex` landmark vector dips slightly below horizontal compared to the `(0, 0, 1)` rest direction.

---

## Animated 3D Human Skeleton (Completed)
Date: 2026-12-24

### Completed Tasks
- **Pure 3D Skeleton Math (`src/features/viewer3d/skeletonMath.ts`):**
  - Curated anatomical bone graph (`SKELETON_BONES`: torso/pelvis bridge, arms/hands, legs/feet, head accents) plus derived spine & neck connectors from real detected shoulder/hip/nose midpoints.
  - `worldLandmarkToScene()` converts MediaPipe `worldLandmarks` (X right, Y down, Z away) into Three.js right-handed coordinates (Y up, Z toward camera) and safely returns `null` for non-finite values.
  - `computeSequenceBodyScale()` computes a stable sequence-wide normalization factor toward `1.72 m` standing height (clamped `[0.7, 1.8]`) to eliminate frame-to-frame scale flicker.
  - `computeGroundOffsetY()` seats the skeleton cleanly onto `y = 0` preferring visible foot/ankle/heel landmarks (`27..32`) with fallback to lowest visible joint.
  - `computeBoneTransform()` builds unit quaternions rotating `+Y` onto each bone direction while returning `null` for missing, non-finite, or degenerate (`< 0.002 m`) segments — preventing invalid transforms.
  - `prepareSkeletonFrame()` returns validated joint visuals & bone transforms or `null` when pose data is missing.
- **High-Performance Instanced 3D Skeleton (`src/features/viewer3d/AnimatedSkeleton3D.tsx`):**
  - Renders all 33 joints and volumetric 3D cylindrical bones using **`InstancedMesh`** (plus a subtle cranium sphere derived from real ears/nose) — drastically reducing WebGL draw calls and eliminating per-frame `BufferGeometry` allocations.
  - Uses pre-allocated scratch `Matrix4`, `Vector3`, and `Quaternion` instances for zero GC churn during playback.
  - Confidence-colored joints/bones (`#5B21B6` / `#7C3AED` high, `#A78BFA` medium, `#D4D4D8` low).
- **Motion Studio Viewport Upgrade (`src/features/viewer3d/StudioPreviewCanvas.tsx`, `src/pages/MotionStudioPage.tsx`):**
  - Perspective camera (`fov: 38`), hemisphere + directional key shadow light (`512×512`) + violet rim light, grounded `shadowMaterial` plane, subtle floor `Grid`, static `ContactShadows` (`frames={1}` so laptop GPUs don't re-blur shadows every frame), `OrbitControls` with **Reset 3D camera** button, and live tracking status chip (`Real 3D skeleton` / `Interpolated gap` / `Tracking lost`).
  - Passes smoothed (or toggled raw) `sequenceFrames` into the viewport for synchronized timeline-based updates and consistent body scaling.
- **Unit Tests (`tests/skeletonMath.test.mjs`):** Added 5 unit tests covering coordinate orientation + non-finite guards, body scale normalization, foot-priority ground alignment, unit quaternion & zero-length/NaN bone rejection, and full `prepareSkeletonFrame()` validation.

### Verification Results
- **Unit Tests (`node --test tests/sequenceBuilder.test.mjs tests/motionSmoothing.test.mjs tests/skeletonMath.test.mjs`):** **`15 / 15` passed** (`485 ms`).
- **Real Motion Visual Verification (`burpee.webm` @ `12 FPS`, headless Chrome):**
  - Completed `146 / 146` frames in smoothed mode and inspected 3 distinct side-by-side pose captures:
    - **Standing upright (`skel3d_pose1_standing.png`):** Skeleton stands upright on the floor grid matching athlete profile, casting a live soft shadow.
    - **Horizontal plank / push-up (`skel3d_pose2_crouch.png`):** Full-body horizontal orientation with hands and toes grounded cleanly on the floor grid matching athlete angle.
    - **Crouch / arm-reach jump (`skel3d_pose3_plank.png`):** Bent knees, pitched torso, downward arms, and flat feet aligned with the athlete's real pose.
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `23.91s` (`StudioPreviewCanvas`: `15.68 kB` / `5.65 kB` gzip, main JS: `843.39 kB` / `268.38 kB` gzip, CSS: `54.24 kB` / `9.89 kB` gzip).

### Notes & Limitations
- Separate standalone walking and dancing clips were not re-downloaded during this pass because Wikimedia Commons rate-limited automated requests (`HTTP 429`); the skeleton was visually verified on standing, horizontal plank, crouched knee-bend, and arm-reach phases of `burpee.webm`, and invalid/missing frames are guarded by unit tests.
- The `echo.mp4` second-pass inside the combined Playwright script was stopped cleanly after `burpee.webm` screenshots finished because running 535 frames on software SwiftShader exceeded the 5-minute script budget; missing-frame safety is covered by unit tests in `skeletonMath.test.mjs`.

---

## Motion Smoothing Engine (Completed)
Date: 2026-12-24

### Completed Tasks
- **Dedicated Smoothing Engine (`src/features/retargeting/motionSmoothing.ts`, `index.ts`):**
  - Implemented velocity-aware, confidence-weighted symmetric Gaussian temporal filtering (`smoothPoseFrames()`) applied independently to both normalized 2D `landmarks` and metric 3D `worldLandmarks` — eliminates stationary jitter with zero phase lag while preserving fast natural movements.
  - Low-confidence landmarks (`visibility < minVisibility`) are down-weighted so noisy occluded spikes don't pull high-confidence frames.
  - Invalid non-finite coordinates (`NaN`, `Infinity`) are sanitized and excluded cleanly without poisoning neighbors.
  - Short interior missing gaps (`<= maxGapFrames`, default `3`) bounded by real detections on both sides are linearly interpolated proportionally to elapsed timestamps with attenuated visibility and explicit `interpolated: true` / `trackingStatus: 'interpolated'` flags.
  - Longer gaps (`> maxGapFrames`) and leading/trailing missing frames stay honestly empty and marked `trackingStatus: 'tracking-lost'` (zero fabricated extrapolation).
  - Implemented `computeSequenceJitter()` (mean second-difference acceleration magnitude) and `applySmoothingToSequence()`, always retaining untouched original captures in `rawFrames` while preserving `frameIndex`, `timestampMs`, `processingTimestampMs`, and `durationMs` identically.
- **Types (`src/types/motion.ts`):** Added `FrameTrackingStatus`, `interpolated`, `trackingStatus`, `maxGapFrames`, `SmoothingStats`, `rawFrames`, and `smoothingStats`.
- **Pipeline & Studio Integration (`pipeline.ts`, `useMotionPipeline.ts`, `LandmarkInspector.tsx`, `MotionStudioPage.tsx`):**
  - Pipeline applies configured smoothing right after validating raw captures, validates the smoothed sequence integrity, and preserves untouched `rawFrames`.
  - Exposed live `applySmoothing(config)` on `useMotionPipeline()` for instant re-smoothing in Motion Studio without re-running MediaPipe.
  - Upgraded the Motion Smoothing card in `MotionStudioPage.tsx` with live **Enable Temporal Smoothing**, **Intensity Window** (`1..15` frames), **Short Gap Fill** (`0 / 2 / 3 / 5` frames), **`Smoothed` / `Raw`** comparison toggle, and real diagnostics (`Jitter Cut`, `Interpolated`, `Tracking Lost`).
  - Updated `LandmarkInspector.tsx` badges to distinguish `Pose detected`, `Interpolated gap`, and `Tracking lost`.
- **Unit Tests (`tests/motionSmoothing.test.mjs`):** Added 5 unit tests covering jitter reduction + timestamp preservation, rapid movement peak preservation, short interior gap interpolation vs long/boundary tracking-lost gaps, low-confidence spike suppression + `NaN`/`Infinity` sanitization, and `rawFrames` immutability / disable-toggle restoration.

### Verification Results
- **Unit Tests (`node --test tests/sequenceBuilder.test.mjs tests/motionSmoothing.test.mjs`):** **`10 / 10` passed** (`445 ms`).
- **Real Captured Motion Test (`burpee.webm` @ `12 FPS`, headless Chrome):**
  - **Window `5` (default):** **`-58.4%`** jitter reduction.
  - **Window `9` (instant recompute):** **`-64.0%`** jitter reduction (`jitterBefore: 0.0501` → `jitterAfter: 0.0180`).
  - Sample landmark (`nose` Frame #0): raw `[0.3316, 0.2729]` → smoothed `[0.3333, 0.2766]` (`rawAndSmoothDiffer: true`, subtle cleanup without over-smoothing).
  - Verified **`Raw` / `Smoothed` toggle** (`aria-pressed=true`).
  - Verified IndexedDB persistence: `frameCount: 146 === rawFrameCount: 146`, `timestampsMatch: true`, `durationMs: 12161`.
  - **`0` real console errors**, **`0` page errors**.
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `18.67s` (`StudioPreviewCanvas`: `8.24 kB` / `3.36 kB` gzip, main JS: `843.38 kB` / `268.37 kB` gzip, CSS: `54.02 kB` / `9.84 kB` gzip).

---

## Reusable Motion Processing Pipeline (Completed)
Date: 2026-12-24

### Completed Tasks
- **Versioned `MotionSequence` Schema (`src/types/motion.ts`):**
  - Added `MOTION_SEQUENCE_SCHEMA_ID = 'motioncraft.motion-sequence'` and `MOTION_SEQUENCE_SCHEMA_VERSION = '1.1.0'`.
  - Extended `PoseFrame` with per-frame mean visibility `confidence` and extended `MotionSequence` (backward-compatible optional fields) with `sourceVideo`, `processing`, and `quality` (`totalFrames`, `detectedFrames`, `missingFrames`, `detectionRate`, `meanVisibility`, `hasWorldLandmarks`).
  - Added typed `PipelineErrorCode` and `PipelineErrorInfo`.
- **Sequence Builder & Validator (`src/features/pose/sequenceBuilder.ts`):**
  - Implemented `computeLandmarkMeanConfidence()`, `computeMotionQualityMetrics()`, `buildMotionSequence()`, `validateMotionSequence()` (enforces frame count, strictly increasing `processingTimestampMs`, finite coords, 33 landmarks when detected, zero placeholder landmarks when undetected), and `computeMotionFingerprint()`.
- **Cooperative Processing & Resource Cleanup (`src/features/video/frameExtractor.ts`, `src/features/pose/poseLandmarkerService.ts`):**
  - Added `cooperativeYield()` preferring `scheduler.yield()` when supported (falling back to `setTimeout(0)`).
  - Explicitly releases offscreen canvas pixel buffers (`canvas.width = 0; canvas.height = 0;`) in `finally` on completion, error, or abort.
  - Added optional `releaseModelCache` flag to `disposePoseLandmarker()`.
- **Pipeline Error Handling & Reusable Hook (`src/features/pose/pipeline.ts`, `src/features/pose/useMotionPipeline.ts`):**
  - Added `MotionPipelineError`, input config validation, error classification, sequence integrity validation, and `useMotionPipeline()` state machine exposing `start`, `cancel`, `retry`, `reset`, `canRetry`, `attemptCount`, `errorInfo`, and automatic cleanup on unmount.
- **Studio Integration (`src/pages/MotionStudioPage.tsx`):**
  - Migrated Motion Studio cleanly onto `useMotionPipeline()` preserving the full existing interface and adding a real **Retry** button (on cancel/error) plus an interactive **Frame Sampling Rate** selector (`12 / 15 / 24 / 30 FPS`).
- **Unit Tests (`tests/sequenceBuilder.test.mjs`):** Added 5 unit tests using Node's built-in `node:test` + `node:assert` covering confidence averaging, versioned schema metrics, non-monotonic timestamp rejection, placeholder landmark rejection, zero-detection handling, and trajectory fingerprinting.

### Verification Results
- **Unit Tests (`node --test tests/sequenceBuilder.test.mjs`):** **`5 / 5` passed** (`388 ms`).
- **Real Two-Video Chrome Verification (Cancel → Retry + Distinct Motion Sequences):**
  - Tested `Cancel → Retry` on `burpee.webm` at `12 FPS`: cancelled cleanly → `Retry` button appeared → retried and completed full capture.
  - Verified both **WebM** (`burpee.webm`) and **H.264 MP4** (`echo.mp4`) decoded, processed, validated, and saved as `motioncraft.motion-sequence` v`1.1.0` records in IndexedDB:
    - **`burpee.webm` (`640×358`, `12 FPS`):** `146` frames, `146` detected / `0` missing (`detectionRate: 1.0`, `meanVisibility: 0.787`), `hasWorldLandmarks: true`, `firstNose: [0.3319, 0.2748, 0.0553]`, `midNose: [0.1777, 0.7091, 0.0137]`, `Proc TS: 84 → 12083 ms` (`strictlyIncreasing: true`).
    - **`echo.mp4` (`480×270`, `12 FPS`):** `535` frames, `36` detected / `499` missing (`detectionRate: 0.067`, `meanVisibility: 0.775`), `hasWorldLandmarks: true`, `firstNose: [0.5292, 0.6683, -0.372]`, `midNose: null`, `Proc TS: 1 → 44500 ms` (`strictlyIncreasing: true`).
  - Confirmed `Different source videos: true`, `Different captured motion sequences: true`, **`0` real console errors**, **`0` page errors**.
- **Final Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `22.40s` (`StudioPreviewCanvas`: `8.24 kB` / `3.36 kB` gzip, main JS: `834.38 kB` / `265.83 kB` gzip, CSS: `53.97 kB` / `9.83 kB` gzip).

---

## Motion Studio Workspace (Completed)
Date: 2026-12-24

### Completed Tasks
- **Side-by-Side Animation Studio (`src/pages/MotionStudioPage.tsx`):**
  - Action toolbar with character selection (`Robot`, `Cartoon`, `Skeleton`), `Settings` link, `Generate Motion` (wired to real Phase 2 `runPoseDetectionPipeline()` + `Cancel`), `Save Project` (real IndexedDB persistence via accessible `Dialog` + `Toast`), and honestly disabled `Export Motion` (Phase 5 tooltip).
  - Compact drag-and-drop `VideoDropzone` reusing existing MP4/WebM validation and frame extraction.
  - Real `Progress` indicators for model download bytes and frame-by-frame pose tracking (`Detected`, `Missing`, `Video TS`, monotonic `Proc TS`).
  - Side-by-side desktop stage (`lg:grid-cols-2`, stacked cleanly on tablet/mobile):
    - **Left:** Original `<video>` preview with `object-contain`-aligned MediaPipe skeletal overlay, delegate badge (`GPU`/`CPU`), and `Overlay` visibility toggle.
    - **Right:** Interactive lazy-loaded Three.js viewport (`src/features/viewer3d/StudioPreviewCanvas.tsx`, code-split into `8.24 kB` / `3.36 kB` gzip) with studio grid, `ContactShadows`, `OrbitControls`, DPR cap, and ErrorBoundary.
      - Renders the **real 33-point MediaPipe `worldLandmarks`** (converted from Y-down to Three.js Y-up and grounded cleanly on `y = 0.02`) in `Skeleton` mode—zero fabricated poses.
      - Displays honest Phase 4 retargeting notices when `Robot` or `Cartoon` is selected on a loaded sequence.
  - Unified transport console: **Play / Pause**, **Restart**, **Loop** toggle (`video.loop`), **Timeline** scrubber, and **Playback Speed** (`0.25×`–`2×` bound to `video.playbackRate`).
  - **Motion Smoothing** preferences card clearly tagged `Phase 3 pipeline` (stored with saved projects; raw detected landmarks shown now).
  - **Pose Engine Status** card (model/WASM version readout, Force CPU delegate toggle, real detection stats when complete) and collapsible **Detected Landmark Inspector**.
- **IndexedDB Persistence (`src/lib/db.ts`):** Added `saveProject()` storing real `MotionProject` records with `videoMetadata`, `motionSequence`, `selectedCharacter`, and `status: 'processed'`.
- **Pose detection engine untouched:** `src/features/pose/*` and `src/features/video/*` remain intact and unmodified.

### Motion Studio Verification Results (Headless Google Chrome)
- **Empty state disabled checks:** `generate=true`, `save=true`, `exportBtn=true`, `play=true`, `restart=true`, `loop=true`, `timeline=true`.
- **Desktop side-by-side layout:** Confirmed `true` at `1440×900`.
- **After `burpee.webm` upload:** `generateDisabled=false`, `playDisabled=false`, `saveDisabled=true`.
- **Real `Generate Motion` (CPU delegate):** `183 / 183` frames detected (`0` missing, `174 ms/frame` avg in headless Chrome); real 3D world skeleton rendered visibly upright on the Three.js grid matching the athlete's side-profile pose.
- **Transport controls:** `playbackRate` applied `0.5×`; loop toggled `false`.
- **Honest Robot mode:** Confirmed `"Unit-M Robot retargeting queued"` Phase 4 notice (no fake animation).
- **Real IndexedDB `Save Project` round-trip:** Saved `"burpee"` and verified `/dashboard` immediately updated to `Total Projects: 1`, `Completed Projects: 1`, displaying the real recent project card (`Completed · Dec 24, 2026 · 3D Skeleton · 0:12`).
- **Responsive checks:** Tablet (`768×1024`) `overflow=false`, `stacked=true`; Mobile (`390×844`) `overflow=false`.
- **Errors:** `0` real console errors, `0` page errors (filtered expected TF Lite XNNPACK info line emitted as console error by MediaPipe).
- **Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `17.25s` (`dist/assets/StudioPreviewCanvas-*.js`: `8.24 kB` / `3.36 kB` gzip, `dist/assets/index-*.js`: `827.22 kB` / `263.64 kB` gzip, CSS: `54.99 kB` / `10.06 kB` gzip).

---

## User Dashboard & Collapsible Workspace Shell (Completed)
Date: 2026-12-24

### Completed Tasks
- **Sidebar (`src/components/layout/AppLayout.tsx`, `Navigation.tsx`):**
  - Updated navigation to exact requested items: `Overview` (`/dashboard`), `Motion Studio` (`/studio`), `My Projects` (`/projects`), `Exports` (`/exports`), `Settings` (`/settings`), and `Help` (`/help`).
  - Added desktop collapsible sidebar (`256px` ↔ `72px`, persisted in `localStorage`) with tooltips in collapsed mode and preserved Escape-to-close responsive mobile drawer.
- **Persistent Top Bar (`AppLayout.tsx`):** Added dynamic route-aware page title, sidebar collapse / mobile menu toggle, Home icon link back to landing page, and persistent `New Project` action button linking to `/studio`.
- **IndexedDB Data Helper (`src/lib/db.ts`):** Added `loadDashboardOverview()` returning real `totalProjects`, `completedProjects` (`processed` or `exported`), `totalExports`, and `recentProjects` without mock data.
- **Overview Dashboard (`src/pages/DashboardPage.tsx`):** Displays real `Total Projects`, `Completed Projects`, and `Total Exports` cards (accurate `0` values when empty), `Recent Projects` grid (clickable cards with status badge, character rig, duration, and updated date), meaningful empty state with `New Project` & `View Guide` CTAs, loading skeletons, and retryable `ErrorState`. Zero fabricated analytics or unnecessary charts.
- **Help Page (`src/pages/HelpPage.tsx`):** Added real working Help & Documentation route covering supported MP4/WebM formats, pose capture tips, Intel i5 performance guidance, local IndexedDB privacy, and optional AI assistant setup.
- **Bug Caught & Fixed During Visual Inspection:** In collapsed sidebar mode, Radix `<TooltipTrigger asChild>` conflicted with React Router `<NavLink>` render-prop `className`/`children`, squishing icons to the left edge. Switched `SidebarNav` to `<Link>` with `useLocation()` active matching and `aria-current="page"`.
- **Previously working features preserved:** `src/features/pose/*`, `src/features/video/*`, `MotionStudioPage.tsx`, `LandingPage.tsx`, `ProjectsPage.tsx`, `ExportsPage.tsx`, and `SettingsPage.tsx` remain intact.

### Dashboard Verification Results (Headless Google Chrome)
- Real empty IndexedDB metrics verified: `total=0`, `completed=0`, `exports=0`.
- Collapsible sidebar verified (`72px` collapsed, persisted across `page.reload()`), visually verified centered `40×40` icon tiles.
- All 6 sidebar links (`Overview`, `Motion Studio`, `My Projects`, `Exports`, `Settings`, `Help`) navigated to expected routes with matching top bar titles.
- Top bar `New Project` button navigated cleanly to `/studio`.
- Responsive checks: Tablet (`768×1024`) `overflow=false`, Mobile (`390×844`) `overflow=false`, Mobile drawer rendered all `6` nav items.
- **`0` console errors**, **`0` page errors**.
- **Final Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `15.43s` (`dist/index.html`: `1.03 kB`, CSS: `54.07 kB` / `9.91 kB` gzip, main JS: `823.83 kB` / `262.61 kB` gzip, lazy `HeroHumanoidCanvas` chunk: `1,033.97 kB` / `281.41 kB` gzip).

---

## Premium Landing Page (Completed)
Date: 2026-12-24

### Completed Tasks
- **Navigation (`LandingPage.tsx`):** Implemented crisp single-row header with MotionCraft AI logo, `Home`, `Features`, `How It Works`, `Launch Studio` button, and responsive animated mobile menu drawer.
- **Hero Section:** Exact requested headline (`"Bring human motion to life."`) and description (`"Transform real-world human movements into stunning 3D character animations with AI."`), prominent `Start Creating` CTA + `How It Works` anchor link.
- **Original Interactive 3D Humanoid Visual (`src/components/landing/HeroHumanoidCanvas.tsx`):**
  - Sculpted procedural robot humanoid built from Three.js primitives (white ceramic shell, `#7C3AED` joint collars/chest emblem, dark glossy visor with soft violet eyes, grounded pedestal ring, `ContactShadows`, gentle idle breathing/head-look animation honoring `prefers-reduced-motion`).
  - Lazy-loaded via `React.lazy` + `Suspense` (code-split into separate chunk so workspace routes stay fast), DPR capped at `1.5`, low-power WebGL preference, interactive drag-to-orbit (`enableZoom={false}`), and SVG fallback via ErrorBoundary.
  - Clearly labeled `"Procedural 3D humanoid preview · Drag to rotate · Original rig asset"`.
- **Features:** Implemented exact 4 requested cards (`AI Motion Capture`, `3D Character Animation`, `Multiple Character Styles`, `Motion Export`) with subtle Framer Motion reveal animations.
- **How It Works:** Implemented crisp 4-step pipeline (`Upload → Detect → Animate → Export`).
- **Demonstration:** Paired the verified real Phase 2 capture screenshot (`public/images/demo-pose-capture.png`, cropped from Frame #0 of Wikimedia Commons `File:Burpee.webm`, accurately labeled with real MediaPipe metrics: `183 / 183` frames detected, `33` 2D & 3D world landmarks, CPU XNNPACK delegate) beside an interactive procedural rig concept switcher (`3D Skeleton`, `Unit-M Robot`, `Pipo Cartoon`) implemented in `src/components/landing/RigIllustration.tsx`.
- **FAQs, Final CTA & Minimal Footer:** Implemented accessible `FaqAccordion.tsx` (5 honest concise Q&As), soft-surface final CTA section with functional `Start Creating` & `Open Dashboard` buttons, and minimal footer with working links. Zero fake testimonials, pricing plans, or fabricated metrics.

### Landing Page Verification Results (Headless Google Chrome)
- **Visual issues caught & fixed during inspection:**
  - Pulled 3D camera back (`[0.65, 0.52, 4.15]`, `target: [0, 0.05, 0]`, `scale: 0.94`) to frame the humanoid cleanly head-to-toe without cropping.
  - Fixed inverted left/right arm Z rotations so arms rest outward in a natural stance.
  - Moved the lavender torus/ring pedestal out of the breathing group so it stays grounded beneath the feet.
- **Re-verified across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`):**
  - WebGL canvas rendered cleanly (`canvasCount=1`).
  - **`overflow=false`** across all 3 viewports.
  - Rig switcher (`Pipo Cartoon` `aria-pressed=true`), FAQ accordion (`aria-expanded=true`), demo image (`610×342` loaded), mobile menu toggle + `Launch Studio` navigation to `/studio` all passed.
  - **`0` console errors**, **`0` page errors**.
- **Pose detection untouched:** `src/features/pose/*`, `src/features/video/*`, and `MotionStudioPage.tsx` remain unmodified.
- **Final Type Check & Production Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `16.59s` (`dist/index.html`: `1.03 kB`, CSS: `53.57 kB` / `9.78 kB` gzip, main JS: `816.23 kB` / `260.72 kB` gzip, lazy `HeroHumanoidCanvas` chunk: `1,033.97 kB` / `281.41 kB` gzip).

---

## Global UI/UX Design System Pass (Completed)
Date: 2026-12-24

### Completed Tasks
- **Pose detection untouched:** Did not modify `src/features/pose/*`, `src/features/video/*`, or pose logic in `MotionStudioPage.tsx`.
- **Design Tokens (`src/index.css`):** Added consistent elevation shadows (`--shadow-xs` to `--shadow-lg`), semantic status colors tuned for AA contrast (`success`, `warning`, `destructive`, muted text `#52525B`), radius scale, global `:focus-visible` ring styling, and reduced-motion-safe indeterminate progress animation.
- **Installed `@radix-ui/react-dialog`** for accessible modal dialogs (focus trap, Escape handling, ARIA labels).
- **Reusable UI Primitives (`src/components/ui/`):**
  - Refined `button.tsx` (added `loading` state + spinner), `card.tsx` (added `interactive` hover state), `input.tsx` (added `aria-invalid` error styling), `badge.tsx` (added `destructive` variant).
  - Created `label.tsx`, `select.tsx`, `dialog.tsx`, `progress.tsx` (determinate + indeterminate, `role="progressbar"`), `skeleton.tsx` (`Skeleton`, `CardSkeleton`, `StatCardSkeleton`, `ListRowSkeleton`), and `toast.tsx` (`ToastProvider`, `useToast`, semantic variants, auto-dismiss, keyboard dismiss, `aria-live="polite"`).
  - Added barrel export `src/components/ui/index.ts`.
- **Feedback & Navigation Components:**
  - Created `src/components/common/ErrorState.tsx` (with retry support) and `src/components/common/index.ts`.
  - Created `src/components/layout/Navigation.tsx` (`SidebarNav`, `Breadcrumbs`) and `src/components/layout/index.ts`.
  - Updated `AppLayout.tsx` with skip-to-content link, Escape-to-close mobile drawer, solid crisp white surfaces (removed blur/glassmorphism), and reusable `SidebarNav`.
- **App Integration:** Wired `ToastProvider` in `App.tsx`; upgraded `LandingPage.tsx` (removed hero radial gradient & navbar blur, tightened badge copy), `DashboardPage.tsx` (skeletons + `ErrorState`), `ProjectsPage.tsx` (`CardSkeleton` + `ErrorState`), `ExportsPage.tsx` (`ListRowSkeleton` + `ErrorState`), and `SettingsPage.tsx` (`Label`, `Select`, `Skeleton`, `Dialog` confirmation for Reset Defaults, `Toast` notifications).

### Design System Verification Results
- **Responsive Headless Chrome Check (`1440×900`, `768×1024`, `390×844`):**
  - Caught & fixed toast overlap with floating assistant button (moved toast stack to top-right).
  - Caught & fixed `390px` horizontal overflow on `/` (hid secondary navbar link on `xs` and allowed hero pill text to wrap).
  - Re-verified: **15 / 15 route×viewport checks passed with `overflow=false`**, `Toast` verified (`Settings saved`), `Dialog` verified, mobile drawer Escape verified, **`0` console errors**, **`0` page errors**.
- **Type Check & Build:** `npm run typecheck` passed (`0` errors). `npm run build` passed in `5.70s` (`dist/index.html`: `1.03 kB`, CSS: `51.61 kB` / `9.53 kB` gzip, JS: `803.86 kB` / `257.57 kB` gzip).

---

## Phase 2: MediaPipe Pose Landmarker Proof of Concept (Completed)
Date: 2026-12-24

### Completed Tasks
- Pinned `@mediapipe/tasks-vision` to exact version `1.5.0` in `package.json`.
- Self-hosted matching WASM runtime files from `node_modules/@mediapipe/tasks-vision/wasm/` under `public/mediapipe/wasm/`.
- Downloaded and pinned official `pose_landmarker_lite/float16/1` model (`5,777,746` bytes, SHA-256 `59929E1D1EE95287735DDD833B19CF4AC46D29BC7AFDDBBF6753C459690D574A`) under `public/mediapipe/models/pose_landmarker_lite.task`.
- Expanded TypeScript domain models in `src/types/motion.ts` (`presence`, `detected`, `processingTimestampMs`, `PoseDelegate`, `PoseLoadProgress`, `PoseProcessingProgress`, `PoseProcessingStats`).
- Built browser-side video validation (`src/features/video/validation.ts`) enforcing MP4/WebM format, `canPlayType` support, size (`<= 150 MB`), duration (`<= 120s`), and valid frame dimensions, plus `VideoDropzone.tsx`.
- Built deterministic non-blocking frame extractor (`src/features/video/frameExtractor.ts`) downscaling to `maxProcessingWidth` (preserving aspect ratio & even dimensions) with `AbortSignal` cancellation and event-loop yielding.
- Built MediaPipe Pose Landmarker service (`src/features/pose/poseLandmarkerService.ts`) featuring:
  - Real `ReadableStream` model download progress and in-memory buffer caching.
  - `numPoses: 1`, `runningMode: 'VIDEO'`, `outputSegmentationMasks: false`.
  - GPU delegate with transparent automatic CPU (XNNPACK) fallback and optional Force CPU toggle.
  - Strictly increasing monotonic `processingTimestampMs` across calls.
  - Clean `disposePoseLandmarker()` resource cleanup.
- Built `object-contain`-aligned skeletal overlay renderer (`src/features/pose/skeletonRenderer.ts`) drawing `PoseLandmarker.POSE_CONNECTIONS` and all 33 joints color-coded by confidence.
- Built `pipeline.ts` and `LandmarkInspector.tsx` (toggle 2D normalized image landmarks vs metric 3D world landmarks, key 13 vs all 33, real `x/y/z`, `visibility`, `presence`, video & monotonic processing timestamps).
- Integrated end-to-end into `MotionStudioPage.tsx` using saved IndexedDB performance settings (`targetExtractionFps`, `maxProcessingWidth`, `preferCpuFallback`, `minVisibility`, `pixelRatioCap`).
- **Performance fix found during Chrome verification:** Eliminated double `<video>` seeking during frame extraction by painting the already-decoded offscreen canvas frame directly behind the skeleton overlay, clearing back to the live `<video>` element on completion.
- **UI polish:** Added `shrink-0 whitespace-nowrap` to `Badge` so phase badges never wrap inside narrow rig cards.

### Phase 2 Verification Results (Real Headless Chrome Test)
- Tested against live Vite dev server (`http://localhost:5173/studio`) using Playwright + installed Google Chrome.
- **Invalid file validation (`invalid.txt`):** Rejected cleanly with alert: `"Unsupported video format. Please upload a browser-supported .MP4 OR .WEBM file."`
- **Real human movement video (`burpee.webm`, Wikimedia Commons `File:Burpee.webm`, 640×358, 12s, 586 KB):**
  - **GPU delegate run:** Loaded and initialized cleanly (`Graph successfully started running.`), reached Frame `107 / 183` with `107` detected / `0` missing (`Proc TS: 7067 ms`) — visual screenshot confirmed exact skeletal alignment on the athlete mid-burpee. Slowed under headless SwiftShader software WebGL due to `ReadPixels` stalls.
  - **CPU delegate run (full pass):**
    - Active Delegate: `CPU` (`INFO: Created TensorFlow Lite XNNPACK delegate for CPU.`)
    - Frames with Pose: **`183 / 183`** (0 missing detections)
    - Average Inference: **`160.3 ms / frame`** at `480×270 @ 15 FPS`
    - Total Elapsed: **`79.18 s`** (includes headless video seeking + yielding)
    - Overlay non-transparent pixels: `2,657`
    - Verified real 2D image landmarks (33) and 3D world landmarks (33), e.g. Frame #0 `nose`: 2D `(0.332, 0.273, 0.042, vis 100%, pres 100%)`, 3D world `(-0.207, -0.441, 0.040)`; Frame #127 occluded `right_elbow`: `vis 13%, pres 100%`.
    - Strictly increasing timestamp check passed: Frame #0 (`Proc 1 ms`) → Frame #63 (`Video 4200 ms · Proc 4200 ms`) → Frame #127 (`Video 8467 ms · Proc 8467 ms`).
    - Page JS errors: **`0`**.
  - **Visual Inspection:** Confirmed skeleton overlay aligns accurately across Frame #0 (standing), Frame #63 (standing with translucent video caption), Frame #107 (crouched mid-burpee), and Frame #127 (standing).
- **MP4 test note (`one-by-one-person-detection.mp4`):** Did not render in `<video>` in headless stock Chrome (likely non-H.264/codec mismatch in sample clip); our validator requires browser-decodable H.264 MP4 or VP8/VP9 WebM.
- **Final Type Check & Production Build:** `npm run typecheck` passed (0 errors). `npm run build` passed in `12.71s` (`dist/index.html`: `1.03 kB`, CSS: `46.90 kB` / `8.51 kB` gzip, JS: `763.29 kB` / `244.44 kB` gzip).

### Known Limitations (Phase 2)
- Temporal motion smoothing, 3D WebGL skeleton playback, procedural Robot/Cartoon rigs, IndexedDB project saving, JSON/GLB exports, and Groq backend integration remain queued for Phases 3–6.
- Some non-H.264 `.mp4` files (e.g., `mp4v` / HEVC) cannot be decoded by stock browsers without re-encoding; the validator catches and reports these cleanly.
- Processing uses main-thread frame seeking + `setTimeout(0)` yielding rather than Web Workers/WebCodecs, which keeps implementation portable and non-blocking for short clips on Intel i5 laptops.

---

## Phase 1: Foundation (Completed)
Date: 2026-12-24

### Completed Tasks
- Inspected empty workspace and verified Node/npm environment (`node v24.11.1`, `npm 11.18.0`).
- Initialized Vite + React 19 + TypeScript (strict mode) project with path alias `@/*`.
- Installed essential dependencies aligned with the declared stack:
  - UI & Routing: `react-router-dom`, `framer-motion`, `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/react-slot`, `@radix-ui/react-switch`, `@radix-ui/react-tooltip`, `@radix-ui/react-separator`.
  - Vision, 3D & Storage: `@mediapipe/tasks-vision`, `three`, `@react-three/fiber`, `@react-three/drei`, `idb`.
  - Styling & Tooling: `tailwindcss`, `@tailwindcss/vite`, `typescript`, `vite@6.4.6`, `@vitejs/plugin-react@^4.7.0`, `@types/three`, `@types/react`, `@types/react-dom`, `@types/node`.
- Configured Tailwind CSS v4 design tokens matching `#7C3AED`, `#A78BFA`, `#FFFFFF`, `#F5F3FF`, `#18181B`, and `Plus Jakarta Sans`.
- Created strongly typed domain models (`motion`, `character`, `project`, `settings`) and feature directory boundaries.
- Implemented typed IndexedDB wrapper (`src/lib/db.ts`) with `projects`, `exports`, and `settings` stores.
- Built reusable shadcn/ui-style primitives, responsive application shell (desktop sidebar + mobile drawer), Landing page, Dashboard (live IndexedDB counts), Motion Studio scaffold, My Projects, Exports, Settings (real IndexedDB persistence), NotFound page, and floating assistant drawer shell (honestly disabled until a secure backend endpoint is configured).
- Created `PROJECT_CONTEXT.md` and `PROGRESS.md`.

### Verification Results
- **Type Check (`npm run typecheck` / `tsc -b --noEmit`):** Passed with 0 errors.
  - Resolved TS error `TS5102` by removing deprecated `baseUrl` from `tsconfig.json` and `tsconfig.app.json`.
- **Production Build (`npm run build` / `tsc -b && vite build`):** Passed in 4.58s (0 errors, 0 npm vulnerabilities).
  - Switched from Vite 8 (Rolldown native binary blocked by Windows Application Control policy; experimental WASM fallback hit Windows path `UNRESOLVED_ENTRY`) to stable Vite `6.4.6` + `@vitejs/plugin-react@^4.7.0`.
  - Bundle output: `dist/index.html` (`1.03 kB`), `dist/assets/index-D-qVeePw.css` (`31.22 kB` / `6.54 kB` gzip), `dist/assets/index-Cbc-rvhJ.js` (`583.88 kB` / `188.93 kB` gzip).
  - Rollup emitted a non-blocking chunk size warning (>500 kB); code-splitting via route/feature lazy loading is planned as Three.js/MediaPipe modules are integrated.
- **Dev Server (`npx vite --port 5173 --strictPort`):** Started cleanly (`VITE v6.4.6 ready in 666 ms`), returned `HTTP 200`, and served HTML containing `#root`. Stopped cleanly after verification.

### Pending Tasks (Next Phases)
- **Phase 3:** Motion smoothing, sequence generation, project save/load in IndexedDB, Three.js/R3F 3D skeleton animation & synchronized playback.
- **Phase 4:** Procedural Robot & Cartoon rigs, pose-to-rig retargeting, character switching.
- **Phase 5:** JSON motion export, verified animated GLB export, export management.
- **Phase 6:** Optional Groq chatbot secure backend integration & final laptop performance pass.

### Known Limitations
- Motion Studio controls for video upload, pose detection, 3D preview, and exports are intentionally disabled in Phase 1 until their real client-side implementations land in Phases 2–5.
- Floating AI Assistant is disabled by default and requires a user-supplied backend proxy URL (no API keys are stored or sent from frontend code).
- MediaPipe WASM/model assets and Three.js scene components are installed as dependencies but not loaded yet, keeping initial foundation bundle lean.
