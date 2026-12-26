// ===================== «Открытия»: движок =====================
// Смешиваете два известных вещества — если есть рецепт, открываете новое. Проиграть нельзя.
// Состояние (alc:disc): { found: [id по порядку открытия], rec: {ключ рецепта: 1}, hints: N, hint: {k, id, lv} | null,
//   mixes: N, sinceHint: открытий после последней подсказки, fin: 1 — Философский камень получен (финал показан),
//   no: {код пары: 1} — что уже пробовали и не вышло (в хранилище — строкой, по 4 знака на пару: номера в SUBS, поэтому новые вещества дописывать в конец),
//   say: {id: [ключи рецептов]} — о чём вещество уже проговорилось (мечты — 22-disc-dreams.js),
//   rid: [id] — загадки на открытой странице дневника, solved: [id] — разгаданные, seenN: сколько записей мастера прочитано }
const DISC_HINTS0 = 3;   // подсказок в начале
const DISC_HINT_EVERY = 5; // +1 подсказка за каждые 5 открытий
const DISC_RID = 3;        // загадок на открытой странице
const DISC_RID_HINT = 3;   // +1 подсказка за каждые 3 разгаданные
const DISC_CLEAR = 3;      // после стольких неудач вещество само называет раздел, где искать
const DISC_LV = 3;         // ступеней у подсказки: мечта, отклик с разделом, «одно из трёх»
const SUB_I = Object.fromEntries(SUBS.map((s, i) => [s.id, i]));
const i36 = (n) => n.toString(36).padStart(2, '0');
const noKey = (a, b) => { const i = SUB_I[a], j = SUB_I[b]; return i < j ? i36(i) + i36(j) : i36(j) + i36(i); };

