// ===================== «Слияние»: движок =====================
// Поле 6×7. Каждый ход — новый элемент из котла: вы ставите его на свободную клетку.
// Три и больше одинаковых, касающихся сторонами, сливаются в элемент уровнем выше (на клетке, куда поставили), цепочкой дальше.
// Четыре стихии — четыре цепочки по 7 ступеней. Три высших сливаются в Квинтэссенцию: клетки освобождаются, большие очки.
// Особые: Ртуть (становится тем, что даст слияние), Тигель (сжигает любой элемент). Поле заполнено — партия окончена.
const MG_W = 6, MG_H = 7, MG_TOP = 6;
// Стихии входят в игру постепенно: сначала две, с хода MG_CH3 — третья, с MG_CH4 — четвёртая (порядок — по зерну партии)
const MG_CH3 = 50, MG_CH4 = 150;
const MG_CHAINS = [
  { name: 'Огонь', c: '#ff8a3a', tiers: [['Искра', 'spark'], ['Уголёк', 'coal'], ['Свеча', 'candle'], ['Пламя', 'heat'], ['Костёр', 'campfire'], ['Вулкан', 'volcano'], ['Солнце', 'sun']] },
  { name: 'Вода', c: '#4aa3ff', tiers: [['Капля', 'drop'], ['Лужа', 'lake'], ['Ручей', 'stream'], ['Река', 'wave'], ['Облако', 'cloud'], ['Гроза', 'storm'], ['Океан', 'ocean']] },
  { name: 'Земля', c: '#d0a060', tiers: [['Песок', 'sand'], ['Камешек', 'pebble'], ['Камень', 'rock'], ['Руда', 'ore'], ['Кристалл', 'crystal'], ['Гора', 'mountain'], ['Самоцвет', 'gem']] },
  { name: 'Воздух', c: '#a8e0f0', tiers: [['Дуновение', 'mist'], ['Ветер', 'swirl'], ['Вихрь', 'tornado'], ['Молния', 'bolt'], ['Небо', 'sky'], ['Луна', 'moon'], ['Звезда', 'star']] },
];
const MG_VAL = [1, 4, 15, 50, 160, 500, 1500, 5000]; // очки за элемент ступени (за слияние в неё)
const MG_QUINT = 20000;
// Особые элементы: w — Ртуть, x — Тигель
const mgName = (it) => (it.c === 'w' ? 'Ртуть' : it.c === 'x' ? 'Тигель' : MG_CHAINS[it.c].tiers[it.t][0]);

