'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const K = require('../src/engine.js'), T = K.day('2027-01-04'); // pazartesi
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
function shop(r, o = {}) {
  const late = () => Array.from({ length: int(r, 1, 4) }, () => (r() < .08 ? K.NEVER : int(r, 0, 25)));
  return { ins: Array.from({ length: int(r, 2, 4) }, (_, i) => ({ name: 'M' + i, amount: int(r, 50, 300) * 1e3, due: T + int(r, 0, 20), past: late() })), outs: Array.from({ length: int(r, 1, 5) }, (_, i) => ({ name: 'G' + i, amount: int(r, 10, 250) * 1e3, due: T + int(r, 0, 30), slip: r() < .5 ? int(r, 1, 15) : 0 })), cash: int(r, 100, 700) * 1e3, limit: 0, start: T, weekend: o.weekend ?? r() < .5, target: .95 };
}
// Motordan bağımsız, düz anlatımla yazılmış hesap
function plain(x, pickOf, shift = {}) {
  const end = Math.max(...x.outs.map((o) => o.due + o.slip), ...x.ins.map((r) => r.due)); let cash = x.cash + x.limit;
  for (let d = x.start; d <= end; d++) {
    for (const r of x.ins) { const late = pickOf(r.name); if (late === K.NEVER) continue; let on = r.due + late; const w = new Date(on * 864e5).getUTCDay(); if (x.weekend) on += w === 6 ? 2 : w === 0 ? 1 : 0; if (on === d) cash += r.amount; }
    x.outs.forEach((o, i) => { if (o.due + (shift[i] || 0) === d) cash -= o.amount; });
    if (cash < 0) return false;
  } return true;
}
function every(x, fn) { const names = x.ins.map((r) => r.name); (function go(i, map) { if (i === names.length) { fn((n) => map[n]); return; } for (const d of x.ins[i].past) go(i + 1, { ...map, [names[i]]: d }); })(0, {}); }

test('para, tarih ve gecikme metinleri', () => {
  for (const [a, b] of [['1.250,50', 125050], ['1250.5', 125050], ['₺ 1.250', 125000], ['1,250.75', 125075], ['-40', -4000], ['0', 0]]) assert.equal(K.money(a), b, a);
  for (const a of ['', 'abc', '1.2.3', '1e9', '12,345,6', null, undefined, '99999999999999']) assert.equal(K.money(a), null, String(a));
  assert.equal(K.day('31.02.2027'), null); assert.equal(K.day('2027-02-28'), K.day('28.02.2027')); assert.equal(K.iso(T), '2027-01-04');
  assert.deepEqual(K.history('0, 5; gelmedi'), [0, 5, Infinity]); assert.equal(K.history('üç'), null); assert.deepEqual(K.history(''), []);
});

test('ihtimal, bağımsız yazılmış düz hesapla 400 rastgele işletmede aynı', () => {
  const r = rng(5); let mid = 0;
  for (let k = 0; k < 400; k++) { const x = shop(r), s = K.solve(x); let n = 0, ok = 0; every(x, (p) => { n++; if (plain(x, p)) ok++; }); assert.equal(s.N, n); assert.equal(s.ok, ok, 'işletme ' + k); assert.ok(s.exact); if (ok && ok < n) mid++; }
  assert.ok(mid > 40, String(mid));
});

test('erteleme planı düz hesapta da hedefi tutturur, daha azıyla ve bir gün kısasıyla tutmaz', () => {
  const r = rng(9); let moves = 0, shorts = 0;
  for (let k = 0; k < 500; k++) {
    const x = shop(r), s = K.solve(x), score = (shift) => { let n = 0, ok = 0; every(x, (p) => { n++; if (plain(x, p, shift)) ok++; }); return ok / n; };
    if (s.plan.type === 'move') { moves++; const sh = Object.fromEntries(s.plan.moves.map((q) => [q.out, q.days])); assert.ok(score(sh) >= .95 - 1e-9); for (const q of s.plan.moves) { assert.ok(q.days <= x.outs[q.out].slip); assert.ok(score({ ...sh, [q.out]: q.days - 1 }) < .95); } }
    if (s.plan.type === 'short') { shorts++; assert.ok(score(Object.fromEntries(x.outs.map((o, i) => [i, o.slip]))) < .95); }
  }
  assert.ok(moves > 20 && shorts > 20, `${moves} ${shorts}`);
});

test('kasaya konacak ek para yeter, bir kuruş eksiği yetmez', () => {
  const r = rng(13); let n = 0;
  for (let k = 0; k < 200; k++) { const x = shop(r), s = K.solve(x); if (!s.extra) continue; n++; const p = (c) => K.solve({ ...x, cash: x.cash + c }); assert.ok(p(s.extra).ok >= s.goal); assert.ok(p(s.extra - 1).ok < s.goal); } assert.ok(n > 50);
});

