import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  DoubleSide,
  FrontSide,
  MeshStandardMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { PoseFrame } from '@/types';
import {
  BIPED_CHILD_HINT_NAMES,
  BIPED_NODE_NAMES,
  BIPED_PARENT_KEY,
  BIPED_SOLVE_ORDER,
  buildTorsoBasis,
  retargetBipedPoseFrame,
  type BipedBoneKey,
  type BipedRestBoneSnapshot,
  type BipedRestProfile,
} from '@/features/retargeting/bipedRetargeting';

const ATHLETE_MODEL_URL = '/models/realistic-human.glb';

interface LoadedAthleteRig {
  scene: Group;
  bones: Record<BipedBoneKey, Object3D>;
  restProfile: BipedRestProfile;
  groundContacts: Array<{ node: Object3D; clearanceY: number }>;
  restHipsLocalPos: Vector3;
}

// Module-level promise cache so switching Robot <-> Cartoon <-> Skeleton is instant
let cachedAthletePromise: Promise<LoadedAthleteRig> | null = null;

function toPlainQuat(q: Quaternion) {
  return { x: q.x, y: q.y, z: q.z, w: q.w };
}

function tuneAthleteMaterial(raw: Material): Material {
  const mat = raw as MeshStandardMaterial;
  const name = (mat.name || '').toLowerCase();

  if (mat.map) {
    mat.map.colorSpace = SRGBColorSpace;
  }

  const isOpacity = name.includes('opacity') || Boolean(mat.transparent);
  const isHead = name.includes('head');

  if (isOpacity) {
    // Masked alpha cutout avoids ponytail/eyelash depth-sorting halos over neck & shoulders
    mat.side = DoubleSide;
    mat.transparent = false;
    mat.alphaTest = 0.36;
    mat.depthWrite = true;
    mat.roughness = 0.58;
    mat.metalness = 0.04;
    mat.envMapIntensity = 0.45;
  } else {
    mat.side = FrontSide;
    mat.roughness = isHead ? 0.56 : 0.64;
    mat.metalness = 0.02;
    mat.envMapIntensity = isHead ? 0.52 : 0.48;
    if (mat.normalMap) {
      mat.normalScale.set(0.85, 0.85);
    }
  }
  mat.needsUpdate = true;
  return mat;
}

/**
 * Applies a subtle static anatomical rest curl to finger phalanges so hands look
 * relaxed and naturally sculpted instead of flat bind-pose blades. Does NOT fabricate
 * animated finger gestures when Hand Landmarker data is absent.
 */
function applyRelaxedNeutralFingers(scene: Group): void {
  const fingerCurlSpecs: Array<[string, number]> = [
    ['Finger1', 0.14],
    ['Finger11', 0.18],
    ['Finger2', 0.18],
    ['Finger21', 0.22],
    ['Finger3', 0.22],
    ['Finger31', 0.24],
    ['Finger4', 0.26],
    ['Finger41', 0.26],
  ];
  const curlQuat = new Quaternion();
  const zAxis = new Vector3(0, 0, 1);
  for (const side of ['L', 'R'] as const) {
    const sign = side === 'L' ? -1 : 1;
    for (const [suffix, angle] of fingerCurlSpecs) {
      const node = findBipedNode(scene, `Bip01 ${side} ${suffix}`);
      if (!node) continue;
      curlQuat.setFromAxisAngle(zAxis, sign * angle);
      node.quaternion.multiply(curlQuat);
    }
  }
}

function findBipedNode(root: Object3D, rawName: string): Object3D | undefined {
  return (
    root.getObjectByName(rawName) ??
    root.getObjectByName(rawName.replace(/\s+/g, '_')) ??
    root.getObjectByName(rawName.replace(/\s+/g, ''))
  );
}

function captureRestProfile(scene: Group, bones: Record<BipedBoneKey, Object3D>): BipedRestProfile {
  scene.updateMatrixWorld(true);

  const worldPos = (node: Object3D | undefined) => {
    const v = new Vector3();
    node?.getWorldPosition(v);
    return { x: v.x, y: v.y, z: v.z };
  };

  const worldQuat = (node: Object3D | undefined | null) => {
    const q = new Quaternion();
    node?.getWorldQuaternion(q);
    return toPlainQuat(q);
  };

  const lThigh = worldPos(bones.leftUpperLeg);
  const rThigh = worldPos(bones.rightUpperLeg);
  const pelvisPos = worldPos(bones.hips);
  const chestPos = worldPos(bones.spine2);

  const restBasis =
    buildTorsoBasis(lThigh, rThigh, {
      x: chestPos.x - pelvisPos.x,
      y: chestPos.y - pelvisPos.y,
      z: chestPos.z - pelvisPos.z,
    }) ?? { x: 0, y: 0, z: 0, w: 1 };

  const snapshots = {} as Record<BipedBoneKey, BipedRestBoneSnapshot>;
  for (const key of BIPED_SOLVE_ORDER) {
    const node = bones[key];
    const parentKey = BIPED_PARENT_KEY[key];
    const parentNode = parentKey ? bones[parentKey] : node.parent;
    const childHintName = BIPED_CHILD_HINT_NAMES[key];
    const childNode = childHintName ? findBipedNode(scene, childHintName) : undefined;

    const p0 = worldPos(node);
    const p1 = childNode ? worldPos(childNode) : { x: p0.x, y: p0.y + 0.1, z: p0.z };
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Flatten rest foot direction horizontally so standing keeps white sneakers planted level
    const isFoot = key === 'leftFoot' || key === 'rightFoot';
    const rdx = dx;
    const rdy = isFoot ? 0 : dy;
    const rdz = dz;
    const rlen = Math.sqrt(rdx * rdx + rdy * rdy + rdz * rdz);

    const restWorldDir =
      isFoot && rlen > 1e-4
        ? { x: rdx / rlen, y: 0, z: rdz / rlen }
        : len > 1e-4
          ? { x: dx / len, y: dy / len, z: dz / len }
          : { x: 0, y: 1, z: 0 };

    snapshots[key] = {
      restLocalQuat: toPlainQuat(node.quaternion),
      restWorldQuat: worldQuat(node),
      restParentWorldQuat: worldQuat(parentNode),
      restWorldDir,
    };
  }

  return {
    restBasisWorldQuat: restBasis,
    modelFacingCorrectionY: 0,
    bones: snapshots,
  };
}

