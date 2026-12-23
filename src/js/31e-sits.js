// ===================== «Лавка»: разбор ситуаций, историй гостей и писем =====================
// Формат — docs/sits.md. Ошибки в текстах собираются в SIT_ERR: их показывают tests/engine.js и tools/sits.js.
const SIT_ERR = [];
// Один блок текста → {id, by, ya, g, kind, big, need, not, t, still, sol: [{e, t, pay, set, rum}], half, bad} и, у гостей, get, ask, pre
function sitParse(block, id, h) {
  const L = block.split('\n').map((x) => x.trim()).filter(Boolean).slice(1), err = (t) => SIT_ERR.push(id + ': ' + t);
  const s = { id, by: '', ya: h[0] === 'я', g: 0, kind: 'ya', big: h[1] === 'б' ? 1 : 0, need: [], not: [], t: '', still: '', sol: [], half: {}, bad: {} };
  if (!s.ya) { const [g, k] = (h[0] || '').split('-'); if (!(g in TGT) || !{ ч: 1, з: 1, в: 1 }[k]) err('цель «' + h[0] + '»'); s.g = TGT[g] || 0; s.kind = { ч: 'ch', з: 'zv', в: 've' }[k] || 'ch'; }
  if (h[1] !== 'м' && h[1] !== 'б') err('размер «' + h[1] + '»');
  for (const w of h.slice(2)) { const m = /^\?(-?)([a-z0-9_]+)$/i.exec(w); if (m) (m[1] ? s.not : s.need).push(m[2]); else err('непонятно «' + w + '» в первой строке'); }
  const eff = (k) => { const l = k.split('+'); for (const e of l) if (!EFF[e]) err('нет действия «' + e + '»'); return l; };
  for (const l of L) {
    if (l.startsWith('- ')) { s.still = l.slice(2); continue; }
    if (l.startsWith('* ')) { if (s.sol.length) s.sol[s.sol.length - 1].rum = l.slice(2); else err('слух до решений'); continue; }
    if (l.startsWith('+ ')) { s.get = getP(l.slice(2), err); continue; }
    if (l.startsWith('~')) { const m = /^~([a-z0-9_]+)\s+(.+)$/i.exec(l); if (m) (s.pre = s.pre || []).push([m[1], m[2]]); else err('строка «' + l.slice(0, 40) + '»'); continue; }
    if (l.startsWith('? ')) { s.ask = { t: l.slice(2) }; continue; }
    if (l.startsWith('?а ') || l.startsWith('?б ')) {
      const m = /^\?[аб] ([^:]+): (.+?) \+ ([a-z0-9 -]+)$/i.exec(l);
      if (!m || !s.ask) err('строка выбора «' + l.slice(0, 50) + '»'); else s.ask[l[1] === 'а' ? 'a' : 'b'] = [m[1], m[2], getP(m[3], err)];
      continue;
    }
    const m = /^([\/!]?)([a-z]+(?:\+[a-z]+)*)((?:\s+(?:\$[\d.]+|>[a-z0-9_]+))*):\s+(.+)$/i.exec(l);
    if (!m) { if (s.t) err('непонятная строка «' + l.slice(0, 60) + '»'); else s.t = l; continue; }
    const e = eff(m[2]);
    if (m[1] === '/') s.half[m[2]] = m[4];
    else if (m[1] === '!') s.bad[m[2]] = m[4];
    else {
      const x = { e, t: m[4], pay: 1, set: [] };
      for (const w of m[3].trim().split(/\s+/)) { if (w[0] === '$') x.pay = +w.slice(1); if (w[0] === '>') x.set.push(w.slice(1)); }
      s.sol.push(x);
    }
  }
  return s;
}
// награда: «kn5 rep3 g25 rx1 valeriana3»
function getP(t, err) {
  const w = {};
  for (const x of t.trim().split(/\s+/)) {
    const m = /^([a-z]+)(-?\d+)$/.exec(x);
    if (!m) err('награда «' + x + '»');
    else if (['kn', 'rep', 'g', 'rx'].includes(m[1])) w[m[1]] = +m[2];
    else if (ING[m[1]]) (w.i = w.i || {})[m[1]] = +m[2];
    else err('награда: нет «' + m[1] + '»');
  }
  return w;
}
const sitBlocks = (src) => src.flatMap((p) => p.trim().split(/\n\s*\n/)).map((b) => b.trim()).filter(Boolean);

// ---------- ситуации посетителей ----------
const SITS = sitBlocks(SIT_SRC).map((b) => {
  const h = b.split('\n')[0].trim().split(/\s+/), id = h[0].replace(/^@/, '');
  if (h[0][0] !== '@') SIT_ERR.push('нет @ в начале: ' + b.slice(0, 40));
  const s = sitParse(b, id, h.slice(2));
  s.by = (h[1] || '')[0] === '=' ? h[1].slice(1).replace(/_/g, ' ').split(',') : h[1] || '';
  return s;
});
const SIT = Object.fromEntries(SITS.map((s) => [s.id, s]));
// кто так скажет: буквы — о чём человек обычно говорит (CUSTOMERS.t), a — кто угодно, список — только эти люди
const sitFits = (s, C) => (Array.isArray(s.by) ? s.by.includes(C.name) : s.by.includes('a') || [...s.by].some((x) => C.t.includes(x)));

// ---------- постоянные гости: «# id | имя | кто | цвет | знак | м/ж | от чего появляется | польза», дальше пять встреч ----------
const FOLK = [];
for (const b of sitBlocks(FOLK_SRC)) {
  if (b[0] === '#') {
    const [id, name, who, c, g, sex, from, perk] = b.slice(1).split('|').map((x) => x.trim());
    FOLK.push({ id, name, who, c, g, f: sex === 'ж' ? 1 : 0, from: /^[a-z]\d$/.test(from) ? from : '', day: +from || 0, perk, steps: [] });
    continue;
  }
  const F = FOLK[FOLK.length - 1], h = b.split('\n')[0].trim().split(/\s+/), n = +h[0].slice(1);
  if (!F || n !== F.steps.length + 1) { SIT_ERR.push('гость: встреча не по порядку: ' + b.slice(0, 40)); continue; }
  F.steps.push(sitParse(b, F.id + n, h.slice(1)));
}
const FOLKS = Object.fromEntries(FOLK.map((f) => [f.id, f]));

// ---------- письма: большие заказы и (id с n_) знать ----------
const LETS = sitBlocks(LET_SRC).map((b) => {
  const h = b.split('\n')[0].trim().split(/\s+/), id = h[0].slice(1), s = sitParse(b, id, [h[2], 'б'].concat(h.slice(3)));
  s.from = (h[1] || '').replace(/_/g, ' '); s.noble = id.startsWith('n_') ? 1 : 0;
  return s;
});
const LET = Object.fromEntries(LETS.map((s) => [s.id, s]));
