/** Panels shared by every walkable world: mission rail, Chirag companion, inspection content, artefact viewer. */
import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { useVoice } from "../../features/voice/voiceSession";
import type { ExplorerMission } from "../../features/exploration/useExplorerMission";
import { FactCards, SourcesPanel, VisitChecklist } from "../learning/LessonKit";
import { ChiragPanel } from "../world/CompanionKit";
import { MissionOutcome } from "../world/MissionOutcome";

export function MissionRail({ m, children }: { m: ExplorerMission; children?: ReactNode }) {
  return (
    <>
      {m.error && (
        <p role="alert" className="text-sm text-amber-200">
          {m.error} <button className="underline" onClick={m.retry}>Retry</button>
        </p>
      )}
      {m.lm ? (
        <>
          <p className="text-sm">{m.lm.objective}</p>
          <div className="card-paper">
            <VisitChecklist items={m.items} visited={m.visited} />
          </div>
        </>
      ) : (
        !m.error && <p className="animate-pulse text-sm text-ink-400">Loading the mission...</p>
      )}
      {children}
      {m.lesson && <SourcesPanel lesson={m.lesson} />}
    </>
  );
}

export function Companion({ m, intro }: { m: ExplorerMission; intro: string }) {
  return (
    <ChiragPanel
      intro={m.guide.explored ? "You have seen the key evidence. Now explain it to me in the voice dock below." : intro}
      feedback={m.guide.feedback}
      extra={<MissionOutcome explored={m.guide.explored} feedback={m.guide.feedback} completed={m.guide.completed} onFinishAnyway={() => void m.guide.finishAnyway()} onNext={m.next} onKeepExploring={m.guide.reset} />}
    />
  );
}

/** Standard inspection panel: activity first, then Chirag's question about this object, then labelled evidence. */
export function InspectContent({ m, facts, children }: { m: ExplorerMission; facts: string[]; children?: ReactNode }) {
  const focus = useVoice((s) => s.answerFollowUp);
  return (
    <>
      {children}
      {m.prompt && (
        <div className="rounded-xl border border-world2/40 bg-world2/10 p-3 text-sm">
          <p>
            <span className="font-semibold text-world2">Chirag asks: </span>
            {m.prompt.question}
          </p>
          <button className="btn-shell mt-2 px-2 py-1 text-xs" onClick={() => focus(m.prompt!.question)}>
            <MessageCircle size={13} aria-hidden /> Answer by voice or typing
          </button>
          {m.guide.feedback && (
            <p className="mt-2 text-xs text-warm/90" aria-live="polite">
              Latest feedback: {m.guide.feedback.message}
            </p>
          )}
        </div>
      )}
      {m.lesson && <FactCards lesson={m.lesson} ids={facts} />}
    </>
  );
}

/** Hold an object in your hands: rotate and zoom it. */
export function ArtefactViewer({ children, note, distance = 2.6 }: { children: ReactNode; note: string; distance?: number }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-white/10">
      <div className="h-52 bg-gradient-to-b from-ink-800 to-ink-950" role="img" aria-label={`Rotatable view. ${note}`}>
        <Canvas camera={{ position: [0, distance * 0.4, distance], fov: 38 }} dpr={[1, 1.5]}>
          <hemisphereLight args={["#fff6e6", "#4a4038", 1.3]} />
          <directionalLight position={[2, 3, 2]} intensity={2.4} />
          <directionalLight position={[-3, 1, -2]} intensity={0.6} color="#bcd4ff" />
          {children}
          <OrbitControls enablePan={false} minDistance={distance * 0.5} maxDistance={distance * 1.8} />
        </Canvas>
      </div>
      <figcaption className="bg-ink-950 px-2 py-1 text-[11px] text-ink-400">Drag to turn, scroll to zoom. {note}</figcaption>
    </figure>
  );
}
