/* Host for the 3D index and the case-study stack. Content lives in PROJECTS;
   the scene only receives the artwork it should project. */

const PROJECTS = [
  {
    id: 'i-had',
    name: 'i-HAD',
    index: '01',
    year: '2025-26',
    kind: 'Audit platform',
    role: 'Lead developer',
    project:
      'A paper audit system for twenty hotel kitchens, rebuilt as ten modules covering 127 requirements - then taken from TRL 7 to TRL 9 in live operation.',
    stack: 'PHP 8.3, Laravel 11, MySQL, Tailwind 4, RBAC, cPanel',
    visit: 'https://ihadserimalaysia.my/',
    quote:
      'Ten modules. 127 requirements. Twenty kitchens. Not a single paper form left behind.',
    outro: '100% usefulness. 94% ease of use. 70 daily users.',
    shot: 'assets/img/i-had-1.webp',
    page: 'assets/img/i-had-page.webp',
    video: 'assets/img/i-had-video.mp4',
    scene: '#c8cfea',
    ink: '#17251f',
    case: '#a48690',
    accent: '#f0a7c2',
  },
  {
    id: 'ihcs',
    name: 'IHCS',
    index: '02',
    year: '2024-26',
    kind: 'Compliance system',
    role: 'Full-stack developer',
    project:
      'A JAKIM-aligned internal halal control system for expired certificates, unauthorised raw materials and one-step-back / one-step-forward traceability.',
    stack: 'Laravel 11, PHP 8.3, MySQL, Blade, Bootstrap',
    visit: '',
    quote:
      'One step back. One step forward. Every raw material accounted for.',
    outro: 'Three roles. One source of truth. Zero unauthorised materials.',
    shot: 'assets/img/ihcs-1.webp',
    page: 'assets/img/ihcs-page.webp',
    scene: '#ecd0d8',
    ink: '#33202a',
    case: '#ab8792',
    accent: '#f4bfce',
  },
  {
    id: 'innocomm',
    name: 'Innocomm',
    index: '03',
    year: '2026',
    kind: 'Institutional dashboard',
    role: 'Full-stack developer',
    project:
      '262 intellectual-property records, 8 pipeline stages and 4 commercialisation modes in one view for USIM research and innovation office.',
    stack: 'Laravel 11, MySQL, Blade, Bootstrap, bilingual BM/EN',
    visit: '',
    quote:
      '262 records. Eight stages. Four routes to market. One view.',
    outro: 'A bilingual dashboard for the people who turn research into products.',
    shot: 'assets/img/innocomm-1.webp',
    page: 'assets/img/innocomm-page.webp',
    video: 'assets/img/innocomm-video.mp4',
    scene: '#d7dfd5',
    ink: '#1d2a22',
    case: '#93a0a9',
    accent: '#bcd7ea',
  },
  {
    id: 'alchemy',
    name: 'Al-Chemy',
    index: '04',
    year: '2026',
    kind: 'Learning platform',
    role: 'Full-stack developer',
    project:
      'Matriculation chemistry as searchable textbooks, interactive PhET labs and a tutor that answers only from the uploaded syllabus.',
    stack: 'Laravel 11, MySQL, Vite, Bootstrap, grounded AI tutor, PhET',
    visit: '',
    quote: 'A tutor that answers only from the syllabus you gave it.',
    outro: 'Textbooks, labs and a grounded tutor in one place.',
    shot: 'assets/img/alchemy-1.webp',
    page: 'assets/img/alchemy-page.webp',
    scene: '#ecd8c6',
    ink: '#2a2118',
    case: '#ab8f7c',
    accent: '#ffc9a3',
  },
];

