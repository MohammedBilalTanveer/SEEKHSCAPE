/** Set by the home page while its own welcome panel (which uses useVoiceControls) is on screen: the dock then stays out of the way. */
import { create } from "zustand";

export const useHomePanel = create<{ present: boolean; setPresent: (present: boolean) => void }>((set) => ({
  present: false,
  setPresent: (present) => set({ present }),
}));
