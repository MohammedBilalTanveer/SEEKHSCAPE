/** Starts a quiz about one topic. Renders nothing for topics that are not open yet. */
import { ListChecks } from "lucide-react";
import { topicById } from "../../features/conversation/catalog";
import { useQuiz } from "../../features/quiz/quizStore";
import type { QuizMode } from "../../features/quiz/types";

export function QuizButton({ topicId, mode = "QUICK_CHECK", label = "Quiz me", className = "btn-shell" }: { topicId: string; mode?: QuizMode; label?: string; className?: string }) {
  const loading = useQuiz((s) => s.phase === "loading" && s.topicId === topicId);
  const topic = topicById(topicId);
  if (topic?.status !== "available") return null;
  return (
    <button type="button" className={className} aria-disabled={loading} onClick={() => !loading && useQuiz.getState().start(topicId, mode, true)}>
      <ListChecks size={16} aria-hidden /> {label}
      <span className="sr-only">: {topic.title}</span>
    </button>
  );
}
