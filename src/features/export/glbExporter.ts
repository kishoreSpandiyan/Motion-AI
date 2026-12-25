import {
  AnimationClip,
  Box3,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  QuaternionKeyframeTrack,
  SphereGeometry,
  TorusGeometry,
  VectorKeyframeTrack,
  type BufferGeometry,
  type Material,
} from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MotionSequence } from '@/types';
import {
  retargetPoseFrame,
  retargetVrmPoseFrame,
  VRM_NODE_NAMES,
  type HumanoidBoneName,
  type Quat,
  type VrmHumanoidBoneKey,
} from '@/features/retargeting';
import type { ArticulatedCharacterStyle } from '@/features/viewer3d/ArticulatedCharacter3D';
import { sanitizeExportFileName } from './jsonExporter';

export interface GlbVerificationReport {
  verified: boolean;
  meshCount: number;
  nodeCount: number;
  animationCount: number;
  trackCount: number;
  durationSec: number;
  summary: string;
}

export interface GlbExportResult {
  blob: Blob;
  fileName: string;
  byteSize: number;
  durationMs: number;
  frameCount: number;
  verification: GlbVerificationReport;
}

interface ExportRigBundle {
  root: Group;
  bones: Record<HumanoidBoneName, Group>;
  pelvisY: number;
  geometries: BufferGeometry[];
  materials: Material[];
}

function makeMaterial(
  registry: Material[],
  params: ConstructorParameters<typeof MeshStandardMaterial>[0],
): MeshStandardMaterial {
  const mat = new MeshStandardMaterial(params);
  registry.push(mat);
  return mat;
}

function makeGeo<T extends BufferGeometry>(registry: BufferGeometry[], geo: T): T {
  registry.push(geo);
  return geo;
}

/**
 * Builds an articulated Three.js character rig matching Unit-M Robot or Pipo Cartoon
 * using the exact standardized bone names expected by MotionCraft AI retargeting.
 */
