    const VIEW_IDS = ['home-view', 'theory-view', 'lab-view', 'quiz-view'];
    const KEY_NAME = 'vlab-user-name';
    const KEY_EMAIL = 'vlab-user-email';
    const root = document.documentElement;

    let currentView = 'home-view';
    let pendingView = null;   // view yang dituju sebelum diminta login
    let memUser = null;       // cadangan bila localStorage tidak tersedia

    lucide.createIcons();

    /* ---------- Dark mode ---------- */
    try {
      if (localStorage.getItem('vlab-theme') === 'dark') root.classList.add('dark');
    } catch (e) {}

document.getElementById('theme-toggle').addEventListener('click', () => {
  const isDark = root.classList.toggle('dark');
  try { localStorage.setItem('vlab-theme', isDark ? 'dark' : 'light'); } catch (e) {}
  if (window.vlabLabRefresh) window.vlabLabRefresh();
});

    /* ---------- Data pengguna ---------- */
    function getUser() {
      try {
        const name = localStorage.getItem(KEY_NAME);
        if (name) return { name, email: localStorage.getItem(KEY_EMAIL) || '' };
      } catch (e) {}
      return memUser;
    }
    function saveUser(name, email) {
      memUser = { name, email };
      try {
        localStorage.setItem(KEY_NAME, name);
        localStorage.setItem(KEY_EMAIL, email);
      } catch (e) {}
    }
    function clearUser() {
      memUser = null;
      try {
        localStorage.removeItem(KEY_NAME);
        localStorage.removeItem(KEY_EMAIL);
      } catch (e) {}
    }

    /* ---------- Header: Masuk / Halo, [Nama]! ---------- */
    const loginBtn = document.getElementById('login-btn');
    const userMenu = document.getElementById('user-menu');
    const userBtn = document.getElementById('user-btn');
    const userLabel = document.getElementById('user-label');
    const userDropdown = document.getElementById('user-dropdown');

    function renderAuth() {
      const user = getUser();
      if (user) {
        userLabel.textContent = 'Halo, ' + user.name + '!';
        loginBtn.classList.add('hidden');
        userMenu.classList.remove('hidden');
      } else {
        userMenu.classList.add('hidden');
        loginBtn.classList.remove('hidden');
      }
      closeDropdown();
    }

    function closeDropdown() {
      userDropdown.classList.add('hidden');
      userBtn.setAttribute('aria-expanded', 'false');
    }
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = userDropdown.classList.toggle('hidden') === false;
      userBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!userMenu.contains(e.target)) closeDropdown();
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      clearUser();
      renderAuth();
      if (currentView === 'quiz-view') showView('home-view');
    });

    /* ---------- Modal login ---------- */
    const modal = document.getElementById('login-modal');
    const form = document.getElementById('login-form');
    const nameInput = document.getElementById('login-name');
    const emailInput = document.getElementById('login-email');
    const errorEl = document.getElementById('login-error');

    function openLoginModal() {
      errorEl.classList.add('hidden');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.body.classList.add('overflow-hidden');
      setTimeout(() => nameInput.focus(), 50);
    }
    function closeLoginModal(clearPending = true) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.body.classList.remove('overflow-hidden');
      if (clearPending) pendingView = null;
    }

    loginBtn.addEventListener('click', () => openLoginModal());
    document.getElementById('login-close').addEventListener('click', () => closeLoginModal());
    modal.addEventListener('click', (e) => { if (e.target === modal) closeLoginModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!modal.classList.contains('hidden')) closeLoginModal();
      closeDropdown();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      if (!name) {
        errorEl.textContent = 'Nama panggilan tidak boleh kosong.';
        errorEl.classList.remove('hidden');
        nameInput.focus();
        return;
      }
      saveUser(name, email);
      form.reset();
      closeLoginModal(false);
      renderAuth();
      if (pendingView) {
        const target = pendingView;
        pendingView = null;
        showView(target);
      }
    });

    /* ---------- Navigasi antar view ---------- */
    const backBtn = document.getElementById('back-btn');
    backBtn.addEventListener('click', () => showView('home-view'));

    function showView(viewId) {
      // Kuis hanya untuk pengguna yang sudah login
      if (viewId === 'quiz-view' && !getUser()) {
        pendingView = 'quiz-view';
        openLoginModal();
        return;
      }
      VIEW_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (id === viewId) {
          el.classList.remove('hidden', 'view-enter');
          void el.offsetWidth; // restart animasi
          el.classList.add('view-enter');
        } else {
          el.classList.add('hidden');
        }
      });
            currentView = viewId;
      document.dispatchEvent(new CustomEvent('vlab:view', { detail: viewId }));
      if (viewId === 'quiz-view' && window.vlabQuizOpen) window.vlabQuizOpen();

            if (viewId === 'lab-view') {
        setTimeout(() => {
          if (window.Chart && Chart.getChart("rlcChart")) {
            Chart.getChart("rlcChart").resize();
          }
          if (window.renderMathInElement) {
            renderMathInElement(document.getElementById('lab-view'));
          }
        }, 100); 
      }

      // Tombol Kembali di header: hanya di Teori / Lab / Kuis
      const onHome = viewId === 'home-view';
      backBtn.classList.toggle('hidden', onHome);
      backBtn.classList.toggle('inline-flex', !onHome);

      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    document.querySelectorAll('[data-target]').forEach((card) => {
      const go = () => showView(card.dataset.target);
      card.addEventListener('click', go);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });

    document.getElementById('start-btn').addEventListener('click', () => {
      document.getElementById('menu-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

renderAuth();
