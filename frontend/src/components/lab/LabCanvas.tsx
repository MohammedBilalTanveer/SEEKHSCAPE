import { Canvas } from "@react-three/fiber";
import { Component, Suspense, useMemo, useState, type ReactNode } from "react";
import * as THREE from "three";
import { missionGuidance } from "../../features/missions/guidance";
import { WIRE_COLORS } from "../../features/circuit/layout";
import { useExperimentStore } from "../../store/experimentStore";
import { Battery } from "./electricity/Battery";
import { Bulb } from "./electricity/Bulb";
import { Switch } from "./electricity/Switch";
import { Wire } from "./electricity/Wire";
import { LabAssistant } from "./LabAssistant";
import { LabCamera } from "./LabCamera";
import { LabEnvironment } from "./LabEnvironment";
import { LabLighting } from "./LabLighting";

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Scene() {
  const wires = useExperimentStore((s) => s.wires);
  const mission = useExperimentStore((s) => s.missions.find((m) => m.id === s.missionId));
  const circuit = useExperimentStore((s) => s.circuit);
  const pending = useExperimentStore((s) => s.pendingTerminal);
  const solved = useExperimentStore((s) => s.experimentSolved);
  const mood = mission ? missionGuidance(mission, circuit, pending, solved).companionMood : "idle";

  return (
    <>
      <LabLighting />
      <LabEnvironment />
      <Battery />
      <Switch />
      <Bulb />
      {wires.map((w, i) => (
        <Wire key={w.id} wire={w} color={WIRE_COLORS[i % WIRE_COLORS.length]} />
      ))}
      <LabAssistant mood={mood} />
      <LabCamera />
    </>
  );
}

export function LabCanvas({ fallback }: { fallback: ReactNode }) {
  const supported = useMemo(hasWebGL, []);
  const [ready, setReady] = useState(false);
  const selectWire = useExperimentStore((s) => s.selectWire);

  if (!supported) return <>{fallback}</>;

  return (
    <SceneErrorBoundary fallback={fallback}>
      <div className="absolute inset-0" aria-label="3D electricity laboratory" role="img">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ fov: 42, near: 0.05, far: 40, position: [0, 1.58, 1.38] }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: "high-performance" }}
          onCreated={() => setReady(true)}
          onPointerMissed={() => selectWire(null)}
        >
          <color attach="background" args={["#e8edf2"]} />
          <fog attach="fog" args={["#e8edf2", 6, 14]} />
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </Canvas>
        {!ready && (
          <div className="absolute inset-0 grid place-items-center bg-slate-100 text-slate-600">
            <p className="animate-pulse text-sm font-medium">Preparing the electricity lab...</p>
          </div>
        )}
      </div>
    </SceneErrorBoundary>
  );
}
