import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { applyFastMoves } from "@/lib/fastCube";
import { FACELETS, layerTurnFor, type Face, type LayerTurn } from "../lib/moveGeometry";
import { solveStartState } from "../lib/reconstruction";
import { createRandom, type SyntheticRenderSettings } from "../lib/syntheticPlan";
import { muxWebm, type EncodedVideoFrameData } from "../lib/webmMuxer";

/**
 * Dựng video tổng hợp trong trình duyệt (Playwright): Three.js vẽ từng frame theo đúng thời điểm trong đáp án,
 * WebCodecs mã hoá VP9 (dự phòng VP8) với timestamp chính xác, rồi ghép WebM. Không quay theo thời gian thực
 * nên frame không bị rớt dù máy chậm.
 */

export type SyntheticRenderInput = {
  seed: number;
  scramble: string;
  inspection: string;
  moves: readonly { move: string; startMs: number; endMs: number }[];
  durationMs: number;
  render: SyntheticRenderSettings;
};

export type SyntheticRenderOutput = { webm: Uint8Array; codec: string; frames: number };

const CODEC_CANDIDATES = [
  { codec: "vp09.00.41.08", trackCodec: "V_VP9" },
  { codec: "vp8", trackCodec: "V_VP8" },
] as const;

const FACE_NORMALS: Record<Face, THREE.Vector3> = {
  U: new THREE.Vector3(0, 1, 0),
  D: new THREE.Vector3(0, -1, 0),
  F: new THREE.Vector3(0, 0, 1),
  B: new THREE.Vector3(0, 0, -1),
  R: new THREE.Vector3(1, 0, 0),
  L: new THREE.Vector3(-1, 0, 0),
};

const FORWARD = new THREE.Vector3(0, 0, 1);

const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

const CUBE_EXTENT = 3 * Math.sqrt(3);

const degrees = (value: number) => (value * Math.PI) / 180;

const easeInOut = (progress: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, progress)))) / 2;

type Cubie = { home: THREE.Vector3; group: THREE.Group };

/** Pha lắc nhẹ theo tổng các sóng sin: mượt, không lặp lại rõ, và cố định theo seed. */
function smoothNoise(random: () => number) {
  const waves = Array.from({ length: 3 }, () => ({ frequency: 0.05 + random() * 0.4, phase: random() * Math.PI * 2 }));
  return (seconds: number) => waves.reduce((sum, wave) => sum + Math.sin(seconds * wave.frequency * Math.PI * 2 + wave.phase), 0) / waves.length;
}

function buildCube(settings: SyntheticRenderSettings) {
  const cube = new THREE.Group();
  const bodyGeometry = new RoundedBoxGeometry(0.96, 0.96, 0.96, 3, 0.08);
  const stickerSize = 0.96 - 2 * settings.stickerGap;
  const stickerGeometry = new RoundedBoxGeometry(stickerSize, stickerSize, 0.03, 2, 0.06);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: settings.body, roughness: 0.6 });
  const stickerMaterials = Object.fromEntries(
    (Object.keys(settings.stickerColors) as Face[]).map(face => [
      face,
      new THREE.MeshStandardMaterial({ color: settings.stickerColors[face], roughness: settings.roughness }),
    ])
  ) as Record<Face, THREE.MeshStandardMaterial>;

  const cubies = new Map<string, Cubie>();
  const stickers: THREE.Mesh[] = Array(54);
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        if (!x && !y && !z) continue;
        const group = new THREE.Group();
        group.position.set(x, y, z);
        group.add(new THREE.Mesh(bodyGeometry, bodyMaterial));
        cube.add(group);
        cubies.set(`${x},${y},${z}`, { home: new THREE.Vector3(x, y, z), group });
      }
  for (const facelet of FACELETS) {
    const cubie = cubies.get(facelet.position.join(","))!;
    const sticker = new THREE.Mesh(stickerGeometry, stickerMaterials.U);
    const normal = FACE_NORMALS[facelet.face];
    sticker.position.copy(normal).multiplyScalar(0.48 + 0.015);
    sticker.quaternion.setFromUnitVectors(FORWARD, normal);
    cubie.group.add(sticker);
    stickers[facelet.index] = sticker;
  }
  const paint = (state: string) => {
    for (let index = 0; index < 54; index += 1) stickers[index].material = stickerMaterials[state[index] as Face];
  };
  return { cube, cubies: [...cubies.values()], paint };
}

