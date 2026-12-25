# MotionCraft AI — 3D Asset License Record

This directory tracks external and procedural 3D character assets used by MotionCraft AI.

## Current Assets

| Asset ID | Character Name | Source Type | File / Module | License | Commercial Use | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `realistic` | Realistic Human (`sports-female-02`) | Bundled Skinned glTF 2.0 GLB (Meshopt + WebP) | `public/models/realistic-human.glb` | **MIT License** (`Copyright (c) 2020 Microsoft`) | **Allowed** | Active |
| `cartoon` | Shibu Cartoon (`Sendagaya Shibu`) | Bundled Skinned glTF 2.0 / VRM 0.x GLB | `public/models/cartoon-shibu.glb` | **CC0 1.0 Universal** (copyright waived) | **Allowed** (`commercialUssageName: "Allow"`) | Active |
| `skeleton` | 3D Skeleton | Original Procedural | `src/features/viewer3d/AnimatedSkeleton3D.tsx` | Project Original | Allowed | Active |
| `robot` | Unit-M Robot | Original Procedural | `src/features/viewer3d/ArticulatedCharacter3D.tsx` | Project Original | Allowed | Active |
| `hero-humanoid` | Landing Hero Humanoid | Original Procedural | `src/components/landing/HeroHumanoidCanvas.tsx` | Project Original | Allowed | Active |

## External Asset Provenance

### 1. Realistic Human (`realistic-human.glb`)
- **Model:** `sports-female-02.glb` (Microsoft Rocketbox Avatar Library, `f013`)
- **Archive Source:** `models.codelove.in/models/sports-female-02.glb` (compressed with `EXT_meshopt_compression` + `EXT_texture_webp`, `917.4 KB`)
- **Embedded License Metadata (`asset.extras`):** `"Copyright (c) 2020 Microsoft. MIT License."`
- **Rig Summary:** 80-bone Biped skeleton (`Bip01` → `Bip01 Pelvis` → spine/chest/neck/head/face/eyes/jaw/eyebrows, clavicles/arms/hands/fingers, thighs/calves/feet/toes), unified skinned mesh (`8,580` triangles), 3 PBR materials (`f013_body`, `f013_head`, `f013_opacity`), 5 embedded WebP textures.
- **Runtime Modifications:** Decoded via Three.js `MeshoptDecoder` + `GLTFLoader`, materials tuned to soft studio `MeshStandardMaterial`, and real-time MediaPipe 3D world landmarks retargeted via universal rest-world delta math (`src/features/retargeting/bipedRetargeting.ts`).

### 2. Shibu Cartoon (`cartoon-shibu.glb`)
- **Title:** Sendagaya Shibu (VRoid Studio legacy beta sample model by pixiv Inc.)
- **Upstream Archive:** `madjin/vrm-samples` (`vroid/beta/Sendagaya_Shibu.vrm`, valid glTF 2.0 binary)
- **Embedded License Metadata:** `licenseName: "CC0"`, `commercialUssageName: "Allow"`, `allowedUserName: "Everyone"`
- **License URL:** https://creativecommons.org/publicdomain/zero/1.0/
- **Rig Summary:** 54 humanoid bones, 3 skinned meshes (`Face.baked`, `Body.baked`, `Hair001.baked`), 16 materials, 28 embedded textures.

### MIT License Notice (`realistic-human.glb`)

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
