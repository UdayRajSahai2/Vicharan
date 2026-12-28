/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Comma-separated origins allowed to control Vicharan when embedded. */
  readonly VITE_ALLOWED_PARENTS?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
