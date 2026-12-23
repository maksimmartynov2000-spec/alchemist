'use strict';
// Проверка похода «Слияния»: правила, этапы, усиления — и партии бота в четырёх процессах. Запускается из engine.js; отдельно — node tests/quest.js [quick]
const { load } = require('./load');
const questBot = require('./questbot.js');
const QUICK = process.argv.includes('quick'), BOT = process.argv.includes('--bot');
const W = load(['GLYPH', 'seedRnd', 'MG_W', 'MG_H', 'mgNb', 'mqNew', 'mqPlace', 'mqTool', 'mqPick', 'mqOffer', 'mqGift', 'mqAsks', 'mqTell', 'MQ_TELL', 'mqSettle', 'mqSanitize', 'mqGroup', 'mqHas', 'mqIs', 'mqFeeds', 'mqCools', 'MQ_FURN', 'MQ_UPS', 'MQ_UP']);
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; if (fails < 40) console.log('  ✗ ' + m); } };
const part = (t) => console.log('— ' + t);

if (BOT) { // дочерний процесс: несколько походов бота с проверкой поля после каждого хода
  const [from, n] = process.argv.slice(-2).map(Number); let all = 0, win = 0;
  for (let i = from; i < from + n; i++) {
    const s = questBot(W, W.mqNew([1, 1, 2, 3, 4, 5][i % 6], i * 7717 + 3), { seed: i, check: (G) => { const left = G.cells.filter((x) => W.mqIs(x)); ok(left.length + G.cells.filter((x) => !W.mqIs(x)).length === 42, 'поле цело'); for (let p = 0; p < 42; p++) if (W.mqIs(G.cells[p]) && !G.done) ok(W.mqGroup(G.cells, p).length < 3, 'осталась несобранная тройка'); ok(W.mqSanitize(JSON.parse(JSON.stringify(G))), 'sanitize в середине похода'); } });
    ok(s.over === 'win' || s.over === 'lose', 'поход чем-то кончился'); all += s.st; if (s.over === 'win') win++;
  }
  process.send({ all, win, n, fails, checks }); process.exit(0);
} else {
part('Поход: круг стихий, сажа, печь, усиления');
{
  const N = 42, Q = (o) => { const G = W.mqNew(1, 12345); G.cells = Array(N).fill(null); G.kind = 'melt'; G.els = [0, 1, 2, 3]; G.goals = [{ k: 'make', c: 0, t: 6, n: 9, have: 0 }]; G.left = 20; G.ups = []; G.ch = {}; Object.assign(G, o || {}); return G; };
  const put = (G, m) => { for (const p in m) G.cells[p] = { c: m[p][0], t: m[p][1] }; return G; }, at = (G, p) => (G.cells[p] ? G.cells[p].c + ':' + G.cells[p].t : '-');
  const move = (G, p, it) => { G.next[0] = { c: it[0], t: it[1] }; return W.mqPlace(G, p); };
  ok([0, 1, 2, 3].every((c) => W.mqFeeds(W.mqFeeds(W.mqFeeds(W.mqFeeds(c)))) === c && W.mqCools(W.mqCools(c)) === c && W.mqFeeds(c) !== W.mqCools(c)), 'круг замкнут');
  ok(W.mqFeeds(3) === 0 && W.mqFeeds(0) === 2 && W.mqFeeds(2) === 1 && W.mqFeeds(1) === 3 && W.mqCools(0) === 1 && W.mqCools(2) === 3, 'Воздух → Огонь → Земля → Вода → Воздух; напротив Огонь и Вода, Земля и Воздух');
  // слияние Огня в клетке 8: Земля сверху (2) растёт, Вода справа (9) слабеет, Капля снизу (14) пропадает
  let G = put(Q(), { 6: [0, 0], 7: [0, 0], 2: [2, 1], 9: [1, 2], 14: [1, 0] });
  move(G, 8, [0, 0]); ok(at(G, 8) === '0:1' && at(G, 2) === '2:2' && at(G, 9) === '1:1' && at(G, 14) === '-', 'кормит и гасит: ' + [8, 2, 9, 14].map((p) => at(G, p)));
  G = put(Q({ ups: ['calm'] }), { 6: [0, 0], 7: [0, 0], 9: [1, 2] }); move(G, 8, [0, 0]); ok(at(G, 9) === '1:2', 'Перемирие: не гасит');
  G = put(Q({ ups: ['echo'] }), { 6: [0, 0], 7: [0, 0], 1: [2, 0], 3: [2, 0], 15: [1, 1] }); move(G, 8, [0, 0]); ok(at(G, 1) === '2:1' && at(G, 3) === '2:1' && at(G, 15) === '1:1', 'Долгое эхо: кормит и наискосок, а гасит только рядом');
  // цепочка: накормленный сосед сливается сам
  G = put(Q(), { 6: [0, 0], 7: [0, 0], 9: [2, 0], 10: [2, 1], 11: [2, 1] }); let ev = move(G, 8, [0, 0]);
  ok(at(G, 9) === '2:2' && ev.filter((e) => e.k === 'merge').length === 2, 'накормленный сосед слился: ' + at(G, 9));
  // сажа, завал, цель «сажа», Метла, Кирка, Печать Огня
  const dirt = () => { const g = put(Q({ goals: [{ k: 'soot', n: 9, have: 0 }] }), { 6: [0, 0], 7: [0, 0] }); [0, 1, 14, 15, 11, 38].forEach((p) => { g.cells[p] = { c: 's' }; }); g.cells[13] = { c: 'b' }; return g; };
  G = dirt(); move(G, 8, [0, 0]); ok(!G.cells[0] && !G.cells[1] && !G.cells[14] && G.cells[15] && G.cells[11] && G.cells[13] && G.goals[0].have === 3, 'сажа исчезла рядом, завал стоит');
  G = dirt(); G.ups = ['broom', 'pick']; move(G, 8, [0, 0]); ok(!G.cells[15] && !G.cells[13] && G.cells[11], 'Метла — наискосок, Кирка — завал');
  G = dirt(); G.ups = ['sealF']; move(G, 8, [0, 0]); ok(!G.cells[11] && !G.cells[38] && G.cells[15], 'Печать Огня — ряд и столбец');
  ok(W.mqPlace(Object.assign(dirt(), { next: Array(5).fill({ c: 0, t: 0 }) }), 13) === null && W.mqPlace(Object.assign(dirt(), { next: Array(5).fill({ c: 'x', t: 0 }) }), 13) === null, 'на завал не поставить, Тигель его не берёт');
  G = dirt(); move(G, 0, ['x', 0]); ok(!G.cells[0] && G.goals[0].have === 1, 'Тигель сжигает сажу');
  // печь: глотает нужное рядом, забирает сажу, просит следующее; чужое и слабое не берёт
  G = Q({ kind: 'furn', goals: [{ k: 'feed', n: 2, have: 0, want: [{ c: 0, t: 1 }, { c: 1, t: 0 }] }] }); W.MQ_FURN.forEach((p) => { G.cells[p] = { c: 'f' }; }); G.cells[41] = { c: 's' }; put(G, { 13: [0, 0] });
  move(G, 19, [0, 0]); ok(at(G, 19) === '0:0' && G.goals[0].have === 0, 'слабое печь не берёт');
  ev = move(G, 14, [0, 0]); ok(!G.cells[14] && !G.cells[19] && !G.cells[41] && G.goals[0].have === 1 && ev.some((e) => e.k === 'eat'), 'печь проглотила и забрала сажу'); move(G, 14, [1, 0]); ok(G.goals[0].have === 2 && G.done, 'печь накормлена');
  // остальные усиления
  G = put(Q({ ups: ['twin'] }), { 7: [0, 2] }); move(G, 8, [0, 2]); ok(at(G, 8) === '0:3', 'Клей: с третьей ступени хватает двух'); G = put(Q({ ups: ['twin'] }), { 7: [0, 1] }); move(G, 8, [0, 1]); ok(at(G, 8) === '0:1', 'Клей: ниже — нужно три');
  G = put(Q({ ups: ['four'] }), { 6: [0, 0], 7: [0, 0], 9: [0, 0] }); move(G, 8, [0, 0]); ok(at(G, 8) === '0:2', 'Щедрый котёл: четыре — две ступени');
  G = put(Q({ ups: ['sealE'] }), { 6: [2, 0], 7: [2, 0], 2: [0, 0], 9: [3, 1], 14: [1, 0] }); move(G, 8, [2, 0]); ok(at(G, 2) === '0:1' && at(G, 9) === '3:2' && at(G, 14) === '1:1', 'Печать Земли: кормит всех');
  G = put(Q({ ups: ['sealW'] }), { 6: [1, 0], 7: [1, 0], 30: [1, 0], 31: [1, 0] }); move(G, 8, [1, 0]); ok(G.left === 19, 'Печать Воды: первое — нет'); move(G, 32, [1, 0]); ok(G.left === 19, 'Печать Воды: второе возвращает ход');
  G = put(Q({ ups: ['sealA'] }), { 6: [3, 0], 7: [3, 0] }); move(G, 8, [3, 0]); ok(W.mqIs(G.next[4]) ? G.next[4].t >= 1 || G.lift : G.lift === 1, 'Печать Воздуха: следующий — выше');
  G = put(Q({ ups: ['chain'] }), { 6: [0, 0], 7: [0, 0], 2: [0, 1], 9: [0, 1] }); move(G, 8, [0, 0]); ok(at(G, 8) === '0:2' && G.left === 20, 'Цепная реакция: ход не потрачен');
  G = Q({ ups: ['breath'], left: 1 }); move(G, 8, [0, 0]); ok(G.left === 10 && !G.over, 'Второе дыхание'); G.left = 1; move(G, 20, [0, 0]); ok(G.over === 'lose', 'и только один раз');
  // инструменты: хода не тратят, заряды кончаются
  G = put(Q({ ups: ['shelf', 'tongs', 'ladle', 'drain', 'bellows', 'swap'], ch: { tongs: 1, ladle: 1, drain: 1, bellows: 1 } }), { 0: [0, 0], 1: [0, 0], 30: [0, 0], 41: [1, 2] });
  const n0 = JSON.stringify(G.next); W.mqTool(G, 'swap'); ok(JSON.stringify([G.next[1], G.next[0], ...G.next.slice(2)]) === n0, 'Два ковша'); const first = G.next[0], second = G.next[1]; W.mqTool(G, 'shelf'); ok(G.hold === first && G.next[0] === second && G.next.length === 5, 'Полка: отложили'); W.mqTool(G, 'shelf'); ok(G.hold === second && G.next[0] === first, 'Полка: взяли');
  ok(W.mqTool(G, 'ladle', 30, 2) && at(G, 2) === '0:1' && W.mqTool(G, 'ladle', 2, 5) === null, 'Черпак переставил — слились, заряд кончился'); ok(W.mqTool(G, 'bellows', 41) && at(G, 41) === '1:3' && W.mqTool(G, 'tongs', 41) && !G.cells[41] && W.mqTool(G, 'tongs', 2) === null, 'Меха и Щипцы'); W.mqTool(G, 'drain'); ok(G.left === 20 && G.next.length === 5 && !G.ch.drain, 'инструменты не тратят хода');
  ok(W.mqTool(Q(), 'tongs', 0) === null, 'чужого инструмента нет');
  // поле заполнено
  G = Q(); for (let p = 0; p < N - 1; p++) G.cells[p] = { c: [0, 2, 1, 3][(p + Math.floor(p / 6) * 2) % 4], t: p % 2 + 3 }; G.next = Array(5).fill({ c: 0, t: 0 }); W.mqPlace(G, 41); ok(G.over === 'lose' && G.left > 0, 'некуда ставить — поход окончен');
}
part('Поход: этапы и выбор усилений');
{
  const kinds = new Set();
  for (const u of W.MQ_UPS) ok(W.GLYPH[u.g] && u.d && u.name && (!u.tool || u.ch !== undefined), 'усиление ' + u.id);
  ok(W.MQ_UPS.length === 25 && new Set(W.MQ_UPS.map((u) => u.name)).size === 25, 'усилений 25');
  for (let k = 0; k < 200; k++) {
    const G = W.mqNew(1 + k % 5, k * 991 + 1); const ks = [];
    while (true) {
      kinds.add(G.kind); ks.push(G.kind);
      ok(G.left >= 20 && G.goals.every((g) => g.have === 0 && g.n > 0) && G.next.length === 5, 'этап ' + G.kind + ': цель и ходы');
      ok(G.cells.filter((x) => !x).length >= 21, 'этап ' + G.kind + ': есть место');
      for (const g of G.goals) if (g.k === 'soot') ok(G.cells.filter((x) => x && x.c === 's').length === g.n, 'сажи столько, сколько в цели'); else if (g.k === 'make') ok(G.els.includes(g.c), 'нужная стихия выходит из котла'); else if (g.k === 'ring') ok(G.els.some((c) => G.els.includes(W.mqFeeds(c))), 'есть кого кормить'); else if (g.k === 'feed') ok(g.want.every((w) => G.els.includes(w.c)) && new Set(g.want.map((w) => w.c)).size === g.n, 'печь просит разное');
      // каждая свободная клетка у сажи доступна: сажа не заперта завалами
      ok(W.mqSanitize(JSON.parse(JSON.stringify(G))), 'sanitize принимает этап ' + G.kind);
      G.goals.forEach((g) => { g.have = g.n; }); const ev = []; W.mqSettle(G, ev);
      if (G.over) { ok(G.over === 'win' && G.st === 6, 'после седьмого — победа'); break; }
      ok(G.pick.length === 3 && new Set(G.pick).size === 3 && G.pick.some((id) => !W.MQ_UP[id].tool), 'три разных усиления, не все — инструменты: ' + G.pick); ok(G.bonus <= 5 || W.mqHas(G, 'stock'), 'перейдёт не больше пяти ходов');
      ok(!W.mqPick(G, 'нет') && W.mqPick(G, G.pick[k % 3]), 'выбор'); for (const u of W.MQ_UPS) ok(W.mqHas(G, u.id) <= (u.max || 1), 'лишнее усиление ' + u.id);
    }
    ok(ks.length === 7 && ks[0] === 'melt' && ks[1] === 'ring' && ks[6] === 'furn' && new Set(ks).size === 7, 'семь разных этапов');
  }
  ok(kinds.size === 8, 'встречаются все виды этапов');
  ok(W.mqSanitize(null) === null && W.mqSanitize({ v: 1, seed: 1 }) === null && W.mqSanitize({ ...W.mqNew(1, 5), ups: ['нет'] }) === null, 'мусор не принимается');
  // усиление в дорогу — подарок дома: до первого хода и только из предложенных
  // просьбы печи: загадка у каждой цели, ответ прямо — за два хода и один раз
  for (let k = 1; k < 60; k++) for (const st of [0, 1, 3, 6]) {
    const G = W.mqNew(1 + k % 5, k * 101); while (G.st < st) { G.goals.forEach((g) => { g.have = g.n; }); W.mqSettle(G, []); W.mqPick(G, G.pick[0]); }
    const A = W.mqAsks(G), n = G.goals.reduce((s, g) => s + (g.k === 'feed' ? g.want.length : 1), 0);
    ok(A.length === n && A.every((a) => a.t && a.t.length > 10), 'печь просит словами: ' + G.kind); if (JSON.stringify(W.mqAsks(G)) !== JSON.stringify(A)) ok(false, 'просьба не меняется сама');
    const a = A.find((x) => !x.known); if (!a) { ok(A.every((x) => x.c === undefined), 'без загадки — только круг и сажа'); continue; }
    const was = G.left; ok(W.mqTell(G, a.q, a.i) && G.left === was - W.MQ_TELL && W.mqAsks(G).find((x) => x.q === a.q && x.i === a.i).known && !W.mqTell(G, a.q, a.i) && G.left === was - W.MQ_TELL, 'спросили прямо: минус два хода, второй раз — бесплатно ничего');
    const b = W.mqAsks(G).find((x) => !x.known); if (b) { G.left = W.MQ_TELL; ok(!W.mqTell(G, b.q, b.i) && G.left === W.MQ_TELL, 'на последних ходах спросить нельзя'); }
  }
  for (let k = 1; k < 40; k++) { const G = W.mqNew(1 + k % 5, k * 37), off = W.mqOffer(G, 1); ok(off.length === 3 && !W.mqGift(G, 'нет') && W.mqGift(G, off[k % 3]) && G.ups.length === 1 && G.st === 0 && G.n === 0 && G.goals.every((g) => g.have === 0) && W.mqSanitize(JSON.parse(JSON.stringify(G))), 'усиление в дорогу'); const u = W.MQ_UP[off[k % 3]]; ok(!u.ch || G.ch[u.id] === u.ch, 'заряды с первого этапа'); }
  // одинаковое зерно — одинаковый поход
  ok(JSON.stringify(W.mqNew(2, 77)) === JSON.stringify(W.mqNew(2, 77)), 'поход повторяется по зерну');
}
part('Поход: партии бота');
{
  const P = 4, n = QUICK ? 1 : 3, tot = { all: 0, win: 0, n: 0 }; let left = P;
  for (let i = 0; i < P; i++) require('child_process').fork(__filename, ['--bot', String(i * n), String(n)]).on('message', (m) => {
    tot.all += m.all; tot.win += m.win; tot.n += m.n; fails += m.fails; checks += m.checks;
    if (--left) return;
    console.log('  бот: в среднем пройдено этапов ' + (tot.all / tot.n).toFixed(1) + ' из 7, побед ' + tot.win + ' из ' + tot.n);
    if (!QUICK) ok(tot.all / tot.n >= 2.5, 'поход слишком труден');
    console.log('  поход: проверок ' + checks + ', не прошло ' + fails); process.exit(fails ? 1 : 0);
  }).on('exit', (code) => { if (code) { console.log('  ✗ бот упал'); process.exit(1); } });
}
}