const root = document.documentElement;
const stage = document.getElementById('top');
const canvas = document.getElementById('scene');
const loader = document.getElementById('loader');
const loadPct = document.getElementById('load-pct');
const clockEl = document.getElementById('clock');
const navButtons = [...document.querySelectorAll('.project-link')];
const aboutCard = document.getElementById('about-card');
const aboutToggles = [...document.querySelectorAll('[data-about]')];
const dlg = document.getElementById('case');
const caseScroll = document.getElementById('case-scroll');
const caseMain = document.getElementById('case-main');
const caseMedia = document.getElementById('case-media');
const caseShot = document.getElementById('case-shot');
const casePhone = document.getElementById('case-phone');
const caseBand = document.getElementById('case-band');
const caseUrl = document.getElementById('case-url');
const caseVisit = document.getElementById('case-visit');
const caseVisit2 = document.getElementById('case-visit-2');
const slide = document.getElementById('mslide');
const slideImg = document.getElementById('mslide-img');
const slideTitle = document.getElementById('mslide-title');
const slideCount = document.getElementById('mslide-count');
const slideOpen = document.getElementById('mslide-open');
const mcard = document.getElementById('mcard');
const mcardImgs = [...document.querySelectorAll('#mcard-stack > *')];
const mobarReturn = document.getElementById('mobar-return');
const nextBtn = document.getElementById('next-project');
const cursor = document.getElementById('cursor');
const cursorLabel = document.getElementById('cursor-label');
const invertLayer = document.getElementById('invert-layer');
const invertText = document.getElementById('invert-text');

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobileQuery = matchMedia('(max-width: 760px)');

let active = 0;
let preview = 0;
let slideOpenState = false;
let slideBusy = false;
let sceneCtl = null;
let loaded = false;
let previewTimer = 0;
let lastPointer = { x: 0, y: 0 };
let lastHull = null;
let rolling = false;
let wheelAcc = 0;
const startedAt = performance.now();

const MOD = (n, m) => ((n % m) + m) % m;
const project = (i) => PROJECTS[MOD(i, PROJECTS.length)];

/* ----------------------------------------------------------------- theme */

function applyTheme(i) {
  const p = project(i);
  root.style.setProperty('--scene', p.scene);
  root.style.setProperty('--ink', p.ink);
  root.style.setProperty('--case', p.case);
  root.style.setProperty('--quote', p.accent);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', p.scene);
}

function setActive(i, { syncScene = true } = {}) {
  active = MOD(i, PROJECTS.length);
  navButtons.forEach((btn, n) => btn.setAttribute('aria-current', String(n === active)));
  applyTheme(active);
  if (syncScene) sceneCtl?.setProject(active);
  if (slideOpenState) fillSlide();
  invertText.textContent = project(active).name;
  applyHull(lastHull);
}

/* The box silhouette is fully covered by image, so the active title is cut
   out beneath that hull and a difference copy redraws its stroke there. */
function applyHull(points) {
  lastHull = points;
  if (!points || mobileQuery.matches || !sceneCtl) {
    invertLayer.style.clipPath = 'none';
    navButtons.forEach((btn) => { btn.style.clipPath = ''; });
    return;
  }

  const stageRect = stage.getBoundingClientRect();
  const link = navButtons[active];
  const rect = link.getBoundingClientRect();

  invertText.style.left = `${(rect.left - stageRect.left).toFixed(1)}px`;
  invertText.style.top = `${(rect.top - stageRect.top).toFixed(1)}px`;

  const toStage = ([x, y]) => `${(x - stageRect.left).toFixed(1)}px ${(y - stageRect.top).toFixed(1)}px`;

  invertLayer.style.clipPath = `polygon(${points.map(toStage).join(', ')})`;

  /* two subpaths: evenodd needs the hole as its own contour, otherwise the
     connecting edges slice the left half of the title */
  const local = points.map(([x, y]) => [x - rect.left, y - rect.top]);
  const outline =
    `M0 0 H${rect.width.toFixed(1)} V${rect.height.toFixed(1)} H0 Z ` +
    `M${local.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')} Z`;
  link.style.clipPath = `path(evenodd, "${outline}")`;

  for (const btn of navButtons) {
    if (btn !== link) btn.style.clipPath = '';
  }
}

