/* Test probe. Only the test runner injects this — index.html never loads it. */

(() => {
  const canvas = document.getElementById('scene');
  const probe = document.createElement('button');
  probe.id = '__probe';
  probe.hidden = true;
  document.body.append(probe);

  /* grab the extension before any loss: after a loss getExtension() returns null */
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  const ext = gl && gl.getExtension('WEBGL_lose_context');

  const snapshot = () => JSON.stringify(window.__portfolio?.audit() ?? null);

  const on = (name, fn) => probe.addEventListener(name, () => {
    try {
      probe.dataset.result = fn();
    } catch (err) {
      probe.dataset.result = 'ERR: ' + err.message;
    }
  });

  on('audit', snapshot);
  on('lose', () => (ext ? (ext.loseContext(), 'lost') : 'unsupported'));
  on('restore', () => (ext ? (ext.restoreContext(), 'restoring') : 'unsupported'));
  on('dispose', () => {
    window.__portfolio?.dispose();
    return snapshot();
  });
  on('click-next', () => {
    document.getElementById('next-project').click();
    return document.getElementById('mslide-title').textContent;
  });
  on('open-case', () => {
    document.querySelector('.project-link[aria-current="true"]').click();
    return document.getElementById('case-title').textContent;
  });
  on('close-case', () => {
    document.getElementById('case-return').click();
    return String(document.getElementById('case').open);
  });
})();
