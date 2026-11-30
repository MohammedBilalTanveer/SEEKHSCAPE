/** Shared, public voice configuration (from /api/config/public), with safe offline defaults. */
import { create } from "zustand";
import { api } from "../../api/client";
import { natural, unlockOnFirstGesture } from "./naturalVoice";
import type { PublicConfig } from "../../api/types";

export const DEFAULT_SHORTCUT_LABEL = "your configured Wispr Flow shortcut";

interface VoiceConfigState {
  config: PublicConfig | null;
  status: "idle" | "loading" | "ready" | "error";
  ensure: () => void;
}

export const useVoiceConfig = create<VoiceConfigState>((set, get) => ({
  config: null,
  status: "idle",
  ensure: () => {
    if (get().status !== "idle") return;
    set({ status: "loading" });
    api
      .publicConfig()
      .then((config) => set({ config, status: "ready" }))
      .catch(() => set({ status: "error" }));
  },
}));

useVoiceConfig.subscribe((s) => {
  const now = s.config?.voice?.natural_voice ?? false;
  if (now && !natural.available) unlockOnFirstGesture();
  natural.available = now;
});

export function voiceSettings(config: PublicConfig | null) {
  const v = config?.voice;
  return {
    desktopHelp: v?.desktop_instructions_enabled ?? true,
    shortcut: v?.desktop_shortcut_label || DEFAULT_SHORTCUT_LABEL,
    apiAvailable: v?.direct_api_available ?? false,
  };
}