/* --------------------------------------------------------------- preload */

function setProgress(fraction) {
  const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  if (loadPct) loadPct.textContent = pct + '%';
}

function finishLoading() {
  if (loaded) return;
  loaded = true;
  const wait = Math.max(0, 1000 - (performance.now() - startedAt));
  setTimeout(() => {
    loader.classList.add('is-done');
    stage.classList.add('is-ready');
    sceneCtl?.playEntrance();
    setTimeout(() => loader.remove(), 800);
  }, wait);
}

function showFallback() {
  root.classList.add('no-gl');
  finishLoading();
}

/* ----------------------------------------------------------------- about */

function toggleAbout() {
  if (aboutCard.matches(':popover-open')) aboutCard.hidePopover();
  else aboutCard.showPopover();
}

aboutToggles.forEach((btn) => btn.addEventListener('click', toggleAbout));

aboutCard.addEventListener('toggle', (e) => {
  const open = e.newState === 'open';
  aboutToggles.forEach((btn) => btn.setAttribute('aria-expanded', String(open)));
});

/* ------------------------------------------------------------- case study */

function setVisit(p) {
  if (p.visit) {
    for (const el of [caseVisit, caseVisit2]) {
      el.textContent = '[ View project ]';
      el.href = p.visit;
      el.target = '_blank';
      el.rel = 'noopener';
    }
    caseUrl.textContent = new URL(p.visit).host;
  } else {
    const subject = encodeURIComponent(p.name + ' - walkthrough request');
    for (const el of [caseVisit, caseVisit2]) {
      el.textContent = '[ Request a walkthrough ]';
      el.href = 'mailto:syazwanmarzuki7103@gmail.com?subject=' + subject;
      el.removeAttribute('target');
      el.removeAttribute('rel');
    }
    caseUrl.textContent = 'internal system';
  }
}

function fillCase(i) {
  const p = project(i);

  document.getElementById('case-title').textContent = p.name;
  document.getElementById('case-meta-line').textContent = `[${p.year}] ${p.kind}`;
  document.getElementById('case-role').textContent = p.role;
  document.getElementById('case-copy').textContent = p.project;
  document.getElementById('case-stack').textContent = p.stack;
  document.getElementById('case-quote').textContent = p.quote;
  document.getElementById('case-outro').textContent = p.outro;

  caseShot.src = p.page;
  caseShot.alt = `${p.name} â€” full page interface`;
  casePhone.src = p.page;
  casePhone.alt = `${p.name} on a phone`;
  caseBand.src = p.shot;
  caseBand.alt = `${p.name} â€” interface detail`;
  setVisit(p);

  const smooth = caseScroll.style.scrollBehavior;
  caseScroll.style.scrollBehavior = 'auto';
  caseScroll.scrollTop = 0;
  caseScroll.style.scrollBehavior = smooth;
  cursorLabel.textContent = p.name.toUpperCase();
}

function openCase(i) {
  setActive(i);
  fillCase(active);
  if (!dlg.open) {
    if (aboutCard.matches(':popover-open')) aboutCard.hidePopover();
    dlg.showModal();
    dlg.appendChild(cursor);
    stage.classList.add('is-open');
  }
}

function closeCase() {
  if (dlg.open) dlg.close();
}

function nextCase() {
  fillCase(active + 1);
  setActive(active + 1);
}

document.getElementById('case-return').addEventListener('click', closeCase);
document.getElementById('case-next').addEventListener('click', nextCase);

dlg.addEventListener('close', () => {
  stage.classList.remove('is-open');
  cursor.classList.remove('is-on');
  document.body.appendChild(cursor);
  /* the modal's top layer leaves a cached paint of the clipped title */
  const hull = lastHull;
  applyHull(null);
  requestAnimationFrame(() => applyHull(hull));
});

/* mobile project slide */

