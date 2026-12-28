import { defineConfig, type Plugin } from "vite";

/**
 * Everything the built site loads comes from its own origin, and the page says so. GitHub Pages can't send
 * headers, hence a <meta>; frame-ancestors doesn't work there (docs/SAFETY_REVIEW.md). Build only: the dev
 * server needs inline scripts and a WebSocket. https://vite.dev/guide/api-plugin#transformindexhtml
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const contentSecurityPolicy: Plugin = {
  name: "vicharan-csp",
  apply: "build",
  transformIndexHtml: () => [
    { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" },
  ],
};

// Port 5180 so it can run next to Kaksha's web app (5173).
export default defineConfig({
  plugins: [contentSecurityPolicy],
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
});
