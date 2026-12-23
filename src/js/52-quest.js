// ===================== «Слияние»: поход к печи (движок) =====================
// Семь этапов на том же поле 6×7. У каждого — цель и запас ходов; после этапа — одно из трёх усилений до конца похода.
// В походе стихии влияют на соседей места слияния: следующую по кругу кормят (+1 ступень), ту, что напротив, гасят (−1, слабейшая пропадает).
// Круг: Воздух раздувает Огонь, от Огня остаётся зола — Земля, из Земли бьют ключи — Вода, Вода паром уходит в Воздух.
// Чего просит печь, она говорит загадкой (mqAsks, тексты OVEN в 37-riddles.js); goal.told — ответ назвали прямо за MQ_TELL хода.
// Клетка: null | { c: 0…3, t } | { c: 's' } сажа (исчезает от слияния рядом) | { c: 'b' } завал (остаётся) | { c: 'f' } печь (последний этап)
const MQ_RING = [3, 0, 2, 1]; // номера в MG_CHAINS: Воздух, Огонь, Земля, Вода
const mqFeeds = (c) => MQ_RING[(MQ_RING.indexOf(c) + 1) % 4];
const mqCools = (c) => MQ_RING[(MQ_RING.indexOf(c) + 2) % 4];
const MQ_N = 7, MQ_FURN = [20, 21, 26, 27]; // печь — четыре клетки посередине
const MQ_HEATS = [
  { name: 'Тёплая', d: 'Обычный поход.' },
  { name: 'Жаркая', d: 'На каждом этапе на три хода меньше.' },
  { name: 'Раскалённая', d: 'И завалов больше.' },
  { name: 'Белая', d: 'И на каждом этапе оседает сажа.' },
  { name: 'Чёрная', d: 'И печь просит четыре раза, а не три.' },
];
// Усиления: tool — кнопка с зарядами на этап (ch, 0 — сколько угодно), остальные действуют сами. s — короткое имя под кнопкой, max — сколько раз можно взять
const MQ_UPS = [
  { id: 'shelf', name: 'Полка', g: 'shelf', c: '#c98a54', tool: 1, ch: 0, d: 'Отложите элемент на полку и возьмите, когда понадобится.' },
  { id: 'tongs', name: 'Щипцы', g: 'tongs', c: '#d7dde6', tool: 1, ch: 2, max: 2, cell: 1, d: 'Два раза за этап уберите с поля любой элемент или сажу. Ход не тратится.' },
  { id: 'ladle', name: 'Черпак', g: 'ladle', c: '#e8b85a', tool: 1, ch: 3, max: 2, cell: 2, d: 'Три раза за этап переставьте элемент на свободную клетку. Ход не тратится.' },
  { id: 'drain', name: 'Слив', g: 'drop', c: '#4aa3ff', tool: 1, ch: 4, max: 2, d: 'Четыре раза за этап вылейте «Сейчас», не тратя хода.' },
  { id: 'bellows', name: 'Меха', g: 'swirl', c: '#a8e0f0', tool: 1, ch: 1, max: 2, cell: 1, d: 'Раз за этап поднимите любой элемент на ступень. Ход не тратится.' },
  { id: 'swap', name: 'Два ковша', s: 'Ковши', g: 'crucible', c: '#ff8a3a', tool: 1, ch: 0, d: 'Меняйте местами «Сейчас» и «Потом» сколько угодно.' },
  { id: 'tube', name: 'Подзорная труба', g: 'spyglass', c: '#9fd8ff', d: 'Видно не один, а четыре следующих элемента.' },
  { id: 'hour', name: 'Песочные часы', g: 'hourglass', c: '#ffd78a', max: 2, d: 'На каждом этапе на четыре хода больше.' },
  { id: 'merc', name: 'Ртутная жила', g: 'sym_merc', c: '#d7dde6', d: 'Каждый восьмой элемент из котла — Ртуть.' },
  { id: 'twin', name: 'Клей мастера', g: 'glue', c: '#ffb04a', d: 'Элементам третьей ступени и выше хватает двух одинаковых.' },
  { id: 'four', name: 'Щедрый котёл', g: 'cauldron', c: '#7fe0b0', d: 'Слияние четырёх и больше поднимает сразу на две ступени.' },
  { id: 'calm', name: 'Перемирие', g: 'moon', c: '#c8b8ff', d: 'Стихии больше не гасят друг друга.' },
  { id: 'echo', name: 'Долгое эхо', g: 'bell', c: '#ffd78a', d: 'Слияние кормит соседей и наискосок.' },
  { id: 'warm', name: 'Тёплый котёл', g: 'heat', c: '#ff8a3a', max: 2, d: 'Из котла чаще выходят вторые и третьи ступени.' },
  { id: 'broom', name: 'Метла', g: 'broom', c: '#d0a060', d: 'Слияние счищает сажу и наискосок, а на новом этапе её меньше.' },
  { id: 'pick', name: 'Кирка', g: 'pick', c: '#c8c0b0', d: 'Слияние рядом с завалом разбивает его.' },
  { id: 'scent', name: 'Чутьё', g: 'eye', c: '#7fe0b0', d: 'Нужные стихии выходят из котла чаще.' },
  { id: 'breath', name: 'Второе дыхание', g: 'heart', c: '#ff7d6c', d: 'Один раз за поход: кончились ходы — будет ещё десять.' },
  { id: 'chain', name: 'Цепная реакция', g: 'chain', c: '#ffb04a', d: 'Два слияния и больше за один ход — и ход не потрачен.' },
  { id: 'stock', name: 'Кладовая', g: 'chest', c: '#c98a54', d: 'Оставшиеся ходы целиком переходят на следующий этап.' },
  { id: 'yeast', name: 'Закваска', g: 'star', c: '#ffe08a', d: 'Этап начинается с третьей ступени нужной стихии на поле.' },
  { id: 'sealF', name: 'Печать Огня', g: 'tri_up', c: '#ff8a3a', d: 'Слияние Огня сжигает сажу по всему ряду и столбцу.' },
  { id: 'sealW', name: 'Печать Воды', g: 'tri_dn', c: '#4aa3ff', d: 'Каждое второе слияние Воды возвращает ход.' },
  { id: 'sealE', name: 'Печать Земли', g: 'tri_dn_l', c: '#d0a060', d: 'Слияние Земли кормит всех соседей, какой бы стихии они ни были.' },
  { id: 'sealA', name: 'Печать Воздуха', g: 'tri_up_l', c: '#a8e0f0', d: 'После слияния Воздуха следующий элемент из котла — на ступень выше.' },
];
const MQ_UP = {}; for (const u of MQ_UPS) MQ_UP[u.id] = u;
const mqHas = (G, id) => { let n = 0; for (const x of G.ups) if (x === id) n++; return n; };