function fillSlide() {
  const p = project(active);
  slideImg.src = p.shot;
  slideImg.alt = `${p.name} - project preview`;
  slideTitle.textContent = p.name;
  slideCount.textContent = `${p.index} / 0${PROJECTS.length}`;
  slide.style.setProperty('--case', p.case);
}

function expandSlide() {
  if (slideOpenState) return;
  setActive(preview);
  fillSlide();
  slide.hidden = false;
  slide.classList.remove('is-turn-out', 'is-turn-in');
  void slide.offsetWidth;
  root.classList.add('slide-open');
  slideOpenState = true;
  mobarReturn.setAttribute('aria-disabled', 'false');
  stopPreview();
}

function collapseSlide() {
  if (!slideOpenState) return;
  root.classList.remove('slide-open');
  slideOpenState = false;
  mobarReturn.setAttribute('aria-disabled', 'true');
  setTimeout(() => {
    if (!slideOpenState) slide.hidden = true;
  }, 500);
  setPreview(active);
  startPreview();
}

function rotateSlide(direction) {
  if (!slideOpenState || slideBusy) return;
  slideBusy = true;
  slide.classList.add('is-turn-out');
  setTimeout(() => {
    setActive(active + direction);
    fillSlide();
    slide.classList.remove('is-turn-out');
    slide.classList.add('is-turn-in');
    void slide.offsetWidth;
    slide.classList.remove('is-turn-in');
    setTimeout(() => { slideBusy = false; }, 460);
  }, 280);
}

mobarReturn.setAttribute('aria-disabled', 'true');
mobarReturn.addEventListener('click', collapseSlide);

nextBtn.addEventListener('click', () => {
  if (!mobileQuery.matches) return;
  if (slideOpenState) rotateSlide(1);
  else expandSlide();
});

mcard.addEventListener('click', expandSlide);
mcard.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    expandSlide();
  }
});

slideOpen.addEventListener('click', () => openCase(active));

let swipe = null;
let lastSwipeAt = 0;
slide.addEventListener('pointerdown', (e) => {
  swipe = { x: e.clientX, y: e.clientY };
});
slide.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) {
    lastSwipeAt = performance.now();
    rotateSlide(dx < 0 ? 1 : -1);
  }
  swipe = null;
});
slide.addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  if (performance.now() - lastSwipeAt < 500) return;
  openCase(active);
});

/* index preview cycling */

function setPreview(i) {
  preview = MOD(i, PROJECTS.length);
  mcardImgs.forEach((img, n) => img.classList.toggle('is-on', n === preview));
}

function startPreview() {
  stopPreview();
  if (reducedMotion.matches || slideOpenState || document.hidden || !mobileQuery.matches) return;
  previewTimer = setInterval(() => setPreview(preview + 1), 1600);
}

function stopPreview() {
  clearInterval(previewTimer);
  previewTimer = 0;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPreview();
  else if (!slideOpenState) startPreview();
});

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) stopPreview();
  else startPreview();
});

mobileQuery.addEventListener('change', () => {
  if (!mobileQuery.matches) {
    stopPreview();
    if (slideOpenState) {
      root.classList.remove('slide-open');
      slideOpenState = false;
      slide.hidden = true;
    }
  } else {
    applyHull(null);
    if (!slideOpenState) startPreview();
  }
});

/* --------------------------------------------------------------- project list */

/* Clicking a row or scrolling one notch rolls the block a quarter turn per
   project. A jump of several rows is animated as that many quarter turns. */

async function goTo(target) {
  target = MOD(target, PROJECTS.length);
  if (rolling || target === active || dlg.open) return;

  if (reducedMotion.matches || !sceneCtl) {
    setActive(target);
    return;
  }

  rolling = true;
  const diff = target - active;
  const dir = Math.sign(diff);
  for (let n = 0; n < Math.abs(diff); n += 1) {
    if (dlg.open) break;
    await sceneCtl.step(dir);
    if (dlg.open) break;
    setActive(active + dir, { syncScene: false });
  }
  rolling = false;
}

