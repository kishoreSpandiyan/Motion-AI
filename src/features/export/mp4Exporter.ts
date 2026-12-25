import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  GridHelper,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
  type MeshStandardMaterial as StdMat,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { CharacterId, MotionSequence } from '@/types';
import { findNearestFrameIndex } from '@/features/viewer3d/playbackClock';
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
import {
  HUMANOID_BONE_MAPPINGS,
  retargetPoseFrame,
} from '@/features/retargeting/poseRetargeting';
import {
  retargetVrmPoseFrame,
  VRM_NODE_NAMES,
  type VrmHumanoidBoneKey,
} from '@/features/retargeting/vrmRetargeting';
import {
  computeSequenceBodyScale,
  prepareSkeletonFrame,
  SKELETON_BONES,
} from '@/features/viewer3d/skeletonMath';
import { getCameraPoseForPreset } from '@/features/viewer3d/cameraPresets';
import { buildExportCharacterRig } from './glbExporter';
import { sanitizeExportFileName } from './jsonExporter';

export type Mp4Resolution = '720p' | '1080p';

export interface Mp4ExportOptions {
  projectName: string;
  characterId: CharacterId;
  sequence: MotionSequence;
  resolution?: Mp4Resolution;
  fps?: number;
  cameraPose?: { position: [number, number, number]; target: [number, number, number] };
  onProgress?: (percent: number, currentFrame: number, totalFrames: number) => void;
  signal?: AbortSignal;
}

export interface Mp4ExportResult {
  blob: Blob;
  fileName: string;
  byteSize: number;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
  durationMs: number;
  verified: boolean;
  verificationSummary: string;
}

const REALISTIC_MODEL_URL = '/models/realistic-human.glb';
const CARTOON_MODEL_URL = '/models/cartoon-shibu.glb';

export function getMp4Dimensions(resolution: Mp4Resolution): { width: number; height: number; bitrate: number } {
  if (resolution === '1080p') {
    return { width: 1920, height: 1080, bitrate: 8_000_000 };
  }
  return { width: 1280, height: 720, bitrate: 4_500_000 };
}

/**
 * Checks if this browser supports real hardware/software H.264 MP4 encoding via WebCodecs.
 */
export async function probeMp4EncoderSupport(
  resolution: Mp4Resolution,
  fps = 30,
): Promise<{ supported: boolean; codec?: string; reason?: string }> {
  if (typeof VideoEncoder !== 'function' || typeof VideoFrame !== 'function') {
    return {
      supported: false,
      reason: 'Your browser does not support WebCodecs VideoEncoder. Use Chrome or Edge to export MP4 video.',
    };
  }
  const { width, height, bitrate } = getMp4Dimensions(resolution);
  const candidates =
    resolution === '1080p'
      ? ['avc1.4d002a', 'avc1.640028', 'avc1.420028']
      : ['avc1.4d001f', 'avc1.42001f', 'avc1.64001f'];

  for (const codec of candidates) {
    try {
      const check = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration: 'no-preference',
      });
      if (check.supported) {
        return { supported: true, codec };
      }
    } catch {
      // Try next H.264 profile candidate
    }
  }

  return {
    supported: false,
    reason: `This browser could not initialize an H.264 encoder for ${resolution} @ ${fps} FPS.`,
  };
}

function findBipedNode(root: Object3D, rawName: string): Object3D | undefined {
  return (
    root.getObjectByName(rawName) ??
    root.getObjectByName(rawName.replace(/\s+/g, '_')) ??
    root.getObjectByName(rawName.replace(/\s+/g, ''))
  );
}

function toPlainQuat(q: Quaternion) {
  return { x: q.x, y: q.y, z: q.z, w: q.w };
}

function hasFtypHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new Uint8Array(buffer, 4, 4);
  return view[0] === 0x66 && view[1] === 0x74 && view[2] === 0x79 && view[3] === 0x70;
}

interface CharacterDriver {
  root: Group;
  update: (frameIndex: number) => void;
  dispose: () => void;
}

