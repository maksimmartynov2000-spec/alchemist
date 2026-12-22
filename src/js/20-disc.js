// ===================== «Открытия»: движок =====================
// Смешиваете два известных вещества — если есть рецепт, открываете новое. Проиграть нельзя.
// Состояние (alc:disc): { found: [id по порядку открытия], rec: {ключ рецепта: 1}, hints: N, hint: {k, lv} | null,
//   mixes: N, sinceHint: открытий после последней подсказки, fin: 1 — Философский камень получен (финал показан),
//   no: {код пары: 1} — что уже пробовали и не вышло (в хранилище — строкой, по 4 знака на пару: номера в SUBS, поэтому новые вещества дописывать в конец),
//   sg: {id: {раздел: 1}} — знаки котла: вещество искрило; раздел — с ним котёл гудел,
//   rid: [id] — загадки на открытой странице дневника, solved: [id] — разгаданные, seenN: сколько записей мастера прочитано }
const DISC_HINTS0 = 3;   // подсказок в начале
const DISC_HINT_EVERY = 4; // +1 подсказка за каждые 4 открытия
const DISC_RID = 3;        // загадок на открытой странице
const DISC_RID_HINT = 3;   // +1 подсказка за каждые 3 разгаданные
const SUB_I = Object.fromEntries(SUBS.map((s, i) => [s.id, i]));
const i36 = (n) => n.toString(36).padStart(2, '0');
const noKey = (a, b) => { const i = SUB_I[a], j = SUB_I[b]; return i < j ? i36(i) + i36(j) : i36(j) + i36(i); };

function discNew() {
  return { found: BASE.slice(), rec: {}, hints: DISC_HINTS0, hint: null, mixes: 0, sinceHint: 0, fin: 0, no: {}, sg: {}, rid: [], solved: [], seenN: 0 };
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
  if (typeof d.no === 'string') for (const p of d.no.match(/[0-9a-z]{4}/g) || []) { const i = parseInt(p.slice(0, 2), 36), j = parseInt(p.slice(2), 36); if (i <= j && j < SUBS.length && !PAIR[pairKey(SUBS[i].id, SUBS[j].id)]) out.no[p] = 1; }
  if (d.sg && typeof d.sg === 'object') for (const k in d.sg) if (SUB[k]) { out.sg[k] = {}; for (const c in d.sg[k] || {}) if (CATS.some((x) => x.id === c)) out.sg[k][c] = 1; }
  if (Array.isArray(d.solved)) out.solved = [...new Set(d.solved)].filter((id) => RIDDLE[id] && discHas(out, id));
  if (Array.isArray(d.rid)) out.rid = [...new Set(d.rid)].filter((id) => RIDDLE[id] && !discHas(out, id)).slice(0, DISC_RID);
  out.seenN = clamp(Math.round(+d.seenN) || 0, 0, NOTES.length);
  discRiddles(out);
  return out;
}
// в хранилище пары, которые уже пробовали, лежат одной строкой
const discPack = (d) => ({ ...d, no: Object.keys(d.no).join('') });
const discHas = (d, id) => d.found.includes(id);

// ---------- дневник: загадки о том, что можно получить уже сейчас ----------
function discRiddles(d, rnd) {
  d.rid = d.rid.filter((id) => !discHas(d, id));
  if (d.rid.length >= DISC_RID) return;
  const outs = [...new Set(discOpen(d).map((r) => r.out))].filter((id) => !d.rid.includes(id));
  // ближние (неглубокие) — раньше, среди равных — случайно
  (rnd || RND).shuffle(outs).sort((a, b) => Math.floor(DEPTH[a] / 3) - Math.floor(DEPTH[b] / 3));
  d.rid.push(...outs.slice(0, DISC_RID - d.rid.length));
}

// ---------- знаки котла ----------
// Не вышло — котёл всё равно отвечает. Искры: у вещества есть пара среди тех, что уже открыты, но не эта.
// Гул: пара вот-вот — она из того же раздела, что и второе вещество. Дымок: ни у того, ни у другого пары сейчас нет.
// Возвращает [{id, cat}] — cat есть, если гул.
function discSigns(d, a, b) {
  const open = discOpenAny(d), out = [];
  for (const [x, y] of a === b ? [[a, a]] : [[a, b], [b, a]]) {
    const mates = open.filter((r) => r.a === x || r.b === x).map((r) => (r.a === x ? r.b : r.a));
    if (mates.length) out.push({ id: x, cat: mates.some((m) => SUB[m].cat === SUB[y].cat) ? SUB[y].cat : null });
  }
  return out;
}
// Что из увиденных знаков ещё в силе: { on: искрит, cats: [разделы, с которыми гудел] } или null
function discMark(d, id) {
  const g = d.sg[id];
  if (!g) return null;
  const mates = discOpenAny(d).filter((r) => r.a === id || r.b === id).map((r) => SUB[r.a === id ? r.b : r.a].cat);
  return mates.length ? { on: 1, cats: Object.keys(g).filter((c) => mates.includes(c)) } : null;
}
// Эту пару уже пробовали (или рецепт найден)
const discTried = (d, a, b) => !!d.no[noKey(a, b)] || !!d.rec[pairKey(a, b)];

// Смешать a и b. Возвращает { res: 'new' | 'recipe' | 'known' | 'none', r, out }:
//   new — новое вещество; recipe — вещество известно, но этот рецепт новый; known — всё уже известно; none — не смешивается.
function discMix(d, a, b) {
  d.mixes++;
  const r = PAIR[pairKey(a, b)];
  if (!r) {
    d.no[noKey(a, b)] = 1;
    const signs = discSigns(d, a, b);
    for (const s of signs) { d.sg[s.id] = d.sg[s.id] || {}; if (s.cat) d.sg[s.id][s.cat] = 1; }
    return { res: 'none', signs };
  }
  const fresh = !d.rec[r.k];
  d.rec[r.k] = 1;
  if (d.hint && d.hint.k === r.k) d.hint = null;
  if (!discHas(d, r.out)) {
    d.found.push(r.out);
    d.sinceHint++;
    if (d.sinceHint >= DISC_HINT_EVERY) { d.sinceHint = 0; d.hints++; }
    // подсказка про вещество, которое только что открыли другим путём, больше не нужна
    if (d.hint && PAIR[d.hint.k].out === r.out) d.hint = null;
    const rid = d.rid.includes(r.out);
    if (rid) { d.solved.push(r.out); if (d.solved.length % DISC_RID_HINT === 0) d.hints++; }
    discRiddles(d);
    return { res: 'new', r, out: r.out, rid, fin: r.out === FINAL_ID };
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
