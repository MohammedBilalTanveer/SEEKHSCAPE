/** Mount once next to the voice dock. Registers the quiz with the conversation and shows the card while a quiz is open. */
import { useEffect } from "react";
import { registry } from "../../features/conversation/worldActions";
import { quizHandlers, useQuiz } from "../../features/quiz/quizStore";
import { QuizPanel } from "./QuizPanel";

export default function QuizHost() {
  const open = useQuiz((s) => s.phase !== "closed");
  useEffect(() => {
    registry.quiz = quizHandlers;
    return () => {
      if (registry.quiz === quizHandlers) registry.quiz = null;
      useQuiz.getState().close();
    };
  }, []);
  return open ? <QuizPanel /> : null;
}