async function createRealisticDriver(sequence: MotionSequence, minVisibility: number): Promise<CharacterDriver> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(REALISTIC_MODEL_URL);
  const model = gltf.scene;

  model.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((raw) => {
      const mat = raw as StdMat;
      if (mat.map) mat.map.colorSpace = SRGBColorSpace;
      const name = (mat.name || '').toLowerCase();
      if (name.includes('opacity') || mat.transparent) {
        mat.side = DoubleSide;
        mat.transparent = false;
        mat.alphaTest = 0.36;
        mat.depthWrite = true;
        mat.roughness = 0.58;
        mat.metalness = 0.04;
      } else {
        mat.side = FrontSide;
        mat.roughness = name.includes('head') ? 0.56 : 0.64;
        mat.metalness = 0.02;
        if (mat.normalMap) mat.normalScale.set(0.85, 0.85);
      }
      mat.needsUpdate = true;
    });
  });

  const bones = {} as Record<BipedBoneKey, Object3D>;
  for (const key of BIPED_SOLVE_ORDER) {
    const node = findBipedNode(model, BIPED_NODE_NAMES[key]);
    if (!node) throw new Error(`Missing required bone "${BIPED_NODE_NAMES[key]}" in realistic-human.glb`);
    bones[key] = node;
  }

  model.updateMatrixWorld(true);
  const wPos = (node?: Object3D) => {
    const v = new Vector3();
    node?.getWorldPosition(v);
    return { x: v.x, y: v.y, z: v.z };
  };
  const wQuat = (node?: Object3D | null) => {
    const q = new Quaternion();
    node?.getWorldQuaternion(q);
    return toPlainQuat(q);
  };

  const lThigh = wPos(bones.leftUpperLeg);
  const rThigh = wPos(bones.rightUpperLeg);
  const pelvisPos = wPos(bones.hips);
  const chestPos = wPos(bones.spine2);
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
    const childHint = BIPED_CHILD_HINT_NAMES[key];
    const childNode = childHint ? findBipedNode(model, childHint) : undefined;
    const p0 = wPos(node);
    const p1 = childNode ? wPos(childNode) : { x: p0.x, y: p0.y + 0.1, z: p0.z };
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const isFoot = key === 'leftFoot' || key === 'rightFoot';
    const rdy = isFoot ? 0 : dy;
    const len = Math.sqrt(dx * dx + rdy * rdy + dz * dz);
    snapshots[key] = {
      restLocalQuat: toPlainQuat(node.quaternion),
      restWorldQuat: wQuat(node),
      restParentWorldQuat: wQuat(parentNode),
      restWorldDir: len > 1e-4 ? { x: dx / len, y: rdy / len, z: dz / len } : { x: 0, y: 1, z: 0 },
    };
  }
  const restProfile: BipedRestProfile = {
    restBasisWorldQuat: restBasis,
    modelFacingCorrectionY: 0,
    bones: snapshots,
  };

  // Relaxed anatomical finger curl (static neutral pose)
  const curlQuat = new Quaternion();
  const zAxis = new Vector3(0, 0, 1);
  for (const side of ['L', 'R'] as const) {
    const sign = side === 'L' ? -1 : 1;
    for (const [suffix, angle] of [
      ['Finger1', 0.14],
      ['Finger11', 0.18],
      ['Finger2', 0.18],
      ['Finger21', 0.22],
      ['Finger3', 0.22],
      ['Finger31', 0.24],
      ['Finger4', 0.26],
      ['Finger41', 0.26],
    ] as const) {
      const node = findBipedNode(model, `Bip01 ${side} ${suffix}`);
      if (node) {
        curlQuat.setFromAxisAngle(zAxis, sign * angle);
        node.quaternion.multiply(curlQuat);
      }
    }
  }

  const restHipsPos = bones.hips.position.clone();
  const contacts: Array<{ node: Object3D; clearanceY: number }> = [];
  for (const [name, clearanceY] of [
    ['Bip01 L Toe0', 0.025],
    ['Bip01 R Toe0', 0.025],
    ['Bip01 L Foot', 0.075],
    ['Bip01 R Foot', 0.075],
    ['Bip01 L Hand', 0.03],
    ['Bip01 R Hand', 0.03],
    ['Bip01 L Calf', 0.05],
    ['Bip01 R Calf', 0.05],
    ['Bip01 Pelvis', 0.11],
  ] as const) {
    const node = findBipedNode(model, name);
    if (node) contacts.push({ node, clearanceY });
  }

  const wrapper = new Group();
  wrapper.add(model);
  const scratch = new Vector3();

  return {
    root: wrapper,
    update: (frameIndex: number) => {
      const frame = sequence.frames[frameIndex] ?? null;
      const pose = retargetBipedPoseFrame(frame, restProfile, minVisibility);
      wrapper.position.set(0, 0, 0);
      bones.hips.position.copy(restHipsPos);
      if (pose) {
        wrapper.visible = true;
        for (const key of BIPED_SOLVE_ORDER) {
          const q = pose.localRotations[key];
          bones[key].quaternion.set(q.x, q.y, q.z, q.w);
        }
      } else {
        wrapper.visible = false;
        return;
      }
      wrapper.updateMatrixWorld(true);
      let minY = Number.POSITIVE_INFINITY;
      for (const c of contacts) {
        c.node.getWorldPosition(scratch);
        const y = scratch.y - c.clearanceY;
        if (Number.isFinite(y) && y < minY) minY = y;
      }
      if (Number.isFinite(minY)) wrapper.position.y = -minY;
    },
    dispose: () => {
      model.traverse((obj) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m: Material) => m?.dispose());
      });
    },
  };
}

