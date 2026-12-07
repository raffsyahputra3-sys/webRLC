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