function mgNew(seed) {
  const G = { seed: seed || RND.int(1, 2 ** 30), n: 0, cells: Array(MG_W * MG_H).fill(null), score: 0, next: [], over: 0, quint: 0, top: 0, merges: 0 };
  // на старте несколько песчинок и искр, чтобы было с чем работать
  const r = seedRnd(G.seed);
  for (let i = 0; i < 5; i++) {
    let p;
    do p = r.int(0, MG_W * MG_H - 1); while (G.cells[p]);
    G.cells[p] = { c: mgOrder(G)[r.int(0, 1)], t: 0 };
  }
  // стартовые не должны сразу складываться в тройку
  for (let p = 0; p < G.cells.length; p++) if (G.cells[p] && mgGroup(G.cells, p).length >= 3) G.cells[p] = null;
  G.next = [mgRoll(G), mgRoll(G)];
  return G;
}
function mgOrder(G) { return seedRnd(G.seed * 17 + 5).shuffle([0, 1, 2, 3]); }
// Сколько стихий в игре на ходу n
const mgChN = (n) => (n < MG_CH3 ? 2 : n < MG_CH4 ? 3 : 4);
function mgRoll(G) {
  const n = G.n + G.next.length;
  const r = seedRnd(G.seed * 31 + n * 7919 + 3);
  const x = r();
  if (x < 0.035) return { c: 'w', t: 0 };
  if (x < 0.065) return { c: 'x', t: 0 };
  // со временем из котла чаще выходят элементы повыше: иначе до вершин цепочек не дойти
  const p1 = 0.16 + Math.min(0.22, n / 900), p2 = 0.012 + Math.min(0.06, n / 4000);
  const y = (x - 0.065) / 0.935;
  const t = y < p2 ? 2 : y < p2 + p1 ? 1 : 0;
  return { c: mgOrder(G)[r.int(0, mgChN(n) - 1)], t };
}
const mgSame = (a, b) => a && b && a.c === b.c && a.t === b.t && a.c !== 'w' && a.c !== 'x';
function mgNb(p) {
  const x = p % MG_W, y = Math.floor(p / MG_W), out = [];
  if (x > 0) out.push(p - 1);
  if (x < MG_W - 1) out.push(p + 1);
  if (y > 0) out.push(p - MG_W);
  if (y < MG_H - 1) out.push(p + MG_W);
  return out;
}
// Связная группа одинаковых, начиная с p
function mgGroup(cells, p) {
  const it = cells[p];
  if (!it) return [];
  const seen = new Set([p]), stack = [p];
  while (stack.length) {
    const q = stack.pop();
    for (const n of mgNb(q)) if (!seen.has(n) && mgSame(cells[n], it)) { seen.add(n); stack.push(n); }
  }
  return [...seen];
}
// Что станет Ртутью на клетке p: элемент, который даст слияние самой высокой ступени; иначе — песчинка рядом стоящей стихии
function mgWild(cells, p) {
  let best = null;
  const tried = new Set();
  for (const n of mgNb(p)) {
    const it = cells[n];
    if (!it || it.c === 'w' || it.c === 'x') continue;
    const key = it.c + ':' + it.t;
    if (tried.has(key)) continue;
    tried.add(key);
    const test = cells.slice();
    test[p] = { c: it.c, t: it.t };
    const size = mgGroup(test, p).length;
    if (size >= 3 && (!best || it.t > best.t || (it.t === best.t && size > best.size))) best = { c: it.c, t: it.t, size };
  }
  if (best) return { c: best.c, t: best.t };
  const nb = mgNb(p).map((n) => cells[n]).filter((it) => it && typeof it.c === 'number');
  return { c: nb.length ? nb[0].c : 0, t: 0 };
}
// Поставить текущий элемент на клетку p. Возвращает список событий для показа или null, если нельзя.
function mgPlace(G, p) {
  if (G.over) return null;
  const it = G.next[0];
  const ev = [];
  if (it.c === 'x') {
    if (!G.cells[p]) return null;
    ev.push({ k: 'burn', p, it: G.cells[p] });
    G.cells[p] = null;
  } else {
    if (G.cells[p]) return null;
    let cur = it.c === 'w' ? mgWild(G.cells, p) : { c: it.c, t: it.t };
    if (it.c === 'w') ev.push({ k: 'wild', p, it: cur });
    G.cells[p] = cur;
    ev.push({ k: 'put', p, it: cur });
    for (;;) {
      const grp = mgGroup(G.cells, p);
      if (grp.length < 3) break;
      const t = cur.t;
      for (const q of grp) G.cells[q] = null;
      G.merges++;
      if (t >= MG_TOP) {
        const pts = MG_QUINT * (grp.length - 2);
        G.score += pts; G.quint++;
        ev.push({ k: 'quint', p, from: grp, c: cur.c, pts });
        break;
      }
      cur = { c: cur.c, t: t + 1 };
      G.cells[p] = cur;
      const pts = MG_VAL[t + 1] * (grp.length - 2);
      G.score += pts;
      G.top = Math.max(G.top, t + 1);
      ev.push({ k: 'merge', p, from: grp, it: cur, pts });
    }
  }
  G.n++;
  G.next.shift();
  G.next.push(mgRoll(G));
  if (G.cells.every(Boolean) && G.next[0].c !== 'x') { G.over = 1; ev.push({ k: 'over' }); }
  return ev;
}
function mgSanitize(g) {
  if (!g || !Array.isArray(g.cells) || g.cells.length !== MG_W * MG_H || !Array.isArray(g.next)) return null;
  const ok = (it) => it === null || (it && (it.c === 'w' || it.c === 'x' || (Number.isInteger(it.c) && it.c >= 0 && it.c < 4 && Number.isInteger(it.t) && it.t >= 0 && it.t <= MG_TOP)));
  if (!g.cells.every(ok) || !g.next.every((x) => x && ok(x)) || g.next.length !== 2) return null;
  return g;
}
