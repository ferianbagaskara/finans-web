/// <reference types="vite/client" />

declare const __FINERRA_BUILD_ID__: string;

interface Window {
  __FINERRA_BOOTED__?: boolean;
}
