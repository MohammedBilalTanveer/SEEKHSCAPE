/**
 * The one 3D shell used by every walkable world: canvas, quality profile, player controller, focus marker,
 * objective beacon, loading and failure states. A world supplies its scene, collision and interactables.
 */
import { useFrame, useThree, Canvas } from "@react-three/fiber";
import { ChiragFlyer } from "./ChiragFlyer";
import { TourRunner } from "./TourRunner";
import { useTour } from "../../features/tours/tourStore";
import { createContext, Suspense, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { CollisionWorld, DEFAULT_PLAYER, makePlayer, type PlayerConfig } from "../../features/exploration/collision";
import { isTyping, lockControl, playerLive, QUALITY, reducedMotion, touchInput, useExploration } from "../../features/exploration/explorationStore";
import { pickFocus, yawToRad, type WorldDef, type WorldInteractable } from "../../features/exploration/types";
import { SceneErrorBoundary } from "../lab/LabCanvas";
import { SceneLoader } from "../world/realism";

interface Ctx {
  def: WorldDef;
  setCollision: (g: THREE.BufferGeometry[]) => void;
  world: CollisionWorld | null;
  interactables: WorldInteractable[];
}
const ExploreContext = createContext<Ctx | null>(null);
/** The current world's collision and interactables (null outside an ExplorationCanvas). */
export const useExploreWorld = () => useContext(ExploreContext);

/** Scenes call this once their static geometry is ready. */
export function useCollision(geometries: THREE.BufferGeometry[] | null) {
  const ctx = useContext(ExploreContext)!;
  useEffect(() => {
    if (geometries) ctx.setCollision(geometries);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geometries]);
  return ctx.world;
}

const KEYS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

function PlayerController() {
  const { def, world, interactables } = useContext(ExploreContext)!;
  const { camera, gl } = useThree();
  const cfg = useMemo<PlayerConfig>(() => ({ ...DEFAULT_PLAYER, ...def.player }), [def]);
  const player = useRef(makePlayer(def.spawn.pos, cfg));
  const look = useRef({ yaw: yawToRad(def.spawn.yaw), pitch: 0 });
  const keys = useRef(new Set<string>());
  const drag = useRef<{ x: number; y: number; moved: number; id: number } | null>(null);
  const safe = useRef(new THREE.Vector3(...def.spawn.pos));
  const list = useRef(interactables);
  list.current = interactables;
  const avatar = useRef<THREE.Group>(null);
  const focusClock = useRef(0);
  const started = useRef(false);
  const thirdPerson = useExploration((s) => s.thirdPerson) && Boolean(def.thirdPerson);

  // Put the player down as soon as the floor exists.
  useEffect(() => {
    if (!world || started.current) return;
    started.current = true;
    player.current = makePlayer(def.spawn.pos, cfg);
  }, [world, def, cfg]);

  // Teleports (waypoints, reset, accessible place list). Returns the player to a checked, standing position.
  const teleport = useExploration((s) => s.teleport);
  useEffect(() => {
    if (!teleport) return;
    player.current = makePlayer(teleport.pos, cfg);
    look.current = { yaw: yawToRad(teleport.yaw), pitch: teleport.pitch };
  }, [teleport, cfg]);

  useEffect(() => {
    const el = gl.domElement;
    const st = useExploration.getState;
    let intentional = false;
    const interact = () => {
      const id = st().focusedId;
      const it = list.current.find((x) => x.id === id && !x.disabled);
      if (it) it.onInteract();
    };
    const request = () => {
      st().setMode("explore");
      if (st().mouseLock && matchMedia("(pointer: fine)").matches) {
        try {
          // A refused lock is fine: drag-to-look stays available.
          const p = el.requestPointerLock?.() as unknown as Promise<void> | undefined;
          p?.catch?.(() => undefined);
        } catch {
          /* drag-to-look */
        }
      }
      (document.activeElement as HTMLElement | null)?.blur?.();
    };
    const release = () => {
      intentional = true;
      if (document.pointerLockElement === el) document.exitPointerLock();
      else intentional = false;
    };
    Object.assign(lockControl, { request, release, interact });

    const turn = (dx: number, dy: number, k: number) => {
      const s = st().sensitivity * k;
      look.current.yaw -= dx * s;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - dy * s, -1.35, 1.35);
    };
    const onLock = () => {
      const locked = document.pointerLockElement === el;
      useExploration.setState({ locked });
      if (!locked && !intentional && st().mode === "explore") st().setMode("pause");
      if (!locked) {
        intentional = false;
        keys.current.clear();
      }
    };
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement === el) turn(e.movementX, e.movementY, 0.0022);
    };
    const onDown = (e: PointerEvent) => {
      if (st().mode !== "explore" || st().closeUp || document.pointerLockElement === el) return;
      drag.current = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
      (document.activeElement as HTMLElement | null)?.blur?.();
    };
    const onDrag = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      turn(e.clientX - d.x, e.clientY - d.y, 0.005);
      d.moved += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y);
      d.x = e.clientX;
      d.y = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      const d = drag.current;
      if (d && d.id === e.pointerId) {
        if (d.moved < 6 && e.button === 0 && !e.defaultPrevented) interact();
        drag.current = null;
      }
    };
    const onClick = () => {
      if (document.pointerLockElement === el && st().mode === "explore") interact();
    };
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = st();
      if (e.code === "Escape") {
        if (s.inspectingId) s.inspect(null);
        else if (s.closeUp) useExploration.setState({ closeUp: false });
        else if (s.panel === "mission") {
          s.openPanel("none");
          document.querySelector<HTMLElement>("[aria-controls=mission-panel]")?.focus();
        } else if (s.mode === "explore" && document.pointerLockElement !== el) s.setMode("pause");
        return;
      }
      if (s.mode !== "explore") return;
      if (KEYS[e.code] || e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Space") {
        // Arrow keys and space move the player unless a control that needs them has focus.
        if (e.target instanceof HTMLElement && e.target.closest("button, a, [role=radio], [role=tab], summary") && !KEYS[e.code]) return;
        keys.current.add(e.code);
        if (e.code !== "ShiftLeft" && e.code !== "ShiftRight") e.preventDefault();
      } else if (e.code === "KeyE" && !e.repeat) {
        if (s.inspectingId) s.inspect(null);
        else if (s.closeUp) useExploration.setState({ closeUp: false });
        else interact();
      } else if (e.code === "KeyR" && !e.repeat) {
        s.goTo(def.spawn.pos, def.spawn.yaw);
        s.say("Returned to the safe starting point.");
      } else if (e.code === "KeyV" && !e.repeat && def.thirdPerson) s.setPref({ thirdPerson: !s.thirdPerson });
      else if (e.code === "KeyQ") look.current.yaw += 0.12;
      else if (e.code === "KeyT" && !e.repeat) {
        e.preventDefault();
        release();
        document.getElementById("chirag-answer")?.focus();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onBlur = () => keys.current.clear();
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("click", onClick);
    window.addEventListener("pointermove", onDrag);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerlockchange", onLock);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("pointerlockchange", onLock);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      if (document.pointerLockElement === el) document.exitPointerLock();
      useExploration.setState({ locked: false });
    };
  }, [gl, def]);

  const tmp = useMemo(() => ({ fwd: new THREE.Vector3(), eye: new THREE.Vector3(), target: new THREE.Vector3(), cam: new THREE.Vector3(), euler: new THREE.Euler(0, 0, 0, "YXZ"), vel: new THREE.Vector2(), eyeY: NaN, walk: 0 }), []);

  useFrame((_, rawDt) => {
    if (!world) return;
    const dt = Math.min(rawDt, 0.1);
    const s = useExploration.getState();
    const p = player.current;
    const active = s.mode === "explore" && !s.inspectingId && !s.closeUp;

    let mx = touchInput.x;
    let mz = touchInput.y;
    for (const k of keys.current) {
      const v = KEYS[k];
      if (v) {
        mx += v[0];
        mz += v[1];
      }
    }
    if (!active) mx = mz = 0;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const fast = keys.current.has("ShiftLeft") || keys.current.has("ShiftRight");
    const speed = (fast ? cfg.runSpeed : cfg.walkSpeed) * s.speed * (p.bodyHeight < cfg.height - 0.35 ? 0.75 : 1);
    if (touchInput.lookX || touchInput.lookY) {
      look.current.yaw -= touchInput.lookX * 0.006 * s.sensitivity;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - touchInput.lookY * 0.006 * s.sensitivity, -1.35, 1.35);
      touchInput.lookX = touchInput.lookY = 0;
    }
    const yaw = look.current.yaw;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wx = (mx * cos - mz * sin) * speed;
    const wz = (-mx * sin - mz * cos) * speed;
    // short acceleration so starts and stops feel smooth, independent of frame rate
    const k = 1 - Math.exp(-dt * 14);
    tmp.vel.x += (wx - tmp.vel.x) * k;
    tmp.vel.y += (wz - tmp.vel.y) * k;
    if (Math.abs(tmp.vel.x) + Math.abs(tmp.vel.y) < 0.01) tmp.vel.set(0, 0);
    world.step(p, { x: tmp.vel.x, z: tmp.vel.y }, dt, cfg, keys.current.has("Space") && active);

    if (p.pos.y < world.killY || !Number.isFinite(p.pos.y)) {
      p.pos.copy(safe.current);
      p.pos.y += 0.3;
      p.vy = 0;
      s.say("You were returned to solid ground.");
    } else if (p.grounded && Math.hypot(p.pos.x - safe.current.x, p.pos.z - safe.current.z) > 2) safe.current.copy(p.pos);

    const eyeTarget = p.pos.y + p.bodyHeight - 0.1;
    if (!Number.isFinite(tmp.eyeY) || Math.abs(eyeTarget - tmp.eyeY) > 2.5) tmp.eyeY = eyeTarget;
    tmp.eyeY += (eyeTarget - tmp.eyeY) * (1 - Math.exp(-dt * 16));
    tmp.eye.set(p.pos.x, tmp.eyeY, p.pos.z);
    tmp.euler.set(look.current.pitch, yaw, 0);
    tmp.fwd.set(0, 0, -1).applyEuler(tmp.euler);
    if (!s.closeUp) camera.rotation.copy(tmp.euler);
    if (s.closeUp) {
      /* the close-up activity drives the camera */
    } else if (thirdPerson) {
      // collision-aware follow camera
      const back = tmp.cam.copy(tmp.fwd).multiplyScalar(-1);
      back.y = Math.max(back.y, -0.25);
      const want = cfg.height * 2.1;
      const hit = world.cast(tmp.eye, back.normalize(), want + 0.3);
      camera.position.copy(tmp.eye).addScaledVector(back, Math.max(0.4, hit ? hit.distance - 0.3 : want));
    } else camera.position.copy(tmp.eye);
    if (avatar.current) {
      avatar.current.visible = thirdPerson;
      avatar.current.position.copy(p.pos);
      avatar.current.rotation.y = yaw;
      const sp = tmp.vel.length();
      tmp.walk += sp * dt * (2.6 / cfg.walkSpeed) * 2.6;
      const swing = reducedMotion() ? 0 : Math.sin(tmp.walk) * Math.min(1, sp / cfg.walkSpeed) * 0.5;
      avatar.current.scale.setScalar(cfg.height / 1.7);
      for (const [n, a] of [["legL", swing], ["legR", -swing], ["armL", -swing * 0.8], ["armR", swing * 0.8]] as const) {
        const o = avatar.current.getObjectByName(n);
        if (o) o.rotation.x = a;
      }
    }
    playerLive.x = p.pos.x;
    playerLive.y = p.pos.y;
    playerLive.z = p.pos.z;
    playerLive.yaw = yaw;
    playerLive.speed = tmp.vel.length();

    // focus test ten times a second is plenty
    focusClock.current += dt;
    if (focusClock.current > 0.1) {
      focusClock.current = 0;
      const f = active
        ? pickFocus(list.current, tmp.eye, tmp.fwd, (it) => it.through || world.clearLine(tmp.eye, tmp.target.set(...it.pos), 0.9))
        : null;
      const id = f?.id ?? null;
      if (id !== s.focusedId && !s.inspectingId) useExploration.setState({ focusedId: id });
    }
  });

  return (
    <group ref={avatar} visible={false}>
      <StudentAvatar />
    </group>
  );
}

