/* Maaş Günü - arayüz. Metinler yalnızca textContent ile basılır; hiçbir şey cihazdan çıkmaz. */
(function () {
  'use strict';
  const K = window.Kasa, KEY = 'maas-gunu', $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const today = () => { const t = new Date(); return Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5); }, parts = (n) => { const t = new Date(n * 864e5); return { d: t.getUTCDate(), m: MONTHS[t.getUTCMonth()], y: t.getUTCFullYear(), w: DAYS[t.getUTCDay()] }; };
  const date = (n) => { const p = parts(n); return `${p.d} ${p.m} ${p.w}`; }, tl = (k) => (k < 0 ? '−' : '') + Math.round(Math.abs(k) / 100).toLocaleString('tr-TR') + ' TL', up = (k) => (Math.ceil(k / 100)).toLocaleString('tr-TR') + ' TL';
  const short = (k) => { const v = k / 100, a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? s + (a / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' mn' : a >= 1000 ? s + (a / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' bin' : s + a.toLocaleString('tr-TR', { maximumFractionDigits: 0 }); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  function sample() {
    const t = today(), i = (name, amount, d, past) => ({ name, amount, due: K.iso(t + d), past }), o = (name, amount, d, slip) => ({ name, amount, due: K.iso(t + d), slip });
    return { sample: true, cash: '390.000', limit: '0', asof: K.iso(t), target: '0.95', weekend: true,
      ins: [i('Yıldız Market', '240.000', 5, '0, 3, 7, 12'), i('Defne Otel', '180.000', 8, '0, 10, 21, 35'), i('Kuzey Kafe', '65.000', -6, '4, 9, 15, 30'), i('Poyraz Ofis', '95.000', 18, '0, 0, 2, 5')],
      outs: [o('Kira', '60.000', 2, '0'), o('Ege Ambalaj', '140.000', 9, '15'), o('Elektrik', '18.000', 11, '5'), o('Kredi taksiti', '42.000', 12, '0'), o('Maaşlar', '255.000', 15, '0'), o('Vergi ve SGK', '78.000', 27, '0')] };
  }
  const empty = () => ({ sample: false, cash: '', limit: '0', asof: K.iso(today()), target: '0.95', weekend: true, ins: [{ name: '', amount: '', due: '', past: '' }], outs: [{ name: 'Maaşlar', amount: '', due: '', slip: '0' }] });
  function clean(x) { // bozuk ya da eski kayıt sayfayı kırmasın
    if (!x || typeof x !== 'object' || !Array.isArray(x.ins) || !Array.isArray(x.outs)) return null; const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), row = (k) => (r) => ({ name: s(r && r.name, 60), amount: s(r && r.amount, 24), due: s(r && r.due, 10), [k]: s(r && r[k], 120) });
    return { sample: false, cash: s(x.cash, 24), limit: s(x.limit, 24), asof: K.day(x.asof) === null ? K.iso(today()) : x.asof, target: ['0.8', '0.9', '0.95', '0.99'].includes(x.target) ? x.target : '0.95', weekend: x.weekend !== false, ins: x.ins.slice(0, K.MAX_ROWS).map(row('past')), outs: x.outs.slice(0, K.MAX_ROWS).map(row('slip')) };
  }
  const read = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };
  let st = read() || sample(), last = JSON.stringify(st), trail = [], res = null, timer = 0, toast = 0, canSave = true;
  function save() { if (st.sample || st.play) return; // play: kendi listesi kayıtlıyken örnekle oynuyor, kaydın üstüne yazma
    try { localStorage.setItem(KEY, JSON.stringify(st)); canSave = true; } catch { canSave = false; } }
  const say = (t) => { $('msg').textContent = t; clearTimeout(toast); toast = setTimeout(() => { $('msg').textContent = ''; }, 5000); };
  /** Her değişiklikten sonra: geri alma adımı, kayıt, hesap */
  function commit() { const now = JSON.stringify(st); if (now === last) return; trail.push(last); if (trail.length > 60) trail.shift(); last = now; save(); $('undo').disabled = false; }
  function change(fn, note) { commit(); fn(); commit(); fill(); compute(); if (note) say(note); }

  /* ---------- giriş ---------- */
  const FIELDS = { ins: [['name', 'Kimden', 'text'], ['amount', 'Tutar (TL)', 'money'], ['due', 'Söz verilen gün', 'date'], ['past', 'Gecikme geçmişi (gün)', 'text']], outs: [['name', 'Ne için', 'text'], ['amount', 'Tutar (TL)', 'money'], ['due', 'Ödeme günü', 'date'], ['slip', 'Kayabilir gün', 'int']] };
  function fill() {
    ['cash', 'limit', 'asof', 'target'].forEach((k) => { $(k).value = st[k]; }); $('weekend').checked = st.weekend; label(); $('undo').disabled = !trail.length;
    for (const list of ['ins', 'outs']) {
      $(list).replaceChildren(...st[list].map((r, i) => {
        const row = el('div', 'row'); FIELDS[list].forEach(([k, name, type]) => {
          const l = el('label', 'f-' + k), inp = el('input'); l.append(el('span', '', name), inp); inp.type = type === 'date' ? 'date' : 'text'; inp.autocomplete = 'off'; if (type === 'money') inp.inputMode = 'decimal'; if (type === 'int') inp.inputMode = 'numeric'; if (k === 'past') inp.placeholder = 'örnek: 0, 5, 12'; if (type !== 'date') inp.maxLength = k === 'name' ? 60 : k === 'past' ? 120 : 24;
          inp.value = r[k]; inp.id = `${list}-${i}-${k}`; inp.addEventListener('input', () => { r[k] = inp.value; touch(); }); inp.addEventListener('change', commit); row.append(l);
        });
        if (list === 'outs') row.append(el('div', 'odds')); const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', `${r.name || 'Boş satır'} satırını sil`);
        x.addEventListener('click', () => { change(() => { st.sample = false; st[list].splice(i, 1); }, 'Satır silindi. Geri al düğmesi yukarıda.'); const next = $(`${list}-${Math.min(i, st[list].length - 1)}-name`); (next || $(list === 'ins' ? 'add-in' : 'add-out')).focus({ preventScroll: true }); });
        row.append(x, el('p', 'err')); return row;
      })); $(list === 'ins' ? 'add-in' : 'add-out').disabled = st[list].length >= K.MAX_ROWS;
    }
  }
  function label() {
    $('sample').hidden = !st.sample && !st.play; $('demo').hidden = st.sample || !!st.play; $('own').textContent = st.play ? 'Kendi listeme dön' : st.sample ? 'Kendi verimle başla' : 'Boş liste aç';
    $('sample').textContent = st.play ? 'Örnekle deniyorsun. Kendi listen kayıtlı duruyor; buradaki değişiklikler kaydedilmez.' : 'Şu an gördüğün işletme ve rakamlar uydurmadır.';
  }
  function touch() { st.sample = false; label(); save(); clearTimeout(timer); timer = setTimeout(compute, 250); }

  /** Satırları denetle; okunamayan satır hesaba girmez ama asla sessizce kaybolmaz */
  function check() {
    const start = K.day(st.asof), out = { ins: [], outs: [], bad: 0, start, notes: [] };
    for (const list of ['ins', 'outs']) st[list].forEach((r, i) => {
      const blank = !r.amount.trim() && !r.due && (list === 'ins' ? !r.past.trim() : true), a = K.money(r.amount), d = K.day(r.due), errs = {}, p = list === 'ins' ? K.history(r.past) : /^\d{1,2}$/.test(r.slip.trim() || '0') && Number(r.slip) <= 45 ? Number(r.slip) : null;
      if (!blank) { if (!(a > 0)) errs.amount = 'Tutarı yaz, örnek 12.500'; if (d === null) errs.due = 'Tarihi seç'; else if (start !== null && d - start > 150) errs.due = 'En çok 150 gün ilerisi hesaplanır'; if (p === null) errs[list === 'ins' ? 'past' : 'slip'] = list === 'ins' ? 'Gecikmeleri virgülle yaz: 0, 5, gelmedi' : '0 ile 45 arası bir sayı yaz'; }
      const row = $(list).children[i]; FIELDS[list].forEach(([k]) => { const inp = $(`${list}-${i}-${k}`); if (errs[k]) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }); row.querySelector('.err').textContent = Object.values(errs).join('. ');
      if (Object.keys(errs).length) out.bad++; else if (!blank) out[list].push(list === 'ins' ? { name: r.name, amount: a, due: d, past: p } : { name: r.name, amount: a, due: d, slip: p, ref: i });
    });
    out.cash = K.money(st.cash.trim() || '0'); out.limit = K.money(st.limit.trim() || '0'); if (out.limit < 0) out.limit = null; ['cash', 'limit'].forEach((k) => { if (out[k] === null) $(k).setAttribute('aria-invalid', 'true'); else $(k).removeAttribute('aria-invalid'); }); return out;
  }

  /* ---------- sonuç ---------- */
  function compute() {
    clearTimeout(timer); const c = check(), warn = [], t = today(); res = null;
    if (c.cash === null) warn.push('Eldeki para okunamadı; 0 sayıldı.'); if (!st.cash.trim()) warn.push('Eldeki parayı yazmadın; 0 sayıldı.'); if (c.limit === null) warn.push('Ek limit okunamadı; 0 sayıldı.');
    if (c.bad) warn.push(`${c.bad} satır eksik ya da hatalı; hesaba katılmadı. Aşağıda kırmızıyla işaretli.`);
    if (c.start !== null && c.start !== t) warn.push(`Eldeki para ${date(c.start)} gününe ait. ${c.start < t ? 'Bugünkü kasayı ve tarihi yazarsan, gelen ödemeleri de listeden silersen sonuç güncellenir.' : 'Bu tarih ileride.'}`);
    const old = c.outs.filter((o) => o.due < c.start).map((o) => o.name || 'Adsız ödeme'); if (old.length) warn.push(`${old.slice(0, 4).join(', ')}${old.length > 4 ? ' ve diğerleri' : ''}: ödeme günü geçmiş, ilk gün ödenecek sayıldı. Ödediysen satırı sil.`);
    if (!canSave) warn.push('Tarayıcı kaydetmeye izin vermiyor; sayfayı kapatırsan yazdıkların gider. “Listemi kopyala” ile yedek al.');
    document.querySelectorAll('.odds').forEach((e) => { e.textContent = ''; e.className = 'odds'; }); const ready = c.outs.length > 0 && c.start !== null;
    if (ready) { res = K.solve({ ins: c.ins, outs: c.outs, cash: c.cash || 0, limit: c.limit || 0, start: c.start, weekend: st.weekend, target: Number(st.target) });
      res.m.notes.forEach((n) => warn.push({ blank: `${n.name}: gecikme geçmişi yok, tam gününde ödeyecek sayıldı. İyimser bir varsayım.`, mixed: `${n.name}: satırlarda farklı geçmiş yazılmış, ilki kullanıldı.`, late: `${n.name}: şimdiye kadarki en uzun gecikmesini de aştı, hiç ödemeyecek sayıldı.`, overdue: `${n.name}: vadesi geçmiş ve geçmişi yazılmamış, hiç ödemeyecek sayıldı.` }[n.type])); }
    // vadesi geçmiş ama geçmişi boş olana "tam gününde" denmesin
    const over = new Set(res ? res.m.notes.filter((n) => n.type === 'overdue').map((n) => n.name) : []); $('warn').textContent = warn.filter((w) => ![...over].some((n) => w.startsWith(n + ': gecikme geçmişi yok'))).join('\n'); $('warn').hidden = !warn.length;
    draw();
  }

  function draw() {
    const ok = !!res; ['chart', 'day', 'day-o'].forEach((i) => { ($(i).style.display = ok ? '' : 'none'); }); document.querySelector('.three').hidden = !ok; $('leaf').classList.remove('bad');
    if (!ok) { const p = parts(today()); $('l-month').textContent = `${p.m} ${p.y}`; $('l-day').textContent = p.d; $('l-name').textContent = p.w; $('l-p').textContent = ''; $('h-v').textContent = 'Bir ödeme ekle, hesap başlasın'; $('how').textContent = 'Önce kasadaki parayı, sonra maaş tutarını ve gününü yaz. Beklediğin tahsilatları da ekleyince ihtimal ortaya çıkar.'; return; }
    const r = res, pc = (k) => K.percent(k, r.N, r.exact), risk = r.pays.slice().sort((a, b) => a.ok - b.ok || a.d - b.d)[0], o = r.m.outs[risk.i], p = parts(o.due), safe = r.ok >= r.goal;
    $('l-month').textContent = `${p.m} ${p.y}, ${p.w}`; $('l-day').textContent = p.d; $('l-name').textContent = o.name; $('l-p').textContent = r.ok === r.N && r.exact ? 'para yetiyor' : `${pc(risk.ok)} ihtimalle para yeter`; $('leaf').classList.toggle('bad', !safe);
    $('h-v').textContent = r.ok === r.N ? 'Denenen hiçbir ihtimalde kasa eksiye düşmüyor' : r.ok === 0 ? 'Kasa her ihtimalde en az bir gün eksiye düşüyor' : `Bütün ödemelerin gününde yapılma ihtimali ${pc(r.ok)}`;
    $('how').textContent = r.N === 1 ? 'Tek bir ihtimal var, çünkü gecikme geçmişi yazılmamış ya da hepsi aynı.' : r.exact ? `Müşterilerin geçmiş gecikmelerinden çıkan ${r.N.toLocaleString('tr-TR')} ihtimalin hepsi tek tek hesaplandı.` : `İhtimaller sayılamayacak kadar çok; ${r.N.toLocaleString('tr-TR')} rastgele senaryo denendi. Hata payı en çok ${Math.max(1, Math.ceil(r.margin * 100))} puan.`;
    const lines = document.querySelectorAll('.odds'); r.pays.forEach((q) => { const e = lines[r.m.outs[q.i].ref]; e.textContent = `${pc(q.ok)} yeter`; e.classList.toggle('low', q.ok < r.goal); });

    /* plan */
    const goal = '%' + Math.round(Number(st.target) * 100), P = $('plan'), extra = up(r.extra); P.replaceChildren(); $('apply').hidden = r.plan.type !== 'move';
    if (r.plan.type === 'fine') P.append(el('p', '', `Bir şey yapman gerekmiyor: ihtimal istediğin ${goal} sınırının üstünde.`));
    else if (r.plan.type === 'move') {
      const u = el('ul'); r.plan.moves.forEach((q) => { const x = r.m.outs[q.out], li = el('li'); li.append(el('span', '', `${x.name}, ${date(x.due + q.days)} gününe`), el('b', '', `${q.days} gün`)); u.append(li); });
      P.append(el('p', '', `${r.plan.moves.length === 1 ? 'Şu tek ödemeyi' : 'Şu ödemeleri'} ertelersen ihtimal ${pc(r.plan.ok)} olur:`), u, el('p', 'soft', `${r.plan.moves.length === 1 ? '' : r.plan.fewest ? 'Daha az ödeme taşıyarak olmuyor.' : 'Bu listeden hiçbirini çıkaramazsın; daha kısa bir liste var mı, hepsi denenmedi.'} Ertelemek yerine bugün kasaya ${extra} koymak da yeter.`));
    } else P.append(el('p', '', r.plan.movable ? `Ertelemek yetmiyor: kayabilir dediğin ödemelerin hepsini sonuna kadar ertelesen bile ihtimal ${pc(r.plan.ok)} olur.` : 'Hiçbir ödemeye kayabilir gün yazmadın, o yüzden erteleme önerilemiyor.'), el('p', '', `${goal} için bugün kasada ${extra} daha olmalı.`));

    /* kimi ara */
    $('calls').replaceChildren(...r.calls.slice(0, 4).map((c) => { const li = el('li'); li.append(el('span', '', c.name), el('b', '', `${pc(r.ok)} → ${pc(c.ok)}`)); return li; }));
    $('calls-o').textContent = r.calls.length ? 'Yalnız o müşteri söz verdiği gün öderse (vadesi geçtiyse bugün öderse) ihtimalin nereye çıkacağı.' : r.ok === r.N ? 'Kimseyi sıkıştırmana gerek yok.' : 'Tek bir müşterinin zamanında ödemesi sonucu değiştirmiyor.';
    const w = r.worst; $('worst').textContent = w.value < 0 ? `Her müşteri kendi en kötü gecikmesine aynı ayda dönerse kasa ${date(r.m.start + w.day)} günü ${tl(w.value)} olur. Kriz ayı için hazır tutman gereken tutar budur.` : `Her müşteri kendi en kötü gecikmesine aynı ayda dönse bile kasa ${tl(w.value)} altına inmiyor.`;
    $('joint').textContent = r.m.customers.filter((c) => c.fate.length > 1).length < 2 ? '' : `Yukarıdaki ihtimal müşterileri birbirinden bağımsız sayar. Hepsi aynı anda iyi ya da aynı anda kötü ay geçirirse ihtimal ${K.percent(Math.round(r.together * 1e6), 1e6, true)} olur.${r.together < r.ok / r.N - .05 ? ' Müşterilerin aynı sektördense bu sayıya göre hazırlan.' : ''}`;
    const s = $('day'); s.max = r.m.days - 1; s.value = risk.d; chart();
  }

  const svg = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };
  let scale = null;
  function chart() {
    if (!res) return; const c = $('chart'), W = c.clientWidth, H = c.clientHeight, r = res, D = r.m.days, L = 66, R = 12, T = 34, Bt = 28; if (!W) return;
    let lo = Math.min(0, ...r.bands.map((b) => b[0])), hi = Math.max(1, ...r.bands.map((b) => b[4])); const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((k) => k * mag).find((k) => k >= raw); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const x = (d) => L + (D === 1 ? .5 : d / (D - 1)) * (W - L - R), y = (v) => T + (hi - v) / (hi - lo) * (H - T - Bt), kids = []; scale = { L, R, W, D };
    if (lo < 0) kids.push(svg('rect', { class: 'under', x: L, y: y(0), width: W - L - R, height: y(lo) - y(0) }));
    for (let v = lo; v <= hi + step / 2; v += step) kids.push(svg('line', { class: 'grid', x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg('text', { x: L - 8, y: y(v) + 5, 'text-anchor': 'end' }, short(v)));
    const area = (a, b) => 'M' + r.bands.map((q, d) => `${x(d)},${y(q[b])}`).join('L') + 'L' + r.bands.map((q, d) => `${x(d)},${y(q[a])}`).reverse().join('L') + 'Z';
    kids.push(svg('path', { class: 'b1', d: area(0, 4) }), svg('path', { class: 'b2', d: area(1, 3) }), svg('line', { class: 'zero', x1: L, x2: W - R, y1: y(0), y2: y(0) }), svg('path', { class: 'med', d: 'M' + r.bands.map((q, d) => `${x(d)},${y(q[2])}`).join('L') }));
    const used = []; r.pays.slice().sort((a, b) => r.m.outs[b.i].amount - r.m.outs[a.i].amount).slice(0, 5).forEach((q) => { const o = r.m.outs[q.i], n = o.name.length > 16 ? o.name.slice(0, 15) + '…' : o.name, w = n.length * 8 + 14, px = Math.min(Math.max(x(q.d), L + w / 2), W - R - w / 2); if (used.some((u) => Math.abs(u[0] - px) < (u[1] + w) / 2)) return; used.push([px, w]); kids.push(svg('text', { class: 'name', x: px, y: 18, 'text-anchor': 'middle' }, n), svg('line', { class: 'pay', x1: x(q.d), x2: x(q.d), y1: 24, y2: T + 4 })); });
    const every = Math.max(1, Math.ceil(D / Math.max(2, Math.floor((W - L) / 78)))); for (let d = 0; d < D; d += every) { const p = parts(r.m.start + d); if (x(d) < W - 24) kids.push(svg('text', { x: x(d), y: H - 6, 'text-anchor': D === 1 ? 'middle' : d ? 'middle' : 'start' }, `${p.d} ${p.m.slice(0, 3)}`)); }
    kids.push(svg('line', { class: 'now', id: 'now', y1: T, y2: H - Bt })); c.setAttribute('viewBox', `0 0 ${W} ${H}`); c.replaceChildren(...kids); point();
  }
  function point() {
    if (!res || !scale) return; const d = Number($('day').value), b = res.bands[d], px = scale.L + (scale.D === 1 ? .5 : d / (scale.D - 1)) * (scale.W - scale.L - scale.R), n = $('now'); if (!b) return; if (n) { n.setAttribute('x1', px); n.setAttribute('x2', px); }
    const t = `${date(res.m.start + d)}: ortadaki ihtimalde kasa ${tl(b[2])}, 20 ihtimalden 18’inde ${tl(b[0])} ile ${tl(b[4])} arası (koyu kuşak: ortadaki yarısı). Eksiye düşme ihtimali ${K.percent(res.red[d], res.N, res.exact)}.`; $('day-o').textContent = t; $('day').setAttribute('aria-valuetext', t);
  }

  /* ---------- olaylar ---------- */
  ['cash', 'limit', 'asof', 'target'].forEach((k) => { $(k).addEventListener('input', () => { if (k === 'asof' && K.day($(k).value) === null) return; st[k] = $(k).value; touch(); }); $(k).addEventListener('change', commit); }); $('weekend').addEventListener('change', () => { st.weekend = $('weekend').checked; touch(); commit(); });
  $('add-in').addEventListener('click', () => { change(() => { st.sample = false; st.ins.push({ name: '', amount: '', due: '', past: '' }); }); $(`ins-${st.ins.length - 1}-name`).focus(); });
  $('add-out').addEventListener('click', () => { change(() => { st.sample = false; st.outs.push({ name: '', amount: '', due: '', slip: '0' }); }); $(`outs-${st.outs.length - 1}-name`).focus(); });
  $('own').addEventListener('click', () => { if (st.play) { const x = read(); if (x) return change(() => { st = x; }, 'Kendi listen açıldı.'); }
    if (!st.sample && !confirmTwice($('own'), 'Listem silinsin mi? Tekrar bas')) return; change(() => { st = empty(); }, 'Boş liste hazır. Vazgeçersen “Geri al”.'); $('cash').focus(); $('cash').scrollIntoView({ block: 'center' }); });
  $('demo').addEventListener('click', () => change(() => { const own = !!read(); st = sample(); if (own) st.play = true; }, 'Örnek açıldı.'));
  $('undo').addEventListener('click', () => { commit(); if (!trail.length) return; last = trail.pop(); st = JSON.parse(last); save(); fill(); compute(); say('Geri alındı.'); });
  $('apply').addEventListener('click', () => { if (!res || res.plan.type !== 'move') return; const moves = res.plan.moves.map((q) => [res.m.outs[q.out], q.days]); change(() => { st.sample = false; moves.forEach(([o, d]) => { const r = st.outs[o.ref]; r.due = K.iso(o.due + d); r.slip = String(o.slip - d); }); }, 'Yeni tarihler listeye işlendi. Karşı tarafla konuşmayı unutma.'); });
  $('paste-go').addEventListener('click', () => {
    const p = K.parse($('paste').value); if (!p.rows.length && !p.errors.length) return say('Yapıştırma alanı boş.'); const room = (k) => K.MAX_ROWS - (st.sample ? 0 : st[k].filter((r) => r.amount || r.due).length), ins = p.rows.filter((r) => r.kind === 'in').slice(0, room('ins')), outs = p.rows.filter((r) => r.kind === 'out').slice(0, room('outs')), n = ins.length + outs.length, lost = p.rows.length - n;
    if (n) { change(() => { if (st.sample) st = Object.assign(empty(), st.play ? { play: true } : {}); st.ins = st.ins.filter((r) => r.amount || r.due).concat(ins.map((r) => ({ name: r.name, amount: r.amount, due: r.due, past: r.more }))); st.outs = st.outs.filter((r) => r.amount || r.due).concat(outs.map((r) => ({ name: r.name, amount: r.amount, due: r.due, slip: r.more || '0' }))); }); $('paste').value = p.errors.map((e) => $('paste').value.split(/\r?\n/)[e.line - 1]).join('\n'); }
    say(`${n} satır eklendi.${p.errors.length ? ' Alınmayan: ' + p.errors.slice(0, 3).map((e) => `${e.line}. satır, ${e.why}`).join('; ') + (p.errors.length > 3 ? ` ve ${p.errors.length - 3} satır daha.` : '.') : ''}${lost ? ` Yer kalmadığı için ${lost} satır alınmadı.` : ''}`);
  });
  $('copy').addEventListener('click', async () => { const t = K.text(st.ins, st.outs); try { await navigator.clipboard.writeText(t); say('Kopyalandı. Excel’e ya da bir nota yapıştırıp saklayabilirsin.'); } catch { $('paste').value = t; $('paste').focus(); $('paste').select(); say('Pano kapalı. Metin kutuya yazıldı; seçip kopyala.'); } });
  let armed = null; function confirmTwice(b, ask) { if (armed && armed.b === b) { b.textContent = armed.was; clearTimeout(armed.t); armed = null; return true; } const was = b.textContent; b.textContent = ask; armed = { b, was, t: setTimeout(() => { b.textContent = was; armed = null; }, 4000) }; return false; }
  $('wipe').addEventListener('click', () => { if (!confirmTwice($('wipe'), 'Geri alınamaz. Silmek için tekrar bas')) return; try { localStorage.removeItem(KEY); } catch { /* depolama kapalı */ } st = sample(); last = JSON.stringify(st); trail = []; fill(); compute(); say('Kayıt bu cihazdan silindi.'); });
  $('day').addEventListener('input', point); const pick = (e) => { if (!scale) return; const b = $('chart').getBoundingClientRect(); $('day').value = Math.round((e.clientX - b.left - scale.L) / (scale.W - scale.L - scale.R) * (scale.D - 1)); point(); }; $('chart').addEventListener('pointermove', pick); $('chart').addEventListener('pointerdown', pick);
  // Aynı sayfa iki sekmede açıksa eski sekme yeni kaydın üstüne yazmasın
  window.addEventListener('storage', (e) => { if (e.key !== KEY || st.play) return; const x = read(); if (!x) return; st = x; last = JSON.stringify(st); trail = []; fill(); compute(); say('Liste başka bir sekmede değişti; burada da güncellendi.'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (st.sample) { st = Object.assign(sample(), st.play ? { play: true } : {}); last = JSON.stringify(st); fill(); } compute(); } });
  new ResizeObserver(() => chart()).observe($('chart')); fill(); compute();
  if ('serviceWorker' in navigator && window.isSecureContext && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
