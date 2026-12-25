import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  DoubleSide,
  FrontSide,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Material,
  type Mesh,
  type MeshBasicMaterial,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PoseFrame } from '@/types';
import {
  retargetVrmPoseFrame,
  VRM_NODE_NAMES,
  type VrmHumanoidBoneKey,
} from '@/features/retargeting/vrmRetargeting';

const CARTOON_MODEL_URL = '/models/cartoon-shibu.glb';

interface LoadedCartoonRig {
  scene: Group;
  bones: Partial<Record<VrmHumanoidBoneKey, Object3D>>;
  groundContacts: Array<{ node: Object3D; clearanceY: number }>;
  restHipsY: number;
}

// Module-level promise cache so switching Robot <-> Cartoon <-> Skeleton <-> Realistic Human is instant
let cachedLoadPromise: Promise<LoadedCartoonRig> | null = null;

function convertToStudioMaterial(raw: Material): Material {
  const mat = raw as MeshBasicMaterial & { map?: MeshBasicMaterial['map'] };
  const name = (mat.name || '').toLowerCase();

  if (mat.map) {
    mat.map.colorSpace = SRGBColorSpace;
  }

  if (name.includes('outline')) {
    return raw;
  }

  const isEye = name.includes('eye') && !name.includes('brow') && !name.includes('eyeline') && !name.includes('eyelash');
  const isEyeDetail = name.includes('eyeline') || name.includes('eyelash') || name.includes('brow') || name.includes('highlight') || name.includes('extra');
  const isHair = name.includes('hair');
  const isFace = name.includes('face') && !isEyeDetail && !isEye;

  const std = new MeshStandardMaterial({
    name: mat.name,
    color: mat.color ? mat.color.clone() : 0xffffff,
    map: mat.map ?? null,
    transparent: Boolean(mat.transparent || isEyeDetail),
    opacity: mat.opacity ?? 1,
    alphaTest: isHair ? 0.35 : isEyeDetail ? 0.15 : mat.alphaTest || 0,
    side: isHair || isEyeDetail ? DoubleSide : FrontSide,
    roughness: isEye ? 0.14 : isHair ? 0.38 : isFace ? 0.68 : 0.72,
    metalness: isHair ? 0.08 : 0.02,
    emissive: mat.color ? mat.color.clone() : 0xffffff,
    emissiveMap: mat.map ?? null,
    emissiveIntensity: isEye || isEyeDetail ? 0.45 : isFace ? 0.24 : isHair ? 0.06 : 0.08,
    depthWrite: !isEyeDetail,
  });

  if (name.includes('skin') && std.roughness < 0.65) {
    std.roughness = 0.68;
  }

  return std;
}

function applyRelaxedFingerPose(scene: Group): void {
  const curl = (name: string, zRad: number) => {
    const node = scene.getObjectByName(name);
    if (node) node.rotation.z = zRad;
  };
  const fingers = ['Index', 'Middle', 'Ring', 'Little'];
  for (const finger of fingers) {
    curl(`J_Bip_L_${finger}1`, 0.22);
    curl(`J_Bip_L_${finger}2`, 0.28);
    curl(`J_Bip_L_${finger}3`, 0.18);
    curl(`J_Bip_R_${finger}1`, -0.22);
    curl(`J_Bip_R_${finger}2`, -0.28);
    curl(`J_Bip_R_${finger}3`, -0.18);
  }
}

function loadCartoonRigOnce(): Promise<LoadedCartoonRig> {
  if (!cachedLoadPromise) {
    const loader = new GLTFLoader();
    cachedLoadPromise = loader
      .loadAsync(CARTOON_MODEL_URL)
      .then((gltf) => {
        const scene = gltf.scene;
        scene.traverse((obj) => {
          const mesh = obj as Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;

            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map(convertToStudioMaterial);
            } else if (mesh.material) {
              mesh.material = convertToStudioMaterial(mesh.material);
            }
          }
        });

        const bones: Partial<Record<VrmHumanoidBoneKey, Object3D>> = {};
        (Object.keys(VRM_NODE_NAMES) as VrmHumanoidBoneKey[]).forEach((key) => {
          const node = scene.getObjectByName(VRM_NODE_NAMES[key]);
          if (node) bones[key] = node;
        });

        applyRelaxedFingerPose(scene);

        const contactSpecs: Array<[string, number]> = [
          ['J_Bip_L_ToeBase', 0.018],
          ['J_Bip_R_ToeBase', 0.018],
          ['J_Bip_L_Foot', 0.075],
          ['J_Bip_R_Foot', 0.075],
          ['J_Bip_L_Hand', 0.03],
          ['J_Bip_R_Hand', 0.03],
          ['J_Bip_L_LowerLeg', 0.045],
          ['J_Bip_R_LowerLeg', 0.045],
          ['J_Bip_C_Hips', 0.11],
        ];
        const groundContacts: Array<{ node: Object3D; clearanceY: number }> = [];
        for (const [name, clearanceY] of contactSpecs) {
          const node = scene.getObjectByName(name);
          if (node) groundContacts.push({ node, clearanceY });
        }

        const restHipsY = bones.hips?.position.y ?? 0.91;
        return { scene, bones, groundContacts, restHipsY };
      })
      .catch((err) => {
        cachedLoadPromise = null;
        throw err;
      });
  }
  return cachedLoadPromise;
}

interface SkinnedCartoon3DProps {
  frame: PoseFrame | null;
  minVisibility: number;
}

/**
 * Renders the CC0-licensed, rigged, textured, and skinned stylized 3D human cartoon
 * character (`public/models/cartoon-shibu.glb`, Sendagaya Shibu by VRoid / pixiv)
 * driven live by quaternion-retargeted MediaPipe 3D world landmarks.
 */
export function SkinnedCartoon3D({ frame, minVisibility }: SkinnedCartoon3DProps) {
  const [rig, setRig] = useState<LoadedCartoonRig | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const wrapperRef = useRef<Group>(null);
  const scratchPos = useMemo(() => new Vector3(), []);

  useEffect(() => {
    let active = true;
    loadCartoonRigOnce()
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

  const pose = useMemo(
    () => retargetVrmPoseFrame(frame, minVisibility),
    [frame, minVisibility],
  );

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
        Object.values(rig.bones).forEach((node) => node?.quaternion.identity());
        rig.bones.leftUpperArm?.rotation.set(0, 0, 1.25);
        rig.bones.rightUpperArm?.rotation.set(0, 0, -1.25);
        if (rig.bones.hips) rig.bones.hips.position.y = rig.restHipsY;
        seatOnGround();
      }
      return;
    }

    wrapper.visible = true;
    wrapper.position.set(0, 0, 0);
    if (rig.bones.hips) {
      rig.bones.hips.position.y = rig.restHipsY;
    }

    (Object.keys(pose.localRotations) as VrmHumanoidBoneKey[]).forEach((key) => {
      const node = rig.bones[key];
      if (!node) return;
      const q = pose.localRotations[key];
      node.quaternion.set(q.x, q.y, q.z, q.w);
    });

    seatOnGround();
  }, [frame, pose, rig, scratchPos]);

  if (loadFailed || !rig) {
    return null;
  }

  return (
    <group ref={wrapperRef} name="skinned-cartoon-character-wrapper">
      <primitive object={rig.scene} rotation={[0, Math.PI, 0]} />
    </group>
  );
}
