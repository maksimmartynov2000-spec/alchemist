// Проверка движков всех четырёх режимов (без браузера). Запуск: node tests/engine.js   (быстрее: node tests/engine.js quick)
// Должно закончиться строкой «Всё прошло».
const { load } = require('./load');
const W = load(['SUBS', 'SUB', 'RECIPES', 'PAIR', 'BASE', 'FINAL_ID', 'DEPTH', 'USES', 'GLYPH', 'CATS', 'pairKey', 'seedRnd',
  'discNew', 'discMix', 'discSanitize', 'discHint', 'discOpen', 'discOpenAny', 'discHas',
  'ING', 'INGS', 'UPGRADES', 'EVENTS', 'CUSTOMERS', 'shopNew', 'shopSanitize', 'shopMorning', 'shopOpen', 'shopCur', 'shopBuy', 'shopBrew', 'shopSkip',
  'shopNextDay', 'shopCheapest', 'shopUpgrade', 'shopSlots', 'shopRent', 'brewVec', 'orderOk', 'potionName', 'reqText',
  'PUZ_FINAL', 'PUZ_FORCED', 'puzLevel', 'puzSolve', 'puzCan', 'puzApply', 'puzWon', 'puzStars', 'puzItems',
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
part('Лавка: заказы, варка, экономика');
{
  for (const x of W.INGS) {
    ok(W.GLYPH[x.g], 'нет знака у ингредиента ' + x.id);
    ok(x.price > 0 && Number.isInteger(x.price), 'цена ' + x.id);
  }
  const up = ['slot3', 'sign1', 'herb', 'book', 'still', 'cozy', 'slot4', 'sign2', 'smug'];
  const runs = QUICK ? 4 : 16;
  let royalDays = [], closedRuns = 0, unsat = 0, orders = 0, badBrew = 0;
  for (let k = 1; k <= runs; k++) {
    const S = W.shopNew(k * 977); W.shopMorning(S);
    for (let day = 0; day < 60 && !S.closed; day++) {
      for (const u of up) { const U = W.UPGRADES.find((x) => x.id === u); if (!S.up[u] && S.gold - U.cost >= 40) W.shopUpgrade(S, u); }
      W.shopOpen(S);
      while (S.phase === 'day') {
        const o = W.shopCur(S); orders++;
        const any = W.shopCheapest(S, o, true, true);
        if (!any) { unsat++; if (unsat < 4) console.log('    нет состава:', JSON.stringify(o.req), o.royal ? 'royal' : '', 'день', S.day, 'ev', S.ev, 'up', Object.keys(S.up).join()); }
        const b = W.shopCheapest(S, o, true);
        if (b && (b.c < o.pay * 0.8 || o.royal) && S.gold >= b.c) {
          for (const id of b.ids) if ((S.inv[id] || 0) < b.ids.filter((x) => x === id).length) W.shopBuy(S, id, 1);
          S.slots = b.ids.slice();
          ok(W.orderOk(o, W.brewVec(S.slots, !!S.up.still)), 'подобранный состав не подходит под заказ');
          const r = W.shopBrew(S);
          if (!r.ok) badBrew++;
          if (r.royal && r.ok && !royalDays[k]) royalDays[k] = S.day;
        } else W.shopSkip(S);
        ok(Number.isInteger(S.gold) && S.rep >= 0 && S.rep <= 100, 'золото целое, репутация 0…100');
      }
      if (S.closed) { closedRuns++; break; }
      W.shopNextDay(S);
    }
    const S2 = W.shopSanitize(JSON.parse(JSON.stringify(S)));
    ok(S2.gold === S.gold && S2.day === S.day && JSON.stringify(S2.inv) === JSON.stringify(S.inv), 'sanitize сохраняет партию лавки');
  }
  ok(unsat === 0, 'заказов, которые нельзя выполнить ничем с рынка: ' + unsat + ' из ' + orders);
  ok(badBrew === 0, 'сварено правильно, а посетитель недоволен: ' + badBrew);
  ok(closedRuns === 0, 'бот разорился: ' + closedRuns);
  const rd = royalDays.filter(Boolean);
  ok(rd.length >= runs * 0.75, 'королевский заказ выполнен в ' + rd.length + ' из ' + runs + ' партий за 60 дней');
  ok(rd.every((d) => d >= 12), 'королевский заказ слишком рано: ' + rd.join(','));
  console.log('  королевский заказ — дни: ' + rd.join(', '));
  // мусорное сохранение
  const z = W.shopSanitize({ gold: 'x', inv: { nope: 5 }, phase: 'nonsense', day: -4 });
  ok(z.phase === 'morning' && !z.inv.nope && z.day >= 1, 'sanitize лавки: мусор');
  ok(W.shopRent(1) === 10 && W.shopRent(200) === 90, 'аренда растёт и упирается в 90');
}

// ---------- головоломки ----------
part('Головоломки: каждый уровень решается');
{
  const last = QUICK ? 30 : W.PUZ_FINAL + 20;
  const targets = {};
  for (let L = 1; L <= last; L++) {
    const lvl = W.puzLevel(L);
    const d = W.puzSolve(lvl, lvl.start);
    ok(Number.isInteger(d) && d > 0, 'уровень ' + L + ' не решается');
    ok(d === lvl.min, 'уровень ' + L + ': кратчайшее ' + d + ', записано ' + lvl.min);
    ok(!W.puzWon(lvl, lvl.start), 'уровень ' + L + ' решён с самого начала');
    for (const q of lvl.rules) ok(W.SUB[q.a] && W.SUB[q.b] && W.SUB[q.out], 'уровень ' + L + ': правило с неизвестным веществом');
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
