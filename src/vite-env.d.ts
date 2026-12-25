/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NEXT_PUBLIC_ACCESS_CONTROL_URL?: string;
  readonly VITE_ACCESS_CONTROL_URL?: string;
  readonly ACCESS_CONTROL_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
