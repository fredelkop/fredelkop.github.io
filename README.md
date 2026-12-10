# fredelkop.github.io

Portfolio for Muhammad Syazwan Marzuki — full-stack developer and security graduate, Kuala Lumpur.

Static site. No build step, no framework, no CDN. One HTML file, one stylesheet, two ES modules,
and a self-hosted copy of Three.js.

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
