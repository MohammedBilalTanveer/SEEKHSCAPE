import { Keyboard } from "lucide-react";

/**
 * Instructions for the installed Wispr Flow desktop app. Purely instructional:
 * the page does not detect, launch or listen for the app or its global shortcut.
 */
export function DesktopWisprHelp({ shortcutLabel, onFocusField }: { shortcutLabel: string; onFocusField: () => void }) {
  return (
    <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <summary className="cursor-pointer font-semibold text-slate-800">Voice input: use Wispr Flow on this computer</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Click the explanation box below.</li>
        <li>Hold your configured Wispr Flow shortcut while speaking.</li>
        <li>Release it and wait for your words to appear.</li>
        <li>Review the transcript, then submit it.</li>
      </ol>
      <p className="mt-2">
        Current shortcut on this demo device: <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs">{shortcutLabel}</kbd>
      </p>
      <p className="mt-1 text-slate-600">No Wispr app? No problem: type your explanation below.</p>
      <button type="button" className="btn-ghost mt-2" onClick={onFocusField}>
        <Keyboard size={14} aria-hidden /> Focus explanation field
      </button>
    </details>
  );
}