function buildExportCharacterRig(style: ArticulatedCharacterStyle): ExportRigBundle {
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const isRobot = style === 'robot';

  const dims = isRobot
    ? {
        pelvisY: 0.9,
        hipSpread: 0.125,
        spineLen: 0.48,
        shoulderSpread: 0.255,
        shoulderY: 0.42,
        upperArmLen: 0.3,
        foreArmLen: 0.28,
        upperLegLen: 0.42,
        lowerLegLen: 0.42,
        headOffsetY: 0.56,
      }
    : {
        pelvisY: 0.78,
        hipSpread: 0.115,
        spineLen: 0.42,
        shoulderSpread: 0.23,
        shoulderY: 0.35,
        upperArmLen: 0.26,
        foreArmLen: 0.24,
        upperLegLen: 0.35,
        lowerLegLen: 0.36,
        headOffsetY: 0.52,
      };

  const matWhite = makeMaterial(materials, { color: 0xffffff, roughness: isRobot ? 0.28 : 0.48, metalness: isRobot ? 0.08 : 0.02 });
  const matPrimary = makeMaterial(materials, { color: 0x7c3aed, roughness: isRobot ? 0.32 : 0.5, metalness: isRobot ? 0.2 : 0.04 });
  const matAccent = makeMaterial(materials, { color: 0xa78bfa, roughness: 0.35, metalness: 0.08 });
  const matSurface = makeMaterial(materials, { color: 0xf5f3ff, roughness: 0.58, metalness: 0.02 });
  const matDark = makeMaterial(materials, { color: 0x18181b, roughness: 0.25, metalness: 0.55 });
  const matJoint = makeMaterial(materials, { color: 0x27272a, roughness: 0.42, metalness: 0.35 });

  const root = new Group();
  root.name = isRobot ? 'UnitM_Robot' : 'Pipo_Cartoon';

  const hips = new Group();
  hips.name = 'bone_hips';
  hips.position.set(0, dims.pelvisY, 0);
  root.add(hips);

  const spine = new Group();
  spine.name = 'bone_spine';
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const head = new Group();
  head.name = 'bone_head';
  head.position.set(0, dims.headOffsetY, 0);
  spine.add(head);

  if (isRobot) {
    const pelvisMesh = new Mesh(makeGeo(geometries, new CapsuleGeometry(0.145, 0.12, 8, 16)), matWhite);
    hips.add(pelvisMesh);
    const belt = new Mesh(makeGeo(geometries, new TorusGeometry(0.145, 0.016, 8, 20)), matPrimary);
    belt.position.set(0, 0.06, 0);
    belt.rotation.x = Math.PI / 2;
    hips.add(belt);

    const torsoMesh = new Mesh(makeGeo(geometries, new CapsuleGeometry(0.195, 0.2, 8, 18)), matWhite);
    torsoMesh.position.set(0, dims.spineLen * 0.52, 0);
    spine.add(torsoMesh);
    const coreRing = new Mesh(makeGeo(geometries, new TorusGeometry(0.055, 0.012, 8, 18)), matPrimary);
    coreRing.position.set(0, dims.spineLen * 0.52 + 0.05, 0.192);
    spine.add(coreRing);
    const coreDot = new Mesh(makeGeo(geometries, new CircleGeometry(0.04, 16)), matAccent);
    coreDot.position.set(0, dims.spineLen * 0.52 + 0.05, 0.19);
    spine.add(coreDot);

    const neck = new Mesh(makeGeo(geometries, new CylinderGeometry(0.052, 0.068, 0.12, 12)), matJoint);
    neck.position.set(0, 0.01, 0);
    head.add(neck);
    const cranium = new Mesh(makeGeo(geometries, new SphereGeometry(0.165, 20, 20)), matWhite);
    cranium.position.set(0, 0.11, 0);
    head.add(cranium);
    const visor = new Mesh(makeGeo(geometries, new SphereGeometry(0.11, 16, 16)), matDark);
    visor.position.set(0, 0.12, 0.11);
    visor.scale.set(1.15, 0.6, 0.7);
    head.add(visor);
  } else {
    const hipBall = new Mesh(makeGeo(geometries, new SphereGeometry(0.165, 16, 16)), matPrimary);
    hips.add(hipBall);

    const belly = new Mesh(makeGeo(geometries, new SphereGeometry(0.205, 18, 18)), matPrimary);
    belly.position.set(0, dims.spineLen * 0.45, 0);
    belly.scale.set(1.05, 1.12, 0.92);
    spine.add(belly);
    const patch = new Mesh(makeGeo(geometries, new SphereGeometry(0.15, 16, 16)), matSurface);
    patch.position.set(0, dims.spineLen * 0.45 - 0.02, 0.145);
    patch.scale.set(0.72, 0.82, 0.5);
    spine.add(patch);

    const headBall = new Mesh(makeGeo(geometries, new SphereGeometry(0.215, 20, 20)), matWhite);
    headBall.position.set(0, 0.14, 0);
    head.add(headBall);
    const earGeo = makeGeo(geometries, new SphereGeometry(0.072, 12, 12));
    const earL = new Mesh(earGeo, matPrimary);
    earL.position.set(-0.16, 0.28, 0);
    const earR = new Mesh(earGeo, matPrimary);
    earR.position.set(0.16, 0.28, 0);
    head.add(earL, earR);
    const eyeGeo = makeGeo(geometries, new SphereGeometry(0.028, 10, 10));
    const eyeL = new Mesh(eyeGeo, matDark);
    eyeL.position.set(-0.07, 0.15, 0.19);
    const eyeR = new Mesh(eyeGeo, matDark);
    eyeR.position.set(0.07, 0.15, 0.19);
    head.add(eyeL, eyeR);
  }

  const createArm = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const upper = new Group();
    upper.name = side === 'left' ? 'bone_leftUpperArm' : 'bone_rightUpperArm';
    upper.position.set(sign * dims.shoulderSpread, dims.shoulderY, 0);
    spine.add(upper);

    const shoulderJoint = new Mesh(
      makeGeo(geometries, new SphereGeometry(isRobot ? 0.068 : 0.072, 12, 12)),
      isRobot ? matPrimary : matAccent,
    );
    upper.add(shoulderJoint);
    const upperMesh = new Mesh(
      makeGeo(geometries, new CapsuleGeometry(isRobot ? 0.056 : 0.064, Math.max(0.08, dims.upperArmLen - 0.08), 8, 12)),
      matWhite,
    );
    upperMesh.position.set(0, -dims.upperArmLen * 0.5, 0);
    upper.add(upperMesh);

    const fore = new Group();
    fore.name = side === 'left' ? 'bone_leftForeArm' : 'bone_rightForeArm';
    fore.position.set(0, -dims.upperArmLen, 0);
    upper.add(fore);

    const elbowJoint = new Mesh(makeGeo(geometries, new SphereGeometry(0.05, 10, 10)), isRobot ? matJoint : matPrimary);
    fore.add(elbowJoint);
    const foreMesh = new Mesh(
      makeGeo(geometries, new CapsuleGeometry(isRobot ? 0.048 : 0.056, Math.max(0.08, dims.foreArmLen - 0.08), 8, 12)),
      matWhite,
    );
    foreMesh.position.set(0, -dims.foreArmLen * 0.5, 0);
    fore.add(foreMesh);
    const hand = new Mesh(makeGeo(geometries, new SphereGeometry(isRobot ? 0.054 : 0.068, 12, 12)), isRobot ? matPrimary : matSurface);
    hand.position.set(0, -dims.foreArmLen - 0.02, 0);
    fore.add(hand);

    return { upper, fore };
  };

  const createLeg = (side: 'left' | 'right') => {
    const sign = side === 'left' ? 1 : -1;
    const upper = new Group();
    upper.name = side === 'left' ? 'bone_leftUpperLeg' : 'bone_rightUpperLeg';
    upper.position.set(sign * dims.hipSpread, -0.02, 0);
    hips.add(upper);

    const hipJoint = new Mesh(makeGeo(geometries, new SphereGeometry(isRobot ? 0.072 : 0.076, 12, 12)), isRobot ? matJoint : matPrimary);
    upper.add(hipJoint);
    const thigh = new Mesh(
      makeGeo(geometries, new CapsuleGeometry(isRobot ? 0.072 : 0.084, Math.max(0.1, dims.upperLegLen - 0.12), 8, 12)),
      matWhite,
    );
    thigh.position.set(0, -dims.upperLegLen * 0.5, 0);
    upper.add(thigh);

    const lower = new Group();
    lower.name = side === 'left' ? 'bone_leftLowerLeg' : 'bone_rightLowerLeg';
    lower.position.set(0, -dims.upperLegLen, 0);
    upper.add(lower);

    const kneeJoint = new Mesh(makeGeo(geometries, new SphereGeometry(0.06, 10, 10)), isRobot ? matPrimary : matAccent);
    lower.add(kneeJoint);
    const shin = new Mesh(
      makeGeo(geometries, new CapsuleGeometry(isRobot ? 0.06 : 0.07, Math.max(0.1, dims.lowerLegLen - 0.12), 8, 12)),
      matWhite,
    );
    shin.position.set(0, -dims.lowerLegLen * 0.5, 0);
    lower.add(shin);

    const foot = new Group();
    foot.name = side === 'left' ? 'bone_leftFoot' : 'bone_rightFoot';
    foot.position.set(0, -dims.lowerLegLen, 0);
    lower.add(foot);

    const boot = new Mesh(
      makeGeo(geometries, new CapsuleGeometry(isRobot ? 0.056 : 0.072, 0.12, 8, 12)),
      isRobot ? matDark : matPrimary,
    );
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.02, 0.065);
    foot.add(boot);

    return { upper, lower, foot };
  };

  const leftArm = createArm('left');
  const rightArm = createArm('right');
  const leftLeg = createLeg('left');
  const rightLeg = createLeg('right');

  return {
    root,
    bones: {
      hips,
      spine,
      head,
      leftUpperArm: leftArm.upper,
      leftForeArm: leftArm.fore,
      rightUpperArm: rightArm.upper,
      rightForeArm: rightArm.fore,
      leftUpperLeg: leftLeg.upper,
      leftLowerLeg: leftLeg.lower,
      leftFoot: leftLeg.foot,
      rightUpperLeg: rightLeg.upper,
      rightLowerLeg: rightLeg.lower,
      rightFoot: rightLeg.foot,
    },
    pelvisY: dims.pelvisY,
    geometries,
    materials,
  };
}

