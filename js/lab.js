/* ========================================================
       LOGIKA LAB RLC INTERAKTIF (SERI / PARALEL, GRAFIK, DATA)
       ======================================================== */
    (function initLabRLC() {
      const labView = document.getElementById('lab-view');
      if (!labView) return;

      // --- 1. State & Konfigurasi ---
      let isParallel = false;
      let currentChartMode = 'time'; // 'time' atau 'freq'
      let chartInstance = null;
            const LOG_KEY = 'vlab-lab-log-v2';
      let dataLog = [];   // tiap baris: { id, R, L, C, f, Z, I, phi }, semuanya angka
      let nextId = 1;
      let lastCalc = null;
      let undoTimer = null;
      const V_peak = 10; // Tegangan sumber diasumsikan 10V

      // Elemen DOM
      const el = {
        btnSeri: document.getElementById('btn-seri'),
        btnParalel: document.getElementById('btn-paralel'),
        svg: document.getElementById('circuit-svg'),
        canvas: document.getElementById('rlcChart'),
        caption: document.getElementById('chart-caption'),
        tabTime: document.getElementById('tab-time'),
        tabFreq: document.getElementById('tab-freq'),
        btnRes: document.getElementById('btn-resonansi'),
        btnRecord: document.getElementById('btn-record'),
        btnClear: document.getElementById('btn-clear'),
        tbody: document.getElementById('table-body')
      };

      // Input & Slider
      const inputs = {
        R: { slider: document.getElementById('sliderR'), num: document.getElementById('numR'), picker: document.getElementById('pick-R'), out: document.getElementById('outR') },
        L: { slider: document.getElementById('sliderL'), num: document.getElementById('numL'), picker: document.getElementById('pick-L'), out: document.getElementById('outL') },
        C: { slider: document.getElementById('sliderC'), num: document.getElementById('numC'), picker: document.getElementById('pick-C'), out: document.getElementById('outC') },
        f: { slider: document.getElementById('sliderF'), num: document.getElementById('numF'), picker: null, out: document.getElementById('outF') }
      };

      // Output Hasil
      const out = {
        XL: document.getElementById('outXL'), XC: document.getElementById('outXC'),
        Z: document.getElementById('outZ'), I: document.getElementById('outI'),
        phi: document.getElementById('outPhi'), type: document.getElementById('outType')
      };

      // --- 2. Gambar Skema Rangkaian (SVG) ---
                 function drawCircuit() {
        Circuit.draw(el.svg, isParallel);
      }

function drawPhasor(phi_deg, d) {
  const svg = document.getElementById('phasor-svg');
  if (!svg) return;
  const legend = document.getElementById('phasor-legend');

  const W = 320, H = 240, PAD = 46;
  const PAD_X = 58; // [Perbaikan 3] margin horizontal lebih lebar agar label acuan tidak menabrak titik asal
  const COL = { V: '#0ea5e9', I: '#ef4444', R: '#10b981', L: '#f59e0b', C: '#8b5cf6' };
  const REF_COL = COL.I; // [Perbaikan 2] arus selalu merah, konsisten dengan grafik osiloskop
  const nf = (x) => String(Number(x.toPrecision(3)));
  const phi = phi_deg * Math.PI / 180;
  const sym = isParallel ? 'I' : 'V';
  const unit = isParallel ? 'A' : 'V';
  const TINY_PX = 8;
  const halo = document.documentElement.classList.contains('dark') ? '#1e293b' : '#ffffff';

  // 1) Vektor dalam koordinat matematika (x kanan, y atas). Besaran yang SAMA di semua
  //    komponen dijadikan acuan di sumbu horizontal: arus I (seri) atau tegangan V (paralel).
  //    Sudut phi selalu = sudut V relatif terhadap I (positif = induktif).
  let segs, total, ref, thT;
  if (!isParallel) {
    segs = [
      { k: 'R', len: d.I * d.R,  ang: 0 },
      { k: 'L', len: d.I * d.XL, ang: Math.PI / 2 },
      { k: 'C', len: d.I * d.XC, ang: -Math.PI / 2 }
    ];
    total = { k: 'V' };
    ref = { name: 'I (acuan)', col: REF_COL };
    thT = phi;                 // V berada phi di atas I
  } else {
    segs = [
      { k: 'R', len: V_peak / d.R,  ang: 0 },
      { k: 'L', len: V_peak / d.XL, ang: -Math.PI / 2 },
      { k: 'C', len: V_peak / d.XC, ang: Math.PI / 2 }
    ];
    total = { k: 'I' };
    ref = { name: 'V (acuan)', col: COL.V };
    thT = -phi;                // I berada phi di bawah V (tertinggal)
  }

    segs = ['R', 'L', 'C'].map((k) => ({ k, len: Math.hypot(d.parts[k].re, d.parts[k].im), ang: Math.atan2(d.parts[k].im, d.parts[k].re) }));
  // 2) Titik-titik, lalu satu skala linear agar poligon muat di kanvas
  const pts = [{ x: 0, y: 0 }];
  segs.forEach((s) => {
    const p = pts[pts.length - 1];
    pts.push({ x: p.x + s.len * Math.cos(s.ang), y: p.y + s.len * Math.sin(s.ang) });
  });
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const bw = Math.max(maxX - minX, 1e-12), bh = Math.max(maxY - minY, 1e-12);
  const k = Math.min((W - 2 * PAD_X) / bw, (H - 2 * PAD) / bh); // [Perbaikan 3]
  const cx0 = (minX + maxX) / 2, cy0 = (minY + maxY) / 2;
  const P = pts.map((p) => ({ x: W / 2 + (p.x - cx0) * k, y: H / 2 - (p.y - cy0) * k }));
  const O = P[0], END = P[P.length - 1];
  const cen = { x: P.reduce((s, p) => s + p.x, 0) / P.length, y: P.reduce((s, p) => s + p.y, 0) / P.length };

  // 3) Alat gambar
const arrow = (x1, y1, x2, y2, col, w, op = 1) => {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (len < 0.5) return '';
  const ux = dx / len, uy = dy / len;
  const h = Math.min(8, len * 0.4);
  const bx = x2 - ux * h, by = y2 - uy * h;
  const px = -uy * h * 0.45, py = ux * h * 0.45;
  return `<g opacity="${op}">` +
    `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>` +
    `<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}" fill="${col}"/>` +
    `</g>`;
};
  const normal = (mx, my, ux, uy) => {          // tegak lurus, menjauhi pusat poligon
    let nx = uy, ny = -ux;
    if ((mx - cen.x) * nx + (my - cen.y) * ny < 0) { nx = -nx; ny = -ny; }
    return [nx, ny];
  };
  const placed = [];
  let labels = '';
  const text = (x, y, html, col, size, anchor) => {
    labels += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" font-weight="800" fill="${col}" stroke="${halo}" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" text-anchor="${anchor || 'middle'}" dominant-baseline="middle">${html}</text>`;
  };
  // Semua vektor diberi label; coba beberapa posisi sampai tidak bertabrakan
  const putLabel = (mx, my, nx, ny, html, col) => {
    const cands = [];
    // Jarak yang lebih jauh agar tidak menumpuk
    [20, 30, 40, 50, 60].forEach((dd) => { cands.push([mx + nx * dd, my + ny * dd], [mx - nx * dd, my - ny * dd]); });
    // Pilihan cadangan
    cands.push([mx, my - 26], [mx, my + 26], [mx - 26, my], [mx + 26, my]);
    
    const ok = (c) => c[0] > 14 && c[0] < W - 14 && c[1] > 10 && c[1] < H - 10 && !placed.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 28);
    const pick = cands.find(ok) || cands[0];
    placed.push(pick);
    text(pick[0], pick[1], html, col, 12);
  };

  // 4) Gambar
  let body = `<line x1="8" y1="${O.y.toFixed(1)}" x2="${W - 8}" y2="${O.y.toFixed(1)}" stroke="${ref.col}" stroke-width="1" stroke-dasharray="4 4" opacity=".55"/>`;
  // label acuan di kiri titik asal (sisi ini tidak pernah dilewati vektor)
  text(6, O.y + 10, ref.name, ref.col, 10, 'start');
  placed.push([34, O.y + 10]);

  // Busur dan label sudut fase, ditempatkan lebih dulu agar label lain menghindarinya
  const tdx = END.x - O.x, tdy = END.y - O.y, tlen = Math.hypot(tdx, tdy);
  if (Math.abs(phi_deg) >= 2 && tlen >= 6) {
    const th = thT, up = th > 0;
    const r = Math.min(28, Math.max(12, tlen * 0.45));
    const ex = O.x + r * Math.cos(th), ey = O.y - r * Math.sin(th);
    body += `<path d="M ${(O.x + r).toFixed(1)} ${O.y.toFixed(1)} A ${r} ${r} 0 0 ${up ? 0 : 1} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#8b5cf6" stroke-width="2"/>`;
    const half = Math.abs(th) / 2;
    const txt = `φ = ${phi_deg.toFixed(0).replace('-', '−')}°`;
    let px, py, anc = 'middle';
    if (Math.abs(phi_deg) >= 70) {
      // sudut hampir 90°: wedge sempit, label di sisi kiri resultan (sisi yang selalu kosong)
      const dd = Math.min(r + 22, tlen * 0.8);
      px = O.x + dd * Math.cos(th) - 9;
      py = O.y - dd * Math.sin(th);
      anc = 'end';
    } else if (Math.abs(phi_deg) >= 25) {
      // sudut lebar: label di dalam segitiga, sepanjang garis bagi sudut
      const dd = r + 14;
      px = O.x + dd * Math.cos(half);
      py = O.y + (up ? -1 : 1) * dd * Math.sin(half);
    } else {
      // sudut sempit: label tepat di sebelah busur, di sisi sumbu yang berlawanan
      px = O.x + r + 26;
      py = O.y + (up ? 14 : -14);
    }
    text(px, py, txt, '#8b5cf6', 11, anc);
    placed.push([anc === 'end' ? px - 22 : px, py]);
  }

  // Resultan (V sumber pada seri, I total pada paralel), digambar di bawah vektor komponen
  if (tlen >= 2) {
    body += arrow(O.x, O.y, END.x, END.y, COL[total.k], 2);
    const mx = (O.x + END.x) / 2, my = (O.y + END.y) / 2;
    const [nx, ny] = normal(mx, my, tdx / tlen, tdy / tlen);
    putLabel(mx, my, nx, ny, total.k, COL[total.k]);
  }

// Vektor komponen, digambar ujung ke pangkal (tanpa pergeseran).
// L dan C segaris tapi berlawanan arah, jadi yang lebih panjang digambar
// lebih tebal di bawah, yang lebih pendek lebih tipis di atasnya.
const longLC = segs[1].len >= segs[2].len ? 1 : 2;
[0, longLC, 3 - longLC].forEach((i) => {
  const s = segs[i];
  const a = P[i], b = P[i + 1];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len, uy = dy / len;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const [nx, ny] = normal(mx, my, ux, uy);
  const w = i === longLC ? 5 : 2.5;
  body += arrow(a.x, a.y, b.x, b.y, COL[s.k], w, i === longLC ? 0.5 : 1);
    putLabel(mx, my, nx, ny, `${sym}<tspan baseline-shift="sub" font-size="0.75em">${s.k}</tspan>`, COL[s.k]);
});

  svg.innerHTML = body + labels;

  // 5) Legenda ringkas: satu daftar, nilai + bar ukuran relatif
  if (legend) {
    const sub = (s, kk) => `${s}<sub>${kk}</sub>`;
    const row = (col, html, val, frac) =>
      `<div class="flex items-center gap-2">
         <span class="inline-block w-3 h-1.5 rounded-full shrink-0" style="background:${col}"></span>
         <span class="w-8 shrink-0" style="color:${col}">${html}</span>
         <span class="font-mono font-semibold text-slate-600 dark:text-slate-300 w-32 shrink-0">${val}</span>
         ${frac === null ? '' : `<span class="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><span class="block h-full rounded-full" style="width:${Math.max(frac * 100, 2).toFixed(1)}%;background:${col}"></span></span>`}
       </div>`;

    const maxLen = Math.max(...segs.map((s) => s.len));
    // Kalimat penjelas sudut fase: kata-kata + warna yang sama dengan "Sifat Rangkaian" di panel hasil
    const pd = Math.round(phi_deg), apd = Math.abs(pd);
    let meaning, mcls;
    if (phi_deg > 1) {
      meaning = `Arus <strong>tertinggal</strong> ${apd}° dari tegangan, jadi rangkaian <strong>induktif</strong> (φ = +${apd}°).`;
      mcls = 'text-amber-500';
    } else if (phi_deg < -1) {
      meaning = `Arus <strong>mendahului</strong> tegangan ${apd}°, jadi rangkaian <strong>kapasitif</strong> (φ = −${apd}°).`;
      mcls = 'text-purple-500';
    } else {
      meaning = 'Arus dan tegangan hampir <strong>sefase</strong>, jadi rangkaian <strong>resistif</strong> (φ ≈ 0°).';
      mcls = 'text-emerald-500';
    }
    let html = `<p class="font-semibold text-slate-500 dark:text-slate-400">${isParallel
      ? 'Acuan: V (sama di semua cabang). Disambung R → L → C = I.'
      : 'Acuan: I (sama di semua komponen). Disambung R → L → C = V.'}</p>`;
    html += `<p class="font-bold ${mcls}">${meaning}</p>`;
    if (isParallel) {
      html += row(COL.V, 'V', `${nf(V_peak)} V (acuan)`, null);
      html += row(COL.I, 'I', `${nf(d.I)} A`, null);
    } else {
      html += row(COL.V, 'V', `${nf(V_peak)} V`, null);
      html += row(REF_COL, 'I', `${nf(d.I)} A (acuan)`, null);
    }
    html += '<div class="border-t border-slate-200 dark:border-slate-700 my-1.5"></div>';
    segs.forEach((s) => { html += row(COL[s.k], sub(sym, s.k), `${nf(s.len)} ${unit}`, s.len / maxLen); });

    const notes = [];
    if (Math.abs(phi_deg) < 1) {
      notes.push(isParallel
        ? (LabMode.isReal() ? 'Resonansi paralel: bagian reaktif I<sub>L</sub> dan I<sub>C</sub> saling meniadakan, sehingga arus total sefase dengan V.' : 'Resonansi paralel: I<sub>L</sub> dan I<sub>C</sub> saling meniadakan, sehingga arus total minimum (sama dengan I<sub>R</sub>).')
        : (LabMode.isReal() ? 'Resonansi seri: bagian reaktif V<sub>L</sub> dan V<sub>C</sub> saling meniadakan, sehingga tegangan sumber hanya jatuh pada hambatan (R + DCR + ESR).' : (LabMode.isReal() ? 'Resonansi seri: bagian reaktif V<sub>L</sub> dan V<sub>C</sub> saling meniadakan, sehingga tegangan sumber hanya jatuh pada hambatan (R + DCR + ESR).' : 'Resonansi seri: V<sub>L</sub> dan V<sub>C</sub> saling meniadakan, sehingga V sama dengan V<sub>R</sub>.')));
    } else if (isParallel && Math.max(segs[1].len, segs[2].len) > d.I * 1.001) {
      notes.push('Normal: I<sub>L</sub> dan I<sub>C</sub> berlawanan arah, jadi saling mengurangi.');
    } else if (!isParallel && Math.max(segs[1].len, segs[2].len) > V_peak * 1.001) {
      notes.push('Normal: V<sub>L</sub> dan V<sub>C</sub> bisa lebih besar dari V sumber karena berlawanan arah, jadi saling mengurangi.');
    }
    const tiny = segs.filter((s) => s.len * k < TINY_PX).map((s) => sub(sym, s.k));
    if (tiny.length) notes.push(`${tiny.join(', ')} sangat kecil; lihat nilainya di daftar.`);

    if (notes.length) {
      html += `<div class="mt-2 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 px-3 py-2 space-y-1 font-semibold text-slate-500 dark:text-slate-400">${notes.map((n) => `<p>${n}</p>`).join('')}</div>`;
    }
    legend.className = 'w-full mt-3 space-y-1.5 text-xs font-bold';
    legend.innerHTML = html;
  }
}

      // --- 3. Hitung Fisika & Update UI ---
      function calculate() {
        const R = parseFloat(inputs.R.slider.value);
        const L = parseFloat(inputs.L.slider.value) / 1000; // mH -> H
        const C = parseFloat(inputs.C.slider.value) / 1000000; // µF -> F
        const f = parseFloat(inputs.f.slider.value);
        const omega = 2 * Math.PI * f;

              const base = { R, L, C, f, parallel: isParallel, V: V_peak };
        const act = LabMode.apply(base);
        const sol = Physics.solve(act);
        const XL = sol.XL, XC = sol.XC;
        const Z = sol.Z, phi = sol.phi, phi_deg = sol.phiDeg, I_peak = sol.I;
        lastCalc = { base, act, sol, parallel: isParallel };

        // Update Text
        out.XL.innerText = `${XL.toFixed(1)} Ω`;
        out.XC.innerText = `${XC.toFixed(1)} Ω`;
        out.Z.innerText = `${Z.toFixed(1)} Ω`;
        out.I.innerText = `${I_peak.toFixed(3)} A`;
        out.phi.innerText = `${phi_deg.toFixed(1)}°`;

        let type = "Resistif", color = "text-emerald-500";
        if (phi_deg > 1) { type = "Induktif"; color = "text-amber-500"; }
        else if (phi_deg < -1) { type = "Kapasitif"; color = "text-purple-500"; }
        
        out.type.innerText = type;
        out.type.className = `font-bold text-base ${color}`;

        updateChart(f, phi, I_peak);
                drawPhasor(phi_deg, { R, XL, XC, I: I_peak, parts: sol.parts });
        
                Circuit.update(lastCalc);

        // Render ulang rumus KaTeX di panel hasil
        if (window.renderMathInElement) {
          renderMathInElement(labView, {
            delimiters: [{left: '\\(', right: '\\)', display: false}]
          });
        }

                        LabMode.renderSteps(document.getElementById('calc-steps'), { nominal: base, actual: act, sol, parallel: isParallel });
      } // <--- INI ADALAH PENUTUP FUNGSI calculate() 

      // --- 4. Logika Chart.js (Time & Frequency Domain) ---
      function initChart() {
        const ctx = el.canvas.getContext('2d');
        const narrow = window.matchMedia('(max-width: 639px)').matches;
        chartInstance = new Chart(ctx, {
          type: 'line',
          data: { labels: [], datasets: [] },
          options: {
            responsive: true, maintainAspectRatio: false, animation: { duration: 0 },
            interaction: { intersect: false, mode: 'index' },
            plugins: { legend: { display: true, position: 'top', labels: narrow ? { boxWidth: 12, boxHeight: 8, padding: 8, font: { size: 10 } } : {} } }
          }
        });
        updateChartTheme();
      }

      function updateChartTheme() {
        if (!chartInstance) return;
        const isDark = document.documentElement.classList.contains('dark');
        const gridColor = isDark ? '#334155' : '#e2e8f0';
        const textColor = isDark ? '#cbd5e1' : '#475569';
        
        chartInstance.options.scales = {
          x: { grid: { color: gridColor }, ticks: { color: textColor } },
          y: { grid: { color: gridColor }, ticks: { color: textColor } }
        };
        chartInstance.options.plugins.legend.labels.color = textColor;
        chartInstance.update();
      }

                  function updateChart(f, phi, I_peak) {
        const isDark = document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#cbd5e1' : '#475569';
        const gridColor = isDark ? '#334155' : '#e2e8f0';
        const ttl = (text, color) => ({ display: true, text, color: color || textColor, font: { weight: 'bold' } });

        if (currentChartMode === 'time') {
                    LabMode.drawScope(chartInstance, el.caption, { calc: lastCalc, textColor, gridColor });
        } else {
          const R = parseFloat(inputs.R.slider.value);
          const L = parseFloat(inputs.L.slider.value) / 1000;
          const C = parseFloat(inputs.C.slider.value) / 1000000;
          const STEP = 5, F_MIN = 10, F_MAX = 500; LabMode.scopeBar(false);

          const labels = [], I_data = [], I_ideal = [];
          for (let fr = F_MIN; fr <= F_MAX; fr += STEP) {
                        labels.push(fr);
            I_data.push(Physics.solve(LabMode.apply({ R, L, C, f: fr, parallel: isParallel, V: V_peak })).I); I_ideal.push(Physics.solve({ R, L, C, f: fr, parallel: isParallel, V: V_peak }).I);
          }

          // Penanda: posisi f sekarang dan f0
          const f0 = Physics.resonance(LabMode.apply({ R, L, C, f, parallel: isParallel, V: V_peak })) || 0;
          const marker = (freq) => labels.map((_, i) => (i === Math.round((freq - F_MIN) / STEP) ? I_data[i] : null));
          const datasets = [
            { label: 'Arus (I) vs Frekuensi', borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)', data: I_data, borderWidth: 3, fill: true, pointRadius: 0, tension: 0.4 },
            { label: 'f sekarang', data: marker(f), showLine: false, borderColor: '#f59e0b', backgroundColor: '#f59e0b', pointRadius: 7 }
          ];
                    if (LabMode.isReal()) datasets.push({ label: 'Ideal (teori)', data: I_ideal, borderColor: '#94a3b8', borderDash: [6, 4], borderWidth: 2, pointRadius: 0, tension: 0.4, fill: false });
                              if (LabMode.isReal()) {
            const band = LabMode.band({ R, L, C, parallel: isParallel, V: V_peak }, labels);
            datasets.push({ label: 'Pita ketidakpastian (bawah)', data: band.lo, borderWidth: 0, pointRadius: 0, tension: 0.4, fill: false });
            datasets.push({ label: 'Pita ketidakpastian (toleransi)', data: band.hi, borderWidth: 0, pointRadius: 0, tension: 0.4, backgroundColor: 'rgba(16,185,129,0.18)', fill: '-1' });
          }
          if (f0 >= F_MIN && f0 <= F_MAX) {
            datasets.push({ label: 'f₀ = ' + f0.toFixed(1) + ' Hz', data: marker(f0), showLine: false, borderColor: '#8b5cf6', backgroundColor: '#8b5cf6', pointRadius: 5, pointStyle: 'triangle' });
          }
          chartInstance.data = { labels, datasets };
                    chartInstance.options.plugins.legend.labels.filter = (item) => !/\(bawah\)$/.test(item.text);

          el.caption.innerText = isParallel
            ? 'Pada rangkaian paralel, resonansi ditandai arus MINIMUM (lembah kurva). Titik kuning = f saat ini.'
            : 'Pada rangkaian seri, resonansi ditandai arus MAKSIMUM (puncak kurva). Titik kuning = f saat ini.'; if (LabMode.isReal()) el.caption.innerText += ' Mode Real: garis putus-putus = teori (Ideal), pita hijau = ketidakpastian akibat toleransi' + (isParallel ? '; penanda f₀ = frekuensi saat fase nol, sedikit bergeser dari titik arus minimum karena DCR dan ESR.' : '.');

          chartInstance.options.scales = {
            x: { title: ttl('Frekuensi (Hz)'), grid: { color: gridColor }, ticks: { color: textColor, maxTicksLimit: 10 } },
            y: { title: ttl('Arus (Ampere)'),  grid: { color: gridColor }, ticks: { color: textColor } }
          };
        }

        chartInstance.options.maintainAspectRatio = false;
        chartInstance.update();
      }

      // --- 4b. Gambar komponen fisik pada tombol pilihan ---
      const RES_COLORS = [
        ['Hitam', '#111827'], ['Coklat', '#7c3f1d'], ['Merah', '#dc2626'], ['Oranye', '#f97316'],
        ['Kuning', '#facc15'], ['Hijau', '#16a34a'], ['Biru', '#2563eb'], ['Ungu', '#7e22ce'],
        ['Abu-abu', '#6b7280'], ['Putih', '#f8fafc']
      ];
      const GOLD = ['Emas', '#d4af37'];

      // Kembalikan 3 gelang [digit1, digit2, pengali] atau null bila tidak ada kode standar
      function resBands(v) {
        let d1, d2, m;
        if (v < 10) { d1 = v; d2 = 0; m = -1; }
        else {
          const s = String(Math.round(v));
          d1 = Number(s[0]); d2 = Number(s[1]); m = s.length - 2;
          if ((d1 * 10 + d2) * Math.pow(10, m) !== v) return null;
        }
        if (!Number.isInteger(d1) || d1 > 9) return null;
        return [RES_COLORS[d1], RES_COLORS[d2], m === -1 ? GOLD : RES_COLORS[m]];
      }

      function resistorSVG(v) {
        const b = resBands(v) || [RES_COLORS[0], RES_COLORS[0], RES_COLORS[0]];
        const xs = [14, 20, 26];
        const bands = b.map((c, i) => `<rect x="${xs[i]}" y="3" width="3.5" height="14" fill="${c[1]}" stroke="#00000033" stroke-width=".4"/>`).join('');
        return `<svg width="44" height="20" viewBox="0 0 44 20" class="mb-1">
          <line x1="0" y1="10" x2="44" y2="10" stroke="currentColor" stroke-width="2"/>
          <rect x="8" y="3" width="28" height="14" rx="5" fill="#e7d3a1" stroke="#a8865a"/>
          ${bands}
          <rect x="31" y="3" width="3.5" height="14" fill="${GOLD[1]}"/>
        </svg>`;
      }

      function inductorSVG(v) {
        const turns = { 10: 2, 47: 3, 100: 4, 220: 5, 470: 6 }[v] || 4;
        const w = 28 / turns;
        let coils = '';
        for (let i = 0; i < turns; i++) {
          coils += `<ellipse cx="${8 + w * (i + 0.5)}" cy="12" rx="${(w * 0.45).toFixed(1)}" ry="8" fill="none" stroke="#b45309" stroke-width="2"/>`;
        }
        return `<svg width="44" height="24" viewBox="0 0 44 24" class="mb-1">
          <line x1="0" y1="12" x2="44" y2="12" stroke="currentColor" stroke-width="2"/>
          <rect x="8" y="9" width="28" height="6" rx="2" fill="#9ca3af"/>
          ${coils}
        </svg>`;
      }

      function capacitorSVG(v) {
        const i = [10, 22, 47, 100].indexOf(v);
        const w = [12, 15, 18, 22][i < 0 ? 0 : i];
        const h = [14, 17, 20, 24][i < 0 ? 0 : i];
        const x = 22 - w / 2, y = 26 - h;
        return `<svg width="44" height="32" viewBox="0 0 44 32" class="mb-1">
          <line x1="${18}" y1="26" x2="${18}" y2="32" stroke="currentColor" stroke-width="2"/>
          <line x1="${26}" y1="26" x2="${26}" y2="32" stroke="currentColor" stroke-width="2"/>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#1e3a8a"/>
          <rect x="${x}" y="${y}" width="${(w * 0.28).toFixed(1)}" height="${h}" fill="#cbd5e1"/>
          <rect x="${x}" y="${y}" width="${w}" height="3" rx="1.5" fill="#94a3b8"/>
        </svg>`;
      }

      function buildPicker(type, values, svgFn, unitLabel) {
        const cls = 'flex-shrink-0 flex flex-col items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-sky-500 bg-slate-50 dark:bg-slate-900 transition-colors';
        inputs[type].picker.innerHTML = values.map(v =>
          `<button type="button" data-val="${v}" class="${cls}">${svgFn(v)}<span class="text-[10px] font-bold">${unitLabel(v)}</span></button>`
        ).join('');
      }

      buildPicker('R', [10, 47, 100, 220, 470, 1000], resistorSVG, v => v >= 1000 ? (v / 1000) + 'k Ω' : v + ' Ω');
      buildPicker('L', [10, 47, 100, 220, 470], inductorSVG, v => v + ' mH');
      buildPicker('C', [10, 22, 47, 100], capacitorSVG, v => v + ' µF');

      function updateColorCode() {
        const p = document.getElementById('color-code');
        if (!p) return;
        const v = parseFloat(inputs.R.slider.value);
        const b = resBands(v);
        if (!b) { p.textContent = 'Nilai bebas: tidak ada kode warna standar.'; return; }
        p.textContent = 'Kode warna: ' + b.map(c => c[0]).join(' - ') + ((LabMode.isReal() && LabMode.info().tol.R !== 5) ? ' (toleransi mode Real: ' + LabMode.info().tol.R + '%; gelang emas pada gambar = 5%)' : ' (+ Emas = toleransi 5%)');
      }

      // --- 5. Sinkronisasi Input (Slider, Number, Picker) ---
      function syncInputs(type, val) {
        const grp = inputs[type];
        const min = parseFloat(grp.slider.min), max = parseFloat(grp.slider.max);

        // Validasi: kosong/bukan angka -> kembali ke nilai terakhir; di luar batas -> dipaksa masuk batas
        let v = parseFloat(val);
        const bad = !Number.isFinite(v);
        if (bad) v = parseFloat(grp.slider.value);
        const clamped = !bad && (v < min || v > max);
        v = Math.min(max, Math.max(min, v));
        val = v;

        if (bad || clamped) {
          const box = grp.num;
          box.title = 'Nilai dibatasi ' + min + ' sampai ' + max;
          box.classList.add('border-rose-500', 'ring-2', 'ring-rose-300');
          setTimeout(() => box.classList.remove('border-rose-500', 'ring-2', 'ring-rose-300'), 900);
        }

        grp.slider.value = val;
        grp.num.value = val;

        if (grp.picker) {
          grp.picker.querySelectorAll('button').forEach(btn => {
            if (parseFloat(btn.dataset.val) === parseFloat(val)) {
              btn.classList.add('border-sky-500', 'bg-sky-50', 'dark:bg-sky-500/20', 'text-sky-600', 'dark:text-sky-400');
              btn.classList.remove('border-slate-200', 'dark:border-slate-700', 'bg-slate-50', 'dark:bg-slate-900');
            } else {
              btn.classList.remove('border-sky-500', 'bg-sky-50', 'dark:bg-sky-500/20', 'text-sky-600', 'dark:text-sky-400');
              btn.classList.add('border-slate-200', 'dark:border-slate-700', 'bg-slate-50', 'dark:bg-slate-900');
            }
          });
        }
        if (typeof updateColorCode === 'function') updateColorCode();
        calculate();
      }

      // --- 6. Event Listeners ---
      // Toggle Mode
      el.btnSeri.addEventListener('click', () => {
        isParallel = false;
        el.btnSeri.className = "px-6 py-2 rounded-lg font-bold text-sm bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm transition-all";
        el.btnParalel.className = "px-6 py-2 rounded-lg font-bold text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all";
        drawCircuit(); calculate();
      });

      el.btnParalel.addEventListener('click', () => {
        isParallel = true;
        el.btnParalel.className = "px-6 py-2 rounded-lg font-bold text-sm bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm transition-all";
        el.btnSeri.className = "px-6 py-2 rounded-lg font-bold text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all";
        drawCircuit(); calculate();
      });

      // Input Sliders & Numbers
      ['R', 'L', 'C', 'f'].forEach(type => {
        inputs[type].slider.addEventListener('input', (e) => syncInputs(type, e.target.value));
        inputs[type].num.addEventListener('change', (e) => syncInputs(type, e.target.value));
      });

      // Component Pickers
      ['R', 'L', 'C'].forEach(type => {
        if (inputs[type].picker) {
          inputs[type].picker.addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (btn) syncInputs(type, btn.dataset.val);
          });
        }
      });

                  // Tombol Resonansi Otomatis (mengikuti mode Ideal/Real)
      el.btnRes.addEventListener('click', () => {
        const nominal = () => ({
          R: parseFloat(inputs.R.slider.value),
          L: parseFloat(inputs.L.slider.value) / 1000,
          C: parseFloat(inputs.C.slider.value) / 1000000,
          f: parseFloat(inputs.f.slider.value),
          parallel: isParallel,
          V: V_peak
        });
        const resAt = (p) => Physics.resonance(LabMode.apply(p));
        const f = nominal().f;
        const fres = resAt(nominal());

        // 1) frekuensi resonansi ada di dalam jangkauan slider
        if (fres && fres >= 10 && fres <= 500) {
          syncInputs('f', Math.round(fres));
          return;
        }

        // 2) di luar jangkauan: cari L (lalu C) agar resonansi jatuh di f sekarang
        const search = (key, from, to, unit) => {
          let bestV = null, bestErr = Infinity;
          for (let v = from; v <= to; v++) {
            const p = nominal();
            p[key] = v * unit;
            const fr = resAt(p);
            if (fr) {
              const err = Math.abs(fr - f) / f;
              if (err < bestErr) { bestErr = err; bestV = v; }
            }
          }
          return bestErr <= 0.05 ? bestV : null;
        };
        const f0txt = fres ? fres.toFixed(1) + ' Hz' : 'tidak ada';

        const newL = search('L', 10, 1000, 0.001);
        if (newL !== null) {
          syncInputs('L', newL);
          showToast(`Frekuensi resonansi (${f0txt}) di luar batas. Sistem mengubah Induktansi menjadi ${newL} mH agar resonansi terjadi di sekitar ${f} Hz.`, null, 9000);
          return;
        }
        const newC = search('C', 1, 100, 0.000001);
        if (newC !== null) {
          syncInputs('C', newC);
          showToast(`Frekuensi resonansi (${f0txt}) di luar batas. Sistem mengubah Kapasitansi menjadi ${newC} µF agar resonansi terjadi di sekitar ${f} Hz.`, null, 9000);
          return;
        }
        showToast('Tidak dapat mencapai resonansi dengan batas komponen yang ada.', null, 6000);
      });

      // Chart Tabs
      el.tabTime.addEventListener('click', () => {
        currentChartMode = 'time';
        el.tabTime.className = "px-3 py-1 rounded-md text-xs font-bold bg-white dark:bg-slate-700 shadow-sm text-sky-600 dark:text-sky-400 transition-all";
        el.tabFreq.className = "px-3 py-1 rounded-md text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-all";
        calculate();
      });

      el.tabFreq.addEventListener('click', () => {
        currentChartMode = 'freq';
        el.tabFreq.className = "px-3 py-1 rounded-md text-xs font-bold bg-white dark:bg-slate-700 shadow-sm text-sky-600 dark:text-sky-400 transition-all";
        el.tabTime.className = "px-3 py-1 rounded-md text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-all";
        calculate();
      });

// --- 7. Data Logger ---
      // Setiap baris menyimpan mode (ideal/real) dan jenis rangkaian. Angka disimpan murni; satuan hanya di tampilan.
      const ROW_KEYS = ['id', 'R', 'L', 'C', 'f', 'Ra', 'La', 'Ca', 'dcr', 'esr', 'tolR', 'tolL', 'tolC', 'Z', 'I', 'phi', 'Zt', 'It', 'phit'];
      const r6 = (x) => Math.round(x * 1e6) / 1e6;
      const fmt = (x, d) => Number(x).toFixed(d);

      function saveLog() {
        try { localStorage.setItem(LOG_KEY, JSON.stringify({ nextId, rows: dataLog })); } catch (e) {}
      }

      function loadLog() {
        try {
          const raw = JSON.parse(localStorage.getItem(LOG_KEY));
          if (raw && Array.isArray(raw.rows)) {
            dataLog = raw.rows.filter((r) => r &&
              ROW_KEYS.every((k) => Number.isFinite(r[k])) &&
              (r.mode === 'ideal' || r.mode === 'real') &&
              (r.rangkaian === 'seri' || r.rangkaian === 'paralel'));
            const maxId = dataLog.reduce((m, r) => Math.max(m, r.id), 0);
            nextId = Math.max(Number(raw.nextId) || 1, maxId + 1);
          }
        } catch (e) {}
      }

      function hideToast() {
        const t = document.getElementById('lab-toast');
        if (t) t.style.display = 'none';
        clearTimeout(undoTimer);
      }

      // Toast: pesan singkat + tombol aksi (mis. Urungkan, Lihat). actions boleh fungsi (= Urungkan).
      function showToast(message, actions, ms) {
        if (typeof actions === 'function') actions = [{ label: 'Urungkan', fn: actions }];
        actions = actions || [];
        let t = document.getElementById('lab-toast');
        if (!t) {
          t = document.createElement('div');
          t.id = 'lab-toast';
          t.setAttribute('role', 'status');
          t.className = 'fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[70] items-center gap-x-4 gap-y-1 w-max max-w-[calc(100vw-1.5rem)] sm:max-w-lg rounded-2xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-4 py-3 text-sm font-bold shadow-xl';
          document.body.appendChild(t);
        }
        t.textContent = '';
        const msg = document.createElement('span');
        msg.textContent = message;
        t.appendChild(msg);
        if (actions.length) {
          const box = document.createElement('span');
          box.className = 'flex shrink-0 gap-4';
          actions.forEach((a) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = a.label;
            b.className = 'text-sky-300 dark:text-sky-600 underline underline-offset-2 hover:no-underline whitespace-nowrap';
            b.addEventListener('click', () => { hideToast(); a.fn(); });
            box.appendChild(b);
          });
          t.appendChild(box);
        }
        t.style.display = 'flex';
        clearTimeout(undoTimer);
        undoTimer = setTimeout(hideToast, ms || 6000);
      }
      window.vlabToast = showToast;

      // Daftar kolom tabel (satu sumber untuk tampilan dan ekspor). Kolom menyesuaikan mode.
      // g = judul kelompok, sub = judul anak kolom (hanya mode Real), ch = judul untuk CSV, stick = kolom tetap di kiri.
      function columnsFor(mode) {
        const real = mode === 'real';
        const T = 'text-slate-400 dark:text-slate-500'; // kolom teori = pembanding, warna lembut
        const cols = [
          { g: 'No', ch: 'No', stick: 0, cell: (d, i) => String(i + 1) },
          { g: 'Rangkaian', ch: 'Rangkaian', stick: 1, cell: (d) => (d.rangkaian === 'seri' ? 'Seri' : 'Paralel') }
        ];
        if (!real) {
          cols.push(
            { g: 'R (Ω)', ch: 'R (Ohm)', cell: (d) => String(d.R) },
            { g: 'L (mH)', ch: 'L (mH)', cell: (d) => String(d.L) },
            { g: 'C (µF)', ch: 'C (uF)', cell: (d) => String(d.C) },
            { g: 'f (Hz)', ch: 'f (Hz)', cell: (d) => String(d.f) },
            { g: 'Z (Ω)', ch: 'Z (Ohm)', cls: 'text-sky-500 font-bold', cell: (d) => fmt(d.Z, 1), csv: (d) => fmt(d.Z, 2) },
            { g: 'I puncak (A)', ch: 'I puncak (A)', cls: 'text-sky-500 font-bold', cell: (d) => fmt(d.I, 3), csv: (d) => fmt(d.I, 4) },
            { g: 'Fase (°)', ch: 'Fase (deg)', cell: (d) => fmt(d.phi, 1), csv: (d) => fmt(d.phi, 2) }
          );
          return cols;
        }
        cols.push(
          { g: 'f (Hz)', ch: 'f (Hz)', cell: (d) => String(d.f) },
          { g: 'R (Ω)', sub: 'Teori', theory: true, ch: 'R teori (Ohm)', cls: T, cell: (d) => String(d.R) },
          { g: 'R (Ω)', sub: 'Real', ch: 'R real (Ohm)', cell: (d) => fmt(d.Ra, 2) },
          { g: 'L (mH)', sub: 'Teori', theory: true, ch: 'L teori (mH)', cls: T, cell: (d) => String(d.L) },
          { g: 'L (mH)', sub: 'Real', ch: 'L real (mH)', cell: (d) => fmt(d.La, 2) },
          { g: 'C (µF)', sub: 'Teori', theory: true, ch: 'C teori (uF)', cls: T, cell: (d) => String(d.C) },
          { g: 'C (µF)', sub: 'Real', ch: 'C real (uF)', cell: (d) => fmt(d.Ca, 2) },
          { g: 'DCR (Ω)', ch: 'DCR (Ohm)', cell: (d) => String(d.dcr) },
          { g: 'ESR (Ω)', ch: 'ESR (Ohm)', cell: (d) => String(d.esr) },
          { g: 'Z (Ω)', sub: 'Teori', theory: true, ch: 'Z teori (Ohm)', cls: T, cell: (d) => fmt(d.Zt, 1), csv: (d) => fmt(d.Zt, 2) },
          { g: 'Z (Ω)', sub: 'Real', ch: 'Z real (Ohm)', cls: 'text-sky-500 font-bold', cell: (d) => fmt(d.Z, 1), csv: (d) => fmt(d.Z, 2) },
          { g: 'Z (Ω)', sub: 'Selisih (%)', ch: 'Selisih Z (%)', cell: (d) => fmt(((d.Z - d.Zt) / d.Zt) * 100, 2) },
          { g: 'I puncak (A)', sub: 'Teori', theory: true, ch: 'I teori (A)', cls: T, cell: (d) => fmt(d.It, 3), csv: (d) => fmt(d.It, 4) },
          { g: 'I puncak (A)', sub: 'Real', ch: 'I real (A)', cls: 'text-sky-500 font-bold', cell: (d) => fmt(d.I, 3), csv: (d) => fmt(d.I, 4) },
          { g: 'Fase (°)', sub: 'Teori', theory: true, ch: 'Fase teori (deg)', cls: T, cell: (d) => fmt(d.phit, 1), csv: (d) => fmt(d.phit, 2) },
          { g: 'Fase (°)', sub: 'Real', ch: 'Fase real (deg)', cell: (d) => fmt(d.phi, 1), csv: (d) => fmt(d.phi, 2) }
        );
        return cols;
      }

      // kelas untuk kolom tetap di kiri (No dan Rangkaian) saat tabel digulir ke samping
      function stickCls(c, head) {
        if (c.stick === undefined) return '';
        const bg = head ? 'bg-slate-50 dark:bg-slate-900 z-20' : 'bg-white dark:bg-slate-800 z-10';
        return ' sticky ' + (c.stick === 0 ? 'left-0 w-12 min-w-[3rem] max-w-[3rem] text-center ' : 'left-[3rem] border-r border-slate-200 dark:border-slate-700 ') + bg;
      }

      // header tabel: satu baris (Ideal) atau dua tingkat (Real: kelompok, lalu Teori/Real)
      function headerHtml(cols, real) {
        const th = (txt, attrs, cls) => '<th ' + attrs + ' class="px-3 py-2 font-bold whitespace-nowrap ' + cls + '">' + txt + '</th>';
        const act = '<th ' + (real ? 'rowspan="2" ' : '') + 'class="px-3 py-2 font-bold"><span class="sr-only">Aksi</span></th>';
        if (!real) {
          return '<tr class="text-slate-500 dark:text-slate-400">' + cols.map((c) => th(c.g, '', stickCls(c, true))).join('') + act + '</tr>';
        }
        let r1 = '', r2 = '', i = 0;
        while (i < cols.length) {
          const c = cols[i];
          if (!c.sub) { r1 += th(c.g, 'rowspan="2"', stickCls(c, true)); i++; continue; }
          let j = i;
          while (j < cols.length && cols[j].g === c.g && cols[j].sub) j++;
          r1 += th(c.g, 'colspan="' + (j - i) + '"', 'text-center border-b border-slate-200 dark:border-slate-700');
          for (let k = i; k < j; k++) {
            r2 += th(cols[k].sub, '', 'text-center text-xs ' + (cols[k].theory ? 'text-slate-400 dark:text-slate-500' : 'text-sky-600 dark:text-sky-400'));
          }
          i = j;
        }
        return '<tr class="text-slate-500 dark:text-slate-400">' + r1 + act + '</tr><tr>' + r2 + '</tr>';
      }

      const modeName = (m) => (m === 'real' ? 'Real' : 'Ideal');
      const activeMode = () => (LabMode.isReal() ? 'real' : 'ideal');

      // Catat Data: menyimpan setelan yang sedang aktif beserta hasilnya
      el.btnRecord.addEventListener('click', () => {
        if (!lastCalc) return;
        const { base, act, sol, parallel } = lastCalc;
        const info = LabMode.info();
        const theory = Physics.solve(base); const meas = LabMode.measure(sol, act.V);
        const row = {
          id: nextId++,
          rangkaian: parallel ? 'paralel' : 'seri',
          mode: info.real ? 'real' : 'ideal',
          R: base.R, L: r6(base.L * 1000), C: r6(base.C * 1e6), f: base.f,
          Ra: act.R, La: act.L * 1000, Ca: act.C * 1e6,
          dcr: info.real ? info.dcr : 0, esr: info.real ? info.esr : 0,
          tolR: info.real ? info.tol.R : 0, tolL: info.real ? info.tol.L : 0, tolC: info.real ? info.tol.C : 0,
          Z: meas.Z, I: meas.I, phi: meas.phi,
          Zt: theory.Z, It: theory.I, phit: theory.phiDeg
        };
        const rowsMode = dataLog.filter((d) => d.mode === row.mode);

        // Mode Ideal: setelan yang sama selalu memberi hasil yang sama, jadi tidak perlu dicatat dua kali
        const twin = rowsMode.findIndex((d) => sameSetting(d, row));
        if (row.mode === 'ideal' && twin >= 0) {
          nextId--;
          showToast('Setelan ini sudah tercatat sebagai data no. ' + (twin + 1) + '. Ubah f atau nilai komponen dulu.',
            [{ label: 'Lihat', fn: () => focusRow(rowsMode[twin].id) }]);
          return;
        }
        const repeats = rowsMode.filter((d) => sameSetting(d, row)).length;

        dataLog.push(row);
        saveLog();
        renderTable();

        const no = rowsMode.length + 1;
        const desc = (row.rangkaian === 'seri' ? 'Seri' : 'Paralel') + ', f = ' + row.f + ' Hz';
        const msg = repeats
          ? 'Data no. ' + no + ' tercatat: pengukuran ulang ke-' + (repeats + 1) + ' (' + desc + ')'
          : 'Data no. ' + no + ' tercatat (' + desc + ')';
        const acts = [{ label: 'Urungkan', fn: () => {
          const k = dataLog.findIndex((d) => d.id === row.id);
          if (k >= 0) { dataLog.splice(k, 1); saveLog(); renderTable(); }
        } }];
        const card = document.getElementById('lab-log-card');
        if (card && !inView(card)) acts.push({ label: 'Lihat', fn: () => focusRow(row.id) });
        showToast(msg, acts);
        flashRow(row.id);
      });

      // Setelan sama = mode, rangkaian, nilai nominal, dan (mode Real) nilai aktual sama
      function sameSetting(a, b) {
        const k = ['R', 'L', 'C', 'f'].concat(a.mode === 'real' ? ['Ra', 'La', 'Ca', 'dcr', 'esr'] : []);
        return a.mode === b.mode && a.rangkaian === b.rangkaian && k.every((key) => Math.abs(a[key] - b[key]) < 1e-9);
      }
      function inView(node) {
        const r = node.getBoundingClientRect();
        return r.top < window.innerHeight - 80 && r.bottom > 120;
      }
      // Sorot baris dan gulir tabel ke baris itu
      function flashRow(id) {
        const tr = el.tbody.querySelector('tr[data-row="' + id + '"]');
        if (!tr) return;
        const box = el.tbody.closest('.overflow-y-auto');
        if (box) box.scrollTop = Math.max(0, tr.offsetTop - box.clientHeight / 2);
        tr.classList.remove('row-new'); void tr.offsetWidth; tr.classList.add('row-new');
      }
      function focusRow(id) {
        if (window.vlabShow) window.vlabShow('lab-log-card');
        else { const card = document.getElementById('lab-log-card'); if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        flashRow(id);
      }

      // Hapus satu baris (ikon sampah), bisa diurungkan
      el.tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-del]');
        if (!btn) return;
        const id = Number(btn.dataset.del);
        const index = dataLog.findIndex((r) => r.id === id);
        if (index < 0) return;
        const row = dataLog.splice(index, 1)[0];
        saveLog();
        renderTable();
        showToast('Data dihapus', () => {
          dataLog.splice(Math.min(index, dataLog.length), 0, row);
          saveLog();
          renderTable();
        });
      });

      // Reset: hapus semua data (semua mode), bisa diurungkan
      el.btnClear.addEventListener('click', () => {
        if (dataLog.length === 0) { showToast('Tabel sudah kosong.', null, 3000); return; }
        const backup = dataLog.slice(), backupId = nextId;
        const nr = backup.filter((d) => d.mode === 'real').length;
        const ni = backup.length - nr;
        dataLog = [];
        nextId = 1;
        saveLog();
        renderTable();
        showToast('Semua data dihapus (Ideal ' + ni + ', Real ' + nr + ').', () => {
          dataLog = backup; nextId = backupId; saveLog(); renderTable();
        }, 8000);
      });

      // Ekspor CSV (data mode yang sedang aktif)
      document.getElementById('btn-export').addEventListener('click', () => {
        const mode = activeMode();
        const rows = dataLog.filter((d) => d.mode === mode);
        if (rows.length === 0) {
          showToast('Belum ada data mode ' + modeName(mode) + ' untuk diekspor. Tekan Catat Data dulu.');
          return;
        }
        const cols = columnsFor(mode);
        let csv = cols.map((c) => c.ch).join(',') + '\n';
        rows.forEach((d, i) => {
          csv += cols.map((c) => (c.csv ? c.csv(d, i) : c.cell(d, i))).join(',') + '\n';
        });
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Data_Praktikum_RLC_${mode}_${new Date().getTime()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      });

      const ICON_TRASH = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';

      function renderTable() { LabMode.setRows(dataLog);
        const mode = activeMode();
        const cols = columnsFor(mode);
        const rows = dataLog.filter((d) => d.mode === mode);
        updateProgress(rows.length, mode);

        // header tabel menyesuaikan mode
        const thead = el.tbody.parentElement.querySelector('thead');
        if (thead) thead.innerHTML = headerHtml(cols, mode === 'real');

        // keterangan mode di atas tabel
        const wrap = el.tbody.closest('.overflow-x-auto');
        if (wrap) {
          let lab = document.getElementById('log-mode-label');
          if (!lab) {
            lab = document.createElement('p');
            lab.id = 'log-mode-label';
            lab.className = 'text-xs text-slate-500 dark:text-slate-400 mb-2';
            wrap.parentNode.insertBefore(lab, wrap);
          }
          const other = dataLog.length - rows.length;
          lab.innerHTML = 'Menampilkan data mode <strong class="text-sky-600 dark:text-sky-400">' + modeName(mode) + '</strong> (' + rows.length + ' data)' +
            (other ? '. Mode ' + modeName(mode === 'real' ? 'ideal' : 'real') + ': ' + other + ' data, tersimpan dan tampil saat mode itu dipilih.' : '.');
        }

        if (rows.length === 0) {
          el.tbody.innerHTML = '<tr><td colspan="' + (cols.length + 1) + '" class="px-3 py-6 text-left sm:text-center text-slate-500 dark:text-slate-400">' +
            '<span class="font-bold">Belum ada data mode ' + modeName(mode) + '.</span><br>' +
            '<span class="text-slate-400">Atur komponen, lalu tekan <b>Catat Data</b>. Ubah satu variabel (misalnya f), lalu catat lagi untuk membandingkan.</span></td></tr>';
          return;
        }
        el.tbody.innerHTML = rows.map((d, i) =>
          '<tr data-row="' + d.id + '" class="hover:bg-slate-50 dark:hover:bg-slate-800/50">' +
          cols.map((c) => '<td class="px-3 py-2 whitespace-nowrap ' + (c.cls || '') + stickCls(c, false) + '">' + c.cell(d, i) + '</td>').join('') +
          '<td class="px-3 py-2 text-right"><button type="button" data-del="' + d.id + '" aria-label="Hapus data nomor ' + (i + 1) +
          '" class="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors">' + ICON_TRASH + '</button></td></tr>'
        ).join('');
      }

      // --- 7b. Alur praktikum: 1 Atur, 2 Amati, 3 Catat (min. 3 data), 4 Ekspor & ralat ---
      const stepDone = { 1: false, 2: false, 3: false, 4: false };
      let lastCount = null;
      function paintSteps() {
        let current = 0;
        [1, 2, 3, 4].forEach((n) => { if (!current && !stepDone[n]) current = n; });
        document.querySelectorAll('#lab-steps [data-step]').forEach((b) => {
          const n = Number(b.dataset.step);
          b.classList.toggle('is-done', stepDone[n]);
          b.classList.toggle('is-current', n === current);
          if (n === current) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        });
        // HP: geser baris langkah agar langkah aktif terlihat
        const nav = document.getElementById('lab-steps');
        const cur = nav && nav.querySelector('.is-current');
        if (cur && current !== paintSteps.last && nav.scrollWidth > nav.clientWidth) {
          nav.scrollTo({ left: Math.max(0, cur.parentElement.offsetLeft - nav.offsetLeft - 12), behavior: 'smooth' });
        }
        paintSteps.last = current;
      }
      function markStep(n) { if (!stepDone[n]) { stepDone[n] = true; paintSteps(); } }
      function updateProgress(n, mode) {
        document.querySelectorAll('[data-rec-count]').forEach((b) => {
          b.textContent = String(n);
          if (lastCount !== null && n > lastCount && b.classList.contains('rec-badge')) {
            b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
          }
        });
        lastCount = n;
        const sub = document.getElementById('step-sub-3');
        if (sub) sub.textContent = (n >= 3 ? n : n + '/3') + ' data ' + modeName(mode);
        stepDone[3] = n >= 3;
        if (n > 0) { stepDone[1] = true; stepDone[2] = true; }
        paintSteps();
      }
      document.getElementById('lab-controls')?.addEventListener('input', () => markStep(1));
      [el.btnSeri, el.btnParalel].forEach((b) => b.addEventListener('click', () => markStep(1)));
      document.getElementById('lab-chart-card')?.addEventListener('click', () => markStep(2));
      if ('IntersectionObserver' in window) {
        const chartCard = document.getElementById('lab-chart-card');
        const io = new IntersectionObserver((en) => {
          if (en.some((e) => e.isIntersecting) && stepDone[1]) markStep(2);
        }, { threshold: 0.6 });
        if (chartCard) io.observe(chartCard);
      }
      document.addEventListener('vlab:exported', () => markStep(4));
      document.addEventListener('toggle', (e) => { if (e.target.id === 'ralat-details' && e.target.open) markStep(4); }, true);
      // Tombol Catat tambahan (bar atas di HP, panel hasil di desktop)
      document.querySelectorAll('[data-record]').forEach((b) => b.addEventListener('click', () => el.btnRecord.click()));

      LabMode.onChange(renderTable); // ganti mode -> tabel ikut berganti
      loadLog();
      renderTable();

window.vlabLabRefresh = () => { updateChartTheme(); calculate(); };

      // --- 8. Inisialisasi Awal ---
      initChart();
      drawCircuit();
      
            LabMode.onChange(calculate); LabMode.onChange(updateColorCode);
      // Panggil perhitungan setelah UI dirender sempurna
      setTimeout(() => {
        ['R', 'L', 'C', 'f'].forEach(type => syncInputs(type, inputs[type].slider.value));
        renderTable();
        if (window.lucide) lucide.createIcons();
      }, 100);

    })(); // <--- Penutup fungsi initLabRLC
