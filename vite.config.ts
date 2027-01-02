import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import pkg from './package.json' with { type: 'json' };

/** Only the app's own files may run or be contacted, so nothing in it can send the budget anywhere. */
export const CSP = "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'] },
  base: './', // works at any address, including github.io/budgeteer
  define: { __VERSION__: JSON.stringify(pkg.version) },
  // Add the framework's own plugin, if there is one, at the start of this list.
  plugins: [svelte(), {
    name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  }, {
    // Says which version is online. It's left out of the offline files, so it's always fetched fresh.
    name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version }) }); },
  }, VitePWA({
    registerType: 'prompt',
    // Any other file type the app needs offline (svg, webp, json data) must be added here. Don't add version.json.
    workbox: { importScripts: ['share.js'], globPatterns: ['**/*.{js,mjs,css,html,woff2,png}'], globIgnores: ['share.js', '**/*{cyrillic,vietnamese,greek}*'], maximumFileSizeToCacheInBytes: 4e6, cleanupOutdatedCaches: true },
    // Firefox colours an installed app's bars from here and can't switch with dark mode, so these are the dark colours.
    manifest: {
      name: "Budgeteer", short_name: "Budgeteer", description: "Plan your pay, track spending and watch your savings grow.", lang: 'en',
      display: 'standalone', start_url: './', scope: './', background_color: '#000000', theme_color: '#000000',
      // A statement shared from another app opens the import. public/share.js takes it in.
      share_target: { action: './shared', method: 'POST', enctype: 'multipart/form-data', params: { files: [{ name: 'file', accept: ['application/pdf', 'text/csv', '.pdf', '.csv'] }] } },
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    },
  })],
});
