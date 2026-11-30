import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WakeUpCard } from "./components/platform/WakeUpCard";
import QuizHost from "./components/quiz/QuizHost";
import { ConversationBridge } from "./components/voice/ConversationBridge";
import { SharedVoiceDock } from "./components/voice/SharedVoiceDock";
import PlatformHome from "./pages/PlatformHome";
import SubjectHub from "./pages/SubjectHub";

// Every learning world is its own lazily loaded chunk: entering one never downloads the others.
const ElectricityLab = lazy(() => import("./App"));
const CircuitWorkshop = lazy(() => import("./pages/CircuitWorkshopPage"));
const IndiaHistory = lazy(() => import("./pages/IndiaHistoryPage"));
const AncientEgypt = lazy(() => import("./pages/AncientEgyptPage"));
const GeographyExplorer = lazy(() => import("./pages/GeographyPage"));

function Loading() {
  return <div className="grid h-full place-items-center bg-slate-100 text-sm text-slate-600">Loading learning world...</div>;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<PlatformHome />} />
          <Route path="/science" element={<SubjectHub subjectId="science" />} />
          <Route path="/science/electricity" element={<ElectricityLab />} />
          <Route path="/science/circuit-workshop" element={<CircuitWorkshop />} />
          <Route path="/history" element={<SubjectHub subjectId="history" />} />
          <Route path="/history/india" element={<IndiaHistory />} />
          <Route path="/history/ancient-egypt" element={<AncientEgypt />} />
          <Route path="/geography" element={<SubjectHub subjectId="geography" />} />
          <Route path="/geography/explorer" element={<GeographyExplorer />} />
          <Route path="/geography/india" element={<Navigate to="/geography/explorer?set=india" replace />} />
          <Route path="/geography/world" element={<Navigate to="/geography/explorer?set=world" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {/* One voice dock and one conversation for the whole product (a "Talk to Chirag" button outside worlds). */}
      <SharedVoiceDock />
      <ConversationBridge />
      <QuizHost />
      <WakeUpCard />
    </BrowserRouter>
  );
}