function buildHands(skin: string) {
  const material = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.75 });
  const hands = new THREE.Group();
  const thumbs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.8, 6, 12), material);
    palm.position.set(side * 2.05, -0.45, 0.15);
    palm.rotation.set(degrees(10), 0, side * degrees(-12));
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 12), material);
    thumb.position.set(side * 1.15, -0.95, 1.68);
    thumb.rotation.set(0, 0, side * degrees(70));
    hands.add(palm, thumb);
    thumbs.push(thumb);
  }
  return { hands, thumbs };
}

function noiseTiles(width: number, height: number, random: () => number): HTMLCanvasElement[] {
  return Array.from({ length: 4 }, () => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(width, height);
    for (let offset = 0; offset < image.data.length; offset += 4) {
      const value = Math.floor(random() * 256);
      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    return canvas;
  });
}

async function configureEncoder(width: number, height: number, fps: number, onChunk: (chunk: EncodedVideoChunk) => void) {
  let failure: unknown = null;
  for (const candidate of CODEC_CANDIDATES) {
    const config: VideoEncoderConfig = {
      codec: candidate.codec,
      width,
      height,
      framerate: fps,
      bitrate: Math.round(width * height * fps * 0.1),
      latencyMode: "quality",
    };
    const support = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (!support?.supported) continue;
    const encoder = new VideoEncoder({
      output: onChunk,
      error: error => {
        failure = error;
      },
    });
    encoder.configure(config);
    return { encoder, candidate, failure: () => failure };
  }
  throw new Error("No supported WebCodecs encoder (VP9/VP8)");
}

