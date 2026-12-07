/* =========================================================
   export-xlsx.js : ekspor tabel praktikum ke berkas Excel (.xlsx) yang rapi
   ========================================================= */
const ExportXlsx = (function () {
  const FONT = 'Calibri';
  const C = { navy: 'FF1E3A5F', slate: 'FF64748B', sky: 'FF0284C7', dark: 'FF334155', zebra: 'FFF1F5F9', line: 'FFCBD5E1',
    white: 'FFFFFFFF', ink: 'FF0F172A', gray: 'FF64748B', blue: 'FF0369A1', soft: 'FFE0F2FE', band: 'FFE2E8F0' };
  const thin = { style: 'thin', color: { argb: C.line } };
  const BORDER = { top: thin, left: thin, bottom: thin, right: thin };
  const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: argb } });
  const col = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

  function dataColumns(mode) {
    const real = mode === 'real';
    const cols = [
      { g: 'No', w: 6, v: (d, i) => i + 1, nf: '0', al: 'center' },
      { g: 'Rangkaian', w: 12, v: (d) => (d.rangkaian === 'seri' ? 'Seri' : 'Paralel'), al: 'center' }
    ];
    if (!real) {
      cols.push(
        { g: 'R (Ω)', w: 10, v: (d) => d.R },
        { g: 'L (mH)', w: 10, v: (d) => d.L },
        { g: 'C (µF)', w: 10, v: (d) => d.C },
        { g: 'f (Hz)', w: 10, v: (d) => d.f },
        { g: 'Z (Ω)', w: 12, v: (d) => d.Z, nf: '0.00', strong: true },
        { g: 'I puncak (A)', w: 14, v: (d) => d.I, nf: '0.0000', strong: true },
        { g: 'Fase (°)', w: 12, v: (d) => d.phi, nf: '0.00' }
      );
      return cols;
    }
    cols.push(
      { g: 'f (Hz)', w: 9, v: (d) => d.f },
      { g: 'R (Ω)', sub: 'Teori', theory: true, w: 10, v: (d) => d.R },
      { g: 'R (Ω)', sub: 'Real', w: 10, v: (d) => d.Ra, nf: '0.00' },
      { g: 'L (mH)', sub: 'Teori', theory: true, w: 10, v: (d) => d.L },
      { g: 'L (mH)', sub: 'Real', w: 10, v: (d) => d.La, nf: '0.00' },
      { g: 'C (µF)', sub: 'Teori', theory: true, w: 10, v: (d) => d.C },
      { g: 'C (µF)', sub: 'Real', w: 10, v: (d) => d.Ca, nf: '0.00' },
      { g: 'DCR (Ω)', w: 10, v: (d) => d.dcr },
      { g: 'ESR (Ω)', w: 10, v: (d) => d.esr },
      { g: 'Z (Ω)', sub: 'Teori', theory: true, key: 'Zt', w: 11, v: (d) => d.Zt, nf: '0.00' },
      { g: 'Z (Ω)', sub: 'Real', key: 'Z', w: 11, v: (d) => d.Z, nf: '0.00', strong: true },
      { g: 'Z (Ω)', sub: 'Selisih (%)', key: 'dZ', w: 12, nf: '0.00', formula: true },
      { g: 'I puncak (A)', sub: 'Teori', theory: true, w: 12, v: (d) => d.It, nf: '0.0000' },
      { g: 'I puncak (A)', sub: 'Real', w: 12, v: (d) => d.I, nf: '0.0000', strong: true },
      { g: 'Fase (°)', sub: 'Teori', theory: true, w: 11, v: (d) => d.phit, nf: '0.00' },
      { g: 'Fase (°)', sub: 'Real', w: 11, v: (d) => d.phi, nf: '0.00' }
    );
    return cols;
  }

  function buildData(wb, p, mode) {
    const real = mode === 'real';
    const rows = p.rows.filter(d => d.mode === mode);
    if (rows.length === 0) return;
    
    const ws = wb.addWorksheet(real ? 'Data Real' : 'Data Ideal', { properties: { tabColor: { argb: C.sky } } });
    const cols = dataColumns(mode), n = cols.length;
    const h1 = 4, h2 = real ? 5 : 4, first = h2 + 1;

    ws.mergeCells(1, 1, 1, n);
    const t = ws.getCell(1, 1);
    t.value = 'Data Praktikum Virtual Lab RLC: mode ' + (real ? 'Real' : 'Ideal');
    t.font = { name: FONT, size: 14, bold: true, color: { argb: C.ink } };
    t.alignment = { vertical: 'middle', horizontal: 'left' };
    ws.getRow(1).height = 26;
    ws.mergeCells(2, 1, 2, n);
    const sub = ws.getCell(2, 1);
    sub.value = 'Diekspor ' + p.date + ' | ' + rows.length + ' data | arus = nilai puncak' +
      (real ? ' | kolom Teori = mode Ideal dengan nilai nominal; kolom Real = nilai aktual dan hasil pengukuran' : '');
    sub.font = { name: FONT, size: 10, italic: true, color: { argb: C.gray } };

    const head = (r, c, text, argb) => {
      const cell = ws.getCell(r, c);
      cell.value = text;
      cell.font = { name: FONT, size: 11, bold: true, color: { argb: C.white } };
      cell.fill = fill(argb);
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = BORDER;
    };
    if (!real) {
      cols.forEach((c, i) => head(h1, i + 1, c.g, C.navy));
    } else {
      let i = 0;
      while (i < cols.length) {
        const c = cols[i];
        if (!c.sub) {
          head(h1, i + 1, c.g, C.navy); head(h2, i + 1, '', C.navy);
          ws.mergeCells(h1, i + 1, h2, i + 1);
          i++;
          continue;
        }
        let j = i;
        while (j < cols.length && cols[j].g === c.g && cols[j].sub) j++;
        for (let k = i; k < j; k++) head(h1, k + 1, k === i ? c.g : '', C.navy);
        if (j - i > 1) ws.mergeCells(h1, i + 1, h1, j);
        for (let k = i; k < j; k++) head(h2, k + 1, cols[k].sub, cols[k].theory ? C.slate : (cols[k].key === 'dZ' ? C.dark : C.sky));
        i = j;
      }
    }
    ws.getRow(h1).height = 22;
    if (real) ws.getRow(h2).height = 20;

    const at = {};
    cols.forEach((c, i) => { if (c.key) at[c.key] = col(i + 1); });

    rows.forEach((d, i) => {
      const r = first + i;
      cols.forEach((c, k) => {
        const cell = ws.getCell(r, k + 1);
        if (c.formula) {
          const res = ((d.Z - d.Zt) / d.Zt) * 100;
          cell.value = p.noCache
            ? { formula: '(' + at.Z + r + '-' + at.Zt + r + ')/' + at.Zt + r + '*100' }
            : { formula: '(' + at.Z + r + '-' + at.Zt + r + ')/' + at.Zt + r + '*100', result: res };
        } else {
          cell.value = c.v(d, i);
        }
        if (c.nf) cell.numFmt = c.nf;
        cell.font = { name: FONT, size: 11, bold: !!c.strong, color: { argb: c.theory ? C.gray : (c.strong ? C.blue : C.ink) } };
        cell.alignment = { vertical: 'middle', horizontal: c.al || (typeof c.v === 'function' && k >= 2 ? 'right' : 'center') };
        cell.border = BORDER;
        if (i % 2 === 1) cell.fill = fill(C.zebra);
      });
    });

    cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; });
    ws.views = [{ state: 'frozen', xSplit: 2, ySplit: h2, topLeftCell: 'C' + first }];
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }

  function buildRalat(wb, p, deps) {
    if (!p.modes.includes('real')) return;
    const ws = wb.addWorksheet('Ralat', { properties: { tabColor: { argb: 'FF10B981' } } });
    ws.getColumn(1).width = 44;
    [2, 3, 4].forEach((c) => { ws.getColumn(c).width = 18; });
    ws.mergeCells(1, 1, 1, 4);
    const t = ws.getCell(1, 1);
    t.value = 'Analisis Ralat: Pengukuran Berulang';
    t.font = { name: FONT, size: 14, bold: true, color: { argb: C.ink } };
    ws.getRow(1).height = 26;
    const note = (r, text) => {
      ws.mergeCells(r, 1, r, 4);
      const c = ws.getCell(r, 1);
      c.value = text;
      c.font = { name: FONT, size: 10, italic: true, color: { argb: C.gray } };
      c.alignment = { wrapText: true, vertical: 'top' };
      ws.getRow(r).height = 30;
    };
    
    const groups = deps.LabMode.realGroups().filter((g) => g.rows.length >= 2);
    if (groups.length === 0) {
      note(3, 'Belum ada kelompok dengan minimal 2 pengukuran pada setelan yang sama di mode Real.');
      return ws;
    }
    note(2, 'Rumus Excel asli: rata-rata = AVERAGE, simpangan baku sampel s = STDEV (n-1), ralat mutlak = s/akar(n), ralat relatif = ralat mutlak / |rata-rata|. Sel berlatar biru muda berisi rumus.');

    let r = 4;
    groups.forEach((g, gi) => {
      const rows = g.rows, r0 = rows[0], n = rows.length, V = p.V, par = r0.rangkaian === 'paralel';
      const real = deps.Physics.solve({ R: r0.Ra, L: r0.La / 1000, C: r0.Ca / 1e6, f: r0.f, parallel: par, V: V, rL: r0.dcr, esr: r0.esr });
      const theory = deps.Physics.solve({ R: r0.R, L: r0.L / 1000, C: r0.C / 1e6, f: r0.f, parallel: par, V: V });
      const big = real.I >= 1, sc = big ? 1 : 1000, un = big ? 'A' : 'mA';
      const fm = ['0.000', '0.00', '0.00'];
      const letters = ['B', 'C', 'D'];

      ws.mergeCells(r, 1, r, 4);
      const tt = ws.getCell(r, 1);
      tt.value = 'Kelompok ' + (gi + 1) + ': ' + deps.LabMode.groupLabel(g);
      tt.font = { name: FONT, size: 12, bold: true, color: { argb: C.white } };
      tt.fill = fill(C.navy);
      tt.alignment = { vertical: 'middle' };
      ws.getRow(r).height = 22;
      r++;

      ['Pengukuran ke-', 'I puncak (' + un + ')', 'Z (Ω)', 'Fase (°)'].forEach((h, k) => {
        const c = ws.getCell(r, k + 1);
        c.value = h;
        c.font = { name: FONT, size: 11, bold: true, color: { argb: C.white } };
        c.fill = fill(C.sky);
        c.alignment = { horizontal: 'center', vertical: 'middle' };
        c.border = BORDER;
      });
      r++;

      const d0 = r;
      const series = [rows.map((x) => x.I * sc), rows.map((x) => x.Z), rows.map((x) => x.phi)];
      rows.forEach((x, i) => {
        const vals = [i + 1, series[0][i], series[1][i], series[2][i]];
        vals.forEach((v, k) => {
          const c = ws.getCell(r, k + 1);
          c.value = v;
          if (k > 0) c.numFmt = fm[k - 1];
          c.font = { name: FONT, size: 11, color: { argb: C.ink } };
          c.alignment = { horizontal: k === 0 ? 'center' : 'right' };
          c.border = BORDER;
          if (i % 2 === 1) c.fill = fill(C.zebra);
        });
        r++;
      });
      const d1 = r - 1;
      const st = series.map((xs) => deps.LabMode.stats(xs));

      const label = (row, text, bold) => {
        const c = ws.getCell(row, 1);
        c.value = text;
        c.font = { name: FONT, size: 11, bold: !!bold, color: { argb: C.ink } };
        c.border = BORDER;
        c.fill = fill(C.band);
      };
      const put = (row, k, value, nf, isFormula) => {
        const c = ws.getCell(row, k + 2);
        c.value = value;
        if (nf) c.numFmt = nf;
        c.font = { name: FONT, size: 11, bold: isFormula === 'bold', color: { argb: C.ink } };
        c.alignment = { horizontal: 'right' };
        c.border = BORDER;
        if (isFormula) c.fill = fill(C.soft);
      };
      const fx = (formula, result) => (p.noCache ? { formula: formula } : { formula: formula, result: result });

      const rN = r, rMean = r + 1, rS = r + 2, rDx = r + 3, rRel = r + 4, rRes = r + 5;
      label(rN, 'n (jumlah pengukuran)');
      label(rMean, 'Rata-rata x̄');
      label(rS, 'Simpangan baku sampel s');
      label(rDx, 'Ralat mutlak Δx = s / √n', true);
      label(rRel, 'Ralat relatif Δx / |x̄| (%)');
      label(rRes, 'Hasil x̄ ± Δx (ralat 2 angka berarti)', true);
      letters.forEach((L, k) => {
        const rng = L + d0 + ':' + L + d1;
        put(rN, k, fx('COUNT(' + rng + ')', n), '0', true);
        put(rMean, k, fx('AVERAGE(' + rng + ')', st[k].mean), fm[k] + '0', true);
        put(rS, k, fx('STDEV(' + rng + ')', st[k].s), '0.00000', true);
        put(rDx, k, fx(L + rS + '/SQRT(' + L + rN + ')', st[k].dx), '0.00000', 'bold');
        put(rRel, k, fx(L + rDx + '/ABS(' + L + rMean + ')*100', st[k].mean !== 0 ? (st[k].dx / Math.abs(st[k].mean)) * 100 : 0), '0.00', true);
        const rp = deps.LabMode.repParts(st[k].mean, st[k].dx, 1);
        put(rRes, k, rp.x + ' ± ' + rp.dx, null, false);
        ws.getCell(rRes, k + 2).font = { name: FONT, size: 11, bold: true, color: { argb: C.blue } };
      });
      r = rRes + 1;

      const refs = [
        { name: 'Teori (mode Ideal, nilai nominal)', vals: [theory.I * sc, theory.Z, theory.phiDeg] },
        { name: 'Model Real tanpa variasi alat', vals: [real.I * sc, real.Z, real.phiDeg] }
      ];
      refs.forEach((ref) => {
        const rRef = r, rDiff = r + 1, rK = r + 2;
        label(rRef, ref.name);
        label(rDiff, 'Selisih x̄ − ' + (ref === refs[0] ? 'teori' : 'model Real'));
        label(rK, 'k = |selisih| / Δx  (k > 3: beda nyata)', true);
        letters.forEach((L, k) => {
          put(rRef, k, ref.vals[k], fm[k] + '0', false);
          const diff = st[k].mean - ref.vals[k];
          put(rDiff, k, fx(L + rMean + '-' + L + rRef, diff), fm[k] + '0', true);
          const kv = st[k].dx > 0 ? Math.abs(diff) / st[k].dx : '-';
          put(rK, k, fx('IF(' + L + rDx + '>0,ABS(' + L + rDiff + ')/' + L + rDx + ',"-")', kv), '0.0', 'bold');
        });
        r = rK + 1;
      });
      r += 1;
    });
    ws.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    return ws;
  }

  function buildInfo(wb, p) {
    const ws = wb.addWorksheet('Info', { properties: { tabColor: { argb: C.slate } } });
    ws.getColumn(1).width = 40;
    ws.getColumn(2).width = 78;
    ws.mergeCells(1, 1, 1, 2);
    const t = ws.getCell(1, 1);
    t.value = 'Info Ekspor: Virtual Lab, Simulasi Interaktif Rangkaian AC';
    t.font = { name: FONT, size: 14, bold: true, color: { argb: C.ink } };
    ws.getRow(1).height = 26;
    const I = p.info;
    const ideal = p.modes.includes('ideal');
    const real = p.modes.includes('real');
    
    const items = [
      ['Umum'],
      ['Tanggal ekspor', p.date],
      ['Mode yang diekspor', (ideal && real) ? 'Ideal dan Real' : (real ? 'Real' : 'Ideal')],
      ['Tegangan sumber (nilai puncak)', p.V + ' V'],
      ['Arus', 'Nilai puncak (amplitudo), bukan nilai RMS']
    ];
    if (real) {
      items.push(
        ['Parameter komponen Real'],
        ['DCR induktor (Ω)', I.dcr],
        ['ESR kapasitor (Ω)', I.esr],
        ['Toleransi R (%)', I.tol.R], ['Toleransi L (%)', I.tol.L], ['Toleransi C (%)', I.tol.C],
        ['Ketelitian alat: arus (± %)', I.noise.I], ['Ketelitian alat: fase (± °)', I.noise.P],
        ['Catatan', 'Nilai pilihan Rendah/Sedang/Tinggi adalah perkiraan umum, bukan dari datasheet tertentu.'],
        ['Arti kolom'],
        ['Teori', 'Mode Ideal dengan nilai nominal (tanpa DCR, ESR, dan selisih toleransi).'],
        ['Real: R, L, C', 'Nilai aktual yang dipakai (nominal dengan selisih dalam batas toleransi bila diacak).'],
        ['Real: Z, I, Fase', 'Hasil pengukuran: model Real ditambah variasi acak sesuai ketelitian alat. Z dihitung dari V/I.'],
        ['Selisih Z (%)', '(Z real − Z teori) / Z teori × 100. Berupa rumus Excel.'],
        ['Metode ralat'],
        ['Pengukuran berulang', 'x̄ = Σx/n; s = akar(Σ(x−x̄)²/(n−1)); Δx = s/√n; ralat relatif = Δx/|x̄|. Kelompok = setelan yang sama persis.'],
        ['Ralat toleransi (di aplikasi)', 'Metode diferensial (ralat maksimum): ΔZ = |∂Z/∂R|ΔR + |∂Z/∂L|ΔL + |∂Z/∂C|ΔC, ΔR, ΔL, ΔC = toleransi × nilai nominal.'],
        ['Penulisan hasil', 'Ralat ditulis 2 angka berarti, nilai dibulatkan ke desimal yang sama.']
      );
    } else {
      items.push(['Catatan', 'Mode Ideal adalah nilai teori (komponen sempurna), sehingga tidak ada kolom teori terpisah dan tidak ada ralat.']);
    }
    
    let r = 3;
    items.forEach((it) => {
      if (it.length === 1) {
        ws.mergeCells(r, 1, r, 2);
        const c = ws.getCell(r, 1);
        c.value = it[0];
        c.font = { name: FONT, size: 11, bold: true, color: { argb: C.white } };
        c.fill = fill(C.navy);
      } else {
        const a = ws.getCell(r, 1), b = ws.getCell(r, 2);
        a.value = it[0]; b.value = it[1];
        a.font = { name: FONT, size: 11, bold: true, color: { argb: C.ink } };
        b.font = { name: FONT, size: 11, color: { argb: C.ink } };
        a.fill = fill(C.band);
        a.border = BORDER; b.border = BORDER;
        a.alignment = { vertical: 'top', wrapText: true };
        b.alignment = { vertical: 'top', wrapText: true, horizontal: 'left' };
      }
      r++;
    });
    return ws;
  }

  function build(XL, p, deps) {
    const wb = new XL.Workbook();
    wb.creator = 'Virtual Lab';
    wb.created = new Date();
    if (p.modes.includes('ideal')) buildData(wb, p, 'ideal');
    if (p.modes.includes('real')) buildData(wb, p, 'real');
    buildRalat(wb, p, deps);
    buildInfo(wb, p);
    return wb;
  }

  const pad = (x) => String(x).padStart(2, '0');

  async function download(payload) {
    const wb = build(ExcelJS, payload, { LabMode: LabMode, Physics: Physics });
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const d = new Date();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Virtual_Lab_RLC_' + (payload.modes.length > 1 ? 'Semua' : payload.modes[0]) + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function init() {
    const btn = document.getElementById('btn-export');
    if (!btn) return;
    btn.addEventListener('click', async (e) => {
      if (typeof ExcelJS === 'undefined') return; // cadangan: CSV
      e.stopImmediatePropagation();
      
      const mode = LabMode.isReal() ? 'real' : 'ideal';
      const allRows = LabMode.getRows();
      const idealRows = allRows.filter((d) => d.mode === 'ideal');
      const realRows = allRows.filter((d) => d.mode === 'real');
      
      const toast = (msg, ms) => (window.vlabToast ? window.vlabToast(msg, null, ms) : alert(msg));
      const name = (m) => (m === 'real' ? 'Real' : 'Ideal');

      // Ada data di kedua mode: tanya mau ekspor yang mana. Hanya satu mode: langsung ekspor mode itu.
      let exportModes;
      if (idealRows.length === 0 && realRows.length === 0) {
        toast('Belum ada data untuk diekspor. Tekan Catat Data dulu.');
        return;
      } else if (idealRows.length > 0 && realRows.length > 0) {
        const other = mode === 'real' ? 'ideal' : 'real';
        const count = { ideal: idealRows.length, real: realRows.length };
        const pick = window.vlabChoose
          ? await window.vlabChoose({
              title: 'Ekspor ke Excel',
              text: 'Ada data di mode Ideal dan Real. Pilih yang mau diekspor.',
              options: [
                { value: 'both', label: 'Keduanya dalam satu file', sub: 'Ideal ' + count.ideal + ' data, Real ' + count.real + ' data', primary: true },
                { value: mode, label: 'Mode ' + name(mode) + ' saja', sub: count[mode] + ' data (mode yang sedang aktif)' },
                { value: other, label: 'Mode ' + name(other) + ' saja', sub: count[other] + ' data' }
              ]
            })
          : (confirm('Ekspor data mode Ideal dan Real dalam satu file?') ? 'both' : mode);
        if (!pick) return;
        exportModes = pick === 'both' ? ['ideal', 'real'] : [pick];
      } else {
        exportModes = [idealRows.length > 0 ? 'ideal' : 'real'];
      }
      
      const exportRows = allRows.filter(d => exportModes.includes(d.mode));
      
      try {
        await download({ 
          modes: exportModes, 
          rows: exportRows, 
          info: LabMode.info(), 
          V: LabMode.getV(), 
          date: new Date().toLocaleString('id-ID') 
        });
        toast('File Excel diunduh: mode ' + exportModes.map(name).join(' + ') + ', ' + exportRows.length + ' data.', 5000);
        document.dispatchEvent(new Event('vlab:exported'));
      } catch (err) {
        console.error(err);
        toast('Ekspor xlsx gagal. Coba muat ulang halaman, atau cek koneksi internet.', 8000);
      }
    });
  }
  if (typeof document !== 'undefined' && typeof window !== 'undefined') init();

  return { build: build };
})();

if (typeof module !== 'undefined') module.exports = ExportXlsx; // hanya untuk pengujian di Node