/**
 * Lets the hero button and the example prompts reach the one welcome panel on the page. Only the panel uses the voice
 * system; it registers these functions while it is mounted and they run inside the click that called them.
 */
export const welcome: { startTalking: (opener?: HTMLElement) => void; ask: (text: string, opener?: HTMLElement) => void } = {
  startTalking: () => undefined,
  ask: () => undefined,
};
