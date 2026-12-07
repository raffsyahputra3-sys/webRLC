/* =========================================================
   lab-mode.js : mode Ideal / Real untuk Lab RLC
   ========================================================= */
const LabMode = (function () {
  // ---------- Daftar parameter yang bisa diatur ----------
  const PARAMS = [
    { key: 'dcr', group: 'L', label: 'DCR', hint: 'hambatan kawat lilitan', unit: 'Ω', max: 500, showVal: true,
      presets: [['Rendah', 5], ['Sedang', 20], ['Tinggi', 60]] },
    { key: 'esr', group: 'C', label: 'ESR', hint: 'hambatan dalam kapasitor', unit: 'Ω', max: 100, showVal: true,
      presets: [['Rendah', 0.1], ['Sedang', 2], ['Tinggi', 10]] },
    { key: 'tolR', group: 'R', label: 'Toleransi', hint: 'selisih maks. dari nominal', unit: '%', max: 50, showVal: false,
      presets: [['1%', 1], ['5%', 5], ['10%', 10]] },
    { key: 'tolL', group: 'L', label: 'Toleransi', hint: 'selisih maks. dari nominal', unit: '%', max: 50, showVal: false,
      presets: [['5%', 5], ['10%', 10], ['20%', 20]] },
    { key: 'tolC', group: 'C', label: 'Toleransi', hint: 'selisih maks. dari nominal', unit: '%', max: 50, showVal: false,
      presets: [['5%', 5], ['10%', 10], ['20%', 20]] },
    { key: 'noiseI', group: 'M', label: 'Ketelitian arus', hint: 'variasi pembacaan alat, ±', unit: '%', max: 20, showVal: false,
      presets: [['Tanpa', 0], ['1%', 1], ['2%', 2]] },
    { key: 'noiseP', group: 'M', label: 'Ketelitian fase', hint: 'variasi pembacaan alat, ±', unit: '°', max: 10, showVal: false,
      presets: [['Tanpa', 0], ['1°', 1], ['2°', 2]] }
  ];

  // ---------- State ----------
  const state = { 
    real: false, dcr: 20, esr: 2, tolR: 5, tolL: 10, tolC: 10, uR: 0, uL: 0, uC: 0, noiseI: 1, noiseP: 1,
    manualR: '', manualL: '', manualC: '' // Input manual nilai aktual
  };
  const listeners = [];
  const notify = () => listeners.forEach((fn) => fn());
  const factor = (k) => 1 + (state['u' + k] * state['tol' + k]) / 100;

  // ---------- API untuk lab.js ----------
  function apply(p) {
    if (!state.real) return p;
    const getAct = (key, nom, isMilli, isMicro) => {
      const v = state['manual' + key];
      if (v !== '' && Number.isFinite(parseFloat(v))) {
        let val = parseFloat(v);
        if (isMilli) val /= 1000;
        if (isMicro) val /= 1e6;
        return val;
      }
      return nom * factor(key);
    };
    return Object.assign({}, p, {
      R: getAct('R', p.R, false, false),
      L: getAct('L', p.L, true, false),
      C: getAct('C', p.C, false, true),
      rL: state.dcr,
      esr: state.esr
    });
  }

  function info() {
    return {
      real: state.real, dcr: state.dcr, esr: state.esr,
      tol: { R: state.tolR, L: state.tolL, C: state.tolC },
      noise: { I: state.noiseI, P: state.noiseP },
      factor: { R: factor('R'), L: factor('L'), C: factor('C') }
    };
  }

  const onChange = (fn) => listeners.push(fn);
  const isReal = () => state.real;
  let lastV = null;

  // ---------- Utilitas Render MathJax (Debounce) ----------
  let mathTimeout;
  function mathRender(el) {
    if (typeof renderMathInElement !== 'function') return;
    clearTimeout(mathTimeout);
    mathTimeout = setTimeout(() => {
      renderMathInElement(el, { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    }, 150);
  }

  // ---------- Langkah Perhitungan ----------
       function updateReadout(ctx) {
    // Tambahkan fungsi ini di paling atas
    const fmtUnit = (val, unit, dec = 2) => {
      if (val === 0) return '0 ' + unit;
      const abs = Math.abs(val);
      if (abs >= 1e9) return (val / 1e9).toFixed(dec) + ' G' + unit;
      if (abs >= 1e6) return (val / 1e6).toFixed(dec) + ' M' + unit;
      if (abs >= 1e3) return (val / 1e3).toFixed(dec) + ' k' + unit;
      if (abs >= 1) return val.toFixed(dec) + ' ' + unit;
      if (abs >= 1e-3) return (val * 1e3).toFixed(dec) + ' m' + unit;
      if (abs >= 1e-6) return (val * 1e6).toFixed(dec) + ' µ' + unit;
      if (abs >= 1e-9) return (val * 1e9).toFixed(dec) + ' n' + unit;
      return (val * 1e12).toFixed(dec) + ' p' + unit;
    };
    
        const el = document.getElementById('lm-actual');
    if (!el) return;
    const nom = ctx.nominal, act = ctx.actual;

    // Buat elemen HANYA SEKALI
    if (!document.getElementById('lm-manual-R')) {
      el.innerHTML = '<div class="font-bold mb-1">Nilai aktual yang dipakai</div>' +
        '<div class="grid grid-cols-3 gap-2 mt-2">' +
          '<div><label class="text-[10px] text-slate-500">R (Ω)</label><input type="number" id="lm-manual-R" data-input="manualR" step="any" class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-sm outline-none focus:border-sky-500"><div id="lm-actual-R" class="text-[10px] text-sky-600 dark:text-sky-400 mt-1 font-mono font-bold"></div></div>' +
          '<div><label class="text-[10px] text-slate-500">L (mH)</label><input type="number" id="lm-manual-L" data-input="manualL" step="any" class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-sm outline-none focus:border-sky-500"><div id="lm-actual-L" class="text-[10px] text-sky-600 dark:text-sky-400 mt-1 font-mono font-bold"></div></div>' +
          '<div><label class="text-[10px] text-slate-500">C (µF)</label><input type="number" id="lm-manual-C" data-input="manualC" step="any" class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-sm outline-none focus:border-sky-500"><div id="lm-actual-C" class="text-[10px] text-sky-600 dark:text-sky-400 mt-1 font-mono font-bold"></div></div>' +
        '</div>' +
        '<div class="text-[10px] text-slate-400 mt-2">Kosongkan input untuk memakai nilai acak/nominal.</div>';

      ['R', 'L', 'C'].forEach(k => {
        const inp = document.getElementById('lm-manual-' + k);
        inp.addEventListener('input', (e) => { state['manual' + k] = e.target.value; notify(); });
        inp.addEventListener('change', (e) => { state['manual' + k] = e.target.value; notify(); });
      });
    }

    // Perbarui placeholder, value, dan TEKS NILAI AKTUAL
    ['R', 'L', 'C'].forEach(k => {
      const inp = document.getElementById('lm-manual-' + k);
      const info = document.getElementById('lm-actual-' + k);
      if (inp && info) {
        const nomVal = k === 'R' ? nom.R : (k === 'L' ? nom.L * 1000 : nom.C * 1e6);
        const actVal = k === 'R' ? act.R : (k === 'L' ? act.L * 1000 : act.C * 1e6);
        const unit = k === 'R' ? 'Ω' : k === 'L' ? 'mH' : 'µF';
        
                inp.placeholder = nomVal.toFixed(1);
        if (document.activeElement !== inp) inp.value = state['manual' + k];
        
        // Tampilkan nilai aktualnya dengan format otomatis
        const baseVal = k === 'R' ? act.R : (k === 'L' ? act.L : act.C);
        const baseUnit = k === 'R' ? 'Ω' : (k === 'L' ? 'H' : 'F');
        info.innerText = 'Aktual: ' + fmtUnit(baseVal, baseUnit);
      }
    });
  }

  function renderSteps(box, ctx) {
    if (ctx && ctx.nominal && typeof ctx.nominal.V === 'number') lastV = ctx.nominal.V;
    if (typeof document !== 'undefined') { updateReadout(ctx); renderPhasorExplain(ctx); renderRalat(ctx); }
    if (!box) return;
    const nom = ctx.nominal, act = ctx.actual, sol = ctx.sol, par = ctx.parallel;
    const real = state.real;
    const fx = (x, d) => Number(x).toFixed(d === undefined ? 2 : d);
    const mH = act.L * 1000, uF = act.C * 1e6;

    const dv = (tex, desc) =>
      '<div class="flex flex-wrap gap-x-2"><span>\\(' + tex + '\\)</span><span class="text-slate-500 dark:text-slate-400">: ' + desc + '</span></div>';
    const head = (t) => '<p class="font-bold text-slate-700 dark:text-slate-200 pt-3">' + t + '</p>';
    const nomNote = (a, b, unit) =>
      Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(b)) ? ' (nominal ' + fx(b) + ' ' + unit + ')' : '';
    const cs = (re, im, d) => fx(re, d) + ' ' + (im < 0 ? '-' : '+') + ' j' + fx(Math.abs(im), d);

    let h = head('Data masukan');
    h += dv('V = ' + fx(act.V, 1) + '\\ \\text{V}', 'tegangan sumber (nilai puncak)');
    h += dv('R = ' + fx(act.R) + '\\ \\Omega', 'resistansi resistor' + nomNote(act.R, nom.R, 'Ω'));
    h += dv('L = ' + fx(mH) + '\\ \\text{mH}', 'induktansi induktor' + nomNote(mH, nom.L * 1000, 'mH'));
    h += dv('C = ' + fx(uF) + '\\ \\mu\\text{F}', 'kapasitansi kapasitor' + nomNote(uF, nom.C * 1e6, 'µF'));
    h += dv('f = ' + fx(act.f, 0) + '\\ \\text{Hz}', 'frekuensi sumber');
    if (real) {
      h += dv('\\text{DCR} = ' + fx(state.dcr) + '\\ \\Omega', 'hambatan dalam induktor (hambatan kawat lilitan)');
      h += dv('\\text{ESR} = ' + fx(state.esr) + '\\ \\Omega', 'hambatan dalam kapasitor');
    }

    h += head('Langkah 1: frekuensi sudut');
    h += dv('\\omega = 2\\pi f = 2\\pi \\times ' + fx(act.f, 0) + ' = ' + fx(sol.omega) + '\\ \\text{rad/s}', 'frekuensi sudut');

    h += head('Langkah 2: reaktansi');
    h += dv('X_L = \\omega L = ' + fx(sol.omega) + ' \\times ' + fx(act.L, 4) + ' = ' + fx(sol.XL) + '\\ \\Omega', 'reaktansi induktif');
    h += dv('X_C = \\dfrac{1}{\\omega C} = \\dfrac{1}{' + fx(sol.omega) + ' \\times ' + fx(uF) + '\\times 10^{-6}} = ' + fx(sol.XC) + '\\ \\Omega', 'reaktansi kapasitif');

    if (!par) {
      const X = sol.XL - sol.XC;
      const Rt = act.R + (real ? state.dcr + state.esr : 0);
      h += dv('X = X_L - X_C = ' + fx(sol.XL) + ' - ' + fx(sol.XC) + ' = ' + fx(X) + '\\ \\Omega',
        'reaktansi bersih (' + (X < 0 ? 'negatif: sifat kapasitif' : 'positif: sifat induktif') + ')');
      h += head('Langkah 3: hambatan total');
      h += dv(real
        ? 'R_{tot} = R + \\text{DCR} + \\text{ESR} = ' + fx(act.R) + ' + ' + fx(state.dcr) + ' + ' + fx(state.esr) + ' = ' + fx(Rt) + '\\ \\Omega'
        : 'R_{tot} = R = ' + fx(Rt) + '\\ \\Omega', 'hambatan total (bagian real impedansi)');
      h += head('Langkah 4: impedansi');
      h += dv('Z = \\sqrt{R_{tot}^2 + X^2} = \\sqrt{' + fx(Rt) + '^2 + (' + fx(X) + ')^2} = ' + fx(sol.Z) + '\\ \\Omega', 'impedansi total');
      h += head('Langkah 5: arus puncak');
      h += dv('I = \\dfrac{V}{Z} = \\dfrac{' + fx(act.V, 1) + '}{' + fx(sol.Z) + '} = ' + fx(sol.I, 4) + '\\ \\text{A}', 'arus puncak');
      h += head('Langkah 6: beda fase');
      h += dv('\\varphi = \\tan^{-1}\\dfrac{X}{R_{tot}} = \\tan^{-1}\\dfrac{' + fx(X) + '}{' + fx(Rt) + '} = ' + fx(sol.phiDeg) + '^\\circ',
        'beda fase tegangan terhadap arus');
    } else {
      const V = act.V, P = sol.parts;
      const y = (c) => ({ re: (c.re / V) * 1000, im: (c.im / V) * 1000 });
      const yR = y(P.R), yL = y(P.L), yC = y(P.C);
      const yT = { re: yR.re + yL.re + yC.re, im: yR.im + yL.im + yC.im };
      const mag = (c) => Math.hypot(c.re, c.im);
      h += head('Langkah 3: impedansi tiap cabang');
      h += dv('Z_R = R = ' + fx(act.R) + '\\ \\Omega', 'cabang resistor');
      h += dv(real ? 'Z_L = \\text{DCR} + jX_L = ' + fx(state.dcr) + ' + j' + fx(sol.XL) + '\\ \\Omega'
                   : 'Z_L = jX_L = j' + fx(sol.XL) + '\\ \\Omega', 'cabang induktor');
      h += dv(real ? 'Z_C = \\text{ESR} - jX_C = ' + fx(state.esr) + ' - j' + fx(sol.XC) + '\\ \\Omega'
                   : 'Z_C = -jX_C = -j' + fx(sol.XC) + '\\ \\Omega', 'cabang kapasitor');
      h += head('Langkah 4: admittansi tiap cabang (Y = 1/Z)');
      h += dv('Y_R = ' + cs(yR.re, yR.im, 3) + '\\ \\text{mS}', 'admittansi cabang resistor');
      h += dv('Y_L = ' + cs(yL.re, yL.im, 3) + '\\ \\text{mS}', 'admittansi cabang induktor');
      h += dv('Y_C = ' + cs(yC.re, yC.im, 3) + '\\ \\text{mS}', 'admittansi cabang kapasitor');
      h += head('Langkah 5: admittansi total');
      h += dv('Y = Y_R + Y_L + Y_C = ' + cs(yT.re, yT.im, 3) + '\\ \\text{mS}', 'admittansi total (bagian real G, bagian imajiner B)');
      h += dv('|Y| = \\sqrt{G^2 + B^2} = ' + fx(mag(yT), 3) + '\\ \\text{mS}', 'besar admittansi total');
      h += head('Langkah 6: impedansi total');
      h += dv('Z = \\dfrac{1}{|Y|} = ' + fx(sol.Z) + '\\ \\Omega', 'impedansi total');
      h += head('Langkah 7: arus');
      h += dv('I_R = V|Y_R| = ' + fx(mag(yR) * V / 1000, 4) + '\\ \\text{A}', 'arus cabang resistor');
      h += dv('I_L = V|Y_L| = ' + fx(mag(yL) * V / 1000, 4) + '\\ \\text{A}', 'arus cabang induktor');
      h += dv('I_C = V|Y_C| = ' + fx(mag(yC) * V / 1000, 4) + '\\ \\text{A}', 'arus cabang kapasitor');
      h += dv('I = V|Y| = ' + fx(sol.I, 4) + '\\ \\text{A}', 'arus total (jumlah vektor arus cabang)');
      h += head('Langkah 8: beda fase');
      h += dv('\\varphi = -\\tan^{-1}\\dfrac{B}{G} = ' + fx(sol.phiDeg) + '^\\circ', 'beda fase tegangan terhadap arus total');
    }

    const pd = sol.phiDeg;
    const sifat = Math.abs(pd) <= 1
      ? '<strong>resistif</strong>: pengaruh L dan C hampir saling meniadakan (mendekati resonansi), sehingga tegangan dan arus hampir sefase.'
      : pd > 0
        ? '<strong>induktif</strong>: arus tertinggal dari tegangan.'
        : '<strong>kapasitif</strong>: arus mendahului tegangan.';
    h += '<p class="pt-3 mt-3 border-t border-slate-200 dark:border-slate-700"><strong>Kesimpulan:</strong> rangkaian bersifat ' + sifat + '</p>';

    box.innerHTML = h;
    mathRender(box);
  }

  // ---------- Penjelasan Arah Fasor ----------
  const COLOR = { V: '#0ea5e9', I: '#ef4444', R: '#10b981', L: '#f59e0b', C: '#8b5cf6' };
  let explainCtx = null;

  function dirText(a) {
    const r = Math.abs(a);
    if (r < 0.05) return 'tepat ke kanan';
    if (Math.abs(a - 90) < 0.05) return 'tepat ke atas';
    if (Math.abs(a + 90) < 0.05) return 'tepat ke bawah';
    if (r > 179.95) return 'tepat ke kiri';
    if (a > 0 && a < 5) return 'hampir mendatar ke kanan, miring sedikit ke atas';
    if (a < 0 && a > -5) return 'hampir mendatar ke kanan, miring sedikit ke bawah';
    if (a > 0 && a < 90) return a > 85 ? 'hampir lurus ke atas, miring sedikit ke kanan' : 'miring ke kanan-atas';
    if (a < 0 && a > -90) return a < -85 ? 'hampir lurus ke bawah, miring sedikit ke kanan' : 'miring ke kanan-bawah';
    return a > 0 ? 'miring ke kiri-atas' : 'miring ke kiri-bawah';
  }

  function renderPhasorExplain(ctx) {
    explainCtx = ctx;
    const box = document.getElementById('phasor-explain');
    const det = document.getElementById('phasor-details');
    if (!box || (det && !det.open)) return;

    const par = ctx.parallel, act = ctx.actual, sol = ctx.sol, P = sol.parts, real = state.real;
    const dcr = real ? state.dcr : 0, esr = real ? state.esr : 0;
    const S = par ? 'I' : 'V';
    const U = par ? 'A' : 'V';
    const dg = par ? 4 : 3;
    const fx = (x, d) => Number(x).toFixed(d === undefined ? 2 : d);
    const pr = (x) => (x < 0 ? '(' + fx(x, dg) + ')' : fx(x, dg));
    const mag = (c) => Math.hypot(c.re, c.im);
    const ang = (c) => (Math.atan2(c.im, c.re) * 180) / Math.PI;

    const dv = (tex, desc) =>
      '<div class="flex flex-wrap gap-x-2 pl-2"><span>\\(' + tex + '\\)</span><span class="text-slate-500 dark:text-slate-400">: ' + desc + '</span></div>';
    const head = (t) => '<p class="font-bold text-slate-700 dark:text-slate-200 pt-3">' + t + '</p>';
    const txt = (t) => '<div class="pl-2">' + t + '</div>';
    const dot = (k) => '<span class="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style="background:' + COLOR[k] + '"></span>';

    let h = head('Cara membaca arah panah');
    h += dv('0^\\circ', 'ke kanan');
    h += dv('+90^\\circ', 'ke atas');
    h += dv('-90^\\circ', 'ke bawah');
    h += dv('180^\\circ', 'ke kiri');
    h += txt('Sudut positif diukur berlawanan arah jarum jam dari acuan.');

    h += head(dot(par ? 'V' : 'I') + 'Acuan');
    h += dv(par ? 'V = ' + fx(act.V, 1) + '\\ \\text{V},\\ \\angle 0^\\circ' : 'I = ' + fx(sol.I, 4) + '\\ \\text{A},\\ \\angle 0^\\circ',
      par ? 'tegangan sumber, sama di semua cabang paralel' : 'arus puncak, sama di semua komponen seri');
    h += txt('Karena nilainya sama di semua ' + (par ? 'cabang' : 'komponen') + ', ' + (par ? 'V' : 'I') +
      ' dipakai sebagai acuan: digambar sebagai garis putus-putus ke kanan (0°). Panah-panah pada diagram adalah ' +
      (par ? 'arus tiap cabang.' : 'tegangan tiap komponen.'));

    const NAME = { R: 'resistor', L: 'induktor', C: 'kapasitor' };
    const lines = { R: '', L: '', C: '' };

    ['R', 'L', 'C'].forEach((k) => {
      const c = P[k], m = mag(c), a = ang(c);
      const sym = S + '_' + k;
      let t = head(dot(k) + 'Vektor \\(' + sym + '\\) (' + NAME[k] + ')');

      if (k === 'R') {
        t += par
          ? dv(sym + ' = \\dfrac{V}{R} = \\dfrac{' + fx(act.V, 1) + '}{' + fx(act.R) + '} = ' + fx(m, dg) + '\\ \\text{A}', 'besar')
          : dv(sym + ' = I R = ' + fx(sol.I, 4) + ' \\times ' + fx(act.R) + ' = ' + fx(m, dg) + '\\ \\text{V}', 'besar');
      } else {
        const X = k === 'L' ? sol.XL : sol.XC, xs = 'X_' + k;
        const rr = k === 'L' ? dcr : esr, rn = k === 'L' ? 'DCR' : 'ESR';
        if (rr > 0) {
          const zm = Math.hypot(rr, X);
          t += dv('|Z_' + k + '| = \\sqrt{\\text{' + rn + '}^2 + ' + xs + '^2} = \\sqrt{' + fx(rr) + '^2 + ' + fx(X) + '^2} = ' + fx(zm) + '\\ \\Omega',
            'besar impedansi ' + NAME[k] + ' real');
          t += par
            ? dv(sym + ' = \\dfrac{V}{|Z_' + k + '|} = \\dfrac{' + fx(act.V, 1) + '}{' + fx(zm) + '} = ' + fx(m, dg) + '\\ \\text{A}', 'besar')
            : dv(sym + ' = I|Z_' + k + '| = ' + fx(sol.I, 4) + ' \\times ' + fx(zm) + ' = ' + fx(m, dg) + '\\ \\text{V}', 'besar');
        } else {
          t += par
            ? dv(sym + ' = \\dfrac{V}{' + xs + '} = \\dfrac{' + fx(act.V, 1) + '}{' + fx(X) + '} = ' + fx(m, dg) + '\\ \\text{A}', 'besar')
            : dv(sym + ' = I ' + xs + ' = ' + fx(sol.I, 4) + ' \\times ' + fx(X) + ' = ' + fx(m, dg) + '\\ \\text{V}', 'besar');
        }
      }

      if (k === 'R') {
        t += dv('\\theta_R = 0^\\circ', 'sudut: sefase dengan acuan');
      } else {
        const X = k === 'L' ? sol.XL : sol.XC;
        const rr = k === 'L' ? dcr : esr, rn = k === 'L' ? 'DCR' : 'ESR';
        const sign = (k === 'L') === !par ? '' : '-';
        const lead = ((k === 'L') === !par) ? '+' : '-';
        if (rr > 0) {
          t += dv('\\theta_' + k + ' = ' + sign + '\\tan^{-1}\\dfrac{X_' + k + '}{\\text{' + rn + '}} = ' + sign + '\\tan^{-1}\\dfrac{' + fx(X) + '}{' + fx(rr) + '} = ' + fx(a) + '^\\circ', 'sudut terhadap acuan');
        } else {
          t += dv('\\theta_' + k + ' = ' + lead + '90^\\circ', 'sudut terhadap acuan (komponen ideal)');
        }
      }
      t += dv('\\text{arah}', dirText(a));
      t += dv(S + '_x = ' + fx(c.re, dg) + '\\ \\text{' + U + '}', 'komponen mendatar');
      t += dv(S + '_y = ' + fx(c.im, dg) + '\\ \\text{' + U + '}', 'komponen tegak');

      let why;
      if (k === 'R') {
        why = (par ? 'Arus' : 'Tegangan') + ' resistor sefase dengan ' + (par ? 'tegangan' : 'arus') + ', sehingga panahnya searah acuan (ke kanan).';
      } else if (k === 'L') {
        if (!par) {
          why = dcr > 0
            ? 'DCR menimbulkan tegangan yang searah arus (komponen mendatar), sedangkan X<sub>L</sub> menimbulkan tegangan yang mendahului arus 90° (komponen ke atas). Gabungannya miring ke kanan-atas.'
            : 'Tegangan induktor mendahului arus 90° (aturan ELI), sehingga panahnya tegak lurus ke atas dari acuan.';
        } else {
          why = dcr > 0
            ? 'DCR membuat sebagian arus sefase dengan tegangan (komponen mendatar), sedangkan X<sub>L</sub> membuat arus tertinggal 90° (komponen ke bawah). Gabungannya miring ke kanan-bawah.'
            : 'Arus induktor tertinggal 90° dari tegangan (aturan ELI), sehingga panahnya tegak lurus ke bawah dari acuan.';
        }
      } else {
        if (!par) {
          why = esr > 0
            ? 'ESR menimbulkan tegangan yang searah arus (komponen mendatar kecil), sedangkan X<sub>C</sub> menimbulkan tegangan yang tertinggal 90° dari arus (komponen ke bawah). Gabungannya hampir lurus ke bawah.'
            : 'Tegangan kapasitor tertinggal 90° dari arus (aturan ICE), sehingga panahnya tegak lurus ke bawah dari acuan.';
        } else {
          why = esr > 0
            ? 'ESR membuat sebagian arus sefase dengan tegangan (komponen mendatar), sedangkan X<sub>C</sub> membuat arus mendahului tegangan 90° (komponen ke atas). Gabungannya miring ke kanan-atas.'
            : 'Arus kapasitor mendahului tegangan 90° (aturan ICE), sehingga panahnya tegak lurus ke atas dari acuan.';
        }
      }
      t += txt('<span class="font-bold">Alasan:</span> ' + why);
      lines[k] = t;
    });
    h += lines.R + lines.L + lines.C;

    const sx = P.R.re + P.L.re + P.C.re, sy = P.R.im + P.L.im + P.C.im;
    const th = (Math.atan2(sy, sx) * 180) / Math.PI;
    h += head('Penjumlahan vektor');
    h += txt('Panah disambung ujung ke pangkal (R, lalu L, lalu C). Panah total dari pangkal pertama ke ujung terakhir.');
    h += dv('\\sum ' + S + '_x = ' + pr(P.R.re) + ' + ' + pr(P.L.re) + ' + ' + pr(P.C.re) + ' = ' + fx(sx, dg) + '\\ \\text{' + U + '}', 'jumlah komponen mendatar');
    h += dv('\\sum ' + S + '_y = ' + pr(P.R.im) + ' + ' + pr(P.L.im) + ' + ' + pr(P.C.im) + ' = ' + fx(sy, dg) + '\\ \\text{' + U + '}', 'jumlah komponen tegak');
    h += dv('|' + (par ? 'I' : 'V') + '| = \\sqrt{(\\sum ' + S + '_x)^2 + (\\sum ' + S + '_y)^2} = ' + fx(Math.hypot(sx, sy), dg) + '\\ \\text{' + U + '}',
      par ? 'besar arus total' : 'besar panah total, harus sama dengan tegangan sumber (' + fx(act.V, 1) + ' V)');
    h += dv('\\theta = \\tan^{-1}\\dfrac{\\sum ' + S + '_y}{\\sum ' + S + '_x} = ' + fx(th) + '^\\circ',
      par ? 'sudut arus total terhadap V' : 'sudut panah total terhadap I, sama dengan beda fase \\(\\varphi\\)');
    if (par) h += dv('\\varphi = -\\theta = ' + fx(sol.phiDeg) + '^\\circ', 'beda fase tegangan terhadap arus total');

    let kes;
    if (Math.abs(sol.phiDeg) <= 1) {
      kes = par
        ? 'Arus cabang induktor (ke bawah) dan kapasitor (ke atas) hampir saling meniadakan. Panah total hampir mendatar (sefase dengan V), sehingga rangkaian bersifat <strong>resistif</strong> (kondisi resonansi).'
        : 'Panah \\(V_L\\) (ke atas) dan \\(V_C\\) (ke bawah) hampir sama panjang sehingga saling meniadakan. Panah total hampir mendatar (sefase dengan I), sehingga rangkaian bersifat <strong>resistif</strong> (kondisi resonansi).';
    } else if (par) {
      kes = sy > 0
        ? 'Arus cabang kapasitor (ke atas) lebih besar daripada cabang induktor (ke bawah), sehingga panah total \\(I\\) miring ke atas dari acuan. \\(I\\) mendahului \\(V\\): rangkaian bersifat <strong>kapasitif</strong>.'
        : 'Arus cabang induktor (ke bawah) lebih besar daripada cabang kapasitor (ke atas), sehingga panah total \\(I\\) miring ke bawah dari acuan. \\(I\\) tertinggal dari \\(V\\): rangkaian bersifat <strong>induktif</strong>.';
    } else {
      kes = sy < 0
        ? 'Panah \\(V_C\\) (ke bawah) lebih panjang daripada \\(V_L\\) (ke atas), sehingga panah total \\(V\\) miring ke bawah dari acuan. \\(\\varphi\\) negatif berarti arus mendahului tegangan: rangkaian bersifat <strong>kapasitif</strong>.'
        : 'Panah \\(V_L\\) (ke atas) lebih panjang daripada \\(V_C\\) (ke bawah), sehingga panah total \\(V\\) miring ke atas dari acuan. \\(\\varphi\\) positif berarti arus tertinggal dari tegangan: rangkaian bersifat <strong>induktif</strong>.';
    }
    const big = Math.max(mag(P.L), mag(P.C)), tot = par ? sol.I : act.V;
    if (big > tot * 1.001) {
      kes += par
        ? ' Arus cabang \\(I_L\\) atau \\(I_C\\) boleh lebih besar daripada arus total, karena keduanya berlawanan arah dan saling mengurangi.'
        : ' Panah \\(V_L\\) atau \\(V_C\\) boleh lebih panjang daripada tegangan sumber, karena keduanya berlawanan arah dan saling mengurangi.';
    }
    h += head('Kesimpulan arah');
    h += txt(kes);

    h += head('Keterangan simbol');
    h += par
      ? dv('I_R,\\ I_L,\\ I_C', 'arus cabang resistor, induktor, kapasitor') + dv('V', 'tegangan sumber (acuan)') + dv('I', 'arus total')
      : dv('V_R,\\ V_L,\\ V_C', 'tegangan pada resistor, induktor, kapasitor') + dv('I', 'arus puncak (acuan)') + dv('V', 'tegangan sumber');
    h += dv('\\theta', 'sudut sebuah panah terhadap acuan (berlawanan arah jarum jam = positif)');
    h += dv('\\varphi', 'beda fase tegangan sumber terhadap arus');
    h += dv('X_L,\\ X_C', 'reaktansi induktif dan kapasitif');
    if (real) {
      h += dv('\\text{DCR},\\ \\text{ESR}', 'hambatan dalam induktor dan kapasitor');
      h += dv('|Z_L|,\\ |Z_C|', 'besar impedansi induktor dan kapasitor real');
    }
    h += dv(S + '_x,\\ ' + S + '_y', 'komponen mendatar dan tegak dari sebuah panah');

    box.innerHTML = h;
    mathRender(box);
  }

  function initPhasorExplain() {
    const legend = document.getElementById('phasor-legend');
    if (!legend || !legend.parentNode || document.getElementById('phasor-details')) return;
    const det = document.createElement('details');
    det.id = 'phasor-details';
    det.className = 'w-full mt-4 border-t border-slate-200 dark:border-slate-700 pt-3';
    det.innerHTML =
      '<summary class="cursor-pointer text-sm font-bold text-sky-600 dark:text-sky-400 hover:text-sky-700">Lihat Penjelasan Arah Fasor</summary>' +
      '<div id="phasor-explain" class="mt-3 text-sm text-slate-600 dark:text-slate-400 space-y-1 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg overflow-x-auto"></div>';
    legend.parentNode.insertBefore(det, legend.nextSibling);
    det.addEventListener('toggle', () => { if (det.open && explainCtx) renderPhasorExplain(explainCtx); });
  }

  // ---------- Analisis Ralat ----------
  const fxN = (x, d) => Number(x).toFixed(d === undefined ? 2 : d);
  function sci(x, d) {
    if (x === 0) return '0';
    const e = Math.floor(Math.log10(Math.abs(x)));
    if (e >= 4 || e <= -3) return (x / Math.pow(10, e)).toFixed(d === undefined ? 2 : d) + '\\times10^{' + e + '}';
    return x.toFixed(Math.abs(x) >= 100 ? 1 : 3);
  }
  function repParts(x, dx, scale) {
    x = x * scale; dx = dx * scale;
    if (!isFinite(x) || !isFinite(dx) || !(dx > 0)) return { x: isFinite(x) ? x.toFixed(3) : '0', dx: '0' };
    const dec = 1 - Math.floor(Math.log10(dx));
    const rd = (v) => (dec >= 0 ? v.toFixed(dec) : String(Math.round(v / Math.pow(10, -dec)) * Math.pow(10, -dec)));
    return { x: rd(x), dx: rd(dx) };
  }
  const repTex = (x, dx, unit, scale) => { const r = repParts(x, dx, scale || 1); return '(' + r.x + ' \\pm ' + r.dx + ')' + (unit.charAt(0) === '^' ? '' : '\\ ') + unit; };
  const repPlain = (x, dx, unit, scale) => { const r = repParts(x, dx, scale || 1); return r.x + ' ± ' + r.dx + ' ' + unit; };

  const dvN = (tex, desc) =>
    '<div class="flex flex-wrap gap-x-2 pl-2"><span>\\(' + tex + '\\)</span><span class="text-slate-500 dark:text-slate-400">: ' + desc + '</span></div>';
  const headN = (t) => '<p class="font-bold text-slate-700 dark:text-slate-200 pt-3">' + t + '</p>';
  const txtN = (t) => '<div class="pl-2">' + t + '</div>';
  const dotN = (k) => '<span class="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style="background:' + COLOR[k] + '"></span>';
  const NAME_N = { R: 'resistor', L: 'induktor', C: 'kapasitor' };
  const mathOpts = { delimiters: [{ left: '\\(', right: '\\)', display: false }] };

  function nominalTol(nom) {
    return { R: (nom.R * state.tolR) / 100, L: (nom.L * state.tolL) / 100, C: (nom.C * state.tolC) / 100 };
  }

  function band(nom, freqs) {
    const lo = [], hi = [];
    const d = nominalTol(nom);
    freqs.forEach((fr) => {
      const act = apply(Object.assign({}, nom, { f: fr }));
      const r = Physics.propagate(act, d, false);
      lo.push(Math.max(0, r.I - r.dI));
      hi.push(r.I + r.dI);
    });
    return { lo: lo, hi: hi };
  }

  function ralatData(ctx) {
    const d = nominalTol(ctx.nominal);
    return { nom: ctx.nominal, act: ctx.actual, sol: ctx.sol, theory: Physics.solve(ctx.nominal), d: d, prop: Physics.propagate(ctx.actual, d, true) };
  }

  function fillRalat1(data) {
    const t = data.theory, s = data.sol, f = fxN;
    const dz = (Math.abs(s.Z - t.Z) / t.Z) * 100;
    const di = (Math.abs(s.I - t.I) / t.I) * 100;
    const fac = info().factor;
    const nominalAll = Math.abs(fac.R - 1) < 1e-9 && Math.abs(fac.L - 1) < 1e-9 && Math.abs(fac.C - 1) < 1e-9;
    let h = headN('Teori (mode Ideal, nilai nominal)');
    h += dvN('Z_{teori} = ' + f(t.Z) + '\\ \\Omega', 'impedansi teori');
    h += dvN('I_{teori} = ' + f(t.I, 4) + '\\ \\text{A}', 'arus puncak teori');
    h += dvN('\\varphi_{teori} = ' + f(t.phiDeg) + '^\\circ', 'beda fase teori');
    h += headN('Real (nilai aktual + DCR + ESR)');
    h += dvN('Z_{real} = ' + f(s.Z) + '\\ \\Omega', 'impedansi real');
    h += dvN('I_{real} = ' + f(s.I, 4) + '\\ \\text{A}', 'arus puncak real');
    h += dvN('\\varphi_{real} = ' + f(s.phiDeg) + '^\\circ', 'beda fase real');
    h += headN('Selisih terhadap teori');
    h += dvN('\\text{selisih } Z = \\dfrac{|Z_{real}-Z_{teori}|}{Z_{teori}}\\times100\\% = \\dfrac{|' + f(s.Z) + '-' + f(t.Z) + '|}{' + f(t.Z) + '}\\times100\\% = ' + f(dz) + '\\%', 'selisih relatif impedansi');
    h += dvN('\\text{selisih } I = \\dfrac{|I_{real}-I_{teori}|}{I_{teori}}\\times100\\% = ' + f(di) + '\\%', 'selisih relatif arus');
    h += dvN('\\Delta\\varphi = \\varphi_{real}-\\varphi_{teori} = ' + f(s.phiDeg) + '-(' + f(t.phiDeg) + ') = ' + f(s.phiDeg - t.phiDeg) + '^\\circ', 'selisih beda fase (dalam derajat)');
    h += headN('Kesimpulan');
    h += txtN(nominalAll
      ? 'Selisih berasal dari DCR dan ESR saja, karena nilai R, L, dan C masih tepat nominal.'
      : 'Selisih berasal dari DCR dan ESR, dan dari nilai aktual R, L, dan C yang berbeda dari nominal.');
    h += headN('Keterangan simbol');
    h += dvN('Z_{teori},\\ I_{teori},\\ \\varphi_{teori}', 'hasil mode Ideal dengan nilai nominal');
    h += dvN('Z_{real},\\ I_{real},\\ \\varphi_{real}', 'hasil mode Real (nilai aktual, DCR, dan ESR)');
    h += dvN('\\Delta\\varphi', 'selisih beda fase, dinyatakan dalam derajat (bukan persen)');
    return h;
  }

  function fillRalat2(data) {
    const f = fxN, nom = data.nom, act = data.act, P = data.prop, d = data.d, par = nom.parallel;
    const keys = ['R', 'L', 'C'];
    const tol = { R: state.tolR, L: state.tolL, C: state.tolC };
    const unitD = { R: '\\Omega', L: '\\text{H}', C: '\\text{F}' };
    let h = headN('Metode');
    h += txtN('Metode diferensial (ralat maksimum): sumbangan ralat tiap komponen dijumlahkan sebagai nilai mutlak, sehingga hasilnya adalah perkiraan batas terburuk.');
    h += dvN('\\Delta Z = \\left|\\dfrac{\\partial Z}{\\partial R}\\right|\\Delta R + \\left|\\dfrac{\\partial Z}{\\partial L}\\right|\\Delta L + \\left|\\dfrac{\\partial Z}{\\partial C}\\right|\\Delta C', 'rumus ralat impedansi');

    h += headN('Langkah 1: ralat tiap komponen (dari toleransi)');
    h += dvN('\\Delta R = ' + tol.R + '\\%\\times ' + f(nom.R) + ' = ' + f(d.R) + '\\ \\Omega', 'ralat resistansi');
    h += dvN('\\Delta L = ' + tol.L + '\\%\\times ' + f(nom.L * 1000) + '\\ \\text{mH} = ' + f(d.L * 1000) + '\\ \\text{mH} = ' + f(d.L, 4) + '\\ \\text{H}', 'ralat induktansi');
    h += dvN('\\Delta C = ' + tol.C + '\\%\\times ' + f(nom.C * 1e6) + '\\ \\mu\\text{F} = ' + f(d.C * 1e6) + '\\ \\mu\\text{F} = ' + sci(d.C) + '\\ \\text{F}', 'ralat kapasitansi');

    h += headN('Langkah 2: turunan parsial (pada nilai aktual)');
    if (!par) {
      const Rt = act.R + state.dcr + state.esr, X = data.sol.XL - data.sol.XC, Z = data.sol.Z, w = data.sol.omega;
      h += dvN('\\dfrac{\\partial Z}{\\partial R} = \\dfrac{R_{tot}}{Z} = \\dfrac{' + f(Rt) + '}{' + f(Z) + '} = ' + sci(P.deriv.Z.R), 'sensitivitas Z terhadap R (tanpa satuan)');
      h += dvN('\\dfrac{\\partial Z}{\\partial L} = \\dfrac{X\\,\\omega}{Z} = \\dfrac{' + f(X) + '\\times' + f(w) + '}{' + f(Z) + '} = ' + sci(P.deriv.Z.L) + '\\ \\Omega/\\text{H}', 'sensitivitas Z terhadap L');
      h += dvN('\\dfrac{\\partial Z}{\\partial C} = \\dfrac{X}{Z\\,\\omega C^2} = ' + sci(P.deriv.Z.C) + '\\ \\Omega/\\text{F}', 'sensitivitas Z terhadap C');
    } else {
      h += txtN('Pada rangkaian paralel rumusnya panjang, sehingga turunan dihitung secara numerik (mengubah R, L, atau C sedikit lalu melihat perubahan Z).');
      h += dvN('\\dfrac{\\partial Z}{\\partial R} = ' + sci(P.deriv.Z.R), 'sensitivitas Z terhadap R');
      h += dvN('\\dfrac{\\partial Z}{\\partial L} = ' + sci(P.deriv.Z.L) + '\\ \\Omega/\\text{H}', 'sensitivitas Z terhadap L');
      h += dvN('\\dfrac{\\partial Z}{\\partial C} = ' + sci(P.deriv.Z.C) + '\\ \\Omega/\\text{F}', 'sensitivitas Z terhadap C');
    }

    h += headN('Langkah 3: sumbangan tiap komponen terhadap \\(\\Delta Z\\)');
    keys.forEach((k) => {
      const share = P.dZ > 0 ? (P.term.Z[k] / P.dZ) * 100 : 0;
      h += dvN('\\left|\\dfrac{\\partial Z}{\\partial ' + k + '}\\right|\\Delta ' + k + ' = ' + sci(Math.abs(P.deriv.Z[k])) + '\\times' + sci(d[k]) + ' = ' + f(P.term.Z[k]) + '\\ \\Omega\\ (' + f(share, 1) + '\\%)',
        'sumbangan ' + NAME_N[k]);
    });
    h += dvN('\\Delta Z = ' + f(P.term.Z.R) + ' + ' + f(P.term.Z.L) + ' + ' + f(P.term.Z.C) + ' = ' + f(P.dZ) + '\\ \\Omega', 'ralat impedansi total');

    h += headN('Langkah 4: hasil');
    if (P.dZ > 0) {
      h += dvN('Z = ' + repTex(P.Z, P.dZ, '\\Omega'), 'impedansi dengan ralatnya');
      h += dvN('\\dfrac{\\Delta Z}{Z} = ' + f((P.dZ / P.Z) * 100, 1) + '\\%', 'ralat relatif impedansi');
    } else {
      h += txtN('Semua toleransi bernilai 0%, sehingga ralat = 0. Naikkan toleransi untuk melihat ralatnya.');
    }
    h += dvN('\\Delta I = I\\,\\dfrac{\\Delta Z}{Z} = ' + fxN(P.dI * 1000, 2) + '\\ \\text{mA}', 'ralat arus');
    if (P.I < 1) h += dvN('I = ' + repTex(P.I, P.dI, '\\text{mA}', 1000), 'arus puncak dengan ralatnya');
    else h += dvN('I = ' + repTex(P.I, P.dI, '\\text{A}'), 'arus puncak dengan ralatnya');
    if (P.f0 === null) {
      h += txtN('Rangkaian ini tidak memiliki frekuensi resonansi untuk nilai komponen sekarang.');
    } else {
      h += dvN('\\Delta f_0 = \\left|\\dfrac{\\partial f_0}{\\partial L}\\right|\\Delta L + \\left|\\dfrac{\\partial f_0}{\\partial C}\\right|\\Delta C = ' + f(P.term.f0.L, 2) + ' + ' + f(P.term.f0.C, 2) + ' = ' + f(P.df0, 2) + '\\ \\text{Hz}', 'ralat frekuensi resonansi');
      h += dvN('f_0 = ' + repTex(P.f0, P.df0, '\\text{Hz}'), 'frekuensi resonansi dengan ralatnya');
    }
    if (P.dZ > 0) {
      let kMax = 'R';
      keys.forEach((k) => { if (P.term.Z[k] > P.term.Z[kMax]) kMax = k; });
      h += headN('Komponen paling berpengaruh');
      h += txtN(dotN(kMax) + 'Komponen ' + kMax + ' (' + NAME_N[kMax] + ') menyumbang ' + f((P.term.Z[kMax] / P.dZ) * 100, 1) + '% dari ralat Z.');
    }

    h += headN('Keterangan simbol');
    h += dvN('\\Delta R,\\ \\Delta L,\\ \\Delta C', 'ralat tiap komponen = toleransi dikali nilai nominal');
    h += dvN('\\dfrac{\\partial Z}{\\partial R}', 'turunan parsial: seberapa sensitif Z terhadap R saja (juga untuk L dan C)');
    h += dvN('\\Delta Z,\\ \\Delta I,\\ \\Delta f_0', 'ralat impedansi, arus, dan frekuensi resonansi');
    h += dvN('f_0', 'frekuensi resonansi (fase tegangan dan arus nol)');
    h += dvN('\\pm', 'hasil ditulis nilai \\(\\pm\\) ralat; ralat 2 angka berarti, nilai dibulatkan ke desimal yang sama');
    return h;
  }

  function measure(sol, V) {
    if (!state.real) return { Z: sol.Z, I: sol.I, phi: sol.phiDeg };
    const rnd = () => Math.random() * 2 - 1;
    const I = sol.I * (1 + (rnd() * state.noiseI) / 100);
    return { Z: V / I, I: I, phi: sol.phiDeg + rnd() * state.noiseP };
  }

  let logRows = [];
  let selectedKey = null;
  let lastCurKey = null;
  const r6m = (x) => Math.round(x * 1e6) / 1e6;

  function setRows(rows) { logRows = rows; fillRalatOpen(); }
  function getRows() { return logRows; }
  function getV() {
    if (lastV !== null) return lastV;
    if (ralatCtx && ralatCtx.nominal && typeof ralatCtx.nominal.V === 'number') return ralatCtx.nominal.V;
    if (typeof document !== 'undefined') {
      const el = document.getElementById('in-v');
      if (el && Number.isFinite(parseFloat(el.value))) return parseFloat(el.value);
    }
    return 10;
  }

  const groupKey = (r) => [r.rangkaian, r.R, r.L, r.C, r.f, r.Ra.toFixed(6), r.La.toFixed(6), r.Ca.toFixed(6), r.dcr, r.esr].join('|');
  function realGroups() {
    const map = new Map();
    logRows.filter((r) => r.mode === 'real').forEach((r) => {
      const k = groupKey(r);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    });
    return Array.from(map.entries()).map((e) => ({ key: e[0], rows: e[1] }));
  }
  function currentKey(ctx) {
    const nom = ctx.nominal, act = ctx.actual;
    return [nom.parallel ? 'paralel' : 'seri', nom.R, r6m(nom.L * 1000), r6m(nom.C * 1e6), nom.f,
      act.R.toFixed(6), (act.L * 1000).toFixed(6), (act.C * 1e6).toFixed(6), state.dcr, state.esr].join('|');
  }
  function groupLabel(g) {
    const r = g.rows[0];
    const dif = Math.abs(r.Ra - r.R) > 1e-9 || Math.abs(r.La - r.L) > 1e-9 || Math.abs(r.Ca - r.C) > 1e-9;
    return (r.rangkaian === 'seri' ? 'Seri' : 'Paralel') + ' | R=' + r.R + ' Ω, L=' + r.L + ' mH, C=' + r.C + ' µF, f=' + r.f + ' Hz' +
      (dif ? ' (nilai aktual diacak)' : '') + ' | DCR=' + r.dcr + ', ESR=' + r.esr + ' | ' + g.rows.length + ' data';
  }
  function stats(xs) {
    const n = xs.length;
    const sum = xs.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const ss = xs.reduce((a, b) => a + (b - mean) * (b - mean), 0);
    const sd = n > 1 ? Math.sqrt(ss / (n - 1)) : 0;
    return { n: n, sum: sum, mean: mean, ss: ss, s: sd, dx: sd / Math.sqrt(n) };
  }

  function fillRalat3() {
    const f = fxN, gs = realGroups();
    if (gs.length === 0) {
      return txtN('Belum ada data mode Real. Klik Catat Data beberapa kali pada setelan yang sama (idealnya 5 kali).');
    }
    const cur = currentKey(ralatCtx);
    if (cur !== lastCurKey && gs.some((g) => g.key === cur)) { lastCurKey = cur; selectedKey = cur; }
    if (!gs.some((g) => g.key === selectedKey)) {
      const match = gs.find((g) => g.key === cur);
      selectedKey = (match || gs.reduce((a, b) => (b.rows.length > a.rows.length ? b : a))).key;
    }
    const g = gs.find((x) => x.key === selectedKey);
    let h = '<div class="pl-2 pb-1"><label class="text-xs font-bold" for="ralat-group">Kelompok data (setelan yang sama)</label>' +
      '<select id="ralat-group" class="mt-1 w-full text-xs bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 outline-none focus:border-sky-500">' +
      gs.map((x) => '<option value="' + x.key + '"' + (x.key === selectedKey ? ' selected' : '') + '>' + groupLabel(x) + '</option>').join('') +
      '</select></div>';
    if (g.rows.length < 2) {
      return h + txtN('Kelompok ini baru memiliki ' + g.rows.length + ' data. Klik Catat Data minimal 2 kali (idealnya 5 kali) pada setelan yang sama.');
    }

    const rows = g.rows, r0 = rows[0], V = ralatCtx.nominal.V, par = r0.rangkaian === 'paralel';
    const real = Physics.solve({ R: r0.Ra, L: r0.La / 1000, C: r0.Ca / 1e6, f: r0.f, parallel: par, V: V, rL: r0.dcr, esr: r0.esr });
    const theory = Physics.solve({ R: r0.R, L: r0.L / 1000, C: r0.C / 1e6, f: r0.f, parallel: par, V: V });
    const big = real.I >= 1;
    const sc = big ? 1 : 1000, un = big ? 'A' : 'mA', unT = '\\text{' + un + '}', dg = big ? 4 : 3;
    const xs = rows.map((r) => r.I * sc);
    const st = stats(xs);

    h += headN('Data pengukuran arus puncak');
    h += '<div class="overflow-x-auto pl-2"><table class="text-xs border-collapse"><thead><tr class="text-slate-500 dark:text-slate-400">' +
      ['ke-<i>i</i>', 'x<sub>i</sub> (' + un + ')', 'x<sub>i</sub> − x̄', '(x<sub>i</sub> − x̄)²'].map((t) => '<th class="px-3 py-1 text-left font-bold whitespace-nowrap">' + t + '</th>').join('') +
      '</tr></thead><tbody>' +
      xs.map((x, i) => '<tr class="border-t border-slate-200 dark:border-slate-700"><td class="px-3 py-1">' + (i + 1) + '</td><td class="px-3 py-1">' + f(x, dg) +
        '</td><td class="px-3 py-1">' + f(x - st.mean, dg) + '</td><td class="px-3 py-1">' + f((x - st.mean) * (x - st.mean), 5) + '</td></tr>').join('') +
      '<tr class="border-t border-slate-300 dark:border-slate-600 font-bold"><td class="px-3 py-1">Σ</td><td class="px-3 py-1">' + f(st.sum, dg) +
      '</td><td class="px-3 py-1">≈ 0</td><td class="px-3 py-1">' + f(st.ss, 5) + '</td></tr></tbody></table></div>';

    h += headN('Perhitungan');
    h += dvN('n = ' + st.n, 'jumlah pengukuran');
    h += dvN('\\bar{x} = \\dfrac{\\sum x_i}{n} = \\dfrac{' + f(st.sum, dg) + '}{' + st.n + '} = ' + f(st.mean, dg) + '\\ ' + unT, 'rata-rata');
    h += dvN('s = \\sqrt{\\dfrac{\\sum (x_i-\\bar{x})^2}{n-1}} = \\sqrt{\\dfrac{' + f(st.ss, 5) + '}{' + (st.n - 1) + '}} = ' + f(st.s, dg + 1) + '\\ ' + unT, 'simpangan baku (standar deviasi) sampel');
    h += dvN('\\Delta x = \\dfrac{s}{\\sqrt{n}} = \\dfrac{' + f(st.s, dg + 1) + '}{\\sqrt{' + st.n + '}} = ' + f(st.dx, dg + 1) + '\\ ' + unT, 'ralat mutlak (simpangan baku rata-rata)');
    h += dvN('\\dfrac{\\Delta x}{\\bar{x}}\\times100\\% = ' + f(st.mean !== 0 ? (st.dx / Math.abs(st.mean)) * 100 : 0, 2) + '\\%', 'ralat relatif');
    h += dvN('I = ' + repTex(st.mean, st.dx, unT), 'arus puncak hasil pengukuran: rata-rata ± ralat mutlak');

    const cmp = (sym, ref, name) => {
      const refv = ref.I * sc, diff = Math.abs(st.mean - refv);
      let t = dvN(sym + ' = ' + f(refv, dg) + '\\ ' + unT, 'arus ' + name);
      t += dvN('|\\bar{x} - ' + sym + '| = |' + f(st.mean, dg) + ' - ' + f(refv, dg) + '| = ' + f(diff, dg) + '\\ ' + unT, 'selisih rata-rata terhadap ' + name);
      if (st.dx > 0) {
        const k = diff / st.dx;
        t += dvN('k = \\dfrac{|\\bar{x} - ' + sym + '|}{\\Delta x} = ' + f(k, 1), 'selisih dinyatakan dalam satuan ralat');
        t += txtN(k > 3
          ? 'Selisih lebih dari 3 kali ralat, jadi perbedaannya <strong>nyata</strong> (bukan kebetulan).'
          : 'Selisih hanya ' + f(k, 1) + ' kali ralat, jadi <strong>masih sesuai</strong> dalam batas ralat.');
      } else {
        t += txtN('Ralat bernilai 0 (tidak ada variasi pembacaan), sehingga selisih tidak dapat dinyatakan dalam satuan ralat.');
      }
      return t;
    };
    h += headN('Perbandingan dengan model');
    h += cmp('I_{teori}', theory, 'teori (mode Ideal)');
    h += cmp('I_{real}', real, 'model Real tanpa variasi alat');

    const zs = stats(rows.map((r) => r.Z)), ps = stats(rows.map((r) => r.phi));
    h += headN('Besaran lain pada kelompok ini');
    h += dvN('Z = ' + repTex(zs.mean, zs.dx, '\\Omega'), 'impedansi (dari V/I tiap pengukuran): rata-rata ± ralat mutlak');
    h += dvN('\\varphi = ' + repTex(ps.mean, ps.dx, '^\\circ'), 'beda fase: rata-rata ± ralat mutlak');

    h += headN('Keterangan simbol');
    h += dvN('n', 'jumlah pengukuran pada setelan yang sama');
    h += dvN('x_i', 'hasil pengukuran ke-\\(i\\)');
    h += dvN('\\bar{x}', 'rata-rata hasil pengukuran');
    h += dvN('s', 'simpangan baku sampel: seberapa tersebar data di sekitar rata-rata');
    h += dvN('\\Delta x', 'ralat mutlak = simpangan baku rata-rata = \\(s/\\sqrt{n}\\)');
    h += dvN('\\dfrac{\\Delta x}{\\bar{x}}', 'ralat relatif (persen): ukuran ketelitian dibanding besar nilainya');
    h += dvN('k', 'selisih dibagi ralat: lebih dari 3 berarti beda nyata');
    h += txtN('Penulisan hasil: ralat 2 angka berarti, nilai dibulatkan ke desimal yang sama.');
    return h;
  }

  let ralatCtx = null;
  const IDEAL_NOTE = '<p class="text-slate-600 dark:text-slate-400">Mode Ideal adalah nilai teori: komponen dianggap sempurna, sehingga tidak memiliki ralat. Pilih mode <strong>Real</strong> untuk melihat selisih terhadap teori dan ralat dari toleransi komponen.</p>';

  function fillRalatOpen() {
    const $ = (id) => document.getElementById(id);
    const card = $('ralat-details');
    if (!ralatCtx || !card || !card.open || !state.real) return;
    const data = ralatData(ralatCtx);
    [['ralat-s1', fillRalat1], ['ralat-s2', fillRalat2], ['ralat-s3', fillRalat3]].forEach((pair) => {
      const det = $(pair[0]), box = $(pair[0] + '-body');
      if (!det || !box || !det.open) return;
      box.innerHTML = pair[1](data);
      mathRender(box);
    });
  }

  function renderRalat(ctx) {
    ralatCtx = ctx;
    const sum = document.getElementById('ralat-summary');
    const body = document.getElementById('ralat-body');
    if (!sum || !body) return;
    if (!state.real) {
      sum.textContent = 'Mode Ideal: nilai teori, tanpa ralat';
      if (body.dataset.mode !== 'ideal') { body.dataset.mode = 'ideal'; body.innerHTML = IDEAL_NOTE; }
      return;
    }
    const data = ralatData(ctx);
    const dz = (Math.abs(data.sol.Z - data.theory.Z) / data.theory.Z) * 100;
    sum.textContent = 'Z = ' + repPlain(data.prop.Z, data.prop.dZ, 'Ω') + '  |  selisih teori ' + fxN(dz, 2) + '%';
    if (body.dataset.mode !== 'real') {
      body.dataset.mode = 'real';
      const sec = (id, title) =>
        '<details id="' + id + '" class="border border-slate-200 dark:border-slate-700 rounded-xl">' +
          '<summary class="cursor-pointer px-4 py-2.5 font-bold text-sky-600 dark:text-sky-400">' + title + '</summary>' +
          '<div id="' + id + '-body" class="px-4 pb-4 text-slate-600 dark:text-slate-400 space-y-1"></div>' +
        '</details>';
      body.innerHTML = sec('ralat-s1', '1. Selisih terhadap teori') + sec('ralat-s2', '2. Ralat dari toleransi komponen') + sec('ralat-s3', '3. Pengukuran berulang');
      ['ralat-s1', 'ralat-s2', 'ralat-s3'].forEach((id) => {
        document.getElementById(id).addEventListener('toggle', fillRalatOpen);
      });
    }
    fillRalatOpen();
  }

  function initRalat() {
    const tb = document.getElementById('table-body');
    if (!tb || document.getElementById('ralat-card')) return;
    const logCard = tb.closest('.rounded-2xl');
    if (!logCard || !logCard.parentNode) return;
    const card = document.createElement('div');
    card.id = 'ralat-card';
    card.className = 'bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm text-sm';
    card.innerHTML =
      '<details id="ralat-details">' +
        '<summary class="cursor-pointer flex flex-wrap items-center justify-between gap-2">' +
          '<span class="font-extrabold">Analisis Ralat</span>' +
          '<span id="ralat-summary" class="text-xs font-bold text-sky-600 dark:text-sky-400"></span>' +
        '</summary>' +
        '<div id="ralat-body" class="mt-4 space-y-3"></div>' +
      '</details>';
    logCard.parentNode.insertBefore(card, logCard.nextSibling);
    document.getElementById('ralat-details').addEventListener('toggle', fillRalatOpen);
    document.getElementById('ralat-body').addEventListener('change', (e) => {
      if (e.target && e.target.id === 'ralat-group') { selectedKey = e.target.value; fillRalatOpen(); }
    });
  }

  let scopeView = 'total';
  let scopeBarEl = null;

  function scopeSignals(calc, view) {
    const par = calc.parallel, sol = calc.sol, V = calc.act.V, P = sol.parts, real = state.real;
    const dcr = real ? state.dcr : 0, esr = real ? state.esr : 0;
    const mag = (c) => Math.hypot(c.re, c.im);
    const deg = (c) => (Math.atan2(c.im, c.re) * 180) / Math.PI;
    const f1 = (x) => Math.abs(x).toFixed(1);
    const WARNA = { R: 'Hijau', L: 'Kuning', C: 'Ungu' };
    const NAME = { R: 'resistor', L: 'induktor', C: 'kapasitor' };
    const phi = sol.phiDeg;
    let o, rel;

    if (view === 'total') {
      o = { vLabel: 'Tegangan sumber V (V)', vColor: COLOR.V, vAmp: V, vPh: 0, iLabel: 'Arus total I (A)', iColor: COLOR.I, iAmp: sol.I, iPh: -sol.phi };
      if (Math.abs(phi) < 1) rel = 'Arus dan tegangan hampir sefase (φ ≈ 0°): rangkaian resistif.';
      else if (phi > 0) rel = 'Arus tertinggal dari tegangan sebesar ' + f1(phi) + '° (rangkaian induktif).';
      else rel = 'Arus mendahului tegangan sebesar ' + f1(phi) + '° (rangkaian kapasitif).';
      o.caption = 'Biru = tegangan sumber V (sumbu kiri) | Merah = arus total I (sumbu kanan, perhatikan nilainya). ' + rel;
      return o;
    }

    const c = P[view], th = deg(c), m = mag(c);
        const sub = { R: 'ʀ', L: 'ʟ', C: 'ᴄ' }; // Huruf kapital versi kecil (Unicode) untuk Legenda Canvas
    if (!par) {
      o = { vLabel: 'V' + sub[view] + ' (' + (m >= 1 ? 'V' : m >= 1e-3 ? 'mV' : 'µV') + ')', vColor: COLOR[view], vAmp: m, vPh: -sol.phi + (th * Math.PI) / 180, iLabel: 'Arus I (A)', iColor: COLOR.I, iAmp: sol.I, iPh: -sol.phi };
      if (view === 'R') rel = 'V_R sefase dengan I (resistor).';
      else if (view === 'L') rel = 'V_L mendahului I sebesar ' + f1(th) + (dcr > 0 ? '° (induktor real: tidak tepat 90° karena DCR).' : '° (induktor ideal, aturan ELI).');
      else rel = 'V_C tertinggal dari I sebesar ' + f1(th) + (esr > 0 ? '° (kapasitor real: tidak tepat 90° karena ESR).' : '° (kapasitor ideal, aturan ICE).');
      
      // Teks di bawah grafik pakai LaTeX asli
      o.caption = 'Merah = arus \\(I\\) (sumbu kanan) | ' + WARNA[view] + ' = tegangan ' + NAME[view] + ' \\(V_{' + view + '}\\) (sumbu kiri). ' + rel;
    } else {
      o = { vLabel: 'Tegangan V (V)', vColor: COLOR.V, vAmp: V, vPh: 0, iLabel: 'I' + sub[view] + ' (' + (m >= 1 ? 'A' : m >= 1e-3 ? 'mA' : 'µA') + ')', iColor: COLOR[view], iAmp: m, iPh: (th * Math.PI) / 180 };
      if (view === 'R') rel = 'I_R sefase dengan V (resistor).';
      else if (view === 'L') rel = 'I_L tertinggal dari V sebesar ' + f1(th) + (dcr > 0 ? '° (induktor real: tidak tepat 90° karena DCR).' : '° (induktor ideal, aturan ELI).');
      else rel = 'I_C mendahului V sebesar ' + f1(th) + (esr > 0 ? '° (kapasitor real: tidak tepat 90° karena ESR).' : '° (kapasitor ideal, aturan ICE).');
      
      // Teks di bawah grafik pakai LaTeX asli
      o.caption = 'Biru = tegangan \\(V\\) (sumbu kiri) | ' + WARNA[view] + ' = arus cabang ' + NAME[view] + ' \\(I_{' + view + '}\\) (sumbu kanan, perhatikan nilainya). ' + rel;
    }
    return o;
  }

  function drawScope(chart, captionEl, o) {
    scopeBar(true);
    const calc = o.calc, f = calc.act.f;
    const sg = scopeSignals(calc, scopeView);
    const w = 2 * Math.PI * f, T = 1 / f, N = 240, periods = 3;
    const labels = [], vd = [], id = [];
    for (let i = 0; i <= N; i++) {
      const t = (periods * T * i) / N;
      labels.push((t * 1000).toFixed(1));
      vd.push(sg.vAmp * Math.sin(w * t + sg.vPh));
      id.push(sg.iAmp * Math.sin(w * t + sg.iPh));
    }
    const ttl = (text, color) => ({ display: true, text: text, color: color || o.textColor, font: { weight: 'bold' } });
    chart.data = {
      labels: labels,
      datasets: [
        { label: sg.vLabel, yAxisID: 'y', borderColor: sg.vColor, backgroundColor: sg.vColor, data: vd, borderWidth: 2, pointRadius: 0, tension: 0.3 },
        { label: sg.iLabel, yAxisID: 'y1', borderColor: sg.iColor, backgroundColor: sg.iColor, data: id, borderWidth: 2, pointRadius: 0, tension: 0.3 }
      ]
    };
    chart.options.scales = {
      x: { title: ttl('Waktu (ms)'), grid: { color: o.gridColor }, ticks: { color: o.textColor, maxTicksLimit: 8 } },
      y: { position: 'left', min: -sg.vAmp * 1.1, max: sg.vAmp * 1.1, title: ttl(sg.vLabel, sg.vColor), grid: { color: o.gridColor }, ticks: { color: sg.vColor } },
      y1: { position: 'right', min: -sg.iAmp * 1.2, max: sg.iAmp * 1.2, title: ttl(sg.iLabel, sg.iColor), grid: { drawOnChartArea: false }, ticks: { color: sg.iColor } }
    };
        if (captionEl) captionEl.innerHTML = sg.caption;
  }

  function scopeBar(show) { if (scopeBarEl) scopeBarEl.style.display = show ? 'flex' : 'none'; }

  function paintScope() {
    if (!scopeBarEl) return;
    scopeBarEl.querySelectorAll('button[data-scope]').forEach((b) => {
      const on = b.dataset.scope === scopeView;
      b.className = on ? BTN_ON : BTN_OFF;
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function initScopeBar() {
    const cv = document.getElementById('rlcChart');
    if (!cv || document.getElementById('scope-bar')) return;
    const holder = cv.parentNode;
    if (!holder || !holder.parentNode) return;
    const bar = document.createElement('div');
    bar.id = 'scope-bar';
    bar.className = 'flex flex-wrap items-center gap-2 mb-3';
    bar.innerHTML = '<span class="text-xs font-bold text-slate-500 dark:text-slate-400">Pasangan sinyal:</span>' +
      [['total', 'Total'], ['R', 'R'], ['L', 'L'], ['C', 'C']].map((v) =>
        '<button type="button" data-scope="' + v[0] + '" class="' + BTN_OFF + '">' + v[1] + '</button>').join('');
    holder.parentNode.insertBefore(bar, holder);
    const card = cv.closest('.rounded-2xl');
    if (card && card.classList.contains('lg:h-[380px]')) { card.classList.remove('lg:h-[380px]'); card.classList.add('lg:h-[440px]'); }
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-scope]');
      if (!b) return;
      scopeView = b.dataset.scope;
      paintScope();
      notify();
    });
    scopeBarEl = bar;
    paintScope();
  }

  // ---------- Tampilan: toggle + panel parameter ----------
  const TOGGLE_ON = 'px-6 py-2 rounded-lg font-bold text-sm bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm transition-all';
  const TOGGLE_OFF = 'px-6 py-2 rounded-lg font-bold text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all';
  const BTN = 'px-3 py-1.5 rounded-lg border text-xs font-bold text-center leading-tight transition-colors ';
  const BTN_ON = BTN + 'border-sky-500 bg-sky-50 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400';
  const BTN_OFF = BTN + 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-sky-500';
  const ACTION = 'px-3 py-2 rounded-lg text-xs font-bold transition-colors ';

  function initUI() {
    const $ = (id) => document.getElementById(id);
    const panel = $('real-panel'), btnIdeal = $('btn-ideal'), btnReal = $('btn-real');
    if (!panel || !btnIdeal || !btnReal) return;

    const block = (p) =>
      '<div>' +
        '<div class="flex justify-between items-center mb-2 gap-2">' +
          '<label class="text-sm font-bold" for="lm-' + p.key + '">' + p.label +
            ' <span class="font-normal text-slate-500 dark:text-slate-400">(' + p.hint + ')</span></label>' +
          '<div class="flex items-center gap-1 shrink-0">' +
            '<input type="number" id="lm-' + p.key + '" data-input="' + p.key + '" min="0" max="' + p.max + '" step="any" value="' + state[p.key] + '" ' +
              'class="w-20 text-right text-sm font-mono bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded px-2 py-0.5 outline-none focus:border-sky-500">' +
            '<span class="text-xs font-bold text-slate-500">' + p.unit + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-wrap gap-2">' +
          p.presets.map((it) =>
            '<button type="button" data-key="' + p.key + '" data-val="' + it[1] + '" class="' + BTN_OFF + '">' + it[0] +
            (p.showVal ? '<br><span class="font-normal text-[10px] opacity-80">' + it[1] + ' ' + p.unit + '</span>' : '') + '</button>').join('') +
          '<button type="button" data-key="' + p.key + '" data-custom="1" class="' + BTN_OFF + '">Kustom</button>' +
        '</div>' +
      '</div>';

    panel.innerHTML =
      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-4 transition-all duration-300">' +
        '<div>' +
          '<h3 class="font-extrabold">Nilai Aktual Komponen</h3>' +
          '<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Komponen nyata tidak persis sama dengan labelnya. Nilai pilihan di bawah tiap slider adalah perkiraan umum, bukan dari datasheet tertentu, dan semuanya bisa diubah lewat Kustom.</p>' +
        '</div>' +
        '<div class="space-y-4 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700">' +
          '<div class="text-[11px] font-extrabold uppercase tracking-widest text-sky-500">Ketelitian alat ukur</div>' +
          '<p class="text-xs text-slate-500 dark:text-slate-400">Dipakai saat Catat Data di mode Real: tiap pencatatan membawa sedikit variasi acak seperti pembacaan alat sungguhan. Pilih Tanpa untuk alat sempurna.</p>' +
          PARAMS.filter((p) => p.group === 'M').map(block).join('') +
        '</div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<button id="lm-rand" type="button" class="' + ACTION + 'bg-sky-500 hover:bg-sky-600 text-white">Acak nilai aktual</button>' +
          '<button id="lm-reset" type="button" class="' + ACTION + 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200">Kembali ke nominal</button>' +
        '</div>' +
        '<div id="lm-actual" class="text-xs text-slate-600 dark:text-slate-300 space-y-0.5 bg-slate-50 dark:bg-slate-900/50 rounded-lg p-3"></div>' +
      '</div>';

    const ANCHOR = { R: 'color-code', L: 'pick-L', C: 'pick-C' };
    const slots = [];
    ['R', 'L', 'C'].forEach((g) => {
      const slot = document.createElement('div');
      slot.id = 'real-slot-' + g;
      slot.className = 'hidden mt-4 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700 space-y-4 transition-all duration-300';
      slot.innerHTML = '<div class="text-[11px] font-extrabold uppercase tracking-widest text-sky-500">Sifat real</div>' +
        PARAMS.filter((p) => p.group === g).map(block).join('');
      const anchor = $(ANCHOR[g]);
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(slot, anchor.nextSibling);
      else panel.firstElementChild.appendChild(slot);
      slots.push(slot);
    });

    function refreshPanel() {
      PARAMS.forEach((p) => {
        const inp = $('lm-' + p.key);
        if (document.activeElement !== inp) inp.value = String(state[p.key]);
        let matched = false;
        document.querySelectorAll('button[data-key="' + p.key + '"]').forEach((b) => {
          let on = false;
          if (!b.dataset.custom) { on = Number(b.dataset.val) === state[p.key]; matched = matched || on; }
          b.className = on ? BTN_ON : BTN_OFF;
        });
        const custom = document.querySelector('button[data-key="' + p.key + '"][data-custom]');
        custom.className = matched ? BTN_OFF : BTN_ON;
      });

      // Update input manual (jika ada)
      ['R', 'L', 'C'].forEach(k => {
        const inp = $('lm-manual-' + k);
        if (inp && document.activeElement !== inp) inp.value = state['manual' + k];
      });
    }

    function paintToggle() {
      btnIdeal.className = state.real ? TOGGLE_OFF : TOGGLE_ON;
      btnReal.className = state.real ? TOGGLE_ON : TOGGLE_OFF;
      btnIdeal.setAttribute('aria-pressed', String(!state.real));
      btnReal.setAttribute('aria-pressed', String(state.real));
      panel.classList.toggle('hidden', !state.real);
      slots.forEach((sl) => sl.classList.toggle('hidden', !state.real));
    }

    function onClick(e) {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'lm-rand') {
        ['R', 'L', 'C'].forEach((k) => { state['u' + k] = Math.random() * 2 - 1; state['manual' + k] = ''; });
        notify();
        return;
      }
      if (b.id === 'lm-reset') {
        ['R', 'L', 'C'].forEach((k) => { state['u' + k] = 0; state['manual' + k] = ''; });
        refreshPanel();
        notify();
        return;
      }
      const key = b.dataset.key;
      if (!key) return;
      if (b.dataset.custom) { const inp = $('lm-' + key); inp.focus(); inp.select(); return; }
      state[key] = Number(b.dataset.val);
      refreshPanel();
      notify();
    }

    function onInput(e) {
      const key = e.target.dataset.input;
      if (!key) return;
      
      // Handle input manual
      if (key.startsWith('manual')) {
        state[key] = e.target.value;
        notify();
        return;
      }

      const p = PARAMS.find((x) => x.key === key);
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v) && v >= 0 && v <= p.max) { state[key] = v; refreshPanel(); notify(); }
    }

    function onChange(e) {
      const key = e.target.dataset.input;
      if (!key) return;

      // Handle input manual
      if (key.startsWith('manual')) {
        state[key] = e.target.value;
        notify();
        return;
      }

      const p = PARAMS.find((x) => x.key === key);
      let v = parseFloat(e.target.value);
      if (!Number.isFinite(v)) v = state[key];
      v = Math.min(p.max, Math.max(0, v));
      state[key] = v;
      e.target.value = String(v);
      refreshPanel();
      notify();
    }

    slots.concat([panel]).forEach((t) => {
      t.addEventListener('click', onClick);
      t.addEventListener('input', onInput);
      t.addEventListener('change', onChange);
    });

    btnIdeal.addEventListener('click', () => { state.real = false; paintToggle(); notify(); });
    btnReal.addEventListener('click', () => { state.real = true; paintToggle(); refreshPanel(); notify(); });

    refreshPanel();
    paintToggle();
  }

  if (typeof document !== 'undefined') { initUI(); initPhasorExplain(); initRalat(); initScopeBar(); }

 return { apply: apply, info: info, onChange: onChange, isReal: isReal, renderSteps: renderSteps, band: band, measure: measure, setRows: setRows, getRows: getRows, getV: getV, realGroups: realGroups, groupLabel: groupLabel, stats: stats, nominalTol: nominalTol, drawScope: drawScope, scopeBar: scopeBar, scopeSignals: scopeSignals, repParts: repParts };
})();

if (typeof module !== 'undefined') module.exports = LabMode;