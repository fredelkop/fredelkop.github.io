import * as THREE from './assets/js/three.module.min.js';

/* The desktop index is a four-faced print block. Each of its four large faces
   carries one project screenshot; a quarter turn about X rolls the next face
   into view. Built from the real captures, no third-party geometry or shaders. */

const W = 3.6;
const H = 2.25;
const D = 2.25;
const TEX_W = 1024;
const TEX_H = 640;
const ROLL_MS = 560;
const VIDEO_TIMEOUT = 8000;
/* three-quarter view like a photographed carton: low camera, slight yaw,
   a few degrees of roll, and the box filling most of the stage */
const FOV = 30;
const ELEV = 0.34;
const YAW = 0.34;
const TILT = -0.085;
const FIT_X = 0.66;
const FIT_Y = 0.82;

const MOD = (n, m) => ((n % m) + m) % m;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function cover(ctx, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = img.width * scale;
  const sh = img.height * scale;
  ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed: ' + src));
    img.src = src;
  });
}

/* cover-crop the video to the 16:10 face instead of letterboxing it */
function coverVideo(tex, vw, vh) {
  const face = TEX_W / TEX_H;
  const ratio = vw / vh;
  if (!vw || !vh || !Number.isFinite(ratio)) return;
  if (ratio > face) {
    tex.repeat.x = face / ratio;
    tex.offset.x = (1 - tex.repeat.x) / 2;
  } else {
    tex.repeat.y = ratio / face;
    tex.offset.y = (1 - tex.repeat.y) / 2;
  }
}

/* full-bleed face: the screenshot covers the whole material, no mat or frame */
function drawFace(project, img) {
  const [c, ctx] = canvas2d(TEX_W, TEX_H);
  ctx.fillStyle = project.case;
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  if (img) cover(ctx, img, TEX_W, TEX_H);
  return c;
}

