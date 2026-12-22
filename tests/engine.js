// Проверка движков всех четырёх режимов (без браузера). Запуск: node tests/engine.js   (быстрее: node tests/engine.js quick)
// Должно закончиться строкой «Всё прошло».
const { load } = require('./load');
const { shopBot, SHOP_NAMES } = require('./shopbot');
const W = load(['SUBS', 'SUB', 'RECIPES', 'PAIR', 'BASE', 'FINAL_ID', 'DEPTH', 'USES', 'GLYPH', 'CATS', 'pairKey', 'seedRnd',
  'discNew', 'discMix', 'discSanitize', 'discHint', 'discOpen', 'discOpenAny', 'discHas',
  ...SHOP_NAMES, 'AX_CODE', 'ING_CAP', 'KINDS_N', 'TECH_KN',
  'PSUBS', 'PSUB', 'PRECIPES', 'PMAKES', 'PDEPTH', 'PUZ_FINAL', 'PUZ_FORCED', 'puzLevel', 'puzSolve', 'puzCan', 'puzApply', 'puzWon', 'puzStars', 'puzItems',
  'MG_W', 'MG_H', 'MG_TOP', 'MG_CHAINS', 'mgNew', 'mgPlace', 'mgSanitize', 'mgGroup', 'mgName']);
const QUICK = process.argv.includes('quick');
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; if (fails < 40) console.log('  ✗ ' + msg); } };
const part = (name) => console.log('— ' + name);

