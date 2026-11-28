/** Single source of truth for visible brand text. A future rebrand only edits this file. */
export const BRAND = {
  name: "SEEKHSCAPE",
  tagline: "Speak. Explore. Understand.",
  labTagline: "Speak. Experiment. Discover.",
  description: "A voice-first, immersive 3D learning world for Indian students.",
  companion: "Chirag",
  companionRole: "your learning companion",
} as const;

export const pageTitle = (section?: string) => (section ? `${BRAND.name} - ${section}` : `${BRAND.name} - ${BRAND.tagline}`);
