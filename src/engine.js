/* Maaş Günü - hesap çekirdeği. Tarayıcıda window.Kasa, Node'da module.exports. Tutarlar tam sayı kuruş, günler tam sayı gün numarasıdır. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Kasa = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NEVER = Infinity, MAX_DAYS = 200, MAX_ROWS = 60, MAX_AMOUNT = 1e12, EXACT = 20000, SAMPLES = 10000;

  /* ---------- okuma ---------- */
  /** "1.250,50", "1250.5", "₺ 1.250" -> kuruş; okunamazsa null */
  function money(text) {
    let s = String(text === undefined || text === null ? '' : text).replace(/\s|₺|TL|TRY/gi, ''); const neg = /^-/.test(s); s = s.replace(/^[-+]/, '');
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s) || /^\d+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, '');
    else if (!/^\d+\.\d{1,2}$/.test(s)) return null;
    const [a, b = ''] = s.split('.'), v = Number(a) * 100 + Number((b + '00').slice(0, 2)); return v <= MAX_AMOUNT ? (neg && v ? -v : v) : null;
  }
  /** "2027-01-15" ya da "15.01.2027" -> gün numarası; geçersiz tarih null (31 Şubat dahil) */
  function day(text) {
    const s = String(text || '').trim(), a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s), b = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s); if (!a && !b) return null;
    const [y, m, d] = a ? [+a[1], +a[2], +a[3]] : [+b[3], +b[2], +b[1]], t = new Date(Date.UTC(y, m - 1, d));
    return y >= 2000 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? Math.round(t.getTime() / 864e5) : null;
  }
  const iso = (n) => new Date(n * 864e5).toISOString().slice(0, 10), weekday = (n) => new Date(n * 864e5).getUTCDay();
  /** "0, 5, 12, gelmedi" -> [0, 5, 12, Infinity]. Boş metin boş dizi, okunamayan parça null */
  function history(text) {
    const s = String(text || '').trim(); if (!s) return []; const out = [];
    for (const p of s.split(/[\s,;/]+/).filter(Boolean)) {
      if (/^(gelme|ödeme|yok|bat)/i.test(p.toLocaleLowerCase('tr'))) out.push(NEVER); else if (/^\d{1,3}$/.test(p)) out.push(Number(p)); else return null;
    }
    return out.length <= 24 ? out : null;
  }
  const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');

  /* ---------- model ---------- */
  /** Hafta sonuna düşen tahsilat pazartesi sayılır */
  const land = (d, weekend) => { if (d === NEVER || !weekend) return d; const w = weekday(d); return w === 6 ? d + 2 : w === 0 ? d + 1 : d; };

  /**
   * in: {ins:[{name,amount,due,past}], outs:[{name,amount,due,slip}], cash, limit, start, weekend}
   * Aynı müşterinin alacakları tek kaderi paylaşır: biri geç gelirse hepsi aynı gecikmeyle gelir.
   */
  function model(x) {
    const map = new Map(), notes = [];
    x.ins.forEach((r, i) => { const k = norm(r.name) || '#' + i; if (!map.has(k)) map.set(k, { name: String(r.name || '').trim() || 'Adsız alacak', rows: [], past: [], mixed: false }); const c = map.get(k); c.rows.push(r); if (r.past.length) { if (!c.past.length) c.past = r.past; else if (c.past.join() !== r.past.join()) c.mixed = true; } });
    const customers = [...map.values()].map((c) => {
      if (c.mixed) notes.push({ type: 'mixed', name: c.name }); if (!c.past.length) notes.push({ type: 'blank', name: c.name });
      // Vadesi geçmiş ve hâlâ gelmemiş alacak: "zamanında öder" ihtimali artık yok, geçmişten yalnız hâlâ mümkün olanlar kalır.
      const all = c.past.length ? c.past : [0], alive = all.filter((d) => c.rows.every((r) => land(r.due + d, x.weekend) >= x.start)); let fate = alive;
      if (!alive.length) { if (c.past.length) { fate = [NEVER]; notes.push({ type: 'late', name: c.name }); } else { fate = [NEVER]; notes.push({ type: 'overdue', name: c.name }); } }
      return { name: c.name, rows: c.rows, fate, total: c.rows.reduce((s, r) => s + r.amount, 0) };
    });
    const outs = x.outs.map((o) => ({ name: String(o.name || '').trim() || 'Adsız ödeme', amount: o.amount, due: Math.max(o.due, x.start), slip: o.slip || 0, ref: o.ref }));
    const last = Math.max(x.start, ...outs.map((o) => o.due + o.slip), ...x.ins.map((r) => Math.max(r.due, x.start)));
    return { customers, outs, notes, start: x.start, days: Math.min(MAX_DAYS, last - x.start + 1), open: x.cash + (x.limit || 0), weekend: x.weekend };
  }

  function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** Senaryolar: olasılık sayısı azsa hepsi tek tek, çoksa tohumlu örneklem. Hepsi eşit ağırlıklıdır. */
  function scenarios(m, seed) {
    let n = 1; for (const c of m.customers) { n *= c.fate.length; if (n > EXACT) break; }
    const exact = n <= EXACT, N = exact ? n : SAMPLES, k = m.customers.length, pick = new Uint8Array(N * k);
    if (exact) for (let s = 0; s < N; s++) { let r = s; for (let c = 0; c < k; c++) { const f = m.customers[c].fate.length; pick[s * k + c] = r % f; r = Math.floor(r / f); } }
    else { const rnd = random(seed || 20261230); for (let i = 0; i < pick.length; i++) pick[i] = Math.floor(rnd() * m.customers[i % k].fate.length); }
    return { exact, N, k, pick };
  }
  /** Her senaryo için gün sonu kasası. onTime: bu müşteri(ler) söz verdiği gün ödese */
  function paths(m, sc, onTime, only) {
    const H = m.days, N = only ? only.length : sc.N, B = new Float64Array(N * H), flat = new Float64Array(H); flat[0] = m.open; m.outs.forEach((o) => { if (o.due - m.start < H) flat[o.due - m.start] -= o.amount; });
    const moves = m.customers.map((c, ci) => (onTime && onTime.has(ci) ? [0] : c.fate).map((d) => c.rows.map((r) => [(onTime && onTime.has(ci) ? Math.max(m.start, land(r.due, m.weekend)) : land(r.due + d, m.weekend)) - m.start, r.amount]).filter((e) => e[0] >= 0 && e[0] < H)));
    for (let i = 0; i < N; i++) {
      const s = only ? only[i] : i, at = i * H; for (let d = 0; d < H; d++) B[at + d] = flat[d];
      for (let c = 0; c < sc.k; c++) { const mv = moves[c][onTime && onTime.has(c) ? 0 : sc.pick[s * sc.k + c]]; for (let j = 0; j < mv.length; j++) B[at + mv[j][0]] += mv[j][1]; }
      for (let d = 1; d < H; d++) B[at + d] += B[at + d - 1];
    }
    return B;
  }
  /** Ödemeleri kaydırınca ayakta kalan senaryo sayısı. shift: [{from, days, amount}] */
  function survivors(B, N, H, shift) {
    const add = new Float64Array(H); (shift || []).forEach((q) => { for (let d = q.from; d < Math.min(H, q.from + q.days); d++) add[d] += q.amount; });
    let ok = 0; for (let s = 0; s < N; s++) { let good = 1; for (let d = 0, a = s * H; d < H; d++) if (B[a + d] + add[d] < 0) { good = 0; break; } ok += good; } return ok;
  }
  /** Örneklemde hedefe "kıl payı" ulaşmak yetmez: %95 güven payı da hedefin üstünde kalmalı */
  const margin = (ok, sc) => { if (sc.exact) return 0; const p = ok / sc.N; return Math.max(3 / sc.N, 1.96 * Math.sqrt(p * (1 - p) / sc.N)); };
  function need(target, sc) { if (sc.exact) return Math.ceil(target * sc.N - 1e-9); let k = Math.ceil(target * sc.N); while (k < sc.N && k / sc.N - margin(k, sc) < target) k++; return k; }

  /**
   * En az sayıda ödemeyi erteleyerek hedefe ulaş. Bir ödemeyi ertelemek hiçbir günün kasasını düşürmez;
   * bu yüzden "hepsini sonuna kadar ertelesen de olmuyor" bir ispattır, tahmin değil.
   */
  function plan(m, F, saved, sc, target) {
    const H = m.days, goal = need(target, sc), can = m.outs.map((o, i) => ({ i, from: o.due - m.start, max: o.slip, amount: o.amount })).filter((o) => o.max > 0 && o.from < H), all = can.map((c) => ({ ...c, days: c.max }));
    const count = (set) => saved + survivors(F, F.length / H, H, set), now = count([]), best = count(all);
    if (now >= goal) return { type: 'fine', ok: now }; if (best < goal) return { type: 'short', ok: best, movable: can.length };
    let sets = [], fewest = false;
    if (can.length <= 15) { for (let size = 1; size <= 3 && !sets.length; size++) (function go(k, cur) { if (cur.length === size) { if (count(cur) >= goal) sets.push(cur); return; } for (let j = k; j < all.length; j++) go(j + 1, cur.concat(all[j])); })(0, []); fewest = sets.length > 0; }
    if (!sets.length) { let cur = all.slice().sort((a, b) => a.amount - b.amount); for (const c of cur.slice()) { const t = cur.filter((q) => q !== c); if (count(t) >= goal) cur = t; } sets = [cur]; }
    let win = null;
    for (const set of sets.slice(0, 40)) {
      const cur = set.map((q) => ({ ...q })); // her ertelemeyi, diğerleri sabitken, inebildiği en kısa süreye indir
      for (const q of cur.slice().sort((a, b) => b.amount - a.amount)) { let lo = 1, hi = q.days; while (lo < hi) { q.days = (lo + hi) >> 1; if (count(cur) >= goal) hi = q.days; else lo = q.days + 1; } q.days = lo; }
      const cost = cur.reduce((s, q) => s + q.days * q.amount, 0); if (!win || cost < win.cost) win = { cost, cur };
    }
    return { type: 'move', ok: count(win.cur), now, fewest, moves: win.cur.map((q) => ({ out: q.i, days: q.days })).sort((a, b) => m.outs[a.out].due - m.outs[b.out].due) };
  }

  /** Bütün sonuçlar */
  function solve(x) {
    const m = model(x), sc = scenarios(m, x.seed), H = m.days, B = paths(m, sc), N = sc.N, goal = need(x.target, sc), lows = new Float64Array(N), lost = []; let ok = 0;
    for (let s = 0; s < N; s++) { let low = Infinity; for (let d = 0, a = s * H; d < H; d++) if (B[a + d] < low) low = B[a + d]; lows[s] = low; if (low >= 0) ok++; else lost.push(s); }
    // Erkene çekmek de ertelemek de ayakta kalan bir senaryoyu bozamaz; bundan sonra yalnız batan senaryolara bakmak yeter
    const F = paths(m, sc, null, lost);
    const sorted = lows.slice().sort(), extra = Math.max(0, -sorted[N - goal]); // bugün kasaya konsa hedefi tutturacak en küçük tutar
    const bands = [], red = [], col = new Float64Array(N); for (let d = 0; d < H; d++) { let bad = 0; for (let s = 0; s < N; s++) { col[s] = B[s * H + d]; if (col[s] < 0) bad++; } const c = col.slice().sort(), q = (p) => c[Math.min(N - 1, Math.floor(p * N))]; bands.push([q(.05), q(.25), q(.5), q(.75), q(.95)]); red.push(bad); }
    const pays = m.outs.map((o, i) => { const d = o.due - m.start; return { i, d, ok: N - red[d], p: (N - red[d]) / N }; });
    // Herkes en kötü alışkanlığına aynı anda dönerse
    const worst = new Float64Array(H); worst[0] = m.open; m.outs.forEach((o) => { if (o.due - m.start < H) worst[o.due - m.start] -= o.amount; }); m.customers.forEach((c) => { const f = Math.max(...c.fate); c.rows.forEach((r) => { const d = land(r.due + f, m.weekend) - m.start; if (d >= 0 && d < H) worst[d] += r.amount; }); });
    let low = 0; for (let d = 1; d < H; d++) { worst[d] += worst[d - 1]; if (worst[d] < worst[low]) low = d; }
    const calls = m.customers.map((c, i) => ({ i, name: c.name, total: c.total, ok: c.fate.length === 1 && c.fate[0] === 0 ? ok : ok + survivors(paths(m, sc, new Set([i]), lost), lost.length, H) })).filter((c) => c.ok > ok).sort((a, b) => b.ok - a.ok || a.total - b.total);
    return { m, exact: sc.exact, N, ok, p: ok / N, margin: margin(ok, sc), goal, extra, bands, red, pays, worst: { path: worst, day: low, value: worst[low] }, calls, together: together(m), plan: plan(m, F, ok, sc, x.target) };
  }
  /**
   * Aynı gecikmeler, ama müşteriler birbirinden bağımsız değil: kötü bir ay hepsine birden vurur, herkes kendi
   * geçmişinin aynı sırasından öder (eş yönlü bağımlılık). Aralıklar tam sayılır, örneklem yoktur. Dönen: 0-1 arası olasılık.
   */
  function together(m) {
    const fates = m.customers.map((c) => c.fate.slice().sort((a, b) => a - b)), cuts = new Set([0, 1]); fates.forEach((f) => { for (let i = 1; i < f.length; i++) cuts.add(i / f.length); });
    const list = [...cuts].sort((a, b) => a - b), H = m.days; let p = 0;
    for (let i = 1; i < list.length; i++) {
      const width = list[i] - list[i - 1], u = (list[i] + list[i - 1]) / 2; if (width < 1e-12) continue;
      const day = new Float64Array(H); day[0] = m.open; m.outs.forEach((o) => { if (o.due - m.start < H) day[o.due - m.start] -= o.amount; });
      m.customers.forEach((c, j) => { const late = fates[j][Math.floor(u * fates[j].length)]; c.rows.forEach((r) => { const d = land(r.due + late, m.weekend) - m.start; if (d >= 0 && d < H) day[d] += r.amount; }); });
      let sum = 0, good = true; for (let d = 0; d < H && good; d++) { sum += day[d]; if (sum < 0) good = false; } if (good) p += width;
    }
    return Math.min(1, p);
  }
  /** Yüzde metni: kesin olmadıkça %0 ya da %100 yazmaz */
  function percent(ok, N, exact) { if (ok === N) return exact ? '%100' : '%99+'; if (ok === 0) return exact ? '%0' : '%1’den az'; const v = Math.round(100 * ok / N); return v >= 100 ? '%99+' : v < 1 ? '%1’den az' : '%' + v; }

  /* ---------- yapıştırma ve kopyalama ---------- */
  const guard = (s) => { const t = String(s).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(t) ? "'" + t : t; }; // Excel formül olarak çalıştırmasın
  /** Satır: gelir|gider ⇥ ad ⇥ tutar ⇥ tarih ⇥ gecikmeler ya da kayabilir gün */
  function parse(text) {
    const rows = [], errors = []; String(text).split(/\r?\n/).forEach((l, i) => {
      if (!l.trim()) return; const c = l.split(l.includes('\t') ? '\t' : l.includes('|') ? '|' : ';').map((s) => s.trim()), kind = /^(gelir|gelecek|alacak)/.test(norm(c[0])) ? 'in' : /^(gider|gidecek|ödeme|borç)/.test(norm(c[0])) ? 'out' : null;
      if (!kind && i === 0 && c.length >= 4) return; // başlık satırı
      const a = money(c[2]), d = day(c[3]), why = !kind ? 'ilk sütun gelir ya da gider olmalı' : !(a > 0) ? 'tutar okunamadı' : d === null ? 'tarih okunamadı' : kind === 'in' && history(c[4]) === null ? 'gecikmeler okunamadı' : kind === 'out' && c[4] && !/^\d{1,2}$/.test(c[4]) ? 'erteleme günü okunamadı' : '';
      if (why) errors.push({ line: i + 1, why }); else if (rows.length < 2 * MAX_ROWS) rows.push({ kind, name: c[1].replace(/^'(?=[=+\-@])/, '').slice(0, 60), amount: c[2], due: iso(d), more: c[4] || '' });
    }); return { rows, errors };
  }
  const text = (ins, outs) => ['tür\tad\ttutar\ttarih\tgecikme geçmişi / kayabilir gün', ...ins.map((r) => ['gelir', guard(r.name), r.amount, r.due, r.past].join('\t')), ...outs.map((r) => ['gider', guard(r.name), r.amount, r.due, r.slip].join('\t'))].join('\n');
  return { NEVER, MAX_DAYS, MAX_ROWS, EXACT, SAMPLES, money, day, iso, weekday, history, land, model, scenarios, paths, survivors, need, plan, together, solve, percent, parse, text, norm };
});