// Виды этапов. need(st) — что нужно, soot/rock — сколько клеток занято, every — что случается каждые N ходов
const MQ_KINDS = {
  melt: { name: 'Растопка', d: 'Печь ещё молчит. Начните с малого.' },
  ring: { name: 'Круг стихий', d: 'Слияние кормит соседей следующей стихии. Устройте это несколько раз.' },
  soot: { name: 'Сажа в трубе', d: 'Сажа исчезает от слияния рядом.' },
  rock: { name: 'Завал', d: 'На камни ничего не поставить.' },
  wind: { name: 'Сквозняк', d: 'Каждые шесть ходов один элемент остывает на ступень.' },
  damp: { name: 'Копоть', d: 'Каждые четыре хода на пустую клетку садится сажа.' },
  two: { name: 'Двойной заказ', d: 'Нужны две стихии сразу.' },
  furn: { name: 'Неспокойная печь', d: 'Печь глотает то, что просит, если оно окажется рядом. Голодная — выдыхает сажу, сытая — забирает её обратно.' },
};
const MQ_MOVES = { melt: 33, ring: 30, soot: 30, rock: 39, wind: 40, damp: 39, two: 46, furn: 64 };
const mqRnd = (G) => { G.rc = (G.rc || 0) + 1; return seedRnd(G.seed * 13 + G.rc * 104729 + 7); };
const mqKinds = (seed) => { const r = seedRnd(seed * 7 + 11), mid = r.shuffle(['soot', 'rock', 'wind', 'damp', 'two']); return ['melt', 'ring', ...mid.slice(0, 4), 'furn']; };

