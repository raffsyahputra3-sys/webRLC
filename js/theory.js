/* ---------- Daftar isi teori ---------- */
    const tocToggle = document.getElementById('toc-toggle');
    const tocList = document.getElementById('toc-list');
    const tocChevron = document.getElementById('toc-chevron');
    const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

    tocToggle.addEventListener('click', () => {
      const hidden = tocList.classList.toggle('hidden');
      tocToggle.setAttribute('aria-expanded', String(!hidden));
      tocChevron.classList.toggle('rotate-180', !hidden);
    });

    const tocCurrent = document.getElementById('toc-current');
    if (tocCurrent && 'IntersectionObserver' in window) {
      const titles = {};
      document.querySelectorAll('#toc-list a[href^="#sec-"]').forEach((a) => { titles[a.getAttribute('href').slice(1)] = a.textContent.trim(); });
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting && titles[en.target.id]) tocCurrent.textContent = titles[en.target.id]; });
      }, { rootMargin: '-30% 0px -60% 0px' });
      Object.keys(titles).forEach((id) => { const sec = document.getElementById(id); if (sec) io.observe(sec); });
    }

    document.querySelectorAll('#toc-list a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.querySelector(link.getAttribute('href'));
        if (!target) return;
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (!isDesktop()) {
          tocList.classList.add('hidden');
          tocToggle.setAttribute('aria-expanded', 'false');
          tocChevron.classList.remove('rotate-180');
        }
      });
    });

    /* ---------- Mini-simulasi Bab 2: phasor & gelombang sinus ---------- */
    (function initSim() {
      const $ = (id) => document.getElementById(id);
      if (!$('sim-wave') || !$('sim-circle')) return;

      const theoryView = $('theory-view');

      // Geometri lingkaran (kiri)
      const CX = 130, CY = 130, R = 90, ARC_R = 28;
      // Geometri gelombang (kanan): sumbu x = sudut ωt 0..720°
      const X0 = 56, XW = 330, SPAN = 720, PX = XW / SPAN, YMID = 130, AMP = 90;
      const SPEED = 90; // derajat per detik (sengaja pelan)

      const sim = { theta: 0, alpha: 0, playing: true };
      let last = null;

      const rad = (d) => (d * Math.PI) / 180;
      const f = (n) => n.toFixed(1);
      const wx = (a) => X0 + a * PX;
      const wy = (a, th) => YMID - AMP * Math.sin(rad(a + th));

      const el = {
        phasor: $('sim-phasor'), proj: $('sim-proj'), drop: $('sim-drop'), arc: $('sim-arc'), vmLabel: $('sim-vm-label'),
        faint: $('sim-wave-faint'), solid: $('sim-wave-solid'), dot: $('sim-dot'), guide: $('sim-dot-guide'),
        tl: $('sim-t-l'), tr: $('sim-t-r'), tg1: $('sim-t-g1'), tg2: $('sim-t-g2'), tLabel: $('sim-t-label'),
        thetaOut: $('sim-theta-out'), wtOut: $('sim-wt-out'), phiOut: $('sim-phi-out'), vOut: $('sim-v-out'),
        slider: $('sim-theta'), play: $('sim-play'), icoPlay: $('sim-ico-play'), icoPause: $('sim-ico-pause'), playText: $('sim-play-text'),
      };

      function curve(th, upTo) {
        let d = '';
        for (let a = 0; a < upTo; a += 4) {
          d += (d ? 'L' : 'M') + f(wx(a)) + ' ' + f(wy(a, th)) + ' ';
        }
        d += (d ? 'L' : 'M') + f(wx(upTo)) + ' ' + f(wy(upTo, th));
        return d;
      }

      function render() {
        const th = sim.theta, a = sim.alpha;
        const phi = (((a + th) % 360) + 360) % 360;
        const r = rad(phi);
        const tx = CX + R * Math.cos(r);
        const ty = CY - R * Math.sin(r);

        // Lingkaran + phasor
        el.phasor.setAttribute('x2', f(tx));
        el.phasor.setAttribute('y2', f(ty));
        el.proj.setAttribute('x1', f(tx));
        el.proj.setAttribute('y1', f(ty));
        el.proj.setAttribute('y2', f(ty));
        el.drop.setAttribute('x1', f(tx));
        el.drop.setAttribute('y1', f(ty));
        el.drop.setAttribute('x2', f(tx));
        el.drop.setAttribute('y2', String(CY));

        if (phi < 0.5) {
          el.arc.setAttribute('d', '');
        } else {
          const ex = CX + ARC_R * Math.cos(r), ey = CY - ARC_R * Math.sin(r);
          el.arc.setAttribute('d', 'M ' + (CX + ARC_R) + ' ' + CY + ' A ' + ARC_R + ' ' + ARC_R + ' 0 ' + (phi > 180 ? 1 : 0) + ' 0 ' + f(ex) + ' ' + f(ey));
        }

        const mx = CX + 0.5 * R * Math.cos(r), my = CY - 0.5 * R * Math.sin(r);
        el.vmLabel.setAttribute('x', f(mx + 12 * Math.sin(r)));
        el.vmLabel.setAttribute('y', f(my + 12 * Math.cos(r)));

        // Gelombang: bagian yang sudah terbentuk (solid) dan sisanya (putus-putus)
        el.faint.setAttribute('d', curve(th, SPAN));
        el.solid.setAttribute('d', curve(th, a));

        const dx = wx(a), dy = wy(a, th);
        el.dot.setAttribute('cx', f(dx));
        el.dot.setAttribute('cy', f(dy));
        el.guide.setAttribute('x1', String(X0));
        el.guide.setAttribute('y1', f(dy));
        el.guide.setAttribute('x2', f(dx));
        el.guide.setAttribute('y2', f(dy));

        // Panah periode T: dari puncak ke puncak
        const x1 = (((90 - th) % 360) + 360) % 360;
        const p1 = wx(x1), p2 = wx(x1 + 360), mid = (p1 + p2) / 2, ay = 28;
        el.tl.setAttribute('x1', f(mid)); el.tl.setAttribute('x2', f(p1 + 1)); el.tl.setAttribute('y1', String(ay)); el.tl.setAttribute('y2', String(ay));
        el.tr.setAttribute('x1', f(mid)); el.tr.setAttribute('x2', f(p2 - 1)); el.tr.setAttribute('y1', String(ay)); el.tr.setAttribute('y2', String(ay));
        el.tg1.setAttribute('x1', f(p1)); el.tg1.setAttribute('x2', f(p1));
        el.tg2.setAttribute('x1', f(p2)); el.tg2.setAttribute('x2', f(p2));
        el.tLabel.setAttribute('x', f(mid));

        // Pembacaan angka
        const s = Math.sin(r);
        el.thetaOut.textContent = th + '°';
        el.wtOut.textContent = Math.round(a) + '°';
        el.phiOut.textContent = Math.round(phi) + '°';
        el.vOut.textContent = (s >= 0 ? '+' : '−') + Math.abs(s).toFixed(2).replace('.', ',') + ' Vm';
      }

      function setPlaying(p) {
        sim.playing = p;
        last = null;
        el.icoPause.classList.toggle('hidden', !p);
        el.icoPlay.classList.toggle('hidden', p);
        el.playText.textContent = p ? 'Pause' : 'Play';
        el.play.setAttribute('aria-label', p ? 'Jeda animasi' : 'Putar animasi');
      }

      el.play.addEventListener('click', () => setPlaying(!sim.playing));
      el.slider.addEventListener('input', () => {
        sim.theta = Number(el.slider.value) || 0;
        render();
      });

      function tick(ts) {
        if (sim.playing && !theoryView.classList.contains('hidden')) {
          if (last !== null) {
            const dt = Math.min(ts - last, 100);
            sim.alpha = (sim.alpha + (SPEED * dt) / 1000) % SPAN;
            render();
          }
          last = ts;
        } else {
          last = null;
        }
        requestAnimationFrame(tick);
      }

      // Hormati preferensi "kurangi gerakan"
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) sim.playing = false;
      setPlaying(sim.playing);
      render();
      requestAnimationFrame(tick);
    })();

    /* ---------- Pencarian glosarium ---------- */
    (function initGlossary() {
      const input = document.getElementById('glossary-search');
      const body = document.getElementById('glossary-body');
      const empty = document.getElementById('glossary-empty');
      if (!input || !body || !empty) return;

      // Teks baris tanpa duplikat MathML dari KaTeX
      function rowText(row) {
        const clone = row.cloneNode(true);
        clone.querySelectorAll('.katex-mathml').forEach((n) => n.remove());
        return clone.textContent.replace(/\s+/g, ' ').toLowerCase();
      }

      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        body.querySelectorAll('tr').forEach((row) => {
          const match = !q || rowText(row).includes(q);
          row.classList.toggle('hidden', !match);
          if (match) shown++;
        });
        empty.classList.toggle('hidden', shown !== 0);
      });
    })();

    /* ---------- Render KaTeX ---------- */
    window.addEventListener('DOMContentLoaded', () => {
      if (typeof renderMathInElement !== 'function') return;
      renderMathInElement(document.getElementById('theory-view'), {
        delimiters: [
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false },
          { left: '$$', right: '$$', display: true },
        ],
        throwOnError: false,
      });
    });
