/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public backend origin for split hosting (e.g. Vercel -> Render). Empty = same-origin "/api". Never a secret. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