const EXPORT_BONE_LIST: HumanoidBoneName[] = [
  'hips',
  'spine',
  'head',
  'leftUpperArm',
  'leftForeArm',
  'rightUpperArm',
  'rightForeArm',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
];

function pushQuat(target: number[], q: Quat): void {
  target.push(q.x, q.y, q.z, q.w);
}

async function exportAndVerifySkinnedCartoonGlb(options: {
  projectName: string;
  sequence: MotionSequence;
}): Promise<GlbExportResult> {
  const { projectName, sequence } = options;
  const minVisibility = sequence.smoothing.minVisibility ?? 0.5;
  const validFrames = sequence.frames.filter(
    (frame) => frame.detected && frame.worldLandmarks.length === 33,
  );
  if (validFrames.length === 0) {
    throw new Error('Cannot export animated GLB: no detected frames contain 3D world landmarks.');
  }

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/cartoon-shibu.glb');
  const root = gltf.scene;

  const boneList = Object.keys(VRM_NODE_NAMES) as VrmHumanoidBoneKey[];
  const bones: Partial<Record<VrmHumanoidBoneKey, ReturnType<typeof root.getObjectByName>>> = {};
  for (const key of boneList) {
    bones[key] = root.getObjectByName(VRM_NODE_NAMES[key]);
  }
  const hipsNode = bones.hips;
  if (!hipsNode) {
    throw new Error('Cartoon GLB skeleton missing required root bone J_Bip_C_Hips.');
  }
  const restHipsY = hipsNode.position.y;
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
  const groundContacts = contactSpecs
    .map(([name, clearanceY]) => ({ node: root.getObjectByName(name), clearanceY }))
    .filter((entry): entry is { node: NonNullable<typeof entry.node>; clearanceY: number } => Boolean(entry.node));
  const { Vector3 } = await import('three');
  const scratchPos = new Vector3();

  const times: number[] = [];
  const hipsPositions: number[] = [];
  const boneQuats = new Map<VrmHumanoidBoneKey, number[]>();
  for (const key of boneList) {
    boneQuats.set(key, []);
  }

  const startTimeMs = validFrames[0]!.timestampMs;
  let lastTimeSec = -1;

  for (const frame of validFrames) {
    const pose = retargetVrmPoseFrame(frame, minVisibility);
    if (!pose) continue;

    const rawSec = Math.max(0, (frame.timestampMs - startTimeMs) / 1000);
    const timeSec = rawSec <= lastTimeSec ? lastTimeSec + 0.001 : rawSec;
    lastTimeSec = timeSec;
    times.push(timeSec);

    root.position.set(0, 0, 0);
    hipsNode.position.y = restHipsY;
    for (const key of boneList) {
      const q = pose.localRotations[key];
      const node = bones[key];
      if (node) node.quaternion.set(q.x, q.y, q.z, q.w);
      pushQuat(boneQuats.get(key)!, q);
    }

    root.updateMatrixWorld(true);
    let minContactY = Number.POSITIVE_INFINITY;
    for (const contact of groundContacts) {
      contact.node.getWorldPosition(scratchPos);
      const bottomY = scratchPos.y - contact.clearanceY;
      if (Number.isFinite(bottomY) && bottomY < minContactY) minContactY = bottomY;
    }
    const groundedY = Number.isFinite(minContactY) ? restHipsY - minContactY : restHipsY;
    hipsPositions.push(hipsNode.position.x, groundedY, hipsNode.position.z);
  }

  if (times.length === 0) {
    throw new Error('Retargeting produced 0 valid animation keyframes for Cartoon GLB export.');
  }

  // Restore clean rest pose before serialization
  hipsNode.position.y = restHipsY;
  for (const key of boneList) {
    bones[key]?.quaternion.identity();
  }
  root.updateMatrixWorld(true);

  const tracks = [
    new VectorKeyframeTrack(`${VRM_NODE_NAMES.hips}.position`, times, hipsPositions),
    ...boneList
      .filter((key) => Boolean(bones[key]))
      .map(
        (key) =>
          new QuaternionKeyframeTrack(
            `${VRM_NODE_NAMES[key]}.quaternion`,
            times,
            boneQuats.get(key)!,
          ),
      ),
  ];

  const clip = new AnimationClip(
    `MotionCraft_cartoon_${sanitizeExportFileName(projectName)}`,
    -1,
    tracks,
  );

  const exporter = new GLTFExporter();
  const glbBuffer = await exporter.parseAsync(root, {
    binary: true,
    animations: [clip],
  });

  if (!(glbBuffer instanceof ArrayBuffer) || glbBuffer.byteLength < 1024) {
    throw new Error('GLTFExporter returned an invalid or empty Cartoon GLB buffer.');
  }

  const verifyLoader = new GLTFLoader();
  const reloaded = await verifyLoader.parseAsync(glbBuffer, '');
  let meshCount = 0;
  let nodeCount = 0;
  reloaded.scene.traverse((obj) => {
    nodeCount += 1;
    if ((obj as Mesh).isMesh) meshCount += 1;
  });
  const primaryClip = reloaded.animations[0];
  const trackCount = primaryClip?.tracks.length ?? 0;
  const durationSec = primaryClip?.duration ?? 0;

  if (meshCount === 0 || reloaded.animations.length === 0 || trackCount === 0) {
    throw new Error('Cartoon GLB verification failed: missing meshes or animation tracks.');
  }

  return {
    blob: new Blob([glbBuffer], { type: 'model/gltf-binary' }),
    fileName: `${sanitizeExportFileName(projectName)}-shibu-cartoon-animated.glb`,
    byteSize: glbBuffer.byteLength,
    durationMs: Math.round(durationSec * 1000),
    frameCount: times.length,
    verification: {
      verified: true,
      meshCount,
      nodeCount,
      animationCount: reloaded.animations.length,
      trackCount,
      durationSec,
      summary: `Reload verified · ${meshCount} meshes, ${trackCount} tracks, ${durationSec.toFixed(2)}s`,
    },
  };
}

