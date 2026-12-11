import type { NextConfig } from 'next';

const API = process.env.API_URL ?? 'http://127.0.0.1:3000';

const config: NextConfig = {
  // The browser only talks to Next, so the session cookie stays same-origin.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API}/api/:path*` },
      // PDFCraft's static export is one folder per page (pt/merge-pdf/index.html). These
      // rewrites run after public files, so only a page path (never a real file) lands here.
      { source: '/tools/pdfcraft-tool/:path*', destination: '/tools/pdfcraft-tool/:path*/index.html' },
    ];
  },
  // The office tools under public/tools/ (scripts/fetch-tools.mjs): their HOSTING.md asks
  // for the wasm type; the hashed files never change, index.html is revalidated.
  async headers() {
    return [
      { source: '/tools/:path*.wasm', headers: [{ key: 'Content-Type', value: 'application/wasm' }, { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/tools/:path*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/tools/:tool/index.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      // PDFCraft's Office-to-PDF converter needs SharedArrayBuffer, i.e. cross-origin isolation,
      // as its own hosting config sets it. That works in "Abrir em tela cheia"; inside the
      // planner's iframe the other tools work, but the parent page is not isolated.
      {
        source: '/tools/pdfcraft-tool/:path*',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
  turbopack: { root: import.meta.dirname },
  // The Docker image runs .next/standalone/server.js (scripts/start.mjs): no next.config.ts
  // to compile and only the traced node_modules at runtime. Rewrites are fixed at build time,
  // so API_URL must be set then if the API is not on 127.0.0.1:3000.
  output: 'standalone',
  outputFileTracingRoot: import.meta.dirname,
  // The floating dev badge would cover the bottom navigation in portrait.
  devIndicators: false,
};

export default config;
