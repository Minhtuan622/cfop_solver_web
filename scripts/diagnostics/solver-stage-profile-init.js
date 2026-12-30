(() => {
  // Only injected by the local diagnostic runner, not built or served by the app.
  const opening = window.__solverOpening;
  localStorage.setItem('cfop-language', 'vi');
  localStorage.setItem('cfop-app-solver-settings-v1', JSON.stringify({
    crossColor: 'D', opening, lastLayer: 'auto', openingDepth: 8,
    openingFindResult: false, directNodeBudget: 5000, excludedSlots: [],
  }));
  const diag = window.__solverDiag = { attempts: [], workers: [], seq: 0, armed: false, pageTimeOrigin: performance.timeOrigin };
  const now = () => performance.now();
  const NativeWorker = window.Worker;
  class WatchedWorker extends NativeWorker {
    constructor(url, options) {
      super(url, options);
      const info = { id: ++diag.seq, url: String(url), constructed: now(), terminated: 0 };
      diag.workers.push(info);
      const origPost = this.postMessage.bind(this);
      this.postMessage = (data, ...rest) => {
        if (data?.command === 'solve' && diag.armed) {
          const a = diag.attempts.at(-1);
          a.dispatch = now(); a.workerId = info.id; a.request = data;
        }
        return origPost(data, ...rest);
      };
      const origTerminate = this.terminate.bind(this);
      this.terminate = () => { info.terminated = now(); origTerminate(); };
      this.addEventListener('message', event => {
        const data = event.data;
        if (data?.type === 'diagnostic-profile') {
          // Independent of armed/paint: this packet follows the normal reply.
          const match = diag.attempts.find(a => a.workerId === info.id && a.request?.id === data.requestId);
          if (match) match.profile = data;
          return;
        }
        const a = diag.attempts.at(-1);
        if (diag.armed && a?.workerId === info.id && a.request?.id === data?.id) {
          if (data.type === 'progress') {
            if (a.firstProgress === undefined) a.firstProgress = now();
            a.lastProgress = now();
          } else if (data.ok !== undefined) { a.reply = now(); a.result = data; }
        }
      });
    }
  }
  window.Worker = WatchedWorker;
  document.addEventListener('click', event => {
    const btn = event.target?.closest?.('button');
    if (!btn?.textContent?.includes('Giải khối của tôi') || !diag.armed) return;
    const a = diag.attempts.at(-1); if (a.click === undefined) a.click = now();
  }, true);
  const geometry = element => {
    if (!element) return null;
    const r = element.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height,
      intersectsViewport: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth };
  };
  const listen = () => new MutationObserver(() => {
    if (!diag.armed) return;
    const a = diag.attempts.at(-1);
    if (a.paintQueued || a.reply === undefined || !a.result?.ok) return;
    const moves = document.querySelector('[data-testid="follow-moves"]');
    const comp = [...document.querySelectorAll('section[aria-labelledby]')].find(section =>
      document.getElementById(section.getAttribute('aria-labelledby'))?.textContent?.trim() === 'So sánh lời giải CFOP');
    if (!moves || !comp || !moves.querySelector('button') || !moves.offsetWidth || !comp.offsetWidth) return;
    a.visible = now(); a.paintQueued = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      a.paint = now();
      a.moves = [...moves.querySelectorAll('button')].map(x => x.textContent?.trim());
      a.geometry = { moves: geometry(moves), verifiedComparison: geometry(comp), stage: geometry(document.querySelector('[data-follow-stage]')) };
      diag.armed = false;
    }));
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  if (document.documentElement) listen(); else document.addEventListener('DOMContentLoaded', listen, { once: true });
})();
