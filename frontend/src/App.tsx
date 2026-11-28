import { lazy, Suspense, useEffect } from "react";
import { CompanionPanel } from "./components/feedback/CompanionPanel";
import { TopBar } from "./components/layout/TopBar";
import { CircuitDiagram } from "./components/mission/CircuitDiagram";
import { MissionPanel } from "./components/mission/MissionPanel";
import { LandingScreen, MissionBriefing, MissionComplete } from "./components/mission/Screens";
import { useExperimentStore } from "./store/experimentStore";
import { pageTitle } from "./config/brand";

// The 3D lab (three.js + R3F) is lazy-loaded so the shell and API calls start immediately.
const LabCanvas = lazy(() => import("./components/lab/LabCanvas").then((m) => ({ default: m.LabCanvas })));

function NoWebGLFallback() {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-auto bg-slate-100 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white p-4 shadow">
        <p className="mb-2 text-sm font-semibold text-slate-800">3D view unavailable on this device (WebGL is off or unsupported).</p>
        <p className="mb-3 text-sm text-slate-600">You can still do every mission with this interactive circuit diagram: click two terminals to connect them, click the switch to toggle it.</p>
        <CircuitDiagram large />
      </div>
    </div>
  );
}

export default function App() {
  const phase = useExperimentStore((s) => s.phase);
  const loadInitial = useExperimentStore((s) => s.loadInitial);

  useEffect(() => {
    void loadInitial();
    document.title = pageTitle("Electricity Lab");
  }, [loadInitial]);

  const inLab = phase !== "landing";

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="relative flex-1 overflow-y-auto lg:overflow-hidden">
        <div className="relative h-[52vh] w-full lg:absolute lg:inset-0 lg:h-auto">
          <Suspense fallback={<div className="absolute inset-0 grid place-items-center bg-slate-100 text-sm text-slate-500">Loading 3D lab...</div>}>
            <LabCanvas fallback={<NoWebGLFallback />} />
          </Suspense>
        </div>
        {inLab && (
          <div className="pointer-events-none relative z-10 flex flex-col gap-3 p-3 lg:absolute lg:inset-0 lg:flex-row lg:items-start lg:justify-between">
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[340px] lg:overflow-y-auto">
              <MissionPanel />
            </div>
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[380px] lg:overflow-y-auto">
              <CompanionPanel />
            </div>
          </div>
        )}
        {phase === "landing" && <LandingScreen />}
        {phase === "briefing" && <MissionBriefing />}
        {phase === "complete" && <MissionComplete />}
      </main>
    </div>
  );
}