test('birlikte gecikme: ince taramayla aynı; tek müşteride bağımsız hesapla aynı', () => {
  const r = rng(17); let differ = 0;
  for (let k = 0; k < 200; k++) {
    const x = shop(r), s = K.solve(x), G = 12 * 50; let ok = 0; // geçmişler 1-4 uzunlukta; 600 eşit dilim bütün sınırlara denk gelir
    const sorted = Object.fromEntries(x.ins.map((i) => [i.name, [...i.past].sort((a, b) => a - b)]));
    for (let g = 0; g < G; g++) if (plain(x, (n) => sorted[n][Math.floor((g + .5) / G * sorted[n].length)])) ok++;
    assert.ok(Math.abs(s.together - ok / G) < 1e-9, `${k}: ${s.together} ${ok / G}`); if (Math.abs(s.together - s.p) > .02) differ++;
    const one = { ...x, ins: x.ins.slice(0, 1) }, t = K.solve(one); assert.ok(Math.abs(t.together - t.p) < 1e-9);
  }
  assert.ok(differ > 10, String(differ));
});

test('bir müşterinin zamanında ödemesi ihtimali hiç düşürmez, aynı addakiler birlikte gecikir', () => {
  const r = rng(21); for (let k = 0; k < 100; k++) for (const c of K.solve(shop(r)).calls) assert.ok(c.ok > 0);
  const row = (due) => ({ name: 'Aynı', amount: 1e5, due, past: [0, 10] }), s = K.solve({ ins: [row(T), row(T + 2)], outs: [{ name: 'M', amount: 2e5, due: T + 5, slip: 0 }], cash: 0, limit: 0, start: T, weekend: false, target: .95 }); assert.equal(s.N, 2); assert.equal(s.ok, 1);
});

test('vadesi geçen alacak: artık mümkün olmayan gecikmeler sayılmaz, hepsi geçtiyse hiç gelmeyecek sayılır', () => {
  const x = (past) => K.solve({ ins: [{ name: 'A', amount: 1e5, due: T - 10, past }], outs: [{ name: 'M', amount: 5e4, due: T + 9, slip: 0 }], cash: 0, limit: 0, start: T, weekend: false, target: .95 });
  assert.equal(x([0, 5, 15]).p, 1); assert.equal(x([0, 5]).p, 0); assert.equal(x([]).p, 0); assert.equal(x([]).m.notes.at(-1).type, 'overdue');
});

test('ihtimal çoksa örneklem: aynı girdi aynı sonuç, hata payı yazılır, kesin yüzde yazılmaz', () => {
  const x = { ins: Array.from({ length: 12 }, (_, i) => ({ name: 'M' + i, amount: 5e4, due: T + i, past: [0, 4, 9, 20] })), outs: [{ name: 'Maaş', amount: 4e5, due: T + 15, slip: 5 }], cash: 5e4, limit: 0, start: T, weekend: true, target: .9 }, a = K.solve(x), b = K.solve(x);
  assert.equal(a.exact, false); assert.equal(a.ok, b.ok); assert.ok(a.margin > 0 && a.margin < .02); assert.equal(K.percent(a.N, a.N, false), '%99+'); assert.equal(K.percent(0, 10, false), '%1’den az'); assert.equal(K.percent(999, 1000, true), '%99+');
});

test('yapıştırılan liste okunur, hatalı satır sayısıyla söylenir, formül kaçışı geri okunur', () => {
  const p = K.parse('gelir;Yıldız;240.000;15.01.2027;0, 3\ngider;Kira;60.000;05.01.2027;0\ngelir;X;abc;15.01.2027;0\nbaşka;Y;1;15.01.2027'); assert.equal(p.rows.length, 2); assert.deepEqual(p.errors.map((e) => e.line), [3, 4]);
  const t = K.text([{ name: '=HYPERLINK("x")', amount: '5', due: '2027-01-05', past: '0' }], []); assert.ok(t.includes("'=HYPERLINK")); assert.equal(K.parse(t).rows[0].name, '=HYPERLINK("x")');
});

test('sayfa: katı CSP, tehlikeli çağrı ve dış istek yok', () => {
  const rd = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), h = rd('index.html'); assert.match(h, /default-src 'none'/); assert.match(h, /connect-src 'none'/); assert.doesNotMatch(h, /unsafe|style="|<script>| on[a-z]+="/);
  for (const f of ['src/app.js', 'src/engine.js', 'sw.js']) assert.doesNotMatch(rd(f), /innerHTML|outerHTML|insertAdjacent|eval\(|new Function|document\.write|XMLHttpRequest|WebSocket|sendBeacon/);
});