async function createCartoonDriver(sequence: MotionSequence, minVisibility: number): Promise<CharacterDriver> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(CARTOON_MODEL_URL);
  const model = gltf.scene;
  model.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });

  const vrmKeys = Object.keys(VRM_NODE_NAMES) as VrmHumanoidBoneKey[];
  const bones = {} as Record<VrmHumanoidBoneKey, Object3D>;
  for (const key of vrmKeys) {
    const node = model.getObjectByName(VRM_NODE_NAMES[key]);
    if (!node) throw new Error(`Missing required bone "${VRM_NODE_NAMES[key]}" in cartoon-shibu.glb`);
    bones[key] = node;
  }

  const contacts: Array<{ node: Object3D; clearanceY: number }> = [];
  for (const [name, clearanceY] of [
    ['J_Bip_L_ToeBase', 0.025],
    ['J_Bip_R_ToeBase', 0.025],
    ['J_Bip_L_Foot', 0.06],
    ['J_Bip_R_Foot', 0.06],
    ['J_Bip_L_Hand', 0.03],
    ['J_Bip_R_Hand', 0.03],
    ['J_Bip_C_Hips', 0.09],
  ] as const) {
    const node = model.getObjectByName(name);
    if (node) contacts.push({ node, clearanceY });
  }

  const wrapper = new Group();
  wrapper.add(model);
  const scratch = new Vector3();

  return {
    root: wrapper,
    update: (frameIndex: number) => {
      const frame = sequence.frames[frameIndex] ?? null;
      const pose = retargetVrmPoseFrame(frame, minVisibility);
      wrapper.position.set(0, 0, 0);
      if (pose) {
        wrapper.visible = true;
        for (const key of vrmKeys) {
          const q = pose.localRotations[key];
          bones[key].quaternion.set(q.x, q.y, q.z, q.w);
        }
      } else {
        wrapper.visible = false;
        return;
      }
      wrapper.updateMatrixWorld(true);
      let minY = Number.POSITIVE_INFINITY;
      for (const c of contacts) {
        c.node.getWorldPosition(scratch);
        const y = scratch.y - c.clearanceY;
        if (Number.isFinite(y) && y < minY) minY = y;
      }
      if (Number.isFinite(minY)) wrapper.position.y = -minY;
    },
    dispose: () => {
      model.traverse((obj) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m: Material) => m?.dispose());
      });
    },
  };
}