function loadAthleteRigOnce(): Promise<LoadedAthleteRig> {
  if (!cachedAthletePromise) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    cachedAthletePromise = loader
      .loadAsync(ATHLETE_MODEL_URL)
      .then((gltf) => {
        const scene = gltf.scene;
        scene.traverse((obj) => {
          const mesh = obj as Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;

            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map(tuneAthleteMaterial);
            } else if (mesh.material) {
              mesh.material = tuneAthleteMaterial(mesh.material);
            }
          }
        });

        const bones = {} as Record<BipedBoneKey, Object3D>;
        for (const key of BIPED_SOLVE_ORDER) {
          const node = findBipedNode(scene, BIPED_NODE_NAMES[key]);
          if (!node) {
            throw new Error(`Missing required skeleton bone "${BIPED_NODE_NAMES[key]}" in realistic-human.glb`);
          }
          bones[key] = node;
        }

        const restProfile = captureRestProfile(scene, bones);
        applyRelaxedNeutralFingers(scene);
        const restHipsLocalPos = bones.hips.position.clone();

        const contactSpecs: Array<[string, number]> = [
          ['Bip01 L Toe0', 0.025],
          ['Bip01 R Toe0', 0.025],
          ['Bip01 L Foot', 0.075],
          ['Bip01 R Foot', 0.075],
          ['Bip01 L Hand', 0.03],
          ['Bip01 R Hand', 0.03],
          ['Bip01 L Calf', 0.05],
          ['Bip01 R Calf', 0.05],
          ['Bip01 Pelvis', 0.11],
        ];
        const groundContacts: Array<{ node: Object3D; clearanceY: number }> = [];
        for (const [name, clearanceY] of contactSpecs) {
          const node = findBipedNode(scene, name);
          if (node) groundContacts.push({ node, clearanceY });
        }

        return { scene, bones, restProfile, groundContacts, restHipsLocalPos };
      })
      .catch((err) => {
        cachedAthletePromise = null;
        throw err;
      });
  }
  return cachedAthletePromise;
}

interface SkinnedAthlete3DProps {
  frame: PoseFrame | null;
  minVisibility: number;
}

/**
 * Renders the MIT-licensed, rigged, textured, and skinned realistic athletic 3D human character
 * (`public/models/realistic-human.glb`, Microsoft Rocketbox Avatar Library, 917 KB,
 * 80-bone Biped skeleton, ponytail, natural face, athletic tank top, charcoal cargo pants,
 * wristwatch, white sneakers) driven live by real MediaPipe 3D pose landmarks.
 */
export function SkinnedAthlete3D({ frame, minVisibility }: SkinnedAthlete3DProps) {
  const [rig, setRig] = useState<LoadedAthleteRig | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const wrapperRef = useRef<Group>(null);
  const scratchPos = useMemo(() => new Vector3(), []);

  useEffect(() => {
    let active = true;
    loadAthleteRigOnce()
      .then((loaded) => {
        if (!active) return;
        setRig(loaded);
        setLoadFailed(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const pose = useMemo(() => {
    if (!rig) return null;
    return retargetBipedPoseFrame(frame, rig.restProfile, minVisibility);
  }, [frame, rig, minVisibility]);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || !rig) return;

    const seatOnGround = () => {
      wrapper.updateMatrixWorld(true);
      let minContactY = Number.POSITIVE_INFINITY;
      for (const contact of rig.groundContacts) {
        contact.node.getWorldPosition(scratchPos);
        const bottomY = scratchPos.y - contact.clearanceY;
        if (Number.isFinite(bottomY) && bottomY < minContactY) {
          minContactY = bottomY;
        }
      }
      if (Number.isFinite(minContactY)) {
        wrapper.position.y = -minContactY;
      }
    };

    if (!pose) {
      wrapper.visible = frame === null;
      if (frame === null) {
        wrapper.position.set(0, 0, 0);
        rig.bones.hips.position.copy(rig.restHipsLocalPos);
        for (const key of BIPED_SOLVE_ORDER) {
          const r = rig.restProfile.bones[key].restLocalQuat;
          rig.bones[key].quaternion.set(r.x, r.y, r.z, r.w);
        }
        seatOnGround();
      }
      return;
    }

    wrapper.visible = true;
    wrapper.position.set(0, 0, 0);
    rig.bones.hips.position.copy(rig.restHipsLocalPos);

    for (const key of BIPED_SOLVE_ORDER) {
      const q = pose.localRotations[key];
      rig.bones[key].quaternion.set(q.x, q.y, q.z, q.w);
    }

    seatOnGround();
  }, [frame, pose, rig, scratchPos]);

  if (loadFailed || !rig) {
    return null;
  }

  return (
    <group ref={wrapperRef} name="skinned-athlete-cartoon-wrapper">
      <primitive object={rig.scene} />
    </group>
  );
}