/**
 * Generates an animated binary GLB file for Unit-M Robot or Shibu Cartoon driven
 * entirely by the real retargeted motion sequence, then reloads and verifies the
 * exported GLB via GLTFLoader before returning it.
 */
export async function exportAndVerifyAnimatedGlb(options: {
  projectName: string;
  style: ArticulatedCharacterStyle;
  sequence: MotionSequence;
}): Promise<GlbExportResult> {
  if (options.style === 'cartoon') {
    return exportAndVerifySkinnedCartoonGlb(options);
  }
  const { projectName, style, sequence } = options;
  const minVisibility = sequence.smoothing.minVisibility ?? 0.5;
  const validFrames = sequence.frames.filter(
    (frame) => frame.detected && frame.worldLandmarks.length === 33,
  );

  if (validFrames.length === 0) {
    throw new Error(
      'Cannot export animated GLB: no detected frames contain 3D world landmarks.',
    );
  }

  const rig = buildExportCharacterRig(style);
  const scratchBox = new Box3();

  try {
    const times: number[] = [];
    const hipsPositions: number[] = [];
    const boneQuats = new Map<HumanoidBoneName, number[]>();
    for (const bone of EXPORT_BONE_LIST) {
      boneQuats.set(bone, []);
    }

    const startTimeMs = validFrames[0]!.timestampMs;
    let lastTimeSec = -1;

    for (const frame of validFrames) {
      const pose = retargetPoseFrame(frame, minVisibility);
      if (!pose) continue;

      const rawSec = Math.max(0, (frame.timestampMs - startTimeMs) / 1000);
      const timeSec = rawSec <= lastTimeSec ? lastTimeSec + 0.001 : rawSec;
      lastTimeSec = timeSec;
      times.push(timeSec);

      // Apply local rotations and compute exact grounded pelvis height via Box3
      rig.root.position.set(0, 0, 0);
      rig.bones.hips.position.set(0, rig.pelvisY, 0);
      for (const bone of EXPORT_BONE_LIST) {
        const q = pose.localRotations[bone];
        rig.bones[bone].quaternion.set(q.x, q.y, q.z, q.w);
        pushQuat(boneQuats.get(bone)!, q);
      }

      rig.root.updateMatrixWorld(true);
      scratchBox.setFromObject(rig.root);
      const groundedY = Number.isFinite(scratchBox.min.y)
        ? rig.pelvisY - scratchBox.min.y
        : rig.pelvisY;
      hipsPositions.push(0, groundedY, 0);
    }

    if (times.length === 0) {
      throw new Error('Retargeting produced 0 valid animation keyframes for GLB export.');
    }

    // Reset root back to clean resting pose before serialization
    rig.root.position.set(0, 0, 0);
    rig.bones.hips.position.set(0, rig.pelvisY, 0);
    for (const bone of EXPORT_BONE_LIST) {
      rig.bones[bone].quaternion.identity();
    }
    rig.root.updateMatrixWorld(true);

    const tracks = [
      new VectorKeyframeTrack('bone_hips.position', times, hipsPositions),
      ...EXPORT_BONE_LIST.map(
        (bone) => new QuaternionKeyframeTrack(`bone_${bone}.quaternion`, times, boneQuats.get(bone)!),
      ),
    ];

    const clipName = `MotionCraft_${style}_${sanitizeExportFileName(projectName)}`;
    const clip = new AnimationClip(clipName, -1, tracks);

    const exporter = new GLTFExporter();
    const glbBuffer = await exporter.parseAsync(rig.root, {
      binary: true,
      animations: [clip],
    });

    if (!(glbBuffer instanceof ArrayBuffer) || glbBuffer.byteLength < 64) {
      throw new Error('GLTFExporter returned an invalid or empty binary GLB buffer.');
    }

    // Mandatory verification step: reload the generated GLB via GLTFLoader
    const loader = new GLTFLoader();
    const reloaded = await loader.parseAsync(glbBuffer, '');

    let meshCount = 0;
    let nodeCount = 0;
    reloaded.scene.traverse((obj) => {
      nodeCount += 1;
      if ((obj as Mesh).isMesh) {
        meshCount += 1;
      }
    });

    const animationCount = reloaded.animations.length;
    const primaryClip = reloaded.animations[0];
    const trackCount = primaryClip?.tracks.length ?? 0;
    const durationSec = primaryClip?.duration ?? 0;

    if (meshCount === 0) {
      throw new Error('GLB verification failed: reloaded scene contains 0 meshes.');
    }
    if (animationCount === 0 || trackCount === 0) {
      throw new Error('GLB verification failed: reloaded file contains no animation tracks.');
    }
    if (!Number.isFinite(durationSec) || durationSec < 0) {
      throw new Error('GLB verification failed: reloaded animation duration is invalid.');
    }

    const blob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
    const fileName = `${sanitizeExportFileName(projectName)}-${style}-animated.glb`;

    return {
      blob,
      fileName,
      byteSize: glbBuffer.byteLength,
      durationMs: Math.round(durationSec * 1000),
      frameCount: times.length,
      verification: {
        verified: true,
        meshCount,
        nodeCount,
        animationCount,
        trackCount,
        durationSec,
        summary: `Reload verified · ${meshCount} meshes, ${trackCount} tracks, ${durationSec.toFixed(2)}s`,
      },
    };
  } finally {
    rig.geometries.forEach((g) => g.dispose());
    rig.materials.forEach((m) => m.dispose());
  }
}