function createRobotDriver(sequence: MotionSequence, minVisibility: number): CharacterDriver {
  const rig = buildExportCharacterRig('robot');
  return {
    root: rig.root,
    update: (frameIndex: number) => {
      const frame = sequence.frames[frameIndex] ?? null;
      const pose = retargetPoseFrame(frame, minVisibility);
      if (!pose) {
        rig.root.visible = false;
        return;
      }
      rig.root.visible = true;
      rig.bones.hips.position.set(
        pose.hipsTranslation.x,
        rig.pelvisY + pose.hipsTranslation.y,
        pose.hipsTranslation.z,
      );
      for (const spec of HUMANOID_BONE_MAPPINGS) {
        const q = pose.localRotations[spec.bone];
        rig.bones[spec.bone].quaternion.set(q.x, q.y, q.z, q.w);
      }
    },
    dispose: () => {
      rig.geometries.forEach((g) => g.dispose());
      rig.materials.forEach((m) => m.dispose());
    },
  };
}

function createSkeletonDriver(sequence: MotionSequence, minVisibility: number): CharacterDriver {
  const bodyScale = computeSequenceBodyScale(sequence.frames, minVisibility);
  const root = new Group();
  const sphereGeo = new SphereGeometry(0.03, 14, 14);
  const cylGeo = new CylinderGeometry(0.015, 0.015, 1, 10);
  const jointMat = new MeshStandardMaterial({ color: '#7C3AED', roughness: 0.35, metalness: 0.2 });
  const boneMat = new MeshStandardMaterial({ color: '#4C1D95', roughness: 0.4, metalness: 0.15 });

  const joints: Mesh[] = [];
  for (let i = 0; i < 33; i++) {
    const m = new Mesh(sphereGeo, jointMat);
    m.castShadow = true;
    m.visible = false;
    root.add(m);
    joints.push(m);
  }
  const bones: Mesh[] = [];
  for (let i = 0; i < SKELETON_BONES.length; i++) {
    const m = new Mesh(cylGeo, boneMat);
    m.castShadow = true;
    m.visible = false;
    root.add(m);
    bones.push(m);
  }

  return {
    root,
    update: (frameIndex: number) => {
      const frame = sequence.frames[frameIndex] ?? null;
      const prepared = prepareSkeletonFrame(frame, bodyScale, minVisibility);
      if (!prepared) {
        root.visible = false;
        return;
      }
      root.visible = true;
      for (let i = 0; i < joints.length; i++) {
        joints[i]!.visible = false;
      }
      for (const jt of prepared.joints) {
        const mesh = joints[jt.index];
        if (!mesh) continue;
        mesh.visible = true;
        mesh.position.set(jt.position.x, jt.position.y, jt.position.z);
      }
      for (let i = 0; i < bones.length; i++) {
        const seg = prepared.bones[i];
        const mesh = bones[i]!;
        if (seg) {
          mesh.visible = true;
          mesh.position.set(seg.midpoint.x, seg.midpoint.y, seg.midpoint.z);
          mesh.quaternion.set(seg.quaternion.x, seg.quaternion.y, seg.quaternion.z, seg.quaternion.w);
          mesh.scale.set(1, seg.length, 1);
        } else {
          mesh.visible = false;
        }
      }
    },
    dispose: () => {
      sphereGeo.dispose();
      cylGeo.dispose();
      jointMat.dispose();
      boneMat.dispose();
    },
  };
}

/**
 * Renders the captured MotionSequence frame-by-frame deterministically onto an offscreen WebGL canvas
 * using the selected character and exact camera angle, encodes real H.264 frames via WebCodecs,
 * and muxes into a verified playable `.mp4` container.
 */
