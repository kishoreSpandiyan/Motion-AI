# MotionCraft AI — 3D Asset License Record

This directory tracks external and procedural 3D character assets used by MotionCraft AI.

## Current Assets

| Asset ID | Character Name | Source Type | File / Module | License | Commercial Use | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `cartoon` | Shibu Cartoon (`Sendagaya Shibu`) | Bundled Skinned glTF 2.0 / VRM 0.x GLB | `public/models/cartoon-shibu.glb` | **CC0 1.0 Universal** (copyright waived) | **Allowed** (`commercialUssageName: "Allow"`) | Active |
| `skeleton` | 3D Skeleton | Original Procedural | `src/features/viewer3d/AnimatedSkeleton3D.tsx` | Project Original | Allowed | Active |
| `robot` | Unit-M Robot | Original Procedural | `src/features/viewer3d/ArticulatedCharacter3D.tsx` | Project Original | Allowed | Active |
| `hero-humanoid` | Landing Hero Humanoid | Original Procedural | `src/components/landing/HeroHumanoidCanvas.tsx` | Project Original | Allowed | Active |

## External Asset Provenance (`cartoon-shibu.glb`)

- **Title:** Sendagaya Shibu (VRoid Studio legacy beta sample model)
- **Creator:** pixiv Inc. / VRoid Project
- **Upstream Archive:** `madjin/vrm-samples` (`vroid/beta/Sendagaya_Shibu.vrm`, copied verbatim as `cartoon-shibu.glb` — valid binary glTF 2.0 / `glTF` v2 container)
- **Embedded VRM License Metadata:**
  - `licenseName`: `"CC0"`
  - `commercialUssageName`: `"Allow"`
  - `allowedUserName`: `"Everyone"`
  - `violentUssageName`: `"Allow"`
  - `sexualUssageName`: `"Allow"`
- **License URL:** https://creativecommons.org/publicdomain/zero/1.0/
- **Rig Summary:** 54 humanoid bones (`J_Bip_C_Hips` root, spine, chest, upperChest, neck, head, shoulders, arms, hands, 30 finger bones, legs, feet, toes, eyes), 3 skinned meshes (`Face.baked`, `Body.baked`, `Hair001.baked`), 16 materials, 28 embedded textures (expressive eyes, face normal map, tops, bottoms, accessory, shoes, layered hair with normal/specular maps).
- **Runtime Modifications:** Loaded via Three.js `GLTFLoader`, wrapped at `rotation.y = Math.PI` to face `+Z`, unlit `KHR_materials_unlit` materials upgraded at runtime to studio-lit `MeshStandardMaterial` with subtle emissive fill, slight relaxed finger curl applied, and real-time MediaPipe 3D pose landmarks retargeted via `src/features/retargeting/vrmRetargeting.ts`.