/** Simple student figure for the optional third-person view. */
function StudentAvatar() {
  const skin = "#8d5b3c";
  const limb = (name: string, x: number, y: number, len: number, r: number, color: string) => (
    <group name={name} position={[x, y, 0]}>
      <mesh position={[0, -len / 2, 0]} castShadow>
        <capsuleGeometry args={[r, len - r * 2, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
    </group>
  );
  return (
    <>
      {limb("legL", -0.1, 0.82, 0.8, 0.075, "#24324d")}
      {limb("legR", 0.1, 0.82, 0.8, 0.075, "#24324d")}
      {limb("armL", -0.25, 1.32, 0.56, 0.05, "#e8edf5")}
      {limb("armR", 0.25, 1.32, 0.56, 0.05, "#e8edf5")}
      <mesh position={[0, 1.08, 0]} scale={[1, 1, 0.62]} castShadow>
        <capsuleGeometry args={[0.2, 0.34, 8, 16]} />
        <meshStandardMaterial color="#e8edf5" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.12, 0.17]} castShadow>
        <boxGeometry args={[0.3, 0.38, 0.14]} />
        <meshStandardMaterial color="#2f6fb3" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[0.125, 24, 18]} />
        <meshStandardMaterial color={skin} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.6, 0.02]} scale={[1.06, 0.85, 1.06]}>
        <sphereGeometry args={[0.125, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#1d1512" roughness={0.9} />
      </mesh>
    </>
  );
}