function mqNew(heat, seed) {
  const G = { v: 1, seed: seed || RND.int(1, 2 ** 30), heat: Math.min(5, Math.max(1, heat || 1)), st: 0, ups: [], cells: [], next: [], left: 0, bonus: 0, rc: 0, rn: 0, n: 0, merges: 0, chain: 0, over: 0, pick: null };
  mqStage(G);
  return G;
}
function mqStage(G) {
  const st = G.st, kind = mqKinds(G.seed)[st], K = MQ_KINDS[kind], r = seedRnd(G.seed * 101 + st * 977 + 5), N = MG_W * MG_H;
  G.kind = kind; G.pick = null; G.done = 0; G.hold = null; G.wt = 0; G.lift = 0; G.fire = 0; G.sn = 0;
  // стихии этапа: соседи по кругу, иначе кормить некого
  const from = r.int(0, 3), cn = kind === 'melt' ? 2 : st < 4 ? 3 : 4;
  G.els = Array.from({ length: cn }, (_, i) => MQ_RING[(from + i) % 4]);
  const el = r.shuffle(G.els.slice()), late = st >= 4 ? 1 : 0;
  const make = (c, t, n) => ({ k: 'make', c, t, n, have: 0 });
  G.goals = kind === 'melt' ? [make(el[0], 2, 2)] : kind === 'ring' ? [{ k: 'ring', n: 6, have: 0 }]
    : kind === 'soot' ? [{ k: 'soot', n: 0, have: 0 }] : kind === 'two' ? [make(el[0], 2, 2 + late), make(el[1], 2, 2)]
      : kind === 'furn' ? [{ k: 'feed', n: G.heat >= 5 ? 4 : 3, have: 0, want: Array.from({ length: G.heat >= 5 ? 4 : 3 }, (_, i) => ({ c: el[i], t: i ? 3 : 2 })) }]
        : [make(el[0], 3, 1 + (late && kind === 'rock' ? 0 : 0)), ...(late ? [make(el[1], 2, 1)] : [])];
  G.cells = Array(N).fill(null);
  if (kind === 'furn') for (const p of MQ_FURN) G.cells[p] = { c: 'f' };
  const put = (it, n) => { for (let i = 0, g = 0; i < n && g < 400; g++) { const p = r.int(0, N - 1); if (G.cells[p] || (kind === 'furn' && it.c !== 0 && it.c !== 1 && it.c !== 2 && it.c !== 3 && mgNb(p).some((q) => MQ_FURN.includes(q)))) continue; G.cells[p] = { ...it }; i++; } };
  put({ c: 'b' }, (kind === 'rock' ? 6 + late : 0) + (G.heat >= 3 && kind !== 'melt' ? 2 : 0));
  const soot = kind === 'soot' ? 11 + 2 * late - 3 * mqHas(G, 'broom') : 0;
  put({ c: 's' }, soot);
  if (kind === 'soot') G.goals[0].n = soot;
  for (let i = 0; i < 5; i++) put({ c: r.pick(G.els), t: 0 }, 1);
  if (mqHas(G, 'yeast')) { const w = mqWant(G); put({ c: w.length ? r.pick(w) : r.pick(G.els), t: 2 }, 1); }
  for (let p = 0; p < N; p++) if (G.cells[p] && mqGroup(G.cells, p).length >= 3) G.cells[p] = null;
  G.next = [];
  while (G.next.length < 5) G.next.push(mqRoll(G));
  G.max = G.left = MQ_MOVES[kind] + 4 * mqHas(G, 'hour') + (G.bonus || 0) - (G.heat >= 2 ? 3 : 0);
  G.bonus = 0;
  G.ch = {};
  for (const u of MQ_UPS) if (u.tool && u.ch && mqHas(G, u.id)) G.ch[u.id] = u.ch * mqHas(G, u.id);
}
// Каких стихий ещё не хватает до цели
function mqWant(G) {
  const w = [];
  for (const g of G.goals) if (g.have < g.n) { if (g.k === 'make') w.push(g.c); if (g.k === 'feed') w.push(g.want[g.have].c); }
  return w;
}
function mqRoll(G) {
  G.rn++;
  const r = seedRnd(G.seed * 31 + G.rn * 7919 + 3), x = r(), rare = G.rn <= 5 ? 0 : G.heat >= 4 ? 0.02 : 0.035; // поход начинается с обычных элементов
  let it;
  if (mqHas(G, 'merc') && G.rn % 8 === 0) it = { c: 'w', t: 0 };
  else if (x < rare) it = { c: 'w', t: 0 };
  else if (x < rare * 2) it = { c: 'x', t: 0 };
  else {
    const w = mqWant(G), k = mqHas(G, 'scent') ? 4 : 1.8, ws = G.els.map((c) => (w.includes(c) ? k : 1));
    let y = r() * ws.reduce((a, b) => a + b, 0), i = 0;
    while (y > ws[i] && i < ws.length - 1) y -= ws[i++];
    const h = mqHas(G, 'warm'), z = r(), p2 = 0.03 + 0.015 * G.st + 0.05 * h, p1 = 0.2 + 0.025 * G.st + 0.14 * h;
    it = { c: G.els[i], t: z < p2 ? 2 : z < p2 + p1 ? 1 : 0 };
  }
  if (G.lift && typeof it.c === 'number') { it.t = Math.min(MG_TOP, it.t + 1); G.lift = 0; }
  return it;
}
const mqIs = (it) => !!it && typeof it.c === 'number';
function mqGroup(cells, p) {
  const it = cells[p];
  if (!mqIs(it)) return [];
  const seen = new Set([p]), stack = [p];
  while (stack.length) for (const n of mgNb(stack.pop())) { const x = cells[n]; if (!seen.has(n) && mqIs(x) && x.c === it.c && x.t === it.t) { seen.add(n); stack.push(n); } }
  return [...seen];
}
// Соседи по сторонам и наискосок
function mqAll(p) {
  const x = p % MG_W, y = Math.floor(p / MG_W), out = [];
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < MG_W && y + b >= 0 && y + b < MG_H) out.push(p + a + b * MG_W);
  return out;
}
const mqNeed = (G, t) => (t >= 2 && mqHas(G, 'twin') ? 2 : 3);
function mqWild(G, p) {
  let best = null;
  for (const n of mgNb(p)) {
    const it = G.cells[n];
    if (!mqIs(it)) continue;
    const test = G.cells.slice(); test[p] = { c: it.c, t: it.t };
    const size = mqGroup(test, p).length;
    if (size >= mqNeed(G, it.t) && (!best || it.t > best.t || (it.t === best.t && size > best.size))) best = { c: it.c, t: it.t, size };
  }
  if (best) return { c: best.c, t: best.t };
  const nb = mgNb(p).map((n) => G.cells[n]).filter(mqIs);
  return { c: nb.length ? nb[0].c : G.els[0], t: 0 };
}
// Элемент появился или вырос: засчитать цели «получить»; печь глотает то, что просит
function mqCount(G, c, was, t) { for (const g of G.goals) if (g.k === 'make' && g.c === c && t >= g.t && was < g.t) g.have = Math.min(g.n, g.have + 1); }
function mqEat(G) {
  const g = G.goals.find((x) => x.k === 'feed'), out = [];
  for (let again = !!g; again && g.have < g.n;) {
    again = false;
    const w = g.want[g.have];
    for (const f of MQ_FURN) for (const p of mgNb(f)) { const it = G.cells[p]; if (!again && mqIs(it) && it.c === w.c && it.t >= w.t) { out.push({ p, it }); G.cells[p] = null; g.have++; again = true; } }
  }
  // сытая печь вдыхает всю сажу обратно
  if (out.length) for (let p = 0; p < G.cells.length; p++) if (G.cells[p] && G.cells[p].c === 's') G.cells[p] = null;
  return out;
}
// Разобрать поле после того, как в клетках from что-то появилось. Каждый шаг — событие со снимком поля, чтобы показать цепочку по частям
function mqResolve(G, from, ev) {
  const q = from.slice(); let steps = 0;
  const eat0 = mqEat(G); if (eat0.length) ev.push({ k: 'eat', eat: eat0, cells: G.cells.slice() });
  while (q.length && steps < 40) {
    const p = q.shift(), it = G.cells[p];
    if (!mqIs(it)) continue;
    const grp = mqGroup(G.cells, p);
    if (grp.length < mqNeed(G, it.t)) continue;
    steps++; G.merges++;
    const t = Math.min(MG_TOP, it.t + (grp.length >= 4 && mqHas(G, 'four') ? 2 : 1)), e = { k: 'merge', p, from: grp, it: { c: it.c, t }, feed: [], cool: [], soot: [], rock: [] };
    for (const x of grp) G.cells[x] = null;
    G.cells[p] = e.it;
    mqCount(G, it.c, it.t >= MG_TOP ? MG_TOP : -1, t);
    // сажа и завалы вокруг слившихся
    const near = new Set(); for (const x of grp) for (const n of mqHas(G, 'broom') ? mqAll(x) : mgNb(x)) near.add(n);
    if (it.c === 0 && mqHas(G, 'sealF')) for (let n = 0; n < G.cells.length; n++) if (n % MG_W === p % MG_W || Math.floor(n / MG_W) === Math.floor(p / MG_W)) near.add(n);
    for (const n of near) if (G.cells[n] && G.cells[n].c === 's') { G.cells[n] = null; e.soot.push(n); }
    if (mqHas(G, 'pick')) for (const x of grp) for (const n of mgNb(x)) if (G.cells[n] && G.cells[n].c === 'b') { G.cells[n] = null; e.rock.push(n); }
    for (const g of G.goals) if (g.k === 'soot') g.have = Math.min(g.n, g.have + e.soot.length);
    // стихии влияют на соседей места слияния
    const all = it.c === 2 && mqHas(G, 'sealE');
    for (const n of mqHas(G, 'echo') ? mqAll(p) : mgNb(p)) {
      const y = G.cells[n];
      if (!mqIs(y)) continue;
      if (y.c === mqFeeds(it.c) || all) {
        if (y.t >= MG_TOP) continue;
        G.cells[n] = { c: y.c, t: y.t + 1 }; e.feed.push(n); q.push(n); mqCount(G, y.c, y.t, y.t + 1);
        for (const g of G.goals) if (g.k === 'ring') g.have = Math.min(g.n, g.have + 1);
      } else if (y.c === mqCools(it.c) && !mqHas(G, 'calm') && mgNb(p).includes(n)) {
        G.cells[n] = y.t ? { c: y.c, t: y.t - 1 } : null; e.cool.push(n); if (y.t) q.push(n);
      }
    }
    if (it.c === 1 && mqHas(G, 'sealW') && ++G.wt % 2 === 0) { G.left++; e.gain = 1; }
    if (it.c === 3 && mqHas(G, 'sealA')) G.lift = 1;
    e.cells = G.cells.slice(); ev.push(e);
    const eat = mqEat(G); if (eat.length) ev.push({ k: 'eat', eat, cells: G.cells.slice() });
    q.unshift(p);
  }
  return steps;
}
const MQ_TELL = 2;
// Что говорит печь на этом этапе: [{t: текст, c, tier, n, have, i: номер в списке печи, known: ответ уже виден, done}]
function mqAsks(G) {
  const pick = (k, i) => OVEN[k][(G.seed + G.st * 5 + i * 3) % OVEN[k].length], out = [];
  G.goals.forEach((g, q) => {
    if (g.k === 'make') out.push({ q, t: pick(g.c + '-' + g.t, q), c: g.c, tier: g.t, n: g.n, have: g.have, known: g.have > 0 || !!g.told, done: g.have >= g.n });
    else if (g.k === 'feed') g.want.forEach((w, i) => out.push({ q, i, t: pick(w.c + '-' + w.t, i), c: w.c, tier: w.t, n: 1, have: i < g.have ? 1 : 0, known: i < g.have || !!(g.told && g.told[i]), done: i < g.have }));
    else out.push({ q, t: pick(g.k, 0), n: g.n, have: g.have, known: true, done: g.have >= g.n });
  });
  return out;
}
// Спросить печь прямо: стоит двух ходов
function mqTell(G, q, i) {
  const a = mqAsks(G).find((x) => x.q === q && x.i === i), g = G.goals[q];
  if (!a || a.known || G.over || G.done || G.left <= MQ_TELL) return false;
  if (g.k === 'feed') (g.told = g.told || {})[i] = 1; else g.told = 1;
  G.left -= MQ_TELL;
  return true;
}
const mqDone = (G) => G.goals.every((g) => g.have >= g.n);
// Конец этапа, похода или ходов — после каждого действия
function mqSettle(G, ev) {
  if (mqDone(G)) {
    G.done = 1;
    G.bonus = mqHas(G, 'stock') ? Math.min(12, G.left) : Math.min(5, Math.floor(G.left / 2));
    if (G.st === MQ_N - 1) { G.over = 'win'; ev.push({ k: 'win' }); } else { G.pick = mqOffer(G); ev.push({ k: 'stage' }); }
    return;
  }
  if (G.left <= 0) {
    if (mqHas(G, 'breath') && !G.used) { G.used = 1; G.left = 10; ev.push({ k: 'breath' }); } else { G.over = 'lose'; ev.push({ k: 'lose', why: 'moves' }); return; }
  }
  if (mqStuck(G)) { G.over = 'lose'; ev.push({ k: 'lose', why: 'full' }); }
}
// Ходить некуда и убрать нечем
function mqStuck(G) {
  if (G.cells.some((x) => !x)) return false;
  if ([G.next[0], mqHas(G, 'swap') ? G.next[1] : null, G.hold].some((x) => x && x.c === 'x')) return false;
  return !(G.ch.tongs > 0 || G.ch.bellows > 0);
}
function mqPlace(G, p) {
  if (G.over || G.done) return null;
  const it = G.next[0], ev = [], x = G.cells[p];
  if (it.c === 'x') {
    if (!x || x.c === 'f' || x.c === 'b') return null;
    ev.push({ k: 'burn', p, it: x, cells: null }); G.cells[p] = null;
    if (x.c === 's') for (const g of G.goals) if (g.k === 'soot') g.have = Math.min(g.n, g.have + 1);
    ev[0].cells = G.cells.slice();
  } else {
    if (x) return null;
    const cur = it.c === 'w' ? mqWild(G, p) : { c: it.c, t: it.t };
    G.cells[p] = cur;
    ev.push({ k: 'put', p, it: cur, cells: G.cells.slice() });
    const m = mqResolve(G, [p], ev);
    G.chain = Math.max(G.chain, m);
    if (m >= 2 && mqHas(G, 'chain')) { G.left++; ev.push({ k: 'free' }); }
  }
  G.n++; G.sn++; G.left--;
  G.next.shift();
  if (!mqDone(G)) mqTick(G, ev);
  G.next.push(mqRoll(G));
  mqSettle(G, ev);
  return ev;
}
// То, что случается само: сквозняк, копоть, дыхание печи
function mqTick(G, ev) {
  const r = mqRnd(G), N = G.cells.length;
  const drop = () => { const free = []; for (let p = 0; p < N; p++) if (!G.cells[p]) free.push(p); if (free.length < 2) return; const p = r.pick(free); G.cells[p] = { c: 's' }; ev.push({ k: 'soot', p, cells: G.cells.slice() }); };
  if (G.kind === 'wind' && G.sn % 6 === 0) {
    const c = []; for (let p = 0; p < N; p++) if (mqIs(G.cells[p]) && G.cells[p].t) c.push(p);
    if (c.length) { const p = r.pick(c), y = G.cells[p]; G.cells[p] = { c: y.c, t: y.t - 1 }; ev.push({ k: 'chill', p, cells: G.cells.slice() }); mqResolve(G, [p], ev); }
  }
  if (G.kind === 'damp' && G.sn % 4 === 0) drop();
  if (G.kind === 'furn' && G.sn % (G.heat >= 3 ? 5 : 7) === 0) drop();
  if (G.heat >= 4 && G.kind !== 'furn' && G.kind !== 'damp' && G.sn % 8 === 0) drop();
}
// Инструменты. Возвращает события или null, если нельзя
function mqTool(G, id, p, to) {
  if (G.over || G.done || !mqHas(G, id)) return null;
  const ev = [], u = MQ_UP[id];
  if (u.ch && !(G.ch[id] > 0)) return null;
  if (id === 'shelf') {
    if (G.hold) [G.hold, G.next[0]] = [G.next[0], G.hold]; else { G.hold = G.next.shift(); G.next.push(mqRoll(G)); }
  } else if (id === 'swap') [G.next[0], G.next[1]] = [G.next[1], G.next[0]];
  else if (id === 'drain') { G.next.shift(); G.next.push(mqRoll(G)); }
  else if (id === 'tongs') {
    const x = G.cells[p]; if (!x || (!mqIs(x) && x.c !== 's')) return null;
    G.cells[p] = null; if (x.c === 's') for (const g of G.goals) if (g.k === 'soot') g.have = Math.min(g.n, g.have + 1);
    ev.push({ k: 'burn', p, it: x, cells: G.cells.slice() });
  } else if (id === 'bellows') {
    const x = G.cells[p]; if (!mqIs(x) || x.t >= MG_TOP) return null;
    G.cells[p] = { c: x.c, t: x.t + 1 }; mqCount(G, x.c, x.t, x.t + 1); ev.push({ k: 'lift', p, cells: G.cells.slice() }); mqResolve(G, [p], ev);
  } else if (id === 'ladle') {
    const x = G.cells[p]; if (!mqIs(x) || to === undefined || G.cells[to]) return null;
    G.cells[p] = null; G.cells[to] = x; ev.push({ k: 'move', p, to, cells: G.cells.slice() }); mqResolve(G, [to], ev);
  }
  if (u.ch) G.ch[id]--;
  mqSettle(G, ev);
  return ev;
}
// Три усиления на выбор: не больше max, и только те, что ещё пригодятся
// gift — усиление в дорогу (подарок дома): ещё до первого этапа
function mqOffer(G, gift) {
  const r = seedRnd(G.seed * 57 + (gift ? 77 : G.st) * 331 + 9), rest = mqKinds(G.seed).slice(G.st + 1), soot = G.heat >= 4 || rest.some((k) => ['soot', 'damp', 'furn'].includes(k)), rock = G.heat >= 3 || rest.includes('rock');
  const pool = MQ_UPS.filter((u) => mqHas(G, u.id) < (u.max || 1) && (rock || u.id !== 'pick') && (soot || (u.id !== 'broom' && u.id !== 'sealF')) && !(u.id === 'stock' && G.st > 4));
  const out = r.shuffle(pool).slice(0, 3);
  // хотя бы одно действует само: три инструмента сразу — это три раза одно и то же
  if (out.every((u) => u.tool)) { const p = r.shuffle(pool.filter((u) => !u.tool))[0]; if (p) out[2] = p; }
  return out.map((u) => u.id);
}
function mqGift(G, id) {
  if (G.st || G.n || !mqOffer(G, 1).includes(id)) return false;
  G.ups.push(id); mqStage(G);
  return true;
}
function mqPick(G, id) {
  if (!G.pick || !G.pick.includes(id)) return false;
  G.ups.push(id); G.st++; mqStage(G);
  return true;
}
function mqSanitize(g) {
  try {
    if (!g || g.v !== 1 || !Number.isInteger(g.seed) || g.cells.length !== MG_W * MG_H || !(g.st >= 0 && g.st < MQ_N) || !MQ_KINDS[g.kind] || g.next.length !== 5) return null;
    const it = (x) => x && (x.c === 'w' || x.c === 'x' || (x.c >= 0 && x.c < 4 && Number.isInteger(x.c) && Number.isInteger(x.t) && x.t >= 0 && x.t <= MG_TOP));
    if (!g.next.every(it) || (g.hold && !it(g.hold)) || !g.cells.every((x) => x === null || ['s', 'b', 'f'].includes(x.c) || (it(x) && mqIs(x)))) return null;
    if (!Array.isArray(g.goals) || !g.goals.length || !g.goals.every((q) => ['make', 'ring', 'soot', 'feed'].includes(q.k) && q.n > 0 && q.have >= 0) || !g.ups.every((id) => MQ_UP[id]) || !(g.heat >= 1 && g.heat <= 5) || !Number.isFinite(g.left)) return null;
    if (g.pick && !g.pick.every((id) => MQ_UP[id])) return null;
    if (g.done && !g.over && !g.pick) return null;
    return g;
  } catch (e) { return null; }
}