export async function renderSyntheticVideo(input: SyntheticRenderInput): Promise<SyntheticRenderOutput> {
  const { render: settings } = input;
  const { width, height, fps } = settings;
  const random = createRandom(input.seed ^ 0x5eed);

  const glCanvas = document.createElement("canvas");
  glCanvas.width = width;
  glCanvas.height = height;
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(settings.background);
  scene.add(new THREE.AmbientLight(settings.lighting.tint, settings.lighting.ambient * 1.6));
  const keyLight = new THREE.DirectionalLight(settings.lighting.tint, settings.lighting.key * 2.4);
  const keyAzimuth = degrees(settings.lighting.keyAzimuthDeg);
  const keyElevation = degrees(settings.lighting.keyElevationDeg);
  keyLight.position.set(Math.sin(keyAzimuth) * Math.cos(keyElevation), Math.sin(keyElevation), Math.cos(keyAzimuth) * Math.cos(keyElevation)).multiplyScalar(10);
  scene.add(keyLight);

  const holder = new THREE.Group();
  scene.add(holder);
  const { cube, cubies, paint } = buildCube(settings);
  holder.add(cube);
  const hands = settings.hands ? buildHands(settings.hands.skin) : null;
  if (hands) holder.add(hands.hands);

  const { camera: view } = settings;
  const camera = new THREE.PerspectiveCamera(view.fovDeg, width / height, 0.1, 200);
  const distance = CUBE_EXTENT / (view.fill * 2 * Math.tan(degrees(view.fovDeg) / 2));
  const azimuth = degrees(view.azimuthDeg);
  const elevation = degrees(view.elevationDeg);
  camera.position.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(distance);
  camera.lookAt(0, 0, 0);
  const visibleHeight = 2 * distance * Math.tan(degrees(view.fovDeg) / 2);
  camera.translateX(-view.offsetX * visibleHeight * (width / height));
  camera.translateY(-view.offsetY * visibleHeight);
  camera.rotateZ(degrees(view.rollDeg));
  const baseCamera = camera.quaternion.clone();

  const states: string[] = [solveStartState(input.scramble, input.inspection)];
  const turns: LayerTurn[] = input.moves.map(item => {
    const turn = layerTurnFor(item.move);
    if (!turn) throw new Error(`Unsupported move: ${item.move}`);
    states.push(applyFastMoves(states.at(-1)!, item.move));
    return turn;
  });

  const wobble = [smoothNoise(random), smoothNoise(random), smoothNoise(random)];
  const shake = [smoothNoise(random), smoothNoise(random)];
  const tiles = settings.noise > 0 ? noiseTiles(width, height, random) : [];
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();

  let cursor = 0;
  const poseAt = (timeMs: number) => {
    while (cursor > 0 && input.moves[cursor - 1].endMs > timeMs) cursor -= 1;
    while (cursor < input.moves.length && input.moves[cursor].endMs <= timeMs) cursor += 1;
    const active = cursor < input.moves.length && input.moves[cursor].startMs <= timeMs ? cursor : -1;
    paint(states[cursor]);
    for (const cubie of cubies) {
      cubie.group.position.copy(cubie.home);
      cubie.group.quaternion.identity();
    }
    let progress = 0;
    if (active >= 0) {
      const move = input.moves[active];
      const turn = turns[active];
      progress = easeInOut((timeMs - move.startMs) / Math.max(1, move.endMs - move.startMs));
      rotation.setFromAxisAngle(AXES[turn.axis], turn.angle * progress);
      const axisIndex = { x: 0, y: 1, z: 2 }[turn.axis];
      for (const cubie of cubies) {
        if (!turn.layers.includes(cubie.home.getComponent(axisIndex))) continue;
        cubie.group.position.applyQuaternion(rotation);
        cubie.group.quaternion.copy(rotation);
      }
    }
    const seconds = timeMs / 1000;
    const amplitude = degrees(settings.wobbleDeg);
    holder.quaternion.setFromEuler(euler.set(wobble[0](seconds) * amplitude, wobble[1](seconds) * amplitude, wobble[2](seconds) * amplitude * 0.5));
    if (hands) for (const thumb of hands.thumbs) thumb.position.y = -0.95 + 0.12 * Math.sin(progress * Math.PI);
    const shakeAmplitude = degrees(view.shakeDeg);
    camera.quaternion.copy(baseCamera).multiply(rotation.setFromEuler(euler.set(shake[0](seconds * 4) * shakeAmplitude, shake[1](seconds * 4) * shakeAmplitude, 0)));
    renderer.render(scene, camera);
  };

  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const context = output.getContext("2d")!;

  const chunks: EncodedVideoFrameData[] = [];
  const { encoder, candidate, failure } = await configureEncoder(width, height, fps, chunk => {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    chunks.push({ data, timestampUs: chunk.timestamp, keyFrame: chunk.type === "key" });
  });

  const frameCount = Math.ceil((input.durationMs * fps) / 1000);
  const samples = Math.max(1, Math.round(settings.motionBlurSamples));
  const shutterMs = 500 / fps;
  const keyFrameInterval = Math.max(1, Math.round(fps * 2));
  for (let frame = 0; frame < frameCount; frame += 1) {
    const timeMs = (frame * 1000) / fps;
    for (let sample = 0; sample < samples; sample += 1) {
      poseAt(samples === 1 ? timeMs : Math.max(0, timeMs + (sample / (samples - 1) - 0.5) * shutterMs));
      context.globalAlpha = 1 / (sample + 1);
      context.drawImage(glCanvas, 0, 0);
    }
    if (tiles.length) {
      context.globalAlpha = settings.noise;
      context.drawImage(tiles[Math.floor(random() * tiles.length)], 0, 0);
    }
    context.globalAlpha = 1;
    const videoFrame = new VideoFrame(output, { timestamp: Math.round(timeMs * 1000), duration: Math.round(1e6 / fps) });
    encoder.encode(videoFrame, { keyFrame: frame % keyFrameInterval === 0 });
    videoFrame.close();
    while (encoder.encodeQueueSize > 4) await new Promise(resolve => setTimeout(resolve, 1));
    if (failure()) throw failure();
  }
  await encoder.flush();
  encoder.close();
  renderer.dispose();
  if (failure()) throw failure();

  const webm = muxWebm(
    { codecId: candidate.trackCodec, width, height, fps },
    chunks.sort((left, right) => left.timestampUs - right.timestampUs),
    { durationMs: (frameCount * 1000) / fps }
  );
  return { webm, codec: candidate.codec, frames: frameCount };
}
