// ===================== «Открытия»: движок =====================
// Смешиваете два известных вещества — если есть рецепт, открываете новое. Проиграть нельзя.
// Состояние (alc:disc): { found: [id по порядку открытия], rec: {ключ рецепта: 1}, hints: N, hint: {k, lv} | null,
//   mixes: N, sinceHint: открытий после последней подсказки, fin: 1 — Философский камень получен (финал показан) }
const DISC_HINTS0 = 3;   // подсказок в начале
const DISC_HINT_EVERY = 4; // +1 подсказка за каждые 4 открытия

function discNew() {
  return { found: BASE.slice(), rec: {}, hints: DISC_HINTS0, hint: null, mixes: 0, sinceHint: 0, fin: 0 };
}
function discSanitize(d) {
  const out = discNew();
  if (!d || typeof d !== 'object') return out;
  if (Array.isArray(d.found)) {
    const seen = new Set();
    out.found = [];
    for (const id of BASE.concat(d.found)) if (SUB[id] && !seen.has(id)) { seen.add(id); out.found.push(id); }
  }
  if (d.rec && typeof d.rec === 'object') for (const k in d.rec) if (PAIR[k]) out.rec[k] = 1;
  for (const k of ['hints', 'mixes', 'sinceHint']) if (Number.isFinite(+d[k]) && +d[k] >= 0) out[k] = Math.floor(+d[k]);
  if (d.hint && PAIR[d.hint.k]) out.hint = { k: d.hint.k, lv: d.hint.lv === 2 ? 2 : 1 };
  out.fin = d.fin ? 1 : 0;
  return out;
}
const discHas = (d, id) => d.found.includes(id);

// Смешать a и b. Возвращает { res: 'new' | 'recipe' | 'known' | 'none', r, out }:
//   new — новое вещество; recipe — вещество известно, но этот рецепт новый; known — всё уже известно; none — не смешивается.
function discMix(d, a, b) {
  d.mixes++;
  const r = PAIR[pairKey(a, b)];
  if (!r) return { res: 'none' };
  const fresh = !d.rec[r.k];
  d.rec[r.k] = 1;
  if (d.hint && d.hint.k === r.k) d.hint = null;
  if (!discHas(d, r.out)) {
    d.found.push(r.out);
    d.sinceHint++;
    if (d.sinceHint >= DISC_HINT_EVERY) { d.sinceHint = 0; d.hints++; }
    // подсказка про вещество, которое только что открыли другим путём, больше не нужна
    if (d.hint && PAIR[d.hint.k].out === r.out) d.hint = null;
    return { res: 'new', r, out: r.out, fin: r.out === FINAL_ID };
  }
  return { res: fresh ? 'recipe' : 'known', r, out: r.out };
}
// Вещество «исчерпано»: все рецепты с ним уже найдены
function discDone(d, id) { return USES[id].every((r) => d.rec[r.k]); }
// Рецепты, которые можно сделать прямо сейчас и которые дают новое вещество
function discOpen(d) { return RECIPES.filter((r) => !d.rec[r.k] && discHas(d, r.a) && discHas(d, r.b) && !discHas(d, r.out)); }
function discOpenAny(d) { return RECIPES.filter((r) => !d.rec[r.k] && discHas(d, r.a) && discHas(d, r.b)); }
// Подсказка: первый раз — одно вещество рецепта, второй раз по той же подсказке — оба.
// Чаще подсказывает ближнее (неглубокое) новое вещество и то, что ведёт к Философскому камню.
function discHint(d, rnd) {
  if (d.hint) {
    if (d.hint.lv === 1) { if (d.hints <= 0) return null; d.hints--; d.hint.lv = 2; }
    return d.hint;
  }
  if (d.hints <= 0) return null;
  let pool = discOpen(d);
  if (!pool.length) pool = discOpenAny(d);
  if (!pool.length) return null;
  const min = Math.min(...pool.map((r) => DEPTH[r.out]));
  const near = pool.filter((r) => DEPTH[r.out] <= min + 1);
  const r = (rnd || RND).pick(near);
  d.hints--;
  d.hint = { k: r.k, lv: 1 };
  return d.hint;
}
const discTotal = () => SUBS.length;
