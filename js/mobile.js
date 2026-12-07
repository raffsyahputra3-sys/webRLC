/* ---------- Penyesuaian tampilan HP ---------- */
(function () {
  // Navigasi bawah: pindah view dan tandai yang aktif
  const navBtns = document.querySelectorAll('#bottom-nav [data-nav]');
  navBtns.forEach((b) => b.addEventListener('click', () => showView(b.dataset.nav)));
  function markNav(viewId) {
    navBtns.forEach((b) => {
      if (b.dataset.nav === viewId) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }
  document.addEventListener('vlab:view', (e) => markNav(e.detail));
  markNav('home-view');

  // Ringkasan hasil Lab: salin teks Z, I, φ dari panel hasil
  const mirrors = document.querySelectorAll('[data-mirror]');
  const sync = () => mirrors.forEach((m) => {
    const src = document.getElementById(m.dataset.mirror);
    if (src) m.textContent = src.textContent.trim() || '-';
  });
  const obs = new MutationObserver(sync);
  mirrors.forEach((m) => {
    const src = document.getElementById(m.dataset.mirror);
    if (src) obs.observe(src, { childList: true, characterData: true, subtree: true });
  });
  sync();

  // Tombol lompat (mis. ke grafik)
  document.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => {
    const t = document.getElementById(b.dataset.jump);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
})();

/* ---------- Lembar pilihan (pengganti confirm) ----------
   vlabChoose({ title, text, options: [{ value, label, sub, primary }] }) -> Promise<value | null> */
window.vlabChoose = function (cfg) {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', cfg.title || 'Pilih');
    wrap.innerHTML =
      '<div class="sheet modal-pop w-full max-w-sm bg-white dark:bg-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-6">' +
        '<div class="sm:hidden mx-auto -mt-1 mb-4 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></div>' +
        '<h2 data-t class="text-lg font-extrabold"></h2>' +
        '<p data-x class="text-sm text-slate-500 dark:text-slate-400 mt-1"></p>' +
        '<div data-opts class="mt-4 space-y-2"></div>' +
        '<button type="button" data-cancel class="mt-3 w-full py-2.5 rounded-xl text-sm font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">Batal</button>' +
      '</div>';
    wrap.querySelector('[data-t]').textContent = cfg.title || '';
    wrap.querySelector('[data-x]').textContent = cfg.text || '';
    const box = wrap.querySelector('[data-opts]');
    (cfg.options || []).forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'w-full text-left px-4 py-3 rounded-xl border-2 transition-colors ' + (o.primary
        ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25'
        : 'border-slate-200 dark:border-slate-700 hover:border-sky-500');
      const l = document.createElement('span');
      l.className = 'block font-extrabold text-sm' + (o.primary ? ' text-sky-700 dark:text-sky-300' : '');
      l.textContent = o.label;
      b.appendChild(l);
      if (o.sub) {
        const s = document.createElement('span');
        s.className = 'block text-xs text-slate-500 dark:text-slate-400 mt-0.5';
        s.textContent = o.sub;
        b.appendChild(s);
      }
      b.addEventListener('click', () => close(o.value));
      box.appendChild(b);
    });
    function onKey(e) { if (e.key === 'Escape') close(null); }
    function close(v) {
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      document.body.classList.remove('overflow-hidden');
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(v);
    }
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(null); });
    wrap.querySelector('[data-cancel]').addEventListener('click', () => close(null));
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    document.body.classList.add('overflow-hidden');
    const first = box.querySelector('button');
    if (first) first.focus();
  });
};
