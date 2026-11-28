import { useExperimentStore } from "../../store/experimentStore";
import { VoicePanel } from "./VoicePanel";

/** Electricity Lab explanation box: the shared voice panel wired to the experiment store. */
export function ExplanationInput({ prompt, focusToken }: { prompt?: string | null; focusToken?: number }) {
  const { explanation, setExplanation, voiceState, setVoiceState, submitExplanation, tutorStatus } = useExperimentStore();
  return (
    <VoicePanel
      value={explanation}
      onChange={setExplanation}
      onSubmit={(text) => void submitExplanation(text)}
      busy={tutorStatus === "loading"}
      prompt={prompt}
      focusToken={focusToken}
      voiceState={voiceState}
      setVoiceState={setVoiceState}
      placeholder="Why does the bulb glow (or not)? What does the switch do?"
    />
  );
}
