import { cn } from "@/lib/utils";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from "react";
import * as THREE from "three";
import {
  cameraDistances,
  cellStep,
  ORBIT_LIMIT,
  parseMoveFor,
} from "../lib/cubeGuideFacelets";
import { IconButton } from "@/components/ui/StudioUI";
import { CubeGuide3DFallback } from "./CubeGuide3DFallback";
import { pickSticker, turnForDrag, TURN_DRAG_PX, type StickerHit, type Vec3 } from "../lib/stickerDrag";
import {
  BASE_FOV,
  buildCubies,
  disposeObject,
  paintCubies,
  type Cubie,
  type TrackedScene,
} from "../lib/cubeGuideScene";
import { Rotate3D } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

export type CubeGuide3DProps = {
  state: string;
  previousState?: string;
  move?: string;
  transition?: "idle" | "move" | "seek" | "phase" | "reset";
  turnDurationMs?: number;
  dimension?: 2 | 3 | 4;
  surface?: "dark" | "light";
  initialYaw?: number;
  initialPitch?: number;
  orbitKeys?: boolean;
  stageHeight?: number;
  /** Cho khung co theo `stageHeight` (bỏ mức sàn 21rem), dùng khi trang tự tính chỗ trống. */
  fitStage?: boolean;
  /** Có hàm này thì kéo trên miếng dán sẽ xoay tầng; kéo ngoài khối vẫn xoay góc nhìn. */
  onTurn?: (move: string) => void;
};

type Drag = { id: number; x: number; y: number } & ({ hit: StickerHit } | { yaw: number; pitch: number });