export function createScene({ canvas, projects, onProgress, onReady, onError, onHull }) {
  let renderer, scene, camera, rig, spin;
  let boxGeo, edgeMat, edges;
  let raf = 0;
  let running = false;
  let destroyed = false;
  let lost = false;
  let ready = false;
  let current = 0;
  let last = 0;
  let entrance = 1;
  let entranceActive = false;
  let roll = null;

  const faces = [];
  const textures = [];
  const art = [];
  const videos = [];
  let videoPlaying = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduce.matches;

  const listeners = [];
  const on = (el, type, fn, opts) => {
    el.addEventListener(type, fn, opts);
    listeners.push([el, type, fn, opts]);
  };

  function build() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    camera.position.set(0, 0, 8);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    rig = new THREE.Group();
    rig.rotation.z = TILT;
    spin = new THREE.Group();
    rig.add(spin);
    scene.add(rig);

    boxGeo = new THREE.BoxGeometry(W, H, D);

    function face(w, h, x, y, z, rx, ry) {
      const geo = new THREE.PlaneGeometry(w, h);
      /* double-sided: the open square sides expose each image from behind too */
      const mat = new THREE.MeshBasicMaterial({ map: null, toneMapped: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, 0);
      spin.add(mesh);
      faces.push({ geo, mat, mesh, w, h });
    }

    face(W, H, 0, 0, D / 2 + 0.003, 0, 0); // front
    face(W, D, 0, H / 2 + 0.003, 0, -Math.PI / 2, 0); // top
    face(W, H, 0, 0, -D / 2 - 0.003, 0, Math.PI); // back
    face(W, D, 0, -H / 2 - 0.003, 0, Math.PI / 2, 0); // bottom

    edgeMat = new THREE.LineBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.28 });
    edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMat);
    spin.add(edges);
  }

  function applyMaps() {
    if (!ready || !art.length) return;
    faces[0].mat.map = art[current];
    faces[1].mat.map = art[MOD(current + 1, projects.length)];
    faces[2].mat.map = art[MOD(current + 2, projects.length)];
    faces[3].mat.map = art[MOD(current - 1, projects.length)];
    for (const f of faces) f.mat.needsUpdate = true;
    edgeMat.color.set(projects[current].ink);
  }

  /* the open square sides make every pixel of the silhouette an image face,
     so the overlay is clipped to the projected box outline */
  function convexHull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    for (const q of p) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
      lower.push(q);
    }
    const upper = [];
    for (let i = p.length - 1; i >= 0; i -= 1) {
      const q = p[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
      upper.push(q);
    }
    lower.pop();
    upper.pop();
    return lower.concat(upper);
  }

  function emitHull() {
    if (!onHull) return;
    if (!ready || lost || !renderer) {
      onHull(null);
      return;
    }
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) {
      onHull(null);
      return;
    }

    scene.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const pts = [];
    for (const xs of [-1, 1]) {
      for (const ys of [-1, 1]) {
        for (const zs of [-1, 1]) {
          v.set((xs * W) / 2, (ys * H) / 2, (zs * D) / 2)
            .applyMatrix4(spin.matrixWorld)
            .project(camera);
          pts.push([(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h]);
        }
      }
    }
    onHull(convexHull(pts));
  }

  function paint() {
    if (!renderer || !scene) return;
    renderer.render(scene, camera);
    emitHull();
  }

  let baseY = 0;

  function layout() {
    if (!renderer || !scene) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const dir = new THREE.Vector3(
      Math.sin(YAW) * Math.cos(ELEV),
      Math.sin(ELEV),
      Math.cos(YAW) * Math.cos(ELEV)
    );
    const saved = spin.rotation.x;
    spin.rotation.x = 0;
    spin.position.set(0, 0, 0);
    rig.position.set(0, 0, 0);
    scene.updateMatrixWorld(true);

    /* fit the rest silhouette: smallest camera distance that still fits */
    const v = new THREE.Vector3();
    let lo = 2.5;
    let hi = 60;
    let minY = 0;
    let maxY = 0;
    for (let n = 0; n < 24; n += 1) {
      const mid = (lo + hi) / 2;
      camera.position.copy(dir).multiplyScalar(mid);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      let maxX = 0;
      minY = Infinity;
      maxY = -Infinity;
      for (const xs of [-1, 1]) {
        for (const ys of [-1, 1]) {
          for (const zs of [-1, 1]) {
            v.set((xs * W) / 2, (ys * H) / 2, (zs * D) / 2)
              .applyMatrix4(spin.matrixWorld)
              .project(camera);
            maxX = Math.max(maxX, Math.abs(v.x));
            minY = Math.min(minY, v.y);
            maxY = Math.max(maxY, v.y);
          }
        }
      }
      if (maxX <= FIT_X && (maxY - minY) / 2 <= FIT_Y) hi = mid;
      else lo = mid;
    }

    spin.position.set(0, 0, 0);
    spin.rotation.x = saved;
    camera.position.copy(dir).multiplyScalar(hi);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);

    /* centre the silhouette, not the origin: perspective hangs more box below */
    const dist = hi;
    baseY = -((maxY + minY) / 2) * dist * Math.tan((FOV * Math.PI) / 360);
    rig.position.set(0, baseY, 0);
    rig.scale.setScalar(1);
    if (entranceActive) rig.position.y = baseY + (1 - easeOutCubic(entrance)) * 0.35;

    paint();
  }

  function start() {
    if (running || reduced || lost || destroyed || !ready) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);

    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    let busy = false;

    if (entranceActive) {
      entrance = Math.min(1, entrance + dt / 1.1);
      if (entrance >= 1) entranceActive = false;
      busy = true;
      const e = easeOutCubic(entrance);
      rig.scale.setScalar(0.86 + 0.14 * e);
      rig.position.set(0, baseY + (1 - e) * 0.35, 0);
    }

    if (roll) {
      roll.t = Math.min(1, roll.t + (dt * 1000) / ROLL_MS);
      spin.rotation.x = roll.dir * (Math.PI / 2) * easeInOutCubic(roll.t);
      busy = true;
      if (roll.t >= 1) {
        const done = roll;
        roll = null;
        spin.rotation.x = 0;
        current = MOD(current + done.dir, projects.length);
        applyMaps();
        done.resolve();
      }
    }

    if (busy) paint();
    else renderer.render(scene, camera);

    if (!busy && !videoPlaying) {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function setProject(index) {
    if (destroyed || !ready) return;
    if (roll) {
      const pending = roll;
      roll = null;
      pending.resolve();
    }
    spin.rotation.x = 0;
    current = MOD(index, projects.length);
    applyMaps();
    paint();
  }

  function step(direction) {
    if (destroyed) return Promise.resolve();
    const dir = direction < 0 ? -1 : 1;

    if (!ready || reduced || lost) {
      current = MOD(current + dir, projects.length);
      spin.rotation.x = 0;
      applyMaps();
      paint();
      return Promise.resolve();
    }

    if (roll) return Promise.resolve();
    start();
    return new Promise((resolve) => {
      roll = { dir, t: 0, resolve };
    });
  }

  function playEntrance() {
    if (destroyed) return;
    if (reduced) {
      entrance = 1;
      entranceActive = false;
      rig.position.set(0, baseY, 0);
      rig.scale.setScalar(1);
      paint();
      return;
    }
    entrance = 0;
    entranceActive = true;
    start();
  }

  function bind() {
    const host = canvas.parentElement || canvas;
    const ro = new ResizeObserver(() => layout());
    ro.observe(host);
    listeners.push([ro, 'disconnect']);

    const io = new IntersectionObserver(
      (entries) => {
        if (reduced) return;
        if (entries[0].isIntersecting && !document.hidden) {
          if (entranceActive || roll || videoPlaying) start();
        } else {
          stop();
        }
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);
    listeners.push([io, 'disconnect']);

    on(window, 'resize', layout);
    on(document, 'visibilitychange', () => {
      if (document.hidden) {
        stop();
        for (const v of videos) v.pause();
      } else if (!reduced) {
        for (const v of videos) v.play().catch(() => {});
        if (entranceActive || roll || videoPlaying) start();
      }
    });
    on(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
      stop();
      onHull?.(null);
      canvas.classList.add('is-lost');
      canvas.closest('.stage')?.classList.add('gl-lost');
    });
    on(canvas, 'webglcontextrestored', () => {
      lost = false;
      canvas.classList.remove('is-lost');
      canvas.closest('.stage')?.classList.remove('gl-lost');
      layout();
      if (videoPlaying) start();
    });
    on(reduce, 'change', (e) => {
      reduced = e.matches;
      if (reduced) {
        entrance = 1;
        entranceActive = false;
        if (roll) {
          const done = roll;
          roll = null;
          spin.rotation.x = 0;
          current = MOD(current + done.dir, projects.length);
          applyMaps();
          done.resolve();
        }
        for (const v of videos) v.pause();
        rig.position.set(0, baseY, 0);
        rig.scale.setScalar(1);
        paint();
      } else {
        loadVideos();
        for (const v of videos) v.play().catch(() => {});
        if (entranceActive || roll) start();
      }
    });
  }

  function unbind() {
    for (const [el, type, fn, opts] of listeners) {
      if (type === 'disconnect') el.disconnect();
      else el.removeEventListener(type, fn, opts);
    }
    listeners.length = 0;
  }

  function dispose() {
    if (destroyed) return;
    destroyed = true;
    stop();
    if (roll) {
      const pending = roll;
      roll = null;
      pending.resolve();
    }
    unbind();
    onHull?.(null);
    for (const v of videos) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
    videos.length = 0;
    try { renderer?.forceContextLoss(); } catch {}
    boxGeo?.dispose();
    for (const f of faces) {
      f.geo.dispose();
      f.mat.dispose();
    }
    edgeMat?.dispose();
    edges?.geometry.dispose();
    for (const t of textures) t.dispose();
    textures.length = 0;
    art.length = 0;
    try { renderer?.dispose(); } catch {}
    renderer = null;
    scene = null;
  }

  function audit() {
    return {
      lost,
      reduced,
      running,
      ready,
      active: current,
      videoPlaying,
      rotation: spin ? spin.rotation.x : 0,
      maps: faces.map((f) => art.indexOf(f.mat.map)),
      dpr: renderer ? renderer.getPixelRatio() : 0,
      size: renderer ? renderer.getSize(new THREE.Vector2()).toArray() : null,
      textures: textures.length,
      geometries: (boxGeo ? 1 : 0) + faces.length + (edges?.geometry ? 1 : 0),
      materials: faces.length + (edgeMat ? 1 : 0),
      memory: renderer?.info?.memory ?? null,
      programs: renderer?.info?.programs?.length ?? 0,
      render: renderer?.info?.render ?? null,
    };
  }

  function setup() {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    build();
    layout();
  }

  async function loadArt() {
    let done = 0;
    const total = projects.length;
    for (let i = 0; i < total; i += 1) {
      let img = null;
      try { img = await loadImage(projects[i].shot); } catch {}
      const tex = new THREE.CanvasTexture(drawFace(projects[i], img));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer?.capabilities.getMaxAnisotropy() || 4);
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      art[i] = tex;
      textures.push(tex);
      done += 1;
      onProgress?.(done / total);
    }
    ready = true;
    applyMaps();
    paint();
    onReady?.();
    start();
    loadVideos();
  }

  /* the screenshot stays on the face until the clip actually plays, so a slow
     connection or a blocked autoplay simply keeps the still */
  function syncVideos() {
    videoPlaying = videos.filter((v) => !v.paused && !v.ended && v.readyState >= 2).length;
    if (videoPlaying && !reduced && !lost && !destroyed) start();
  }

  function loadVideos() {
    if (reduced || videos.length) return;
    for (let i = 0; i < projects.length; i += 1) {
      const src = projects[i].video;
      if (!src) continue;

      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.autoplay = true;
      v.preload = 'auto';
      videos.push(v);

      let settled = false;
      const timer = setTimeout(() => settle(false), VIDEO_TIMEOUT);

      function settle(ok) {
        if (settled || destroyed) return;
        settled = true;
        clearTimeout(timer);
        if (!ok) {
          v.pause();
          v.removeAttribute('src');
          v.load();
          return;
        }
        const tex = new THREE.VideoTexture(v);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, renderer?.capabilities.getMaxAnisotropy() || 4);
        coverVideo(tex, v.videoWidth, v.videoHeight);
        art[i] = tex;
        textures.push(tex);
        v.addEventListener('playing', syncVideos);
        v.addEventListener('pause', syncVideos);
        v.addEventListener('ended', syncVideos);
        applyMaps();
        paint();
        syncVideos();
      }

      v.addEventListener('playing', () => settle(true), { once: true });
      v.addEventListener('loadeddata', () => { v.play().catch(() => settle(false)); }, { once: true });
      v.addEventListener('error', () => settle(false), { once: true });
      v.src = src;
    }
  }

  try {
    setup();
    bind();
    loadArt();
  } catch (err) {
    onError?.(err);
    return {
      setProject() {},
      step: () => Promise.resolve(),
      playEntrance() {},
      dispose() {},
      audit: () => ({ failed: true, reason: String(err) }),
      contextLost: false,
    };
  }

  return {
    setProject,
    step,
    playEntrance,
    dispose,
    audit,
    get contextLost() {
      return lost;
    },
  };
}
