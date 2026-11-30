import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import * as THREE from "three";
import { WIRE_COLORS } from "../../features/circuit/layout";
import { getWorkshopMission } from "../../features/workshop/missions";
import { useWorkshopStore } from "../../features/workshop/workshopStore";
import { LabAssistant } from "../lab/LabAssistant";
import { LabCamera } from "../lab/LabCamera";
import { LabEnvironment } from "../lab/LabEnvironment";
import { LabLighting } from "../lab/LabLighting";
import { BENCH_TOP } from "../../features/circuit/layout";
import { CurveWire, TerminalPost } from "./primitives";
import { PartModel, terminalCap, terminalLabel, terminalWorld } from "./WorkshopParts";

function Bench() {
  const s = useWorkshopStore();
  const mission = getWorkshopMission(s.missionId)!;
  const partById = new Map(s.parts.map((p) => [p.id, p]));
  const pos = (t: string) => {
    const [id, end] = t.split(".") as [string, "a" | "b"];
    const p = partById.get(id)!;
    return terminalWorld(mission.slots[id], p.kind, end);
  };
  const connected = new Set(s.wires.flatMap((w) => [w.from, w.to]));
  // Distance from battery + along wires and along each part in its actual current direction.
  const dist = new Map<string, number>([["bat.a", 0]]);
  const queue = ["bat.a"];
  while (queue.length) {
    const t = queue.shift()!;
    const next: string[] = [];
    for (const w of s.wires) {
      if (w.from === t) next.push(w.to);
      if (w.to === t) next.push(w.from);
    }
    const [id, end] = t.split(".");
    const cur = s.result.parts[id]?.current ?? 0;
    const kind = partById.get(id)?.kind;
    if (kind !== "battery" && Math.abs(cur) > 0.002) {
      const forwardFromA = cur > 0 !== Boolean(kind === "led" && partById.get(id)?.reversed);
      if (end === "a" && forwardFromA) next.push(`${id}.b`);
      if (end === "b" && !forwardFromA) next.push(`${id}.a`);
    }
    for (const n of next)
      if (!dist.has(n)) {
        dist.set(n, dist.get(t)! + 1);
        queue.push(n);
      }
  }
  const mood = s.result.shortCircuit || s.result.blownFuses.length ? "concerned" : s.verdict.success ? "happy" : s.pending ? "thinking" : "idle";

  return (
    <>
      {s.parts.map((p) => {
        const [x, z] = mission.slots[p.id];
        return (
          <group key={p.id}>
            <group position={[x, BENCH_TOP, z]}>
              <PartModel part={p} result={s.result.parts[p.id]} onToggleSwitch={() => s.updatePart(p.id, { closed: !p.closed })} />
            </group>
            {(["a", "b"] as const).map((end) => {
              const t = `${p.id}.${end}`;
              return (
                <TerminalPost
                  key={t}
                  position={pos(t)}
                  label={terminalLabel(p, end)}
                  cap={terminalCap(p, end)}
                  pending={s.pending === t}
                  target={s.pending !== null && s.pending !== t}
                  connected={connected.has(t)}
                  onClick={() => s.clickTerminal(t)}
                />
              );
            })}
          </group>
        );
      })}
      {s.wires.map((w, i) => {
        // Charges move in the conventional direction (from battery + around to -), only where current flows.
        const ra = s.result.parts[w.from.split(".")[0]];
        const da = dist.get(w.from);
        const db = dist.get(w.to);
        const flowing = s.result.batteryCurrent > 0.002 && ra && Math.abs(ra.current) > 0.002 && da !== undefined && db !== undefined;
        const dir = flowing ? (da! <= db! ? 1 : -1) : 0;
        return (
          <CurveWire
            key={w.id}
            from={pos(w.from)}
            to={pos(w.to)}
            color={WIRE_COLORS[i % WIRE_COLORS.length]}
            selected={s.selectedWireId === w.id}
            flow={dir * Math.min(2, Math.abs(ra?.current ?? 0) * 2)}
            onSelect={() => s.selectWire(s.selectedWireId === w.id ? null : w.id)}
          />
        );
      })}
      <LabAssistant mood={mood} />
    </>
  );
}

export function WorkshopScene() {
  const resetToken = useWorkshopStore((s) => s.resetToken);
  const selectWire = useWorkshopStore((s) => s.selectWire);
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ fov: 42, near: 0.05, far: 40, position: [0, 1.58, 1.38] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={() => selectWire(null)}
      role="img"
      aria-label="3D circuit workshop bench. Every action is also in the mission panel."
    >
      <color attach="background" args={["#e8edf2"]} />
      <fog attach="fog" args={["#e8edf2", 6, 14]} />
      <Suspense fallback={null}>
        <LabLighting />
        <LabEnvironment />
        <Bench />
        <LabCamera resetToken={resetToken} />
      </Suspense>
    </Canvas>
  );
}