export function CubeGuide3D({
  state,
  previousState,
  move,
  transition = "idle",
  turnDurationMs = 340,
  dimension = 3,
  surface = "dark",
  initialYaw = 0.55,
  initialPitch = 0.3,
  orbitKeys = false,
  stageHeight = 288,
  fitStage = false,
  onTurn,
}: CubeGuide3DProps) {
  const { language } = useLanguage();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TrackedScene | null>(null);
  const cubiesRef = useRef<Cubie[]>([]);
  const builtStateRef = useRef<string>(state);
  const animFrameRef = useRef<number | null>(null);
  const pivotRef = useRef<THREE.Group | null>(null);
  const orbitRef = useRef({ yaw: initialYaw, pitch: initialPitch, distance: cameraDistances(dimension).start });
  const dragRef = useRef<Drag | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ gap: number; distance: number } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback" | "error">("loading");

  const cancelAnimation = () => {
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    const pivot = pivotRef.current;
    if (pivot && sceneRef.current) {
      const cell = cellStep(dimension);
      for (const cubie of cubiesRef.current) {
        if (cubie.group.parent === pivot) {
          pivot.remove(cubie.group);
          cubie.group.position.set(
            cubie.unit.x * cell,
            cubie.unit.y * cell,
            cubie.unit.z * cell
          );
          sceneRef.current.root.add(cubie.group);
        }
      }
      sceneRef.current.root.remove(pivot);
      pivotRef.current = null;
    }
  };

  const buildFromState = (
    bundle: TrackedScene,
    nextState: string
  ) => {
    cancelAnimation();
    if (cubiesRef.current.length) paintCubies(cubiesRef.current, nextState);
    else cubiesRef.current = buildCubies(bundle.root, nextState, dimension);
    builtStateRef.current = nextState;
    bundle.draw();
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Đổi loại khối thì đặt lại khoảng cách camera cho vừa cỡ khối mới.
    orbitRef.current.distance = cameraDistances(dimension).start;
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setStatus("fallback");
      return () => undefined;
    }
    if (!renderer) {
      setStatus("fallback");
      return () => undefined;
    }
    const activeRenderer = renderer;
    activeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    activeRenderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 50);
    const alignGroup = new THREE.Group();
    scene.add(alignGroup);
    const root = new THREE.Group();
    alignGroup.add(root);
    scene.add(new THREE.AmbientLight(0xffffff, 2.2));
    host.replaceChildren(activeRenderer.domElement);
    activeRenderer.domElement.className = "block h-full w-full";

    const draw = () => {
      const orbit = orbitRef.current;
      root.rotation.set(orbit.pitch, orbit.yaw, 0);
      camera.position.set(0, 0, orbit.distance);
      camera.lookAt(0, 0, 0);
      activeRenderer.render(scene, camera);
    };
    const resize = () => {
      const width = Math.max(200, host.clientWidth);
      // Sàn 120: khung thấp hơn sàn thì bộ đệm vẽ lệch tỉ lệ với khung hiển thị và khối bị bóp.
      const height = Math.max(120, host.clientHeight || (dimension === 2 ? 260 : 320));
      activeRenderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov =
        camera.aspect < 1
          ? (2 * Math.atan(Math.tan((BASE_FOV * Math.PI) / 360) / camera.aspect) * 180) / Math.PI
          : BASE_FOV;
      camera.updateProjectionMatrix();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    sceneRef.current = { renderer: activeRenderer, scene, camera, root, alignGroup, host, resize, draw };
    buildFromState(sceneRef.current, state);
    resize();

    setStatus("ready");
    return () => {
      cancelAnimation();
      observer.disconnect();
      for (const cubie of cubiesRef.current) disposeObject(cubie.group);
      cubiesRef.current = [];
      activeRenderer.dispose();
      sceneRef.current = null;
      host.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimension, surface]);

  useEffect(() => {
    if (!orbitKeys) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.closest("input, textarea, select, [contenteditable='true']") ||
          target.isContentEditable)
      ) {
        return;
      }
      const orbit = orbitRef.current;
      const STEP = 0.35;
      switch (event.key) {
        case "ArrowLeft":
          orbit.yaw -= STEP;
          break;
        case "ArrowRight":
          orbit.yaw += STEP;
          break;
        case "ArrowUp":
          orbit.pitch = Math.min(ORBIT_LIMIT, orbit.pitch + STEP * 0.6);
          break;
        case "ArrowDown":
          orbit.pitch = Math.max(-ORBIT_LIMIT, orbit.pitch - STEP * 0.6);
          break;
        default:
          return;
      }
      event.preventDefault();
      sceneRef.current?.draw();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orbitKeys]);

  useEffect(() => {
    const bundle = sceneRef.current;
    if (!bundle) return;
    const isMove = transition === "move" && move && previousState && previousState !== state;

    const rebuild = () =>
      buildFromState(bundle, state);

    if (!isMove) {
      rebuild();
      return;
    }

    const parsed = parseMoveFor(dimension, move);
    if (!parsed) {
      rebuild();
      return;
    }
    cancelAnimation();
    if (builtStateRef.current !== previousState) {
      buildFromState(bundle, previousState);
    }
    const cell = cellStep(dimension);
    const { axis, layers, angle } = parsed;
    const pivot = new THREE.Group();
    pivot.position.set(
      axis === "x" ? layers[0] * cell : 0,
      axis === "y" ? layers[0] * cell : 0,
      axis === "z" ? layers[0] * cell : 0
    );
    pivotRef.current = pivot;
    const moved = cubiesRef.current.filter(cubie =>
      layers.includes(Math.round(cubie.unit[axis]))
    );
    for (const cubie of moved) {
      for (const material of cubie.stickerMaterials) material.emissiveIntensity = 0;
      bundle.root.remove(cubie.group);
      cubie.group.position.set(
        cubie.unit.x * cell - (axis === "x" ? layers[0] * cell : 0),
        cubie.unit.y * cell - (axis === "y" ? layers[0] * cell : 0),
        cubie.unit.z * cell - (axis === "z" ? layers[0] * cell : 0)
      );
      pivot.add(cubie.group);
    }
    bundle.root.add(pivot);
    const start = performance.now();
    const duration = Math.max(120, turnDurationMs);
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t);

    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / duration);
      pivot.rotation[axis as "x" | "y" | "z"] = angle * ease(t);
      bundle.draw();
      if (t < 1) {
        animFrameRef.current = window.requestAnimationFrame(tick);
      } else {
        animFrameRef.current = null;
        rebuild();
      }
    };
    animFrameRef.current = window.requestAnimationFrame(tick);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, move, transition]);

  const renderNow = () => {
    sceneRef.current?.draw();
  };
  const setDistance = (distance: number) => {
    const { min, max } = cameraDistances(dimension);
    orbitRef.current.distance = Math.max(min, Math.min(max, distance));
    renderNow();
  };
  /** Chiếu giữa toạ độ của khối và px trong khung vẽ. */
  const lens = (bundle: TrackedScene) => {
    const rect = bundle.host.getBoundingClientRect();
    bundle.scene.updateMatrixWorld();
    bundle.camera.updateMatrixWorld();
    return {
      pick: (clientX: number, clientY: number) => {
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(
          new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2),
          bundle.camera
        );
        const ray = raycaster.ray.applyMatrix4(bundle.root.matrixWorld.clone().invert());
        return pickSticker(ray.origin.toArray() as Vec3, ray.direction.toArray() as Vec3, dimension);
      },
      project: (point: Vec3) => {
        const p = new THREE.Vector3(...point).applyMatrix4(bundle.root.matrixWorld).project(bundle.camera);
        return { x: ((p.x + 1) / 2) * rect.width, y: ((1 - p.y) / 2) * rect.height };
      },
    };
  };
  const pinchGap = () => {
    const [a, b] = [...pointersRef.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { pointerId: id, clientX: x, clientY: y } = event;
    pointersRef.current.set(id, { x, y });
    if (pointersRef.current.size > 1) {
      // Hai ngón: thu phóng, không xoay gì nữa.
      dragRef.current = null;
      pinchRef.current = { gap: pinchGap(), distance: orbitRef.current.distance };
      return;
    }
    const bundle = sceneRef.current;
    const hit = onTurn && bundle ? lens(bundle).pick(x, y) : null;
    dragRef.current = hit ? { id, x, y, hit } : { id, x, y, yaw: orbitRef.current.yaw, pitch: orbitRef.current.pitch };
  };
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (!pointersRef.current.has(id)) return;
    pointersRef.current.set(id, { x, y });
    const pinch = pinchRef.current;
    if (pinch) {
      const gap = pointersRef.current.size > 1 ? pinchGap() : 0;
      if (gap > 0) setDistance((pinch.distance * pinch.gap) / gap);
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.id !== id) return;
    if ("hit" in drag) {
      const delta = { x: x - drag.x, y: y - drag.y };
      const bundle = sceneRef.current;
      if (!bundle || Math.hypot(delta.x, delta.y) < TURN_DRAG_PX) return;
      // Mỗi lần kéo chỉ xoay một nước.
      dragRef.current = null;
      const token = turnForDrag(drag.hit, delta, lens(bundle).project, dimension);
      if (token) onTurn?.(token);
      return;
    }
    const orbit = orbitRef.current;
    orbit.yaw = drag.yaw + (x - drag.x) * 0.012;
    orbit.pitch = Math.max(-ORBIT_LIMIT, Math.min(ORBIT_LIMIT, drag.pitch + (y - drag.y) * 0.012));
    renderNow();
  };
  const pointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    pointersRef.current.delete(event.pointerId);
    if (!pointersRef.current.size) pinchRef.current = null;
    if (dragRef.current?.id === event.pointerId) dragRef.current = null;
  };
  const wheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDistance(orbitRef.current.distance + (event.deltaY > 0 ? 0.5 : -0.5));
  };

  const stageBackground =
    surface === "light" ? "var(--surface-2)" : "var(--cube-stage)";

  if (status === "error")
    return (
      <div className="grid min-h-84 place-items-center text-sm text-muted">
        {language === "vi" ? "Không thể dựng mô hình 3D." : "Could not build the 3D model."}
      </div>
    );

  if (status === "fallback")
    return (
      <CubeGuide3DFallback
        state={state}
        dimension={dimension}
        surface={surface}
        stageBackground={stageBackground}
      />
    );

  return (
    <div className={cn("relative grid w-full place-items-center overflow-hidden rounded-card", !fitStage && "min-h-84")} style={{ background: stageBackground }}>
      <div
        ref={hostRef}
        role="img"
        className="interactive-cube-stage h-full w-full"
        style={{
          minHeight: stageHeight,
          // Khung co giãn: cần chiều cao cố định, nếu không khung vẽ giữ cỡ cũ và không co lại được.
          height: fitStage ? stageHeight : undefined,
          touchAction: "none",
          cursor: "grab",
          background: surface === "light" ? "transparent" : undefined,
        }}
        aria-label={language === "vi" ? "Mô hình Rubik 3D của bạn" : "3D Rubik model"}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
        onWheel={wheel}
      />
      {status === "loading" ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted">
          {language === "vi" ? "Đang dựng mô hình…" : "Building the model…"}
        </div>
      ) : null}
      <IconButton
        label={language === "vi" ? "Đặt lại góc nhìn 3D" : "Reset 3D view"}
        icon={<Rotate3D className="text-base" />}
        onClick={() => {
          orbitRef.current = { yaw: initialYaw, pitch: initialPitch, distance: cameraDistances(dimension).start };
          renderNow();
        }}
        className={
          surface === "light"
            ? "absolute bottom-2 right-2 inline-flex items-center justify-center gap-2 rounded-full bg-ink/10 px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink/15 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
            : "absolute bottom-2 right-2 inline-flex items-center justify-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
        }
        title={language === "vi" ? "Đặt lại góc nhìn" : "Reset view"}
      />
    </div>
  );
}
