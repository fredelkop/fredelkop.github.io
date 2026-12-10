# fredelkop.github.io

Portfolio for Muhammad Syazwan Marzuki — full-stack developer and security graduate, Kuala Lumpur.

Static site. No build step, no framework, no CDN. One HTML file, one stylesheet, two ES modules,
and a self-hosted copy of Three.js.

## Run it

Any static server, from this folder:

```powershell
php -S 127.0.0.1:8123
```

Then open <http://127.0.0.1:8123/>. Opening `index.html` from disk will not work — ES modules
and the `WebGL` textures need `http(s)://`.

## Deploy to GitHub Pages

1. Push this folder to `https://github.com/fredelkop/fredelkop.github.io`.
2. Settings → Pages → Source: *Deploy from a branch* → `main` → `/ (root)`.
3. `.nojekyll` is already committed, so Pages serves the files as-is.
4. The canonical URL in `index.html` assumes the user-site repo name. For a project site
   (`/portfolio/`) change `<link rel="canonical">` and `og:image` to the full path.

All asset paths are relative, so the site also works from a subfolder.

Desktop pills are 44 px capsules set in the display face at 15 px; the case-study bar on phones keeps
compact 9–9.5 px labels so four actions fit one row.

## Layout

```
index.html      index stage + case-study shell + mobile card/slide + about popover
styles.css      design tokens, giant index, 3D stage, case layout, responsive + reduced-motion
main.js         project data and UI: palette, about, case study, mobile carousel, cursor, clock, loader
scene.js        Three.js isometric print cuboid: four image faces, open sides, quarter-turn rolls, lifecycle
assets/fonts/   Archivo (variable) + Roboto Mono, latin subsets, self-hosted
assets/img/     WebP screenshots of the four real projects (landscape + full page), plus the two cuboid clips + two MP4 previews
assets/js/      three.module.min.js (r170)
tests/          node tests/verify.mjs — static checks, no dependencies
```

## Motion

- The cuboid is perspective-projected, tilted so the top and right side stay visible, and scaled up
  until its silhouette fills most of the stage height; the projected silhouette is centred, not the
  box's origin. Each of its four 16:10 faces carries a project screenshot; the two square ends are
  open, so all four image faces stay visible as it turns.
- The i-HAD and Innocomm faces upgrade from their still to a muted looping clip once it is decoded
  and playing. Slow, blocked or failed clips keep the screenshot; after 8 s the download is dropped.
  `prefers-reduced-motion` always keeps the stills.
- Click an inactive project title to select it, or the active title / empty stage to open its case.
  The mouse wheel steps one project at a time. A jump of several rows is animated as that many
  quarter turns, 560 ms each.
- The active title is cut out where the cuboid overlaps it and redrawn as a white outline, using the
  projected box silhouette.
- The scene renders on demand: `requestAnimationFrame` runs for the entrance, each roll and while a
  clip is playing, and pauses when the tab is hidden. `prefers-reduced-motion: reduce` renders one
  static frame and switches projects instantly.
- The scene handles `webglcontextlost` / `webglcontextrestored`, swaps in the flat fallback print while
  the GPU context is gone, and releases every geometry, material and texture on teardown.
- Device pixel ratio is capped at 2; the canvas is sized by `ResizeObserver`, not by window resize alone.
- UI transitions are 150–300 ms. The mobile preview card cycles only when motion is allowed and the tab
  is visible; the slide no longer animates under reduced motion.
- The full-page captures in a case study scroll inside their own browser/phone frames, independent of
  the case page.

## Checks

```powershell
node tests/verify.mjs          # content wiring, image budgets, self-hosting, lifecycle hooks
node tests/verify.mjs --update # refresh tests/assets.sha256 after an intentional asset change
```

## Credits and honesty notes

- The visual language (oversized outlined type, pastel 3D stage, print-in-a-box) follows
  <https://www.belenjones.com/> as a reference. That site's source is bundled and minified, so
  nothing was copied from it — the effect here is rebuilt from observation, with its own geometry,
  canvas-drawn prints and timing.
- Monument Extended (the reference's display face) is commercial. This uses Archivo, an
  open-licensed grotesque with a wide weight/stretch range, set to 125% width.
- Screenshots are of the real applications: i-HAD and IHCS (Rangkaian Hotel Seri Malaysia),
  Innocomm USIM, Al-Chemy USIM v3. No mockups.
- The case-study VISIT link opens the public i-HAD site; the internal systems have no public URL,
  so their link asks for a walkthrough by e-mail instead.
- Fonts: Archivo and Roboto Mono, SIL Open Font License 1.1.
