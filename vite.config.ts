import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// base './' keeps every asset URL relative, so the same build works at
// neomorrison.github.io/floss-boss/ and on a local preview server.
// Harness pages (harness/*.html) are dev-only test beds and are not part of the build.
//
// Three builds come out of this config:
//   npm run build                    the normal site, into dist/ (entry src/main.ts)
//   npm run build:crazygames         the CrazyGames portal build with ads, into dist-crazygames/ (entry
//                                    src/main.crazygames.ts, `vite build --mode crazygames`)
//   npm run build:crazygames:basic   the same without any ad request or ad button, into
//                                    dist-crazygames-basic/ (`--mode crazygames-basic`), for a Basic Launch
// The portal build swaps the entry file, loads the CrazyGames SDK, serves the fonts from the game's own
// files and drops every tag that points at another site. The normal build gets none of that.

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const brand = JSON.parse(readFileSync(resolve(__dirname, 'brand.json'), 'utf8')) as { name: string; subtitle: string };
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Fill the %BRAND_*% placeholders of index.html from brand.json. */
function brandHtml(): Plugin {
  return {
    name: 'brand-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replaceAll('%BRAND_NAME%', escapeHtml(brand.name)).replaceAll('%BRAND_SUBTITLE%', escapeHtml(brand.subtitle)),
    },
  };
}

/** Rewrite index.html for the CrazyGames build and ship the font licences next to the bundled fonts. */
function crazygamesHtml(): Plugin {
  const dropLine = [
    /rel="canonical"/, /property="og:/, /name="twitter:/,
    /fonts\.googleapis\.com/, /fonts\.gstatic\.com/,
  ];
  return {
    name: 'crazygames-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const out = html.split('\n').filter((line) => !dropLine.some((re) => re.test(line))).join('\n')
          .replace('./src/main.ts', './src/main.crazygames.ts')
          .replace('</title>', `</title>\n  <script src="${SDK_URL}"></script>`);
        if (!out.includes('main.crazygames.ts') || !out.includes(SDK_URL)) throw new Error('crazygames-html: index.html no longer matches the rewrite rules');
        return out;
      },
    },
    generateBundle() {
      for (const f of ['OFL-Baloo2.txt', 'OFL-Nunito.txt']) {
        this.emitFile({ type: 'asset', fileName: `licenses/${f}`, source: readFileSync(resolve(__dirname, 'src/platform/crazygames/fonts', f)) });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const crazygames = mode === 'crazygames' || mode === 'crazygames-basic';
  const ads = mode === 'crazygames';
  return {
    base: './',
    server: { port: 5181, strictPort: false },
    plugins: [brandHtml(), ...(crazygames ? [crazygamesHtml()] : [])],
    define: { __CG_ADS__: JSON.stringify(ads) },
    build: {
      target: 'es2022',
      outDir: mode === 'crazygames-basic' ? 'dist-crazygames-basic' : crazygames ? 'dist-crazygames' : 'dist',
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 2500,
      rollupOptions: {
        input: { main: resolve(__dirname, 'index.html') },
      },
    },
  };
});