/** A soft ring around the focused object only: no permanent labels anywhere in the world. */
function FocusMarker() {
  const { interactables } = useContext(ExploreContext)!;
  const focusedId = useExploration((s) => s.focusedId);
  const it = interactables.find((x) => x.id === focusedId);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera, clock }) => {
    if (!ref.current) return;
    ref.current.quaternion.copy(camera.quaternion);
    const d = camera.position.distanceTo(ref.current.position);
    const pulse = reducedMotion() ? 1 : 1 + Math.sin(clock.elapsedTime * 5) * 0.08;
    ref.current.scale.setScalar(d * 0.02 * pulse);
  });
  if (!it) return null;
  return (
    <mesh ref={ref} position={it.pos} renderOrder={20}>
      <ringGeometry args={[0.72, 1, 40]} />
      <meshBasicMaterial color="#ffd27a" transparent opacity={0.95} depthTest={false} toneMapped={false} />
    </mesh>
  );
}

/** Faint light column over the next objective, so guidance does not need labels in the sky. */
function ObjectiveBeacon({ at, height }: { at: [number, number, number] | null; height: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "rgba(255,214,130,0)");
    g.addColorStop(1, "rgba(255,214,130,0.85)");
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame(({ camera }) => {
    if (!ref.current || !at) return;
    const d = Math.hypot(camera.position.x - at[0], camera.position.z - at[2]);
    const m = ref.current.material as THREE.MeshBasicMaterial;
    m.opacity = THREE.MathUtils.clamp((d - height * 0.7) / (height * 1.5), 0, 0.5);
    const w = Math.max(1, d * 0.02);
    ref.current.scale.set(w, 1, w);
  });
  if (!at) return null;
  return (
    <mesh ref={ref} position={[at[0], at[1] + height / 2, at[2]]} renderOrder={10}>
      <cylinderGeometry args={[0.16, 0.16, height, 14, 1, true]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  );
}

export interface ExplorationCanvasProps {
  def: WorldDef;
  interactables: WorldInteractable[];
  children: ReactNode;
  fallback: ReactNode;
  background?: string;
  fog?: [string, number, number];
  far?: number;
  near?: number;
  fov?: number;
  objective?: [number, number, number] | null;
  beaconHeight?: number;
  exposure?: number;
}

export function ExplorationCanvas({ def, interactables, children, fallback, background = "#cfd8df", fog, far = 1200, near = 0.06, fov = 68, objective = null, beaconHeight = 14, exposure = 1.15 }: ExplorationCanvasProps) {
  const quality = useExploration((s) => s.quality);
  const enterWorld = useExploration((s) => s.enterWorld);
  const tourTarget = useTour((s) => s.target);
  const [geoms, setGeoms] = useState<THREE.BufferGeometry[] | null>(null);
  const [lost, setLost] = useState(false);
  const world = useMemo(() => (geoms && geoms.length ? new CollisionWorld(geoms) : null), [geoms]);
  const q = QUALITY[quality];
  useEffect(() => () => useExploration.setState({ waypoints: [] }), []);
  useEffect(() => {
    enterWorld(def.id);
    useExploration.setState({ waypoints: def.waypoints });
    playerLive.x = def.spawn.pos[0];
    playerLive.z = def.spawn.pos[2];
    return () => {
      // after leaving, a command must not be answered as if the learner were still here
      if (useExploration.getState().worldId === def.id) useExploration.setState({ worldId: null });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id]);
  const ctx = useMemo<Ctx>(() => ({ def, setCollision: setGeoms, world, interactables }), [def, world, interactables]);
  if (lost)
    return (
      <>
        {fallback}
        <button className="btn-world absolute left-1/2 top-16 z-30 -translate-x-1/2" onClick={() => setLost(false)}>
          Try the 3D view again
        </button>
      </>
    );
  return (
    <SceneErrorBoundary key={def.id} fallback={fallback}>
      <div className="absolute inset-0 touch-none select-none" data-testid="exploration-canvas">
        <Canvas
          key={`${def.id}-${quality}`}
          shadows={q.shadows ? "soft" : false}
          dpr={q.dpr}
          camera={{ fov, near, far, position: def.spawn.pos }}
          gl={{ antialias: quality !== "low", toneMapping: THREE.ACESFilmicToneMapping, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.toneMappingExposure = exposure;
            gl.domElement.setAttribute("aria-label", `${def.title}: 3D world`);
            gl.domElement.addEventListener("webglcontextlost", () => {
              // The graphics driver gave up: try again one quality level lower before falling back to the list view.
              if (useExploration.getState().worldId !== def.id || !gl.domElement.isConnected) return;
              const lower = quality === "high" ? "medium" : quality === "medium" ? "low" : null;
              if (!lower) return setLost(true);
              useExploration.getState().setPref({ quality: lower });
              useExploration.getState().say("The graphics card reset. Continuing at lower quality (change it in the pause menu).");
            });
            if (import.meta.env.DEV) Object.assign(window, { __gl: gl, __E: { useExploration, playerLive, lockControl } });
          }}
        >
          <color attach="background" args={[background]} />
          {fog && <fog attach="fog" args={fog} />}
          <ExploreContext.Provider value={ctx}>
            <Suspense fallback={<SceneLoader label={`Loading ${def.title}`} />}>
              {children}
              {world && <PlayerController />}
              <FocusMarker />
              <ObjectiveBeacon at={tourTarget?.pos ?? objective} height={beaconHeight} />
              <ChiragFlyer tight={def.id === "pyramid-interior"} />
            </Suspense>
          </ExploreContext.Provider>
        </Canvas>
        <TourRunner def={def} />
      </div>
    </SceneErrorBoundary>
  );
}

/** Sun whose shadow box follows the player, so large worlds keep crisp shadows cheaply. */
export function FollowSun({ dir, intensity = 3, color = "#fff1d6", range = 45 }: { dir: [number, number, number]; intensity?: number; color?: string; range?: number }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const q = QUALITY[useExploration((s) => s.quality)];
  const n = useMemo(() => new THREE.Vector3(...dir).normalize(), [dir]);
  useFrame(() => {
    if (!light.current) return;
    const step = (range * 2) / q.shadowMap;
    const x = Math.round(playerLive.x / step) * step;
    const z = Math.round(playerLive.z / step) * step;
    target.position.set(x, playerLive.y, z);
    light.current.position.set(x, playerLive.y, z).addScaledVector(n, range * 4);
    target.updateMatrixWorld();
  });
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        intensity={intensity}
        color={color}
        castShadow={q.shadows}
        shadow-mapSize={[q.shadowMap, q.shadowMap]}
        shadow-camera-left={-range}
        shadow-camera-right={range}
        shadow-camera-top={range}
        shadow-camera-bottom={-range}
        shadow-camera-near={range * 0.5}
        shadow-camera-far={range * 8}
        shadow-bias={-0.0004}
        shadow-normalBias={range / 600}
      />
    </>
  );
}
