/** True while the home page's own Chirag panel is on screen, so the shared dock does not show a second one. */
import { create } from "zustand";

export const useHomePanel = create<{ present: boolean; setPresent: (p: boolean) => void }>((set) => ({
  present: false,
  setPresent: (present) => set({ present }),
}));