async function stepBy(dir) {
  if (rolling || mobileQuery.matches || dlg.open) return;
  if (reducedMotion.matches || !sceneCtl) {
    setActive(active + dir);
    return;
  }
  rolling = true;
  await sceneCtl.step(dir);
  setActive(active + dir, { syncScene: false });
  rolling = false;
}

navButtons.forEach((btn, i) => {
  btn.addEventListener('click', () => {
    if (i === active) openCase(i);
    else goTo(i);
  });
});

document.querySelector('.projects')?.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
  goTo(active + dir);
  navButtons[MOD(active + dir, PROJECTS.length)].focus();
});

window.addEventListener('wheel', (e) => {
  if (mobileQuery.matches || dlg.open || aboutCard.matches(':popover-open')) return;
  if (e.ctrlKey || e.metaKey || !e.deltaY) return;
  const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
  wheelAcc += delta;
  if (Math.abs(wheelAcc) < 42) return;
  const dir = wheelAcc > 0 ? 1 : -1;
  wheelAcc = 0;
  stepBy(dir);
}, { passive: true });

stage.addEventListener('click', (e) => {
  if (e.target.closest('button, a')) return;
  if (mobileQuery.matches || aboutCard.matches(':popover-open')) return;
  openCase(active);
});

/* ------------------------------------------------------------------ cursor */

function moveCursor(x, y) {
  lastPointer = { x, y };
  cursor.style.transform = `translate3d(${x + 15}px, ${y + 17}px, 0)`;
}

function cursorFor(target) {
  if (!finePointer.matches) return;
  const blocked = target.closest('.topbar, .mobar, .case__bar, .about-card, .mcard, .mslide__foot, .pill');
  const inCase = dlg.open && target.closest('.case__scroll');
  const inStage = target.closest('.stage');
  if (blocked || (!inCase && !inStage)) {
    cursor.classList.remove('is-on');
    return;
  }
  cursor.classList.add('is-on');
  if (dlg.open) {
    cursor.classList.add('is-tag');
    cursorLabel.textContent = project(active).name.toUpperCase();
  } else {
    const link = target.closest('.project-link');
    cursor.classList.remove('is-tag');
    cursorLabel.textContent = link && navButtons.indexOf(link) !== active ? 'select project' : 'view project';
  }
}

if (finePointer.matches) {
  document.addEventListener('pointermove', (e) => {
    moveCursor(e.clientX, e.clientY);
    cursorFor(e.target);
  }, { passive: true });
  document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
  window.addEventListener('blur', () => cursor.classList.remove('is-on'));
}

/* -------------------------------------------------------------- case scroll */

/* the two full-page captures scroll on their own; no case-level parallax */

/* ------------------------------------------------------------------- clock */

function tickClock() {
  if (!clockEl) return;
  const now = new Date();
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  clockEl.textContent = 'MYT ' + time;
  clockEl.dateTime = now.toISOString();
}
tickClock();
setInterval(tickClock, 30000);

/* -------------------------------------------------------------------- boot */

setActive(0);
setPreview(0);
startPreview();

function preloadStills() {
  let done = 0;
  const total = PROJECTS.length;
  for (const p of PROJECTS) {
    const img = new Image();
    const step = () => {
      done += 1;
      setProgress(done / total);
      if (done === total) finishLoading();
    };
    img.onload = step;
    img.onerror = step;
    img.src = p.shot;
  }
}

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

if (mobileQuery.matches) {
  preloadStills();
} else if (!hasWebGL) {
  showFallback();
} else {
  import('./scene.js')
    .then(({ createScene }) => {
      sceneCtl = createScene({
        canvas,
        projects: PROJECTS,
        onProgress: setProgress,
        onHull: applyHull,
        onReady: () => {
          sceneCtl?.setProject(active);
          finishLoading();
        },
        onError: showFallback,
      });
      window.__portfolio = sceneCtl;
    })
    .catch(showFallback);
}

setTimeout(() => {
  if (!loaded) finishLoading();
}, 9000);