export async function exportAnimatedMp4({
  projectName,
  characterId,
  sequence,
  resolution = '720p',
  fps = 30,
  cameraPose,
  onProgress,
  signal,
}: Mp4ExportOptions): Promise<Mp4ExportResult> {
  if (!sequence || sequence.frames.length === 0) {
    throw new Error('Generate or load a motion sequence before exporting MP4 video.');
  }

  const probe = await probeMp4EncoderSupport(resolution, fps);
  if (!probe.supported || !probe.codec) {
    throw new Error(probe.reason ?? 'MP4 export is unavailable in this browser.');
  }

  const { width, height, bitrate } = getMp4Dimensions(resolution);
  const durationMs = Math.max(100, sequence.durationMs);
  const totalFrames = Math.max(1, Math.round((durationMs / 1000) * fps));
  const minVisibility = sequence.smoothing.minVisibility ?? 0.5;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = new Color('#FAF9FF');

  scene.add(new AmbientLight('#FFFFFF', 0.35));
  scene.add(new HemisphereLight('#FFFFFF', '#E5E0FF', 0.9));

  const keyLight = new DirectionalLight('#FFFBF5', 1.3);
  keyLight.position.set(3.0, 5.2, 4.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.4;
  keyLight.shadow.camera.right = 2.4;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -0.6;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const fillLight = new DirectionalLight('#F8FAFC', 0.45);
  fillLight.position.set(-3.2, 2.6, 2.6);
  scene.add(fillLight);

  const rimLight = new DirectionalLight('#C4B5FD', 0.6);
  rimLight.position.set(-2.6, 2.8, -3.2);
  scene.add(rimLight);

  const shadowGeo = new PlaneGeometry(12, 12);
  const shadowMat = new ShadowMaterial({ transparent: true, opacity: 0.14, color: '#4C1D95' });
  const shadowPlane = new Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.001;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const grid = new GridHelper(6, 12, '#C4B5FD', '#DDD6FE');
  scene.add(grid);

  const camera = new PerspectiveCamera(38, width / height, 0.1, 40);
  const pose = cameraPose ?? getCameraPoseForPreset('default', characterId);
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);

  let driver: CharacterDriver | null = null;
  let encoder: VideoEncoder | null = null;

  try {
    onProgress?.(2, 0, totalFrames);
    if (characterId === 'realistic') {
      driver = await createRealisticDriver(sequence, minVisibility);
    } else if (characterId === 'cartoon') {
      driver = await createCartoonDriver(sequence, minVisibility);
    } else if (characterId === 'robot') {
      driver = createRobotDriver(sequence, minVisibility);
    } else {
      driver = createSkeletonDriver(sequence, minVisibility);
    }
    scene.add(driver.root);

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
      },
      fastStart: 'in-memory',
    });

    let encoderError: Error | null = null;
    encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({
      codec: probe.codec,
      width,
      height,
      bitrate,
      framerate: fps,
    });

    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new Error('MP4 export cancelled.');
      }
      if (encoderError) {
        throw encoderError;
      }

      const timestampMs = Math.min(durationMs, (i / fps) * 1000);
      const nearestIdx = findNearestFrameIndex(sequence.frames, timestampMs);
      driver.update(nearestIdx);
      renderer.render(scene, camera);

      const videoFrame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(videoFrame, { keyFrame: i % fps === 0 });
      videoFrame.close();

      // Backpressure guard for ordinary Intel i5 laptops during 1080p encoding
      while (encoder.encodeQueueSize > 8 && !signal?.aborted) {
        await new Promise((r) => setTimeout(r, 8));
      }

      if (i % 4 === 0 || i === totalFrames - 1) {
        const pct = Math.min(96, Math.round(5 + ((i + 1) / totalFrames) * 91));
        onProgress?.(pct, i + 1, totalFrames);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    if (encoderError) throw encoderError;
    muxer.finalize();

    const buffer = target.buffer;
    const verified = hasFtypHeader(buffer);
    const blob = new Blob([buffer], { type: 'video/mp4' });
    const stem = sanitizeExportFileName(projectName);
    const charSlug = characterId === 'realistic' ? 'realistic-human' : characterId;
    const fileName = `${stem}-${charSlug}-${resolution}.mp4`;
    const actualSec = (totalFrames / fps).toFixed(2);
    const verificationSummary = verified
      ? `MP4 verified · ${width}×${height} @ ${fps} FPS, ${totalFrames} frames, ${actualSec}s`
      : `Encoded ${totalFrames} frames (${width}×${height}) · container check unavailable`;

    onProgress?.(100, totalFrames, totalFrames);

    return {
      blob,
      fileName,
      byteSize: blob.size,
      width,
      height,
      fps,
      frameCount: totalFrames,
      durationMs,
      verified,
      verificationSummary,
    };
  } finally {
    try {
      if (encoder && encoder.state !== 'closed') encoder.close();
    } catch {
      // Safe cleanup
    }
    driver?.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    grid.geometry.dispose();
    const gridMat = grid.material;
    if (Array.isArray(gridMat)) {
      gridMat.forEach((m) => m.dispose());
    } else {
      gridMat.dispose();
    }
    renderer.dispose();
  }
}