function discNew() {
  return { found: BASE.slice(), rec: {}, hints: DISC_HINTS0, hint: null, mixes: 0, sinceHint: 0, fin: 0, no: {}, say: {}, rid: [], solved: [], seenN: 0 };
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
  if (d.hint && PAIR[d.hint.k] && !out.rec[d.hint.k]) { const r = PAIR[d.hint.k]; out.hint = { k: r.k, id: d.hint.id === r.b ? r.b : r.a, lv: clamp(Math.round(+d.hint.lv) || 1, 1, DISC_LV) }; }
  out.fin = d.fin ? 1 : 0;
  if (typeof d.no === 'string') for (const p of d.no.match(/[0-9a-z]{4}/g) || []) { const i = parseInt(p.slice(0, 2), 36), j = parseInt(p.slice(2), 36); if (i <= j && j < SUBS.length && !PAIR[pairKey(SUBS[i].id, SUBS[j].id)]) out.no[p] = 1; }
  if (d.say && typeof d.say === 'object') for (const k in d.say) if (SUB[k] && Array.isArray(d.say[k])) { const l = [...new Set(d.say[k])].filter((x) => PAIR[x] && DREAM[x] && DREAM[x][k]); if (l.length) out.say[k] = l; }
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

// ---------- мечты: вещество само проговаривается, чего ему не хватает ----------
// Не смешалось — одно из двух говорит о себе. Повод есть, только если его пара уже открыта (и рецепт не найден); иначе оба молчат.
// Чего вещество может хотеть прямо сейчас: сперва то, что даёт новое, и то, что ближе
function discWants(d, id) {
  return discOpenAny(d).filter((r) => r.a === id || r.b === id).sort((x, y) => (discHas(d, x.out) ? 1 : 0) - (discHas(d, y.out) ? 1 : 0) || DEPTH[x.out] - DEPTH[y.out]);
}
// Желания, о которых вещество уже говорило и которые ещё не сбылись (последнее — первым)
const discPart = (k, id) => (PAIR[k].a === id ? PAIR[k].b : PAIR[k].a); // кто нужен веществу id в рецепте k
// сколько пар с этим веществом уже не вышло; после DISC_CLEAR видно, в каком разделе искать
const discMiss = (d, id) => d.found.filter((x) => d.no[noKey(id, x)]).length;
const discHeard = (d, id) => (d.say[id] || []).filter((k) => !d.rec[k]).reverse();
function discTell(d, id, k) { const l = (d.say[id] || []).filter((x) => x !== k); l.push(k); d.say[id] = l; }
// Кто из двоих проговорится и о чём: сперва то, чего мы ещё не слышали; всё слышали — повторит давнее. null — оба молчат
function discSpeak(d, a, b, rnd) {
  const R = rnd || RND, l = (a === b ? [a] : [a, b]).map((id) => ({ id, w: discWants(d, id).map((r) => r.k) })).filter((x) => x.w.length);
  if (!l.length) return null;
  // «тепло»: искомое — из того же раздела, что и второе вещество. Такое желание — вперёд остальных
  const near = (x) => x.w.filter((k) => a !== b && SUB[discPart(k, x.id)].cat === SUB[x.id === a ? b : a].cat);
  const news = (x) => (k) => !(d.say[x.id] || []).includes(k);
  const warm = l.map((x) => ({ id: x.id, k: near(x).find(news(x)) })).filter((x) => x.k);
  const fresh = l.map((x) => ({ id: x.id, k: x.w.find(news(x)) })).filter((x) => x.k);
  const old = l.map((x) => ({ id: x.id, k: near(x)[0] })).filter((x) => x.k);
  const s = warm.length ? R.pick(warm) : fresh.length ? R.pick(fresh) : old.length ? R.pick(old) : ((x) => ({ id: x.id, k: x.w.slice().sort((p, q) => d.say[x.id].indexOf(p) - d.say[x.id].indexOf(q))[0] }))(R.pick(l));
  discTell(d, s.id, s.k);
  if (near(l.find((x) => x.id === s.id)).includes(s.k)) s.warm = 1;
  return s;
}
// Эту пару уже пробовали (или рецепт найден)
const discTried = (d, a, b) => !!d.no[noKey(a, b)] || !!d.rec[pairKey(a, b)];

// Смешать a и b. Возвращает { res: 'new' | 'recipe' | 'known' | 'none', r, out } (у 'none' — say: {id, k}, кто проговорился, или null):
//   new — новое вещество; recipe — вещество известно, но этот рецепт новый; known — всё уже известно; none — не смешивается.
function discMix(d, a, b, rnd) {
  d.mixes++;
  const r = PAIR[pairKey(a, b)];
  if (!r) {
    d.no[noKey(a, b)] = 1;
    return { res: 'none', say: discSpeak(d, a, b, rnd), mute: (rnd || RND).pick(SILENCE) };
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
// Подсказка идёт от образа к прямому: 1 — вещество говорит, о чём мечтает; 2 — отзывается вторая сторона и видно, из какого она раздела;
// 3 — три вещества, одно из них верное (discTrio). Четвёртая — уже про другой рецепт. Чаще выбирает ближнее (неглубокое) новое вещество.
function discHint(d, rnd) {
  if (d.hints <= 0) return null;
  if (d.hint && d.hint.lv < DISC_LV) { d.hints--; d.hint.lv++; return d.hint; }
  let pool = discOpen(d);
  if (!pool.length) pool = discOpenAny(d);
  if (d.hint && pool.length > 1) pool = pool.filter((r) => r.k !== d.hint.k);
  if (!pool.length || (d.hint && pool[0].k === d.hint.k)) return null;
  const min = Math.min(...pool.map((r) => DEPTH[r.out]));
  const near = pool.filter((r) => DEPTH[r.out] <= min + 1), quiet = near.filter((r) => ![r.a, r.b].some((id) => (d.say[id] || []).includes(r.k)));
  const r = (rnd || RND).pick(quiet.length ? quiet : near), id = (rnd || RND).pick([r.a, r.b]);
  d.hints--;
  d.hint = { k: r.k, id, lv: 1 };
  discTell(d, id, r.k);
  return d.hint;
}
// Что ответит вторая сторона, не называя себя; вещество просит само себя — отзыва нет
const discEcho = (h) => { const r = PAIR[h.k]; return r.a === r.b ? '' : DREAM[h.k][h.id === r.a ? r.b : r.a]; };
// Третья ступень: верное и два лишних — с кем это вещество точно не смешивается; сперва из того же раздела, потом любые.
// Выбор зависит только от рецепта и открытого, поэтому при перерисовке не прыгает
function discTrio(d, h) {
  const good = discPart(h.k, h.id), rnd = seedRnd(RECIPES.indexOf(PAIR[h.k]) * 7 + 5), bad = rnd.shuffle(SUBS.map((s) => s.id).filter((x) => x !== good && discHas(d, x) && !PAIR[pairKey(x, h.id)]));
  bad.sort((x, y) => (SUB[y].cat === SUB[good].cat ? 1 : 0) - (SUB[x].cat === SUB[good].cat ? 1 : 0) || (d.no[noKey(x, h.id)] ? 1 : 0) - (d.no[noKey(y, h.id)] ? 1 : 0));
  return rnd.shuffle([good].concat(bad.slice(0, 2)));
}
const discTotal = () => SUBS.length;
