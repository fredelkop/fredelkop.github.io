/* Static regression checks. No browser, no deps: `node tests/verify.mjs`.
   `--update` refreshes the asset hash manifest after an intentional asset change. */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const fail = [];
const ok = (cond, msg) => cond ? null : fail.push(msg);

const html = read('index.html');
const css = read('styles.css');
const main = read('main.js');
const scene = read('scene.js');

const IDS = ['i-had', 'ihcs', 'innocomm', 'alchemy'];

/* ---- content wiring ---- */

for (const id of IDS) {
  ok(html.includes(`data-project="${id}"`), `project nav missing ${id}`);
  ok(main.includes(`id: '${id}'`), `project data missing ${id}`);
  ok(main.includes(`assets/img/${id}-1.webp`), `case image missing ${id}`);
  ok(main.includes(`assets/img/${id}-page.webp`), `long page image missing ${id}`);
}

for (const id of ['i-had', 'innocomm']) {
  ok(main.includes(`assets/img/${id}-video.mp4`), `cuboid clip missing ${id}`);
  ok(existsSync(join(root, `assets/img/${id}-video.mp4`)), `cuboid clip file missing ${id}`);
}
ok(scene.includes('THREE.VideoTexture') && scene.includes('v.muted = true'), 'cuboid clips must be muted video textures');
ok(scene.includes('VIDEO_TIMEOUT'), 'cuboid clips have no image fallback');

ok(/id="about-card"[^>]*popover/.test(html), 'about card is not a popover');
ok(/<dialog id="case"/.test(html), 'case study dialog missing');
ok(html.includes('id="mcard"') && html.includes('id="mslide"'), 'mobile preview card/slide missing');
ok(html.includes('id="fallback"'), 'no WebGL fallback image');
ok(/class="mobar"/.test(html), 'mobile four-cell bar missing');

/* ---- images: dimensions, alt text, lazy loading ---- */

const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
ok(imgs.length >= 6, `expected at least 6 images, found ${imgs.length}`);
let lazyCount = 0;
for (const tag of imgs) {
  const src = tag.match(/src="([^"]+)"/)?.[1];
  ok(/alt="/.test(tag), `img missing alt: ${src}`);
  ok(/width="\d+"/.test(tag) && /height="\d+"/.test(tag), `img missing dimensions (CLS): ${src}`);
  ok(src && existsSync(join(root, src)), `img file missing: ${src}`);
  if (src && existsSync(join(root, src))) {
    const kb = statSync(join(root, src)).size / 1024;
    ok(kb < 250, `img over 250kb: ${src} (${kb.toFixed(0)}kb)`);
  }
  if (/loading="lazy"/.test(tag)) lazyCount += 1;
}
ok(lazyCount >= 3, 'below-fold images should lazy-load');
ok(/id="mcard-stack">\s*<(img(?![^>]*loading=)|video\b)/.test(html), 'first preview image must not lazy-load');

/* ---- third parties and self-hosting ---- */

ok(!/fonts\.googleapis|fonts\.gstatic|unpkg\.com|jsdelivr|cdn\./.test(html), 'third-party font/CDN reference found');
ok(!/<script[^>]+src="https?:/.test(html), 'remote script tag found');
ok(/<link rel="preload"[^>]+archivo[^>]+as="font"/.test(html), 'display font not preloaded');
ok(!html.includes('tests/probe.js'), 'probe must not ship');

/* ---- viewport, safe area, motion ---- */

ok(/viewport-fit=cover/.test(html), 'viewport-fit=cover missing (notch)');
ok(css.includes('100dvh'), 'no dynamic viewport unit');
ok(css.includes('env(safe-area-inset'), 'no safe-area padding');
ok(css.includes('prefers-reduced-motion'), 'no reduced-motion CSS path');
ok(scene.includes('prefers-reduced-motion'), 'no reduced-motion scene path');

/* ---- scene lifecycle ---- */

ok(scene.includes('webglcontextlost'), 'no context-loss handler');
ok(scene.includes('webglcontextrestored'), 'no context-restore handler');
ok(scene.includes('visibilitychange'), 'no tab-visibility pause');
ok(scene.includes('cancelAnimationFrame'), 'loop not cancelled on stop');
ok(scene.includes('forceContextLoss'), 'GPU not released on teardown');
ok(scene.includes('.dispose()'), 'resources not disposed');
ok(/removeEventListener/.test(scene), 'listeners not removed');
ok(/\.disconnect\(\)/.test(scene), 'observers not disconnected');
ok(/Math\.min\(window\.devicePixelRatio \|\| 1, 2\)/.test(scene), 'DPR not capped');
ok(/side:\s*THREE\.DoubleSide/.test(scene), 'four image faces must show through the open sides');

/* ---- UI timing and hygiene ---- */

ok(css.includes('--t-ui: 240ms') && css.includes('--t-fast: 150ms'), 'UI timing tokens changed');
for (const [file, body] of [['main.js', main], ['scene.js', scene]]) {
  ok(!/console\.(log|debug)\(/.test(body), `leftover console output in ${file}`);
}
ok(!/<dialog[^>]*open/.test(html), 'dialog ships open');
ok(html.includes('aria-current'), 'project nav has no current state');
ok(html.includes('aria-haspopup="dialog"'), 'project buttons do not announce the dialog');
ok(/reducedMotion\.matches/.test(main), 'auto-cycle does not respect reduced motion');
ok(/document\.hidden/.test(main), 'auto-cycle does not pause in a hidden tab');

/* ---- fonts ---- */

const faces = [...css.matchAll(/@font-face\s*{[^}]+}/g)].map((m) => m[0]);
ok(faces.length === 2, `expected 2 self-hosted faces, found ${faces.length}`);
for (const face of faces) {
  ok(/font-display:\s*swap/.test(face), 'font-face without display:swap');
  ok(!/https?:/.test(face), 'remote font src');
}

/* ---- asset hashes ---- */

const hashFiles = [
  ...readdirSync(join(root, 'assets/img')).filter((f) => f.endsWith('.webp')).map((f) => `assets/img/${f}`),
  ...readdirSync(join(root, 'assets/fonts')).map((f) => `assets/fonts/${f}`),
  'assets/js/three.module.min.js',
].sort();

const manifestPath = join(root, 'tests/assets.sha256');
const current = Object.fromEntries(
  hashFiles.map((f) => [f, createHash('sha256').update(readFileSync(join(root, f))).digest('hex')])
);

if (process.argv.includes('--update')) {
  writeFileSync(
    manifestPath,
    Object.entries(current).map(([f, h]) => `${h}  ${f}`).join('\n') + '\n'
  );
  console.log(`wrote ${Object.keys(current).length} hashes`);
} else if (!existsSync(manifestPath)) {
  fail.push('tests/assets.sha256 missing — run with --update');
} else {
  const expected = Object.fromEntries(
    readFileSync(manifestPath, 'utf8').trim().split('\n').map((line) => {
      const [h, f] = line.split(/\s+/);
      return [f, h];
    })
  );
  for (const [file, hash] of Object.entries(expected)) {
    ok(current[file] === hash, `asset changed: ${file}`);
  }
  for (const file of Object.keys(current)) {
    ok(expected[file], `unhashed asset: ${file}`);
  }
}

/* ---- report ---- */

if (fail.length) {
  console.error(`\n✗ ${fail.length} check(s) failed\n`);
  for (const f of fail) console.error('  - ' + f);
  process.exit(1);
}
console.log(`✓ ${hashFiles.length} assets, ${imgs.length} images, ${IDS.length} projects — all checks pass`);
