// Checks the two builds against each other's rules.
//   node tools/check-builds.mjs              both builds (each must have been built)
//   node tools/check-builds.mjs normal       dist/ only
//   node tools/check-builds.mjs crazygames   dist-crazygames/ only
//   node tools/check-builds.mjs crazygames-basic   dist-crazygames-basic/ only (the variant without ads)
//
// normal (dist/):                no CrazyGames SDK, ad or portal code or text at all.
// crazygames (dist-crazygames/): the SDK is loaded, nothing else points at another site, every path is
//                                relative, and the bundle fits CrazyGames' size and file count limits.
// crazygames-basic:              the same, and the bundle must not contain an ad request or an ad button.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.webmanifest']);
const MB = 1024 * 1024;

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else out.push({ path: p, size: st.size });
  }
  return out;
}

function report(label, problems, notes) {
  for (const n of notes) console.log(`  ${n}`);
  if (problems.length) {
    console.error(`FAIL ${label}`);
    for (const p of problems) console.error(`  - ${p}`);
    return false;
  }
  console.log(`ok   ${label}`);
  return true;
}

function checkNormal() {
  const dir = join(root, 'dist');
  if (!existsSync(dir)) return report('normal build', ['dist/ not found: run npm run build first'], []);
  const banned = [/crazy\s*games/i, /requestAd/, /gameplayStart/, /gameplayStop/, /happytime/, /midgame/i, /rewarded/i, /adblock/i, /Watch a short ad/i];
  const problems = [];
  const files = walk(dir);
  for (const f of files) {
    if (!TEXT.has(extname(f.path))) continue;
    const text = readFileSync(f.path, 'utf8');
    for (const re of banned) {
      const m = re.exec(text);
      if (m) problems.push(`${relative(root, f.path)} contains "${m[0]}"`);
    }
  }
  return report('normal build has no portal code (dist/)', problems, [`${files.length} files scanned`]);
}

// Hosts that appear in the bundle as plain text and are never requested: XML namespaces and the links
// inside library error messages and licence notices.
const INERT_HOSTS = new Set(['www.w3.org', 'threejs.org', 'github.com', 'openfontlicense.org', 'scripts.sil.org', 'www.khronos.org', 'registry.khronos.org', 'pieroxy.net', 'www.ektype.in', 'jcgt.org']);
const SDK_HOST = 'sdk.crazygames.com';

function checkCrazyGames(basic = false) {
  const name = basic ? 'dist-crazygames-basic' : 'dist-crazygames';
  const dir = join(root, name);
  if (!existsSync(dir)) return report(`crazygames${basic ? ' basic' : ''} build`, [`${name}/ not found: run npm run build:crazygames${basic ? ':basic' : ''} first`], []);
  const problems = [];
  const files = walk(dir);
  const total = files.reduce((a, f) => a + f.size, 0);
  const notes = [`${files.length} files, ${(total / MB).toFixed(1)} MB in total`];
  if (files.length > 1500) problems.push(`${files.length} files: the limit is 1500`);
  if (total > 250 * MB) problems.push(`${(total / MB).toFixed(1)} MB: the limit is 250 MB`);
  if (total > 50 * MB) problems.push(`${(total / MB).toFixed(1)} MB: the initial download limit is 50 MB`);
  else if (total > 20 * MB) notes.push('over 20 MB: not eligible for the mobile homepage unless the download before the first gameplayStart is smaller');

  const htmlPath = join(dir, 'index.html');
  const html = existsSync(htmlPath) ? readFileSync(htmlPath, 'utf8') : '';
  if (!html) problems.push('index.html is missing');
  if (!html.includes(`https://${SDK_HOST}/crazygames-sdk-v3.js`)) problems.push('index.html does not load the CrazyGames SDK v3');
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = m[1];
    if (/^https?:\/\//.test(url)) { if (new URL(url).host !== SDK_HOST) problems.push(`index.html points at another site: ${url}`); }
    else if (url.startsWith('/')) problems.push(`index.html uses an absolute path: ${url}`);
  }
  if (/property="og:|name="twitter:|rel="canonical"/.test(html)) problems.push('index.html still has canonical or social tags that point at the public site');

  const hosts = new Map();
  for (const f of files) {
    if (!TEXT.has(extname(f.path))) continue;
    const text = readFileSync(f.path, 'utf8');
    for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
      const host = m[1].toLowerCase();
      if (host === SDK_HOST || INERT_HOSTS.has(host)) continue;
      if (!hosts.has(host)) hosts.set(host, relative(root, f.path));
    }
    if (/url\(\s*["']?\//.test(text) && extname(f.path) === '.css') problems.push(`${relative(root, f.path)} has an absolute url() path`);
  }
  for (const [host, where] of hosts) problems.push(`outside host "${host}" in ${where}`);
  const js = files.filter((f) => extname(f.path) === '.js').map((f) => readFileSync(f.path, 'utf8')).join('\n');
  for (const need of ['gameplayStart', 'gameplayStop', 'loadingStart', 'loadingStop', ...(basic ? [] : ['requestAd'])]) {
    if (!js.includes(need)) problems.push(`the bundle never calls ${need}`);
  }
  if (basic) for (const banned of ['requestAd', 'Watch a short ad', 'hasAdblock']) {
    if (js.includes(banned)) problems.push(`the variant without ads still contains "${banned}"`);
  }
  return report(`crazygames${basic ? ' basic' : ''} build (${name}/)`, problems, notes);
}

const which = process.argv[2];
const results = [];
if (!which || which === 'normal') results.push(checkNormal());
if (!which || which === 'crazygames') results.push(checkCrazyGames());
if (which === 'crazygames-basic' || (!which && existsSync(join(root, 'dist-crazygames-basic')))) results.push(checkCrazyGames(true));
if (which && !['normal', 'crazygames', 'crazygames-basic'].includes(which)) { console.error('usage: node tools/check-builds.mjs [normal|crazygames|crazygames-basic]'); process.exit(2); }
process.exit(results.every(Boolean) ? 0 : 1);