// ---------- мир ----------
part('Мир: вещества и рецепты');
{
  const names = new Set(), ids = new Set();
  for (const s of W.SUBS) {
    ok(!ids.has(s.id), 'повтор id ' + s.id); ids.add(s.id);
    ok(!names.has(s.name), 'повтор имени ' + s.name); names.add(s.name);
    ok(W.GLYPH[s.g], 'нет знака у ' + s.id + ': ' + s.g);
    ok(W.CATS.some((c) => c.id === s.cat), 'нет раздела у ' + s.id);
    ok(/^#[0-9a-f]{6}$/i.test(s.c), 'цвет ' + s.id);
    ok(!s.d || s.d.length > 5, 'описание ' + s.id);
    if (s.cat === 'opus' || s.cat === 'met') ok(s.d, 'у металлов и веществ Великого делания есть описание: ' + s.id);
  }
  ok(W.SUBS.length >= 60, 'веществ меньше 60: ' + W.SUBS.length);
  ok(W.RECIPES.length >= 100, 'рецептов меньше 100: ' + W.RECIPES.length);
  const outs = new Set();
  for (const r of W.RECIPES) {
    ok(W.SUB[r.a] && W.SUB[r.b] && W.SUB[r.out], 'рецепт с неизвестным веществом ' + r.k);
    ok(W.PAIR[W.pairKey(r.a, r.b)] === r, 'пара не уникальна ' + r.k);
    ok(r.out !== r.a && r.out !== r.b, 'рецепт даёт сам себя ' + r.k);
    outs.add(r.out);
  }
  for (const s of W.SUBS) {
    if (W.BASE.includes(s.id)) continue;
    ok(outs.has(s.id), 'вещество не получается ни одним рецептом: ' + s.id);
    ok(Number.isFinite(W.DEPTH[s.id]), 'недостижимо из четырёх стихий: ' + s.id);
  }
  ok(W.DEPTH[W.FINAL_ID] >= 8, 'Философский камень слишком близко: ' + W.DEPTH[W.FINAL_ID]);
}

// ---------- открытия ----------
part('Открытия: от четырёх стихий до всех веществ');
{
  for (const seed of QUICK ? [1, 2] : [1, 2, 3, 4, 5, 6]) {
    const d = W.discNew(), rnd = W.seedRnd(seed);
    let guard = 0, finSeen = 0;
    // игрок перебирает случайные пары из известного, пока не откроет всё
    while (d.found.length < W.SUBS.length && guard++ < 200000) {
      const a = rnd.pick(d.found), b = rnd.pick(d.found);
      const r = W.discMix(d, a, b);
      if (r.res === 'new') { ok(W.SUB[r.out], 'новое вещество без описания'); if (r.fin) finSeen++; }
      if (r.res === 'none') ok(!W.PAIR[W.pairKey(a, b)], 'none при существующем рецепте');
    }
    ok(d.found.length === W.SUBS.length, 'открыто не всё (зерно ' + seed + '): ' + d.found.length);
    ok(finSeen === 1, 'финал должен сработать ровно один раз, было ' + finSeen);
    ok(new Set(d.found).size === d.found.length, 'повторы в открытом');
  }
  // подсказки: сначала одно вещество, потом оба; подсказка ведёт к реально новому
  const d = W.discNew();
  ok(d.hints === 3, 'в начале 3 подсказки');
  const h = W.discHint(d, W.seedRnd(3));
  ok(h && h.lv === 1 && d.hints === 2, 'первая подсказка — уровень 1');
  const h2 = W.discHint(d, W.seedRnd(3));
  ok(h2 && h2.lv === 2 && d.hints === 1, 'вторая по той же — уровень 2');
  const r = W.PAIR[h2.k];
  ok(W.discHas(d, r.a) && W.discHas(d, r.b) && !W.discHas(d, r.out), 'подсказка из известного к новому');
  W.discMix(d, r.a, r.b);
  ok(d.hint === null, 'подсказка гаснет, когда рецепт найден');
  // +1 подсказка за 4 открытия
  const e = W.discNew(); e.hints = 0;
  let got = 0; const rr = W.seedRnd(9);
  while (got < 4) { const op = W.discOpen(e); const q = rr.pick(op); W.discMix(e, q.a, q.b); got++; }
  ok(e.hints === 1, 'за 4 открытия — одна подсказка, стало ' + e.hints);
  // восстановление сохранения
  const bad = W.discSanitize({ found: ['fire', 'nope', 'steam', 'steam'], rec: { 'x+y': 1 }, hints: -3, hint: { k: 'zzz' } });
  ok(bad.found.includes('water') && bad.found.includes('steam') && !bad.found.includes('nope'), 'sanitize: вещества');
  ok(bad.found.filter((x) => x === 'steam').length === 1, 'sanitize: без повторов');
  ok(!bad.rec['x+y'] && bad.hints === 3 && bad.hint === null, 'sanitize: рецепты, подсказки');
  ok(W.discSanitize(null).found.length === 4 && W.discSanitize('мусор').found.length === 4, 'sanitize: мусор');
}

// ---------- лавка ----------
part('Лавка: ингредиенты, наука, реакции, истории');
{
  for (const x of W.INGS) {
    ok(W.GLYPH[x.g], 'нет знака у ингредиента ' + x.id);
    ok(x.price > 0 && Number.isInteger(x.price), 'цена ' + x.id);
    ok(x.v.length === 3 && x.v.every((n) => Number.isInteger(n) && Math.abs(n) <= W.ING_CAP) && x.v.some(Boolean), 'свойства ' + x.id);
    for (const m of W.METHODS) { const v = W.ingVec(x.id + '.' + m.id); ok(v.every((n) => Number.isInteger(n) && Math.abs(n) <= W.ING_CAP), 'обработка не выходит за пределы: ' + x.id + '.' + m.id); }
  }
  ok(new Set(W.INGS.map((x) => x.name)).size === W.INGS.length, 'ингредиенты без повторов');
  // наука: 6 ветвей по 9 ступеней, нужное всегда выше, всё достижимо, ветви переплетаются
  ok(W.TECHS.length === 54, 'исследований 54: ' + W.TECHS.length);
  const at = new Set(); let cross = 0;
  for (const t of W.TECHS) {
    ok(W.GLYPH[t.g], 'нет знака у исследования ' + t.id);
    ok(t.name && t.s && t.d, 'подписи исследования ' + t.id);
    ok(t.s.split(' ').every((w) => w.length <= 9), 'короткое имя не длиннее 9 букв в слове: ' + t.s);
    ok(!at.has(t.col + ':' + t.row), 'место в дереве занято: ' + t.id); at.add(t.col + ':' + t.row);
    ok(t.row === 1 ? !t.needs.length : t.needs.length > 0, 'условия исследования ' + t.id);
    for (const n of t.needs) { ok(W.TECH[n] && W.TECH[n].row < t.row, 'нужное — ступенью выше: ' + t.id + ' ← ' + n); if (W.TECH[n] && W.TECH[n].col !== t.col) cross++; }
    ok(t.kn === W.TECH_KN[t.row] && t.gold > 0, 'цена исследования ' + t.id);
    if (t.fork) ok(t.fork.length === 2 && t.fork.every((f) => f.id && f.name && f.d), 'развилка ' + t.id);
  }
  ok(cross >= 20, 'ветви переплетаются: связей между ветвями ' + cross);
  // реакции
  const rk = new Set();
  for (const r of W.REACTS) { ok(W.ING[r.a] && W.ING[r.b] && r.a !== r.b && r.v.some(Boolean), 'реакция ' + r.k); ok(!rk.has(r.k), 'реакция повторяется ' + r.k); rk.add(r.k); }
  // походы, встречи, гости, события
  for (const p of W.PLACES) { ok(W.TECH[p.tech] && W.GLYPH[p.g] && p.loot.every(([id]) => W.ING[id]), 'поход ' + p.id); }
  for (const x of W.INGS.filter((q) => q.kind === 'w')) ok(W.PLACES.some((p) => p.loot.some((l) => l[0] === x.id)), 'дикий ингредиент нигде не найти: ' + x.id);
  const S0 = W.shopNew(3); W.TECHS.forEach((t) => { S0.tech[t.id] = t.fork ? t.fork[1].id : 1; });
  const good = (list, what) => { ok(Array.isArray(list) && list.every((t) => typeof t === 'string' && t.length > 1 && !/undefined|NaN|null|\[object/.test(t)), what + ': ' + JSON.stringify(list)); };
  for (const m of W.MEETS) { ok(W.PLACE[m.p] && m.t && m.a.length === 3 && m.b.length === 3, 'встреча ' + m.id); for (const o of [m.a, m.b]) good(W.shopReward(S0, o[2]), 'награда встречи ' + m.id); }
  for (const f of W.FOLK) {
    ok(W.GLYPH[f.g] && f.perk && f.steps.length === 5, 'гость ' + f.id);
    for (const s of f.steps) { ok(s.say && s.ans && s.req.length, 'шаг истории ' + f.id); good(W.shopReward(S0, s.get || {}), 'награда ' + f.id); if (s.ask) for (const o of [s.ask.a, s.ask.b]) good(W.shopReward(S0, o[2]), 'выбор ' + f.id); }
  }
  for (const e of W.EVENTS) ok(W.GLYPH[e.g] && e.name && e.d, 'событие ' + e.id);
}

part('Лавка: правила котла, посетителей и вечера');
{
  const S = W.shopNew(11); W.shopMorning(S);
  ok(W.shopSlots(S) === 2 && W.shopPorMax(S) === 1, 'в начале — два места и одна порция');
  const inv0 = JSON.stringify(S.inv);
  ok(W.shopPut(S, 'romashka') && W.shopPut(S, 'krapiva') && !W.shopPut(S, 'myata'), 'в котёл входит ровно два');
  W.shopTake(S, 0); W.shopTake(S, 0); ok(!S.pot.length && JSON.stringify(S.inv) === inv0, 'вынули — запасы не тронуты');
  W.shopPut(S, 'romashka'); W.shopPut(S, 'krapiva');
  const b = W.shopBrew(S);
  ok(b && b.v.join() === [0, 1, 2].map((a) => W.ING.romashka.v[a] + W.ING.krapiva.v[a]).join() && S.inv.romashka === 1, 'варка складывает свойства и тратит запасы');
  ok(b.kn >= 2 && S.log.length === 1 && Object.keys(S.kinds).length === 1, 'новый вид зелья — знания, варка в журнале');
  ok(!W.shopPut(S, 'myata') && !W.shopBrew(S), 'пока зелье не убрано, варить нельзя');
  W.shopShelve(S); ok(S.shelf.length === 1, 'на полку');
  // посетитель ждёт столько варок, сколько у него терпения, потом уходит
  W.shopOpen(S); const o = W.shopCur(S); o.req = W.reqP('S9'); o.pat = 2; o.folk = null; const rep = S.rep, oi = S.oi;
  S.inv = { sol: 9 };
  for (let k = 0; k < 2; k++) { W.shopPut(S, 'sol'); W.shopPut(S, 'sol'); const x = W.shopBrew(S); ok(!x.fit, 'не подошло'); ok(!W.shopGive(S).ok, 'неподходящее не отдать'); W.shopPour(S); }
  ok(S.oi === oi + 1 && S.rep === rep - 3 && S.today.bad === 1, 'терпение кончилось — посетитель ушёл, репутация −3');
  // с полки можно отдать подходящее
  const o2 = W.shopCur(S); o2.req = W.reqP('L1'); o2.folk = null; const g0 = S.gold;
  const g = W.shopGive(S, 0); ok(g.ok && S.gold === g0 + g.pay && !S.shelf.length, 'отдали с полки, золото пришло');
  while (S.phase === 'day') W.shopSkip(S);
  ok(S.today.rent === W.shopRent(S), 'вечером — аренда');
  // разориться можно: лавка, которая всем отказывает
  const Z = W.shopNew(5); W.shopMorning(Z); let d = 0;
  while (!Z.closed && d++ < 200) { W.shopOpen(Z); while (Z.phase === 'day') W.shopSkip(Z); W.shopNextDay(Z); }
  ok(Z.closed && Z.gold < -W.shopDebt(Z), 'кто всем отказывает — разоряется (день ' + Z.day + ')');
  ok(Z.day >= 8, 'но не за пару дней: день ' + Z.day);
  // прежнее сохранение и мусор — новая лавка
  ok(W.shopSanitize({ day: 9, gold: 500, up: { slot3: 1 }, inv: {} }) === null && W.shopSanitize('мусор') === null && W.shopSanitize(null) === null, 'прежнее сохранение не переносится');
  const z = W.shopSanitize({ v: 2, day: -4, gold: 'x', inv: { nope: 5, 'romashka.zz': 2 }, tech: { k1: 1, k5: 'нет', nope: 1 }, phase: 'nonsense', pot: ['nope'], shelf: [{ v: 1 }], log: [{ k: 'nope+x' }], beds: [{ id: 'nope' }], jobs: [{}], trips: [{ p: 'x' }], deals: [{}], ask: { f: 'x', s: 9 }, meet: 999, work: { k9: 5 }, brew: { v: 5 } });
  ok(z && z.day === 1 && z.phase === 'morning' && !Object.keys(z.inv).length && Object.keys(z.tech).join() === 'k1' && !z.pot.length && !z.shelf.length && !z.log.length && !z.jobs.length && !z.deals.length && !z.ask && z.meet === null && !z.brew, 'мусор в сохранении отброшен');
}

part('Лавка: Великие работы и истории выполнимы');
{
  // каждую Великую работу можно сварить (с обработкой), но не из одних сырых ингредиентов рынка все сразу
  const S = W.shopNew(5); S.rep = 100; S.day = 70;
  for (const t of W.TECHS) S.tech[t.id] = t.fork ? t.fork[0].id : 1;
  W.shopMorning(S);
  const pool = [];
  for (const x of W.INGS) for (const k of [x.id, ...W.METHODS.map((m) => x.id + '.' + m.id)]) { const v = W.ingVec(k); if (!pool.some((p) => p.v.join() === v.join() && p.c <= x.price)) pool.push({ k, v, c: x.price + (k.includes('.') ? 3 : 0) }); }
  for (const w of W.WORKS) for (const n of w.needs) {
    const q = W.findBrew(S, n.r, pool, 6, 22);
    ok(q, 'Великую работу не сварить: ' + w.id + ' ' + n.req);
    if (q) ok(W.orderOk({ req: n.r }, W.brewCalc(S, q.keys).v), 'состав Великой работы подходит: ' + w.id);
  }
  for (const f of W.FOLK) for (const s of f.steps) ok(W.findBrew(S, s.req, pool, 6, 15), 'историю не закончить: ' + f.id + ' ' + s.req.map(W.reqText).join(', '));
}

part('Лавка: партии бота');
{
  const runs = QUICK ? [[1, 22, 0.3]] : [[1, 45, 0.3], [2, 30, 0.75], [3, 30, 0.3]];
  for (const [seed, days, miss] of runs) {
    const S = W.shopNew(seed * 977 + 5); W.shopMorning(S);
    const errs = {}; let trips = 0;
    const st = shopBot(W, S, { days, miss, seed, check: (c, m) => { if (!c) errs[m] = (errs[m] || 0) + 1; },
      onDay: (q) => { if (q.day % 4 === 0) { trips++; const a = JSON.parse(JSON.stringify(q)), z = W.shopSanitize(JSON.parse(JSON.stringify(q))); const st = (v) => JSON.stringify(v, (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort((x, y) => (x[0] < y[0] ? -1 : 1))) : o)); for (const k in a) ok(st(a[k]) === st(z[k]), 'сохранение не меняет партию: ' + k + ' (день ' + q.day + ')'); } } });
    ok(!Object.keys(errs).length, 'бот нашёл ошибки: ' + JSON.stringify(errs));
    ok(!st.closed, 'бот разорился на ' + st.closed + '-й день');
    ok(st.unsat === 0, 'заказов, которые нельзя выполнить с рынка: ' + st.unsat + ' из ' + st.orders);
    ok(W.techN(S) >= (miss > 0.5 ? days * 0.4 : days * 0.6), 'наука движется: ' + W.techN(S) + ' за ' + days + ' дней');
    ok(W.techN(S) < W.TECHS.length, 'за ' + days + ' дней всё не изучить');
    console.log('  день ' + S.day + ': золото ' + S.gold + ', изучено ' + W.techN(S) + ', репутация ' + S.rep + ', историй закончено ' + W.folkDoneN(S));
  }
}

// ---------- головоломки ----------
part('Головоломки: каждый уровень решается, рецепты «Открытий» не выдают');
{
  const norm = (n) => n.toLowerCase().replace(/ё/g, 'е');
  const open = new Set(W.SUBS.map((x) => norm(x.name))), mine = new Set(), pairs = new Set();
  W.PSUBS.forEach((x) => {
    ok(!open.has(norm(x.name)), 'вещество головоломок есть в «Открытиях»: ' + x.name);
    ok(!mine.has(norm(x.name)), 'повтор названия: ' + x.name); mine.add(norm(x.name));
    ok(W.GLYPH[x.g] && /^#[0-9a-f]{6}$/i.test(x.c), 'знак и цвет: ' + x.id);
    ok(W.PMAKES[x.id].length === Math.min(2, W.PDEPTH[x.id]), 'рецептов у вещества головоломок: ' + x.id);
    for (const r of W.PMAKES[x.id]) { ok(W.PSUB[r.a] && W.PSUB[r.b] && W.PDEPTH[r.a] < W.PDEPTH[x.id] && W.PDEPTH[r.b] < W.PDEPTH[x.id], 'рецепт головоломок ' + r.k); ok(!pairs.has(r.k), 'пара повторяется ' + r.k); pairs.add(r.k); }
  });
  const last = QUICK ? 30 : W.PUZ_FINAL + 20;
  const targets = {};
  for (let L = 1; L <= last; L++) {
    const lvl = W.puzLevel(L);
    const d = W.puzSolve(lvl, lvl.start);
    ok(Number.isInteger(d) && d > 0, 'уровень ' + L + ' не решается');
    ok(d === lvl.min, 'уровень ' + L + ': кратчайшее ' + d + ', записано ' + lvl.min);
    ok(!W.puzWon(lvl, lvl.start), 'уровень ' + L + ' решён с самого начала');
    for (const q of lvl.rules) ok(W.PSUB[q.a] && W.PSUB[q.b] && W.PSUB[q.out], 'уровень ' + L + ': правило с неизвестным веществом');
    if (W.PUZ_FORCED[L]) ok(lvl.target === W.PUZ_FORCED[L], 'уровень ' + L + ' должен вести к ' + W.PUZ_FORCED[L]);
    ok(JSON.stringify(W.puzLevel(L)) === JSON.stringify(lvl), 'уровень ' + L + ' не повторяется одинаково');
    // проходим жадно по кратчайшему пути
    let inv = { ...lvl.start }, steps = 0;
    while (!W.puzWon(lvl, inv) && steps < 40) {
      const dd = W.puzSolve(lvl, inv);
      const q = lvl.rules.find((r) => W.puzCan(inv, r) && W.puzSolve(lvl, W.puzApply(inv, r)) === dd - 1);
      if (!q) break;
      inv = W.puzApply(inv, q); steps++;
    }
    ok(W.puzWon(lvl, inv) && steps === lvl.min, 'уровень ' + L + ' не проходится по шагам');
    if (L <= W.PUZ_FINAL) targets[lvl.target] = (targets[lvl.target] || 0) + 1;
  }
  const top = Math.max(...Object.values(targets));
  ok(top <= 4, 'одна цель повторяется слишком часто: ' + top);
  ok(W.puzStars(lvl0(), 2, 0) === 3 && W.puzStars(lvl0(), 2, 2) === 2 && W.puzStars(lvl0(), 5, 0) === 1, 'звёзды');
  function lvl0() { return { min: 2 }; }
}

// ---------- слияние ----------
part('Слияние: правила поля');
{
  for (const ch of W.MG_CHAINS) { ok(ch.tiers.length === W.MG_TOP + 1, 'в цепочке ' + (W.MG_TOP + 1) + ' ступеней'); for (const t of ch.tiers) ok(W.GLYPH[t[1]], 'нет знака ' + t[1]); }
  const N = W.MG_W * W.MG_H;
  let moves = [], tops = [];
  for (let k = 1; k <= (QUICK ? 6 : 30); k++) {
    const G = W.mgNew(k * 31337), rnd = W.seedRnd(k);
    let guard = 0;
    while (!G.over && guard++ < 3000) {
      const it = G.next[0];
      // жадный игрок: клетка, где сразу будет слияние, иначе случайная
      const cand = [];
      for (let p = 0; p < N; p++) if (it.c === 'x' ? G.cells[p] : !G.cells[p]) cand.push(p);
      ok(cand.length > 0, 'нет хода, а партия не окончена');
      if (!cand.length) break;
      let best = cand.filter((p) => { if (it.c === 'x') return false; const t = G.cells.slice(); t[p] = it.c === 'w' ? { c: 0, t: 0 } : it; return W.mgGroup(t, p).length >= 3; });
      const p = best.length ? rnd.pick(best) : rnd.pick(cand);
      const before = G.cells.filter(Boolean).length, sc = G.score;
      const ev = W.mgPlace(G, p);
      ok(ev && ev.length, 'ход не прошёл');
      ok(G.score >= sc, 'очки уменьшились');
      for (let q = 0; q < N; q++) if (G.cells[q] && typeof G.cells[q].c === 'number') ok(W.mgGroup(G.cells, q).length < 3, 'на поле осталась несобранная тройка');
      for (const e of ev) if (e.k === 'merge') ok(e.from.length >= 3 && G.cells[e.p] && e.it.t >= 1, 'слияние меньше трёх');
      ok(G.cells.filter(Boolean).length <= before + 1, 'элементов стало больше чем на один');
      ok(W.mgSanitize(JSON.parse(JSON.stringify(G))), 'sanitize отверг настоящую партию');
    }
    ok(G.over, 'партия не закончилась за 3000 ходов');
    moves.push(G.n); tops.push(G.top);
  }
  const avg = moves.reduce((a, b) => a + b, 0) / moves.length;
  console.log('  жадный игрок: в среднем ' + Math.round(avg) + ' ходов, высшая ступень ' + Math.max(...tops));
  ok(avg >= 80, 'слишком короткие партии: ' + avg);
  ok(W.mgSanitize({ cells: [1, 2], next: [] }) === null && W.mgSanitize(null) === null, 'sanitize: мусор');
  // ручная проверка: три одинаковых рядом — слияние
  const G = W.mgNew(5); G.cells.fill(null); G.cells[0] = { c: 0, t: 0 }; G.cells[1] = { c: 0, t: 0 }; G.next[0] = { c: 0, t: 0 };
  const ev = W.mgPlace(G, 2);
  ok(ev.some((e) => e.k === 'merge') && G.cells[2] && G.cells[2].t === 1 && !G.cells[0] && !G.cells[1], 'три в ряд сливаются на месте последнего');
  const H = W.mgNew(6); H.cells.fill(null); H.cells[0] = { c: 1, t: 2 }; H.next[0] = { c: 'x' };
  W.mgPlace(H, 0); ok(!H.cells[0], 'тигель сжигает элемент');
  const Q = W.mgNew(7); Q.cells.fill(null); Q.cells[0] = { c: 2, t: W.MG_TOP }; Q.cells[1] = { c: 2, t: W.MG_TOP }; Q.next[0] = { c: 2, t: W.MG_TOP };
  const qe = W.mgPlace(Q, 2); ok(qe.some((e) => e.k === 'quint') && Q.cells.every((x) => !x) && Q.quint === 1, 'три высших — Квинтэссенция');
}

console.log(fails ? `Не прошло: ${fails} из ${checks}` : `Всё прошло (${checks} проверок)`);
process.exit(fails ? 1 : 0);
