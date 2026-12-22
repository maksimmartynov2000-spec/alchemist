// ===================== «Лавка»: движок =====================
// День: утро (рынок, котёл, мастерская, огород, походы, заказы, наука) → посетители по одному → вечер (аренда, итог).
// Свойства зелья игрок узнаёт только после варки, а что нужно посетителю — из его слов (31b-shop-say): чисел требования экран не показывает нигде. Долг больше shopDebt — лавку закрывают. Экрана здесь нет: движок грузит tests/load.js.
const SHOP_START_GOLD = 60;
const SHOP_DEBT = 80;
const SHELF = [4, 12];
const JOB_N = 4;

function shopToday() { return { inc: 0, spent: 0, sci: 0, ok: 0, bad: 0, skip: 0, rent: 0, tax: 0, rep0: 0, kn: 0, sold: 0, scroll: 0 }; }
function shopNew(seed) {
  return {
    v: 2, seed: seed || RND.int(1, 2 ** 30), day: 1, gold: SHOP_START_GOLD, rep: 10, kn: 0,
    inv: { romashka: 2, krapiva: 2, myata: 2, imbir: 2, sol: 2 },
    tech: {}, phase: 'morning', ev: null, trader: null, orders: [], oi: 0, pot: [], por: 1, brew: null, today: shopToday(),
    shelf: [], log: [], rx: {}, kinds: {}, beds: [], jobs: [], trips: [], meets: [], meet: null, news: [], offers: [], deals: [], oid: 1,
    folk: {}, ask: null, work: {}, fresh: null, closed: 0, served: 0, earned: 0, brews: 0,
    said: [], seen: [], met: {}, told: [], cases: [], case: null, trk: {}, // что уже звучало, кто заходил, кому помогли, кому что подошло, случаи у прилавка, чем помогли в походах
  };
}

// ---------- наука ----------
const has = (S, id) => !!S.tech[id];
const forkIs = (S, id, opt) => S.tech[id] === opt;
const techN = (S) => Object.keys(S.tech).length;
const techState = (S, t) => (S.tech[t.id] ? 'done' : t.needs.every((n) => S.tech[n]) ? 'open' : 'lock');
function techWhy(S, t) {
  if (S.tech[t.id]) return 'Уже изучено';
  const miss = t.needs.filter((n) => !S.tech[n]).map((n) => '«' + TECH[n].name + '»');
  if (miss.length) return 'Сначала изучите ' + miss.join(' и ');
  if (S.kn < t.kn) return 'Не хватает знаний: ещё ' + (t.kn - S.kn);
  if (S.gold < t.gold) return 'Не хватает золота: ещё ' + (t.gold - S.gold);
  return '';
}
function shopLearn(S, id, opt) {
  const t = TECH[id];
  if (!t) return { ok: false, why: 'Нет такого' };
  const why = techWhy(S, t);
  if (why) return { ok: false, why };
  if (t.fork && !t.fork.some((f) => f.id === opt)) return { ok: false, why: 'Выберите один из двух путей' };
  const r0 = shopRank(S);
  S.kn -= t.kn; S.gold -= t.gold; S.today.sci += t.gold;
  S.tech[id] = t.fork ? opt : 1;
  if (t.work) S.work[id] = { got: WORK[id].needs.map(() => 0), last: 0, go: 0, done: 0 };
  shopBeds(S);
  const r1 = shopRank(S);
  return { ok: true, rank: r1 !== r0 ? RANKS[r1][1] : null };
}
// рукопись: раз в день знания можно купить
const scrollKn = (S) => 6 + 2 * shopRank(S);
const scrollCost = (S) => 40 + 40 * shopRank(S);
function shopScroll(S) {
  if (S.today.scroll) return { ok: false, why: 'Сегодня рукописей больше нет — приходите завтра' };
  const c = scrollCost(S);
  if (S.gold < c) return { ok: false, why: 'Не хватает золота: ещё ' + (c - S.gold) };
  const n = scrollKn(S);
  S.gold -= c; S.today.sci += c; S.today.scroll = 1;
  shopKn(S, n);
  return { ok: true, n, c };
}
function shopRank(S) { const n = techN(S); let i = 0; while (i + 1 < RANKS.length && n >= RANKS[i + 1][0]) i++; return i; }
const worksDone = (S) => WORKS.filter((w) => S.work[w.id] && S.work[w.id].done).length;
const folkDone = (S, id) => !!S.folk[id] && S.folk[id].s >= FOLKS[id].steps.length;
const folkDoneN = (S) => FOLK.filter((f) => folkDone(S, f.id)).length;

// ---------- величины, которые зависят от науки ----------
const shopSlots = (S) => 2 + (has(S, 'k1') ? 1 : 0) + (has(S, 'k3') ? 1 : 0) + (has(S, 'k6') ? 1 : 0) + (has(S, 'k8') ? 1 : 0);
const shopPorMax = (S) => (has(S, 'k7') ? 5 : has(S, 'k2') ? 2 : 1);
const shelfCap = (S) => SHELF[has(S, 't2') ? 1 : 0];
const shelfFree = (S) => Math.max(0, shelfCap(S) - S.shelf.length);
const shopDebt = (S) => (has(S, 't7') ? 250 : SHOP_DEBT);
function shopRent(S, day) {
  let r = Math.min(10 + 5 * Math.floor(((day || S.day) - 1) / 3), 260) + 8 * shopRank(S);
  if (has(S, 't7')) r *= 0.75;
  if (folkDone(S, 'irma')) r *= 0.75;
  return Math.round(r);
}
function shopVisitors(S) {
  return Math.max(2, 3 + (has(S, 't1') ? 1 : 0) + (forkIs(S, 'l6', 'crier') ? 1 : 0) + Math.min(2, Math.floor(S.rep / 40)) + (S.ev === 'holiday' ? 2 : 0) - (S.ev === 'fog' ? 1 : 0));
}
const jobMax = (S) => (has(S, 'm1') ? 1 + (forkIs(S, 'm4', 'two') ? 1 : 0) + (has(S, 'm7') ? 1 : 0) : 0);
const jobSize = (S) => (JOB_N + (folkDone(S, 'prohor') ? 2 : 0)) * (forkIs(S, 'm4', 'wide') ? 2 : 1);
const bedMax = (S) => (has(S, 'g7') ? 6 : has(S, 'g3') ? 4 : has(S, 'g1') ? 2 : 0);
const tripMax = (S) => (has(S, 'p1') ? 1 + (has(S, 'p7') ? 1 : 0) : 0);
function shopBeds(S) { while (S.beds.length < bedMax(S)) S.beds.push(null); }

// ---------- ингредиенты: ключ «romashka» или «romashka.gd» (обработки по порядку) ----------
const keyId = (k) => k.split('.')[0];
const keyM = (k) => k.split('.')[1] || '';
const keyOk = (k) => typeof k === 'string' && !!ING[keyId(k)] && [...keyM(k)].every((m) => METHOD[m]) && keyM(k).length <= 3;
const keyName = (k) => ING[keyId(k)].name;
const keyTags = (k) => [...keyM(k)].map((m) => METHOD[m].tag).join(', ');
const capV = (x) => clamp(x, -ING_CAP, ING_CAP);
// одна обработка: новый вектор или null, если она ничего не меняет
function methodVec(v0, m) {
  const v = v0.slice(), abs = v.map(Math.abs), mx = Math.max(...abs);
  if (!mx) return null;
  const top = [0, 1, 2].filter((a) => abs[a] === mx);
  if (m === 'g') top.forEach((a) => { v[a] = capV(v[a] + Math.sign(v[a])); });
  else if (m === 'e') top.forEach((a) => { v[a] = capV(v[a] + 2 * Math.sign(v[a])); });
  else if (m === 't') top.forEach((a) => { v[a] = -v[a]; });
  else if (m === 'd') v[0] = capV(v[0] + 1);
  else if (m === 'i') v[0] = capV(v[0] - 1);
  else if (m === 'u') v[2] = capV(v[2] + 1);
  else if (m === 'l') v[2] = capV(v[2] - 1);
  else if (m === 's') {
    const nz = abs.filter((x) => x > 0), mn = Math.min(...nz);
    if (mn === mx) return null;
    [0, 1, 2].forEach((a) => { if (abs[a] === mn) v[a] = 0; });
  }
  return v.some((x, a) => x !== v0[a]) ? v : null;
}
const VEC_CACHE = {};
function ingVec(k) {
  if (VEC_CACHE[k]) return VEC_CACHE[k];
  let v = ING[keyId(k)].v.slice();
  for (const m of keyM(k)) v = methodVec(v, m) || v;
  return (VEC_CACHE[k] = v);
}
const invN = (S, k) => S.inv[k] || 0;
function invAdd(S, k, n) { S.inv[k] = invN(S, k) + n; if (S.inv[k] <= 0) delete S.inv[k]; }
const invKeys = (S) => Object.keys(S.inv).filter((k) => S.inv[k] > 0).sort((a, b) => ING[keyId(a)].i - ING[keyId(b)].i || (a < b ? -1 : 1));

// ---------- рынок ----------
function ingOpen(S, x) {
  if (x.kind === 'w') return false;
  if (x.kind === 'r') return (has(S, 't6') && S.rep >= x.rep) || S.trader === x.id;
  return S.rep >= x.rep;
}
const shopAvail = (S) => INGS.filter((x) => ingOpen(S, x));
// Цена сегодня: своя «погода» у каждого ингредиента (−20…+25 %), события и скидки
function ingPrice(S, x) {
  const r = seedRnd(S.seed * 31 + S.day * 997 + x.i * 13);
  let p = x.price * (0.8 + r() * 0.45);
  if (S.ev === 'fair') p *= 0.7;
  if (S.ev === 'drought' && x.kind === 'h') p *= 1.5;
  if (S.ev === 'mine' && x.kind === 'm') p *= 0.5;
  if (S.ev === 'hunt' && x.kind === 'a') p *= 0.5;
  if (has(S, 't4')) p *= 0.88;
  if (x.kind === 'h' && folkDone(S, 'aglaya')) p *= 0.85;
  if (S.trader === x.id) p *= 0.8;
  return Math.max(1, Math.round(p));
}
function shopBuy(S, id, n) {
  const x = ING[id];
  n = n || 1;
  if (!x || !ingOpen(S, x)) return { ok: false, why: 'Этого сегодня нет на рынке' };
  const p = ingPrice(S, x) * n;
  if (S.gold < p) return { ok: false, why: 'Не хватает золота' };
  S.gold -= p; S.today.spent += p;
  invAdd(S, id, n);
  return { ok: true, p };
}

// ---------- зелье ----------
// Сумма ингредиентов, реакции (каждая пара — один раз), перегонный куб. Возвращает {v, rx: ключи реакций}
function brewCalc(S, keys) {
  const v = [0, 0, 0], ids = new Set(keys.map(keyId)), rx = [];
  for (const k of keys) { const x = ingVec(k); for (let a = 0; a < 3; a++) v[a] += x[a]; }
  if (ids.size > 1) {
    const more = forkIs(S, 'k5', 'react') ? 1 : 0;
    for (const r of REACTS) if (ids.has(r.a) && ids.has(r.b)) { rx.push(r.k); for (let a = 0; a < 3; a++) if (r.v[a]) v[a] += r.v[a] + more * Math.sign(r.v[a]); }
  }
  if (has(S, 'k4')) stillUp(v);
  return { v, rx };
}
function stillUp(v) {
  let best = -1;
  for (let a = 0; a < 3; a++) if (v[a] !== 0 && (best < 0 || Math.abs(v[a]) > Math.abs(v[best]))) best = a;
  if (best >= 0) v[best] += Math.sign(v[best]);
  return v;
}
function potionName(v) {
  const ax = [0, 1, 2].filter((a) => Math.abs(v[a]) >= 2).sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]) || a - b);
  if (!ax.length) return 'Мутная жижа';
  const adj = (a) => AX_ADJ[a][v[a] > 0 ? 0 : 1];
  if (ax.length === 1) return adj(ax[0]) + ' зелье';
  return adj(ax[0]) + ' ' + adj(ax[1]).toLowerCase() + ' зелье';
}
const KINDS_N = 30; // 6 простых и 24 двойных
// цвет зелья — по самым сильным свойствам
function potionColor(v) { const a = [0, 1, 2].sort((x, y) => Math.abs(v[y]) - Math.abs(v[x]))[0]; return v[a] ? axColor(a, Math.sign(v[a])) : '#8a7a66'; }

// Требование: {ax, dir, min, max?} — «Свойство от min (до max)»; {ax, dir, no} — «без свойства»; {ax, z} — ни в ту, ни в другую сторону
const reqOk = (q, v) => (q.z ? v[q.ax] === 0 : q.no ? v[q.ax] * q.dir <= 0 : v[q.ax] * q.dir >= q.min && (!q.max || v[q.ax] * q.dir <= q.max));
const orderOk = (o, v) => o.req.every((q) => reqOk(q, v));
const reqText = (q) => (q.z ? 'ни ' + AX_GEN[q.ax][0] + ', ни ' + AX_GEN[q.ax][1]
  : q.no ? 'без ' + AX_GEN[q.ax][q.dir > 0 ? 0 : 1] : axName(q.ax, q.dir) + ' от ' + q.min + (q.max ? ' до ' + q.max : ''));

// ---------- подбор состава: только для цен заказов и проверок, игроку он недоступен ----------
// Таблица «сколько стоит вектор из n ингредиентов»: [n][вектор] → цена, и какой ингредиент положен последним.
// R — граница свойства: для заказов хватает 15, для проверки великих работ в тестах — больше.
// Координаты каждого вектора посчитаны заранее: подбор идёт каждый день, он должен быть незаметным на телефоне.
const BT_GRID = {};
function btGrid(R) {
  if (BT_GRID[R]) return BT_GRID[R];
  const W = 2 * R + 1, N = W ** 3, T = new Int8Array(N), L = new Int8Array(N), M = new Int8Array(N);
  for (let i = 0; i < N; i++) { T[i] = Math.floor(i / W / W) - R; L[i] = Math.floor(i / W) % W - R; M[i] = i % W - R; }
  return (BT_GRID[R] = { R, W, N, T, L, M, z: (R * W + R) * W + R });
}
const BT_CACHE = new Map();
function brewTable(pool, slots, R) {
  const G = btGrid(R || 15), sig = G.R + '|' + slots + '|' + pool.map((p) => p.k + ':' + p.c).join(',');
  const hit = BT_CACHE.get(sig);
  if (hit) return hit;
  const INF = 1e9; R = G.R;
  const step = pool.map((p) => (p.v[0] * G.W + p.v[1]) * G.W + p.v[2]);
  const cost = [null], last = [null], live = [Int32Array.of(G.z)];
  let C0 = new Int32Array(1); // цена пустого котла — 0
  for (let n = 1; n <= slots; n++) {
    const C = new Int32Array(G.N).fill(INF), L = new Int16Array(G.N), nx = new Int32Array(G.N), from = live[n - 1];
    let m = 0;
    for (let j = 0; j < pool.length; j++) {
      const p = pool[j], [vt, vl, vm] = p.v, d = step[j], pc = p.c;
      for (let q = 0; q < from.length; q++) {
        const i = from[q], a = G.T[i] + vt, b = G.L[i] + vl, c = G.M[i] + vm;
        if (a > R || a < -R || b > R || b < -R || c > R || c < -R) continue;
        const t = i + d, cc = (n === 1 ? 0 : C0[i]) + pc;
        if (cc < C[t]) { if (C[t] === INF) nx[m++] = t; C[t] = cc; L[t] = j; }
      }
    }
    cost.push(C); last.push(L); live.push(nx.slice(0, m)); C0 = C;
  }
  const T = { G, pool, slots, cost, last, live, step };
  if (BT_CACHE.size >= 6) BT_CACHE.delete(BT_CACHE.keys().next().value);
  BT_CACHE.set(sig, T);
  return T;
}
function btKeys(T, n, i) {
  const out = [];
  while (n > 0) { const j = T.last[n][i]; out.push(T.pool[j].k); i -= T.step[j]; n--; }
  return out;
}
// Самый дешёвый состав из pool под требование. Состав проверяется настоящим расчётом (с реакциями); мешает реакция — берём следующий.
function findBrew(S, req, pool, slots, R) {
  const T = brewTable(pool, slots, R), G = T.G, still = has(S, 'k4');
  const c = [], v = [0, 0, 0];
  for (let n = 2; n <= slots; n++) {
    const live = T.live[n], C = T.cost[n];
    next: for (let q = 0; q < live.length; q++) {
      const i = live[q];
      v[0] = G.T[i]; v[1] = G.L[i]; v[2] = G.M[i];
      if (still) stillUp(v);
      for (let k = 0; k < req.length; k++) if (!reqOk(req[k], v)) continue next;
      c.push(C[i] * 8 + n, i); // цена и число ингредиентов — одним числом
    }
  }
  const ord = [];
  for (let k = 0; k < c.length; k += 2) ord.push(k);
  ord.sort((a, b) => c[a] - c[b]);
  for (let k = 0; k < ord.length && k < 400; k++) {
    const w = c[ord[k]], keys = btKeys(T, w % 8, c[ord[k] + 1]);
    if (orderOk({ req }, brewCalc(S, keys).v)) return { c: Math.floor(w / 8), keys };
  }
  return null;
}
const marketPool = (S, real) => shopAvail(S).filter((x) => real || x.id !== S.trader || has(S, 't6')).map((x) => ({ k: x.id, v: x.v, c: real ? ingPrice(S, x) : x.price }));
// запас для знатных гостей: рынок, растолчённое и находки из открытых мест
function richPool(S) {
  const out = marketPool(S);
  for (const p of PLACES) if (has(S, p.tech)) for (const [id] of p.loot) if (ING[id].kind === 'w' && !out.some((x) => x.k === id)) out.push({ k: id, v: ING[id].v, c: ING[id].price });
  if (has(S, 'm1')) for (const x of out.slice()) { const v = methodVec(x.v, 'g'); if (v) out.push({ k: x.k + '.g', v, c: x.c + 2 }); }
  return out;
}

// ---------- заказы ----------
function eventBias(S) { return S.ev === 'plague' ? '1+' : S.ev === 'frost' ? '0+' : S.ev === 'moon' ? (seedRnd(S.seed * 3 + S.day * 37)() < 0.5 ? '2+' : '2-') : null; }
function payMul(S, q) {
  let m = 1 + S.rep / 400 + 0.02 * shopRank(S) + 0.05 * worksDone(S);
  if (forkIs(S, 't5', 'name')) m *= 1.12;
  if (S.ev === 'rival') m *= 0.8;
  if (S.ev === 'holiday') m *= 1.1;
  if (S.ev === 'fog') m *= 1.25;
  if (S.ev === 'plague' && q.ax === 1 && q.dir > 0) m *= 1.3;
  if (S.ev === 'moon' && q.ax === 2) m *= 1.2;
  return m;
}
const strengthOf = (req) => sum(req.map((q) => q.min || 0));
function payOf(S, req, c, rnd) { return Math.round((c * (1.8 + rnd() * 0.5) + 2 * strengthOf(req) + 2 * req.length) * payMul(S, req[0])); }
// Требование из случайного состава: такой состав точно существует, а findBrew проверит его с реакциями
function genReq(S, rnd, pool, slots, o) {
  const bias = o.bias, hard = o.hard || 0;
  for (let tries = 0; tries < 60; tries++) {
    const k = o.full ? slots : rnd.int(2, slots);
    // чем опытнее лавка, тем чаще просят сильное: из нескольких случайных составов берём самый сильный
    let v = null;
    const pulls = o.full ? hard : rnd.int(0, hard);
    for (let z = 0; z <= pulls; z++) {
      const w = [0, 0, 0];
      const few = rnd.int(1, 3), pick = [];
      for (let i = 0; i < few; i++) pick.push(rnd.pick(pool));
      for (let i = 0; i < k; i++) { const x = rnd.pick(pick).v; for (let a = 0; a < 3; a++) w[a] += x[a]; }
      if (!v || Math.max(...w.map(Math.abs)) > Math.max(...v.map(Math.abs))) v = w;
    }
    const axes = [0, 1, 2].filter((a) => Math.abs(v[a]) >= 2).sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]) || rnd() - 0.5);
    if (!axes.length) continue;
    const main = axes[0];
    if (bias && tries < 40 && main + (v[main] > 0 ? '+' : '-') !== bias) continue;
    // сила — всегда одна из пяти ступеней: только их слышно в словах посетителя
    const step = (a, top) => TIERS[Math.min(top, tierOf(Math.abs(v[a])))];
    const req = [{ ax: main, dir: Math.sign(v[main]), min: step(main, 4) }];
    // и в академию приходят с пустяками: часть просьб слабее, чем лавка умеет
    if (!o.full && rnd() < 0.35) req[0].min = TIERS[rnd.int(0, tierOf(req[0].min))];
    if (S.day >= 3 && axes[1] !== undefined && rnd() < 0.5) req.push({ ax: axes[1], dir: Math.sign(v[axes[1]]), min: step(axes[1], 2) });
    if (S.day >= 2 && rnd() < 0.4) {
      const a = rnd.pick([0, 1, 2].filter((x) => !req.some((q) => q.ax === x)));
      req.push({ ax: a, dir: v[a] > 0 ? -1 : v[a] < 0 ? 1 : (rnd() < 0.5 ? 1 : -1), no: 1 });
    }
    // «в меру» — сильнее не значит лучше
    if (S.day >= 8 && !o.full && rnd() < 0.2) req[0].max = req[0].min + 2;
    const b = findBrew(S, req, pool, slots);
    if (b) return { req, b };
  }
  return null;
}

// ---------- разговор: рассказ посетителя вместо чисел ----------
const SAID_MAX = 260, SEEN_MAX = 12, TOLD_MAX = 60;
const ring = (a, x, max) => { a.push(x); if (a.length > max) a.splice(0, a.length - max); };
// ситуация под главное свойство: сначала те, что давно не звучали
function pickSit(S, rnd, q, C) {
  const all = SIT_BY[dirC(q) + (tierOf(q.min) + 1)], mine = C ? all.filter((x) => sitFits(x, C)) : all;
  const l = mine.length ? mine : all.filter((x) => x.by === 'a'), fresh = l.filter((x) => !S.said.includes(x.id));
  const s = fresh.length ? rnd.pick(fresh) : l.slice().sort((a, b) => S.said.lastIndexOf(a.id) - S.said.lastIndexOf(b.id))[0];
  ring(S.said, s.id, SAID_MAX);
  return s;
}
function pickWho(S, rnd, sit) {
  const l = CUSTOMERS.map((C, i) => i).filter((i) => sitFits(sit, CUSTOMERS[i])), fresh = l.filter((i) => !S.seen.includes(i));
  const w = fresh.length ? rnd.pick(fresh) : l.slice().sort((a, b) => S.seen.lastIndexOf(a) - S.seen.lastIndexOf(b))[0];
  ring(S.seen, w, SEEN_MAX);
  return w;
}
// остальные условия — отдельными фразами
const sayMore = (rnd, req, f) => req.slice(1).map((q) => saySex(rnd.pick(q.no ? NO_SAY[dirC(q)] : EXTRA_SAY[dirC(q)][Math.min(2, tierOf(q.min))]), f)).concat(req[0].max ? [rnd.pick(MAX_SAY)] : []);
function pickMood(S, rnd) {
  const l = Object.keys(MOODS).filter((m) => S.day >= MOODS[m].from), bag = [];
  for (const m of l) for (let i = 0; i < MOODS[m].w; i++) bag.push(m);
  return bag.length && rnd() < 0.27 ? rnd.pick(bag) : null;
}
// чем расплатится, когда нет золота: находки из походов и то, что ещё не продаётся
function pickGoods(S, rnd, worth) {
  const l = INGS.filter((x) => x.kind !== 'r' && x.price <= Math.max(8, worth) && (x.kind === 'w' || !ingOpen(S, x)));
  const x = rnd.pick(l);
  return { [x.id]: clamp(Math.round(worth / x.price), 1, 5) };
}
function genOrder(S, rnd, bias) {
  const slots = shopSlots(S);
  const g = genReq(S, rnd, marketPool(S), slots, { bias, hard: Math.min(4, 1 + Math.floor(shopRank(S) / 2)) });
  const req = g ? g.req : [{ ax: 1, dir: 1, min: 2 }];
  const sit = pickSit(S, rnd, req[0]), who = pickWho(S, rnd, sit), C = CUSTOMERS[who];
  const core = [saySex(sit.t, C.f)].concat(sayMore(rnd, req, C.f));
  const o = { who, core: core.join(' '), txt: '', req, pay: Math.round((g ? payOf(S, req, g.b.c, rnd) : 18) * (C.pay || 1) * (req[0].max ? 1.15 : 1)), pat: patOf(S, C.pat) };
  const say = core.slice(), mood = say.length < 3 ? pickMood(S, rnd) : null;
  if (mood) {
    o.mood = mood; say.push(rnd.pick(MOODS[mood].say));
    if (mood === 'hurry') { o.pat = 1; o.pay = Math.round(o.pay * 1.6); }
    if (mood === 'poor') o.pay = Math.max(2, Math.round(o.pay * 0.4));
    if (mood === 'goods') { o.give = pickGoods(S, rnd, o.pay * 0.9); o.pay = Math.max(1, Math.round(o.pay * 0.4)); }
  }
  if (say.length < 3 && rnd() < 0.6) say.unshift(saySex(rnd.pick(S.met[C.name] > 0 ? AGAIN_SAY : S.met[C.name] < 0 ? SORRY_SAY : C.hi), C.f));
  o.txt = say.join(' ');
  return o;
}
const patOf = (S, d) => Math.max(2, 4 + (d || 0) + (has(S, 'l1') ? 1 : 0));

// ---------- что не так с зельем ----------
// Для каждого невыполненного условия: k — none (нет совсем), far (мало), near (чуть-чуть не хватает), no (лишнее), over (перебор), mix (нужно чистое); d — на сколько
function reqMiss(req, v) {
  const out = [];
  req.forEach((q, i) => {
    if (reqOk(q, v)) return;
    const x = q.z ? Math.abs(v[q.ax]) : v[q.ax] * q.dir;
    if (q.z) out.push({ i, q, k: 'mix', d: x });
    else if (q.no) out.push({ i, q, k: 'no', d: x });
    else if (x >= q.min) out.push({ i, q, k: 'over', d: x - q.max });
    else out.push({ i, q, k: x <= 0 ? 'none' : q.min - x <= Math.max(1, Math.round(q.min * 0.2)) ? 'near' : 'far', d: q.min - x });
  });
  return out;
}
// Словами посетителя: что в порядке, а что нет. Без чисел и названий свойств
function missText(req, v, rnd, f) {
  const m = reqMiss(req, v), out = [], first = MISS_SAY[dirC(req[0])];
  if (!m.length) return '';
  if (m[0].i > 0) out.push(rnd.pick(first.good));
  for (const x of m.slice(0, 2)) {
    out.push(rnd.pick(x.k === 'over' ? OVER_SAY : MISS_SAY[dirC(x.q)][x.k]));
    if (x.k === 'none' && !x.i) break;
  }
  return saySex(out.join(' '), f);
}
// Почти то, что нужно: такое возьмут, но дешевле
const NEAR_PAY = 0.6;
const nearOk = (req, v) => { const m = reqMiss(req, v); return m.length > 0 && m.every((x) => x.k !== 'none') && sum(m.map((x) => x.d)) <= (req[0].min >= 9 ? 2 : 1); };
// «Расспросить»: то же самое прямыми словами, стоит одной варки терпения
function askText(req, rnd, f) {
  const out = [rnd.pick(ASK_SAY[dirC(req[0])]), rnd.pick(ASK_TIER[tierOf(req[0].min)])];
  for (const q of req.slice(1)) out.push(q.no ? DEAL_NO[dirC(q)] : dealExtra(q));
  if (req[0].max) out.push('И не крепче, чем нужно.');
  return saySex(out.join(' '), f);
}
const dealExtra = (q) => 'И чтобы ' + ['немного ', '', 'сильно '][Math.min(2, tierOf(q.min))] + DEAL_VERB[dirC(q)] + '.';
const sayRnd = (S) => seedRnd(S.seed * 5 + S.day * 409 + S.brews * 31 + S.served * 7 + S.oi * 3 + S.shelf.length);
const custSex = (o) => (o.folk ? FOLK_F.includes(o.folk) : !!(CUSTOMERS[o.who] || {}).f);
const FOLK_F = ['aglaya', 'marta', 'irma'];
function shopAskMore(S) {
  const o = shopCur(S);
  if (!o || S.brew) return { ok: false, why: 'Сейчас не время' };
  if (o.asked) return { ok: false, why: 'Больше ничего не расскажет' };
  if (o.pat <= 1) return { ok: false, why: 'На расспросы не осталось терпения' };
  o.asked = 1; o.pat--; o.near = null;
  o.hint = askText(o.req, sayRnd(S), custSex(o));
  return { ok: true };
}

// ---------- постоянные гости ----------
function folkReady(S) {
  return FOLK.filter((f) => (!f.from || has(S, f.from)) && !folkDone(S, f.id) && S.day >= ((S.folk[f.id] || {}).at || (f.from ? 0 : f.id === 'tishka' ? 4 : 2)));
}
function folkOrder(S, f, rnd) {
  const st = f.steps[(S.folk[f.id] || { s: 0 }).s];
  const b = findBrew(S, st.req, marketPool(S), shopSlots(S));
  if (!b) return null; // пока не сварить из того, что продаётся, — человек подождёт
  return { folk: f.id, core: st.say, txt: st.say, req: st.req.map((q) => ({ ...q })), pay: payOf(S, st.req, b.c, rnd), pat: patOf(S, 1) };
}

// ---------- большие заказы и знатные гости ----------
function dealText(rnd, req, noble) {
  const c = dirC(req[0]), out = [rnd.pick((noble ? NOBLE_SAY : DEAL_SAY)[c]), rnd.pick(DEAL_TIER[tierOf(req[0].min)])];
  for (const q of req.slice(1)) out.push(q.no ? DEAL_NO[dirC(q)] : dealExtra(q));
  if (req[0].max) out.push(DEAL_MAX_SAY);
  return out.join(' ');
}
function genOffer(S, rnd, noble) {
  const slots = shopSlots(S);
  if (noble) {
    const pool = richPool(S);
    const g = genReq(S, rnd, pool, slots, { full: 1, hard: 4 });
    if (!g) return null;
    const m = folkDone(S, 'gugo') ? 1.3 : 1;
    return { id: S.oid++, noble: 1, from: rnd.pick(NOBLE_FROM), txt: dealText(rnd, g.req, 1), req: g.req, n: 1, got: 0, days: rnd.int(4, 6), pay: Math.round((payOf(S, g.req, g.b.c, rnd) * 2 + 25) * m), rep: 4, kn: 8 };
  }
  const g = genReq(S, rnd, marketPool(S), slots, { hard: 1 });
  if (!g) return null;
  const n = rnd.int(3, 4 + Math.floor(shopRank(S) / 3));
  return { id: S.oid++, from: rnd.pick(BIG_FROM), txt: dealText(rnd, g.req, 0), req: g.req, n, got: 0, days: 2 + Math.ceil(n / 2), pay: Math.round(payOf(S, g.req, g.b.c, rnd) * n), rep: 3, kn: 2 * n };
}
const DEAL_MAX = 3;
function shopAccept(S, id) {
  const i = S.offers.findIndex((o) => o.id === id);
  if (i < 0) return { ok: false, why: 'Этот заказ уже сняли' };
  if (S.deals.length >= DEAL_MAX) return { ok: false, why: 'Больше трёх заказов сразу не взять' };
  const o = S.offers.splice(i, 1)[0];
  o.due = S.day + o.days;
  S.deals.push(o);
  return { ok: true };
}
const dealFit = (S, o) => S.shelf.filter((p) => orderOk(o, p.v)).length;
// Отправить зелье с полки (at — номер): подошло — уходят все такие же, сколько нужно; нет — одно ушло на пробу, а в ответ написали, что не так
function shopDeliver(S, id, at) {
  const o = S.deals.find((x) => x.id === id), p = S.shelf[at];
  if (!o || !p) return null;
  if (!orderOk(o, p.v)) { S.shelf.splice(at, 1); o.hint = missText(o.req, p.v, sayRnd(S), 0); return { ok: false, hint: o.hint }; }
  let n = 0;
  const same = p.v.join();
  for (let i = S.shelf.length - 1; i >= 0 && o.got < o.n; i--) if (S.shelf[i].v.join() === same) { S.shelf.splice(i, 1); o.got++; n++; }
  o.hint = '';
  if (o.got < o.n) return { ok: true, n, done: false };
  S.deals.splice(S.deals.indexOf(o), 1);
  S.gold += o.pay; S.today.inc += o.pay; S.earned += o.pay; S.served += o.n;
  shopKn(S, o.kn);
  const dRep = shopRepAdd(S, o.rep);
  return { ok: true, n, done: true, pay: o.pay, dRep, kn: o.kn };
}

// ---------- великие работы ----------
function workLeft(S, id) {
  const w = WORK[id], st = S.work[id];
  if (!st) return 'Сначала изучите «' + TECH[id].name + '»';
  if (w.people && folkDoneN(S) < w.people) return 'Нужно закончить истории ' + w.people + ' гостей (сейчас ' + folkDoneN(S) + ')';
  if (w.rep && S.rep < w.rep) return 'Нужна репутация ' + w.rep + ' (сейчас ' + S.rep + ')';
  return '';
}
// мастера говорят прямо: чего мало и что лишнее, но без чисел
function workText(req, v) {
  return reqMiss(req, v).map((x) => {
    const need = x.q.z ? '' : AX_GEN[x.q.ax][x.q.dir > 0 ? 0 : 1];
    if (x.k === 'mix') return 'Лишнее: ' + axName(x.q.ax, Math.sign(v[x.q.ax])) + '.';
    if (x.k === 'no') return 'Лишнее: ' + axName(x.q.ax, x.q.dir) + '.';
    if (x.k === 'none') return need + ' нет совсем.';
    if (x.k === 'near') return need + ' не хватает самую малость.';
    return x.d * 2 >= x.q.min ? need + ' меньше половины нужного.' : need + ' не хватает.';
  }).join(' ');
}
// at — номер зелья на полке; не подошло — уходит на пробу
function workGive(S, id, i, at) {
  const w = WORK[id], st = S.work[id];
  if (!st || st.done || st.go) return { ok: false, why: 'Уже сдано' };
  const why = workLeft(S, id);
  if (why) return { ok: false, why };
  if (st.got[i] >= w.needs[i].n) return { ok: false, why: 'Этих уже достаточно' };
  if (w.gap && st.last === S.day) return { ok: false, why: 'На сегодня хватит — приходите завтра' };
  const p = S.shelf[at];
  if (!p) return { ok: false, why: 'Выберите зелье на полке' };
  S.shelf.splice(at, 1);
  if (!w.needs[i].r.every((q) => reqOk(q, p.v))) { (st.hint = st.hint || [])[i] = workText(w.needs[i].r, p.v); return { ok: false, hint: st.hint[i] }; }
  if (st.hint) st.hint[i] = null;
  st.got[i]++; st.last = S.day;
  if (!w.needs.every((n, j) => st.got[j] >= n.n)) return { ok: true, done: false };
  if (w.days) { st.go = w.days; return { ok: true, done: false, go: w.days }; }
  st.done = S.day;
  return { ok: true, done: true };
}

// ---------- награды ----------
function shopKn(S, n) { S.kn += n; S.today.kn += n; }
function shopRepAdd(S, d) {
  if (S.ev === 'inspect') d *= 2;
  const r = S.rep; S.rep = clamp(S.rep + d, 0, 100);
  return S.rep - r;
}
function rxReveal(S, rnd) {
  const open = new Set(shopAvail(S).map((x) => x.id).concat(Object.keys(S.inv).map(keyId)));
  const c = REACTS.filter((r) => !S.rx[r.k] && open.has(r.a) && open.has(r.b));
  if (!c.length) return null;
  const r = rnd.pick(c); S.rx[r.k] = 2;
  return r;
}
// Выдать награду и вернуть строки для показа
function shopReward(S, w, rnd) {
  const out = [];
  if (w.g) { S.gold = Math.max(S.gold + w.g, Math.min(S.gold, 0)); if (w.g > 0) S.today.inc += w.g; else S.today.spent -= w.g; out.push((w.g > 0 ? '+' : '−') + goldN(Math.abs(w.g))); }
  if (w.kn) { shopKn(S, w.kn); out.push('+' + w.kn + ' ' + plural(w.kn, 'знание', 'знания', 'знаний')); }
  if (w.rep) { const d = shopRepAdd(S, w.rep); if (d) out.push('репутация +' + d); }
  if (w.i) for (const id in w.i) { invAdd(S, id, w.i[id]); out.push(ING[id].name + ' × ' + w.i[id]); }
  if (w.rx) { const r = rxReveal(S, rnd || RND); if (r) out.push('реакция: ' + ING[r.a].name + ' + ' + ING[r.b].name + ' → ' + rxText(r)); }
  return out;
}
const rxText = (r) => [0, 1, 2].filter((a) => r.v[a]).map((a) => axName(a, Math.sign(r.v[a])) + ' +' + Math.abs(r.v[a])).join(', ');

// ---------- мастерская ----------
const methodsOf = (S) => METHODS.filter((m) => has(S, m.tech));
function jobVec(S, k, m) { return methodVec(ingVec(k), m); }
function jobWhy(S, k, m) {
  if (keyM(k).length >= (has(S, 'm7') ? 2 : 1) + (keyM(k)[0] === 'g' && has(S, 'g8') ? 1 : 0)) return has(S, 'm7') ? 'Больше двух раз обрабатывать нельзя' : 'Второй раз обрабатывать пока нельзя';
  if (!jobVec(S, k, m)) return 'Ничего не изменит';
  return '';
}
function shopJob(S, k, m, n) {
  const M = METHOD[m];
  if (S.jobs.length >= jobMax(S)) return { ok: false, why: 'Все столы заняты до утра' };
  if (!M || !has(S, M.tech)) return { ok: false, why: 'Этого вы пока не умеете' };
  const why = jobWhy(S, k, m);
  if (why) return { ok: false, why };
  n = Math.min(n, jobSize(S), invN(S, k));
  const per = M.per || 1;
  n -= n % per;
  if (n < per) return { ok: false, why: per > 1 ? 'Нужно хотя бы две штуки' : 'В запасе пусто' };
  invAdd(S, k, -n);
  S.jobs.push({ k, m, n });
  return { ok: true, n };
}
function shopJobUndo(S, i) { const j = S.jobs[i]; if (!j) return; S.jobs.splice(i, 1); invAdd(S, j.k, j.n); }
const jobOut = (j) => [keyId(j.k) + '.' + keyM(j.k) + j.m, j.n / (METHOD[j.m].per || 1)];

// ---------- огород ----------
const GROW_W = ['paporotnik', 'edelveis', 'mukhomor', 'smola'];
const canGrow = (S, id) => ING[id].kind === 'h' || (has(S, 'g6') && GROW_W.includes(id));
const growDays = (S, id) => Math.max(1, (ING[id].kind === 'w' || ING[id].price >= 10 ? 4 : ING[id].price >= 5 ? 3 : 2) - (forkIs(S, 'g5', 'glass') ? 1 : 0));
const growN = (S) => 3 + (has(S, 'g2') ? 1 : 0) + (forkIs(S, 'g5', 'ditch') ? 2 : 0);
function shopPlant(S, i, id) {
  if (i < 0 || i >= S.beds.length || S.beds[i]) return { ok: false, why: 'Грядка занята' };
  if (!ING[id] || !canGrow(S, id)) return { ok: false, why: 'Это не растёт на грядке' };
  if (!invN(S, id)) return { ok: false, why: 'Нужна одна штука из запасов' };
  invAdd(S, id, -1);
  S.beds[i] = { id, left: growDays(S, id) };
  return { ok: true };
}
function shopPick(S, i) {
  const b = S.beds[i];
  if (!b || b.left > 0) return null;
  const k = b.id + (has(S, 'g8') ? '.g' : ''), n = growN(S);
  invAdd(S, k, n); S.beds[i] = null;
  return { k, n };
}

// ---------- походы ----------
const tripDays = (S, p) => Math.max(1, p.days - (forkIs(S, 'p5', 'mule') ? 1 : 0));
const tripCost = (S, p) => Math.round(p.cost * (folkDone(S, 'marta') ? 0.5 : 1));
const tripN = (S, p, pot) => Math.round((p.n + (has(S, 'p2') ? 2 : 0) + (forkIs(S, 'p5', 'scout') ? 3 : 0) + (folkDone(S, 'marta') ? 2 : 0)) * (pot ? 1.5 : 1));
// какое зелье подошло бы: только для проверок и бота, игрок выбирает сам
const tripPotion = (S, p) => S.shelf.findIndex((x) => p.r.every((q) => reqOk(q, x.v)));
// at — номер зелья на полке, которое берут с собой (или ничего). Пригодилось ли оно, узнаем, когда вернутся
function shopTrip(S, pid, at) {
  const p = PLACE[pid];
  if (!p || !has(S, p.tech)) return { ok: false, why: 'Дорога туда пока неизвестна' };
  if (S.trips.length >= tripMax(S)) return { ok: false, why: tripMax(S) > 1 ? 'Оба путника в дороге' : 'Подмастерье уже в дороге' };
  const c = tripCost(S, p);
  if (S.gold < c) return { ok: false, why: 'Не хватает золота' };
  const take = at !== undefined && at !== null && at !== false, pot = take ? S.shelf[at] : null;
  if (take && !pot) return { ok: false, why: 'Такого зелья на полке нет' };
  if (pot) S.shelf.splice(at, 1);
  S.gold -= c; S.today.spent += c;
  S.trips.push({ p: pid, left: tripDays(S, p), pot: !pot ? 0 : p.r.every((q) => reqOk(q, pot.v)) ? 1 : 2, v: pot ? pot.v : null });
  return { ok: true };
}
function tripLoot(S, t, rnd) {
  const p = PLACE[t.p], bag = [], got = {};
  for (const [id, w] of p.loot) for (let i = 0; i < w; i++) bag.push(id);
  for (let i = tripN(S, p, t.pot === 1); i > 0; i--) { const id = rnd.pick(bag); got[id] = (got[id] || 0) + 1; }
  return got;
}
function shopMeet(S, second) {
  const m = MEETS[S.meet];
  S.meet = null;
  if (!m) return null;
  const c = second ? m.b : m.a;
  return { t: c[1], got: shopReward(S, c[2]) };
}

// ---------- случаи у прилавка ----------
const caseGold = (S, g) => Math.round(g * (1 + 0.35 * shopRank(S)));
function pickCase(S, rnd) {
  const can = CASES.filter((c) => S.day >= (c.day || 0));
  let l = can.filter((c) => !S.cases.includes(c.id));
  if (!l.length) { S.cases = S.cases.slice(-8); l = can.filter((c) => !S.cases.includes(c.id)); }
  S.case = rnd.pick(l).id; S.cases.push(S.case);
}
function shopCase(S, second) {
  const m = CASES[S.case];
  S.case = null;
  if (!m) return null;
  const c = second ? m.b : m.a, w = c[2];
  return { t: c[1], got: shopReward(S, w.g ? { ...w, g: caseGold(S, w.g) } : w) };
}

// ---------- утро ----------
// Событие дня зависит только от зерна и номера дня — поэтому звездочёт может его предсказать
function eventFor(S, day) {
  if (day < 3) return null;
  const r = seedRnd(S.seed * 7 + day * 101);
  if (r() >= 0.5) return null;
  return r.pick(EVENTS.filter((e) => (e.from || 0) <= day)).id;
}
function shopMorning(S) {
  const r = seedRnd(S.seed * 17 + S.day * 7001);
  S.ev = eventFor(S, S.day); S.trader = null; S.news = [];
  S.today = shopToday();
  S.today.rep0 = S.rep;
  S.phase = 'morning'; S.orders = []; S.oi = 0; S.pot = []; S.por = 1; S.brew = null; S.ask = null; S.case = null;
  if (S.ev === 'trader') S.trader = r.pick(INGS.filter((x) => x.kind === 'r')).id;
  if (S.ev === 'tax' && S.gold > 0) { const t = Math.max(5, Math.round(S.gold * 0.1)); S.gold -= t; S.today.tax = t; }
  const news = (g, c, t) => S.news.push({ g, c, t });
  if (S.ev === 'rats') {
    const lost = {};
    let n = Math.min(8, Math.ceil(sum(Object.values(S.inv)) * 0.15));
    while (n-- > 0) { const ks = invKeys(S); if (!ks.length) break; const k = r.pick(ks); invAdd(S, k, -1); lost[keyId(k)] = (lost[keyId(k)] || 0) + 1; }
    const l = Object.keys(lost).map((id) => ING[id].name + ' × ' + lost[id]);
    if (l.length) news('bat', '#ff7d6c', 'Крысы утащили: ' + l.join(', ') + '.');
  }
  // мастерская
  for (const j of S.jobs) { const [k, n] = jobOut(j); invAdd(S, k, n); news(METHOD[j.m].g, '#c8b8a0', 'Готово в мастерской: ' + keyName(k) + ' (' + keyTags(k) + ') × ' + n + '.'); }
  S.jobs = [];
  // огород
  const glass = forkIs(S, 'g5', 'glass');
  if (S.day > 1 && (glass || (S.ev !== 'drought' && S.ev !== 'frost'))) for (const b of S.beds) if (b && b.left > 0) b.left = Math.max(0, b.left - (S.ev === 'rain' ? 2 : 1));
  const ripe = S.beds.filter((b) => b && !b.left).length;
  if (ripe) news('sprout', '#7ad35a', ripe === 1 ? 'На грядке созрел урожай.' : 'Урожай созрел на ' + ripe + ' грядках.');
  if (has(S, 'g4') && S.day > 1) { invAdd(S, 'med', 2); news('bee', '#f0a826', 'С пасеки: Мёд × 2.'); }
  // походы
  for (const t of S.trips.slice()) {
    if (--t.left > 0) continue;
    S.trips.splice(S.trips.indexOf(t), 1);
    const p = PLACE[t.p], got = tripLoot(S, t, r);
    for (const id in got) invAdd(S, id, got[id]);
    shopKn(S, p.kn);
    news(p.g, p.c, p.name + ': ' + Object.keys(got).map((id) => ING[id].name + ' × ' + got[id]).join(', ') + ', +' + p.kn + ' ' + plural(p.kn, 'знание', 'знания', 'знаний') + '.');
    if (t.pot === 1) { if (t.v) S.trk[p.id] = t.v; news('flask', '#86dc8e', p.name + ': зелье пригодилось, находок в полтора раза больше.'); }
    if (t.pot === 2) news('flask', '#ff9d8c', p.name + ': зелье не помогло. ' + (t.v ? '«' + missText(p.r, t.v, r, 0) + '»' : ''));
    const ms = MEETS.filter((m) => m.p === t.p && !S.meets.includes(m.id));
    if (S.meet === null && ms.length && r() < 0.6) { S.meet = r.pick(ms).id; S.meets.push(S.meet); }
  }
  if (S.meet === null && S.day > 1 && r() < 0.42) pickCase(S, r);
  // великая работа «Край света»
  for (const w of WORKS) { const st = S.work[w.id]; if (st && st.go && !--st.go) { st.done = S.day; S.fresh = w.id; } }
  // сроки заказов
  for (const o of S.deals.slice()) {
    if (S.day <= o.due) continue;
    S.deals.splice(S.deals.indexOf(o), 1);
    const d = shopRepAdd(S, -(o.noble ? 5 : 7));
    news('paper', '#ff7d6c', 'Сорван заказ: ' + o.from + '. Репутация −' + Math.abs(d) + '.');
  }
  S.offers = S.offers.filter((o) => S.day < o.till);
  const big = S.offers.filter((o) => !o.noble).length, nob = S.offers.filter((o) => o.noble).length;
  const put = (o) => { if (o) { o.till = S.day + 3; S.offers.push(o); } };
  if (has(S, 't3') && big < 2 && r() < (big ? 0.25 : 0.6)) put(genOffer(S, r, 0));
  if (has(S, 'l5') && nob < 2 && r() < 0.45) put(genOffer(S, r, 1));
  // люди и доходы
  if (has(S, 'l3') && S.day % 3 === 0) { const x = rxReveal(S, r); if (x) news('eye', '#ff8ac8', 'Слух: ' + ING[x.a].name + ' и ' + ING[x.b].name + ' в одном котле дают ' + rxText(x) + '.'); }
  const kn = (forkIs(S, 'l6', 'reader') ? 4 : 0) + (has(S, 'l8') ? 6 : 0) + (folkDone(S, 'tishka') ? 2 : 0);
  if (kn && S.day > 1) { shopKn(S, kn); news('book', '#a8c8ff', 'Ученики принесли знания: +' + kn + '.'); }
  if (has(S, 't8') && S.day > 1) { const g = 20 + Math.round(S.rep * 0.7); S.gold += g; S.today.inc += g; S.earned += g; news('tower', '#ffcc33', 'Вторая лавка: +' + goldN(g) + '.'); }
}
// Открыть лавку: очередь посетителей
function shopOpen(S, rnd) {
  rnd = rnd || seedRnd(S.seed * 13 + S.day * 7919);
  const n = shopVisitors(S), bias = eventBias(S);
  if (S.brew) shopShelve(S);
  S.orders = [];
  const want = S.rep >= 50 && n >= 5 ? 2 : 1;
  for (const f of rnd.shuffle(folkReady(S))) { if (S.orders.length >= want) break; const o = folkOrder(S, f, rnd); if (o) S.orders.push(o); }
  while (S.orders.length < n) S.orders.push(genOrder(S, rnd, bias && rnd() < 0.6 ? bias : null));
  rnd.shuffle(S.orders);
  S.oi = 0; S.pot = []; S.phase = 'day';
}
const shopCur = (S) => (S.phase === 'day' ? S.orders[S.oi] || null : null);

// ---------- котёл ----------
const potLeft = (S, k) => Math.floor(invN(S, k) / S.por) - S.pot.filter((x) => x === k).length;
function shopPut(S, k) {
  if (S.brew || S.pot.length >= shopSlots(S) || potLeft(S, k) <= 0) return false;
  S.pot.push(k); return true;
}
function shopTake(S, i) { if (!S.brew && i >= 0 && i < S.pot.length) S.pot.splice(i, 1); }
// сколько порций можно сварить: котёл, полка и запасы
function shopPorCan(S) {
  let n = Math.min(shopPorMax(S), Math.max(1, shelfFree(S) + (shopCur(S) ? 1 : 0)));
  for (const k of new Set(S.pot)) n = Math.min(n, Math.floor(invN(S, k) / S.pot.filter((x) => x === k).length));
  return Math.max(1, n);
}
function shopPor(S, n) { S.por = 1; S.por = clamp(n, 1, shopPorCan(S)); return S.por; }
const potKey = (keys) => keys.slice().sort().join('+');
const logFind = (S, keys) => S.log.find((e) => e.k === potKey(keys)) || null;
// Сварить: ингредиенты потрачены, что вышло — в S.brew. Дальше: отдать, на полку или вылить.
function shopBrew(S) {
  if (S.brew || S.pot.length < 2) return null;
  const keys = S.pot.slice(), n = clamp(S.por, 1, shopPorCan(S));
  for (const k of keys) invAdd(S, k, -n);
  const { v, rx } = brewCalc(S, keys);
  const o = shopCur(S), name = potionName(v);
  const fresh = rx.filter((k) => S.rx[k] !== 1);
  let kn = 0;
  for (const k of fresh) { kn += S.rx[k] === 2 ? 1 : 3; S.rx[k] = 1; }
  const kind = name !== 'Мутная жижа' && !S.kinds[name];
  if (kind) { S.kinds[name] = 1; kn += 2; }
  if (kn) shopKn(S, kn);
  const lk = potKey(keys), e = S.log.find((x) => x.k === lk);
  if (e) { e.n += n; e.d = S.day; S.log.splice(S.log.indexOf(e), 1); S.log.unshift(e); } else S.log.unshift({ k: lk, n, d: S.day });
  if (S.log.length > 120) S.log.length = 120;
  S.brews++;
  S.brew = { keys, v, n, name, rx, fresh, kind, kn, shown: 0 }; // shown — уже предлагали посетителю
  S.pot = []; S.por = 1;
  if (o) { o.tried = (o.tried || 0) + 1; o.near = null; }
  return S.brew;
}
// Сваренное — на полку (что не поместилось, пропадает)
function shopShelve(S) {
  const b = S.brew;
  if (!b) return null;
  const n = Math.min(b.n, shelfFree(S));
  for (let i = 0; i < n; i++) S.shelf.push({ v: b.v.slice(), k: potKey(b.keys) });
  S.brew = null;
  shopWait(S, b);
  return { n, lost: b.n - n, left: shopImpatient(S) };
}
function shopPour(S) {
  const b = S.brew;
  if (!b) return null;
  let back = 0;
  if (forkIs(S, 'k5', 'care')) for (let i = 0; i < b.keys.length * b.n; i += 2) { invAdd(S, b.keys[i % b.keys.length], 1); back++; }
  S.brew = null;
  shopWait(S, b);
  return { back, left: shopImpatient(S) };
}
// каждая варка — одна единица терпения: если предлагали, она уже потрачена
function shopWait(S, b) { const o = shopCur(S); if (o) { if (!b.shown) o.pat--; o.near = null; } }
// терпение кончилось — посетитель уходит
function shopImpatient(S) {
  const o = shopCur(S);
  if (!o || o.pat > 0) return null;
  const dRep = shopRepAdd(S, -3);
  S.today.bad++;
  if (o.folk) folkLater(S, o.folk); else S.met[CUSTOMERS[o.who].name] = -1;
  shopNextCust(S);
  return { dRep, o };
}
function folkLater(S, id) { const f = S.folk[id] || (S.folk[id] = { s: 0, at: 0 }); f.at = S.day + 3; }
function shopNextCust(S) { S.pot = []; S.por = 1; S.oi++; if (S.oi >= S.orders.length) shopEvening(S); }
// Предложить посетителю: from — номер зелья на полке, иначе только что сваренное.
// Подошло — забирает; почти подошло — торгуется; нет — говорит, что не так, и терпения меньше
function shopOffer(S, from) {
  const o = shopCur(S);
  if (!o) return null;
  const shelf = from !== undefined && from !== null;
  if (shelf ? S.brew : !S.brew || S.brew.shown) return null;
  const v = shelf ? (S.shelf[from] || {}).v : S.brew.v;
  if (!v) return null;
  if (orderOk(o, v)) return shopGive(S, from);
  const rnd = sayRnd(S);
  o.pat--; o.fails = (o.fails || 0) + 1; o.near = null;
  o.hint = missText(o.req, v, rnd, custSex(o));
  if (!shelf) S.brew.shown = 1;
  if (!o.folk && nearOk(o.req, v)) {
    o.near = { pay: Math.max(1, Math.round(o.pay * NEAR_PAY)), at: shelf ? from : -1 };
    o.hint += ' ' + rnd.pick(NEAR_BUY).replace('{N}', o.near.pay);
  }
  return { ok: false, hint: o.hint, near: o.near, left: shelf && !o.near ? shopImpatient(S) : null };
}
// согласиться на меньшую цену
function shopLow(S) {
  const o = shopCur(S);
  return o && o.near ? shopGive(S, o.near.at < 0 ? null : o.near.at, true) : null;
}
// не отдавать дешевле (для зелья с полки)
function shopKeep(S) {
  const o = shopCur(S);
  if (!o || !o.near) return null;
  o.near = null;
  return { left: S.brew ? null : shopImpatient(S) };
}
// Отдать посетителю; low — почти подходящее, по сниженной цене
function shopGive(S, from, low) {
  const o = shopCur(S);
  if (!o) return null;
  const shelf = from !== undefined && from !== null;
  if (!shelf && !S.brew) return null;
  if (shelf && S.brew) return null;
  const v = shelf ? (S.shelf[from] || {}).v : S.brew.v;
  if (!v || !(low ? o.near : orderOk(o, v))) return { ok: false };
  let left = 0, lost = 0;
  if (shelf) S.shelf.splice(from, 1);
  else { S.brew.n--; left = Math.min(S.brew.n, shelfFree(S)); lost = S.brew.n - left; for (let i = 0; i < left; i++) S.shelf.push({ v: v.slice(), k: potKey(S.brew.keys) }); S.brew = null; }
  const q = o.req[0], clean = !low && !o.fails && !o.asked && (o.tried || 0) <= 1;
  const tip = !low && !q.max && v[q.ax] * q.dir >= q.min + 2 ? Math.max(1, Math.round(o.pay * (has(S, 'l4') ? 0.3 : 0.2))) : 0;
  const first = clean && !shelf, bet = clean && o.mood === 'bet';
  const pay = low ? o.near.pay : o.pay * (bet ? 2 : 1) + tip, kn = low ? 0 : (S.ev === 'exam' ? 2 : 1) + (first ? 1 : 0) + (o.mood === 'poor' ? 2 : 0);
  S.gold += pay; S.today.inc += pay; S.today.ok++; S.served++; S.earned += pay;
  shopKn(S, kn);
  // чем выше репутация, тем труднее её поднять: до 40 — каждый довольный посетитель, до 70 — каждый второй, дальше — каждый третий (с «Уютной лавкой» — на ступень чаще)
  const every = Math.max(1, (S.rep < 40 ? 1 : S.rep < 70 ? 2 : 3) - (has(S, 'l4') ? 1 : 0));
  const dRep = (low || S.served % every ? 0 : shopRepAdd(S, 1)) + (o.mood === 'poor' && !low ? shopRepAdd(S, 2) : 0);
  const out = { ok: true, pay, tip, dRep, kn, first, bet, low: low ? 1 : 0, left, lost, name: potionName(v), who: o.who };
  if (o.give && !low) { for (const id in o.give) invAdd(S, id, o.give[id]); out.give = o.give; }
  if (!low) { S.told.unshift({ w: o.folk || CUSTOMERS[o.who].name, t: o.core || o.txt, v: v.slice(), d: S.day }); if (S.told.length > TOLD_MAX) S.told.length = TOLD_MAX; }
  if (!o.folk) {
    const C = CUSTOMERS[o.who], rnd = sayRnd(S);
    S.met[C.name] = 1;
    out.bye = low ? '' : saySex(rnd() < 0.5 ? rnd.pick(THANKS[dirC(q)]) : rnd.pick(C.by), C.f);
  }
  if (o.folk) {
    const F = FOLKS[o.folk], f = S.folk[o.folk] || (S.folk[o.folk] = { s: 0, at: 0 }), st = F.steps[f.s];
    out.folk = o.folk; out.ans = st.ans; out.step = f.s;
    out.got = shopReward(S, st.get, seedRnd(S.seed + S.day * 53));
    if (st.ask) S.ask = { f: o.folk, s: f.s };
    f.s++; f.at = S.day + 3;
    out.fin = f.s >= F.steps.length;
  }
  shopNextCust(S);
  return out;
}
function shopAnswer(S, second) {
  if (!S.ask) return null;
  const st = FOLKS[S.ask.f].steps[S.ask.s].ask;
  S.ask = null;
  const c = second ? st.b : st.a;
  return { t: c[1], got: shopReward(S, c[2], seedRnd(S.seed + S.day * 59)) };
}
function shopSkip(S) {
  const o = shopCur(S);
  if (!o || S.brew) return null;
  if (o.pat <= 0) { const x = shopImpatient(S); return { dRep: x.dRep }; }
  const dRep = folkDone(S, 'nikodim') ? 0 : shopRepAdd(S, -2);
  if (o.folk) folkLater(S, o.folk);
  S.today.skip++;
  shopNextCust(S);
  return { dRep };
}

// ---------- вечер ----------
function shopEvening(S) {
  const rent = shopRent(S);
  S.gold -= rent; S.today.rent = rent;
  S.phase = 'evening';
  if (S.gold < -shopDebt(S)) S.closed = 1;
}
// прохожие вечером покупают с витрины
const SHOW_N = 3;
const potionPrice = (S, v) => Math.max(1, Math.round((3 + 1.7 * sum(v.map(Math.abs))) * (1 + S.rep / 250)));
function shopSellShelf(S, i) {
  if (S.phase !== 'evening' || S.closed || !forkIs(S, 't5', 'show') || S.today.sold >= SHOW_N || !S.shelf[i]) return null;
  const p = potionPrice(S, S.shelf[i].v);
  S.shelf.splice(i, 1);
  S.today.sold++; S.gold += p; S.today.inc += p; S.earned += p;
  return { p };
}
function shopNextDay(S) {
  if (S.phase !== 'evening' || S.closed) return;
  S.day++;
  shopMorning(S);
}

// ---------- проверка сохранения ----------
const isVec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const isReq = (r) => Array.isArray(r) && r.length > 0 && r.every((q) => q && [0, 1, 2].includes(q.ax) && (q.z || ((q.dir === 1 || q.dir === -1) && (q.no || q.min > 0))));
// сохранение версии 9 и раньше: в заказе были числа, а не рассказ — округляем силу вниз до ступени и рассказываем заново
function toSteps(o) {
  o.req = o.req.filter((q, i) => !i || q.no || q.min >= TIERS[0]).map((q) => (q.no ? q : { ax: q.ax, dir: q.dir, min: TIERS[tierOf(q.min)], ...(q.max ? { max: TIERS[tierOf(q.min)] + 2 } : {}) }));
}
function shopRetell(S, o) {
  if (o.folk) { const st = FOLKS[o.folk].steps[(S.folk[o.folk] || { s: 0 }).s] || FOLKS[o.folk].steps[0]; o.req = st.req.map((q) => ({ ...q })); o.core = o.txt = st.say; return; }
  toSteps(o);
  const C = CUSTOMERS[o.who], rnd = seedRnd(S.seed + S.day * 11 + o.who);
  o.core = o.txt = [saySex(pickSit(S, rnd, o.req[0], C).t, C.f)].concat(sayMore(rnd, o.req, C.f)).join(' ');
}
// null — сохранение прежней лавки (до версии 5) или мусор: начинаем новую
function shopSanitize(s) {
  if (!s || typeof s !== 'object' || s.v !== 2 || !Number.isFinite(s.day)) return null;
  const S = shopNew(s.seed);
  for (const k of ['day', 'gold', 'rep', 'kn', 'oi', 'closed', 'served', 'earned', 'brews', 'oid']) if (Number.isFinite(s[k])) S[k] = Math.round(s[k]);
  S.rep = clamp(S.rep, 0, 100); S.day = Math.max(1, S.day); S.kn = Math.max(0, S.kn);
  const arr = (a, f) => (Array.isArray(a) ? a.filter((x) => { try { return f(x); } catch (e) { return false; } }) : []);
  const obj = (o) => (o && typeof o === 'object' ? o : {});
  S.inv = {};
  for (const k in obj(s.inv)) if (keyOk(k) && s.inv[k] > 0) S.inv[k] = Math.floor(s.inv[k]);
  for (const t of TECHS) { const x = obj(s.tech)[t.id]; if (x && (!t.fork || t.fork.some((f) => f.id === x))) S.tech[t.id] = t.fork ? x : 1; }
  S.phase = ['morning', 'day', 'evening'].includes(s.phase) ? s.phase : 'morning';
  S.ev = EVT[s.ev] ? s.ev : null;
  S.trader = ING[s.trader] ? s.trader : null;
  for (const f of FOLK) { const x = obj(s.folk)[f.id]; if (x && Number.isFinite(x.s)) S.folk[f.id] = { s: clamp(Math.round(x.s), 0, f.steps.length), at: +x.at || 0 }; }
  const nums = (a, n) => arr(a, (i) => Number.isInteger(i) && i >= 0 && i < n);
  S.said = nums(s.said, SITS.length); S.seen = nums(s.seen, CUSTOMERS.length); S.cases = nums(s.cases, CASES.length);
  S.case = CASES[s.case] ? s.case : null;
  for (const k in obj(s.met)) if (CUSTOMERS.some((c) => c.name === k)) S.met[k] = s.met[k] > 0 ? 1 : -1;
  S.told = arr(s.told, (x) => isVec(x.v) && typeof x.t === 'string' && (FOLKS[x.w] || CUSTOMERS.some((c) => c.name === x.w))).slice(0, TOLD_MAX);
  for (const k in obj(s.trk)) if (PLACE[k] && isVec(s.trk[k])) S.trk[k] = s.trk[k];
  S.orders = arr(s.orders, (o) => isReq(o.req) && Number.isFinite(o.pay) && Number.isFinite(o.pat) && (o.folk ? FOLKS[o.folk] : CUSTOMERS[o.who]));
  for (const o of S.orders) if (typeof o.core !== 'string') shopRetell(S, o);
  S.pot = arr(s.pot, keyOk).slice(0, shopSlots(S));
  S.por = clamp(Math.round(+s.por) || 1, 1, 5);
  S.shelf = arr(s.shelf, (p) => isVec(p.v) && typeof p.k === 'string');
  S.log = arr(s.log, (e) => typeof e.k === 'string' && e.k.split('+').every(keyOk));
  for (const k in obj(s.rx)) if (REACT[k]) S.rx[k] = s.rx[k] === 2 ? 2 : 1;
  for (const k in obj(s.kinds)) S.kinds[k] = 1;
  S.beds = (Array.isArray(s.beds) ? s.beds : []).map((b) => (b && ING[b.id] && Number.isFinite(b.left) ? { id: b.id, left: Math.max(0, b.left) } : null)).slice(0, bedMax(S));
  shopBeds(S);
  S.jobs = arr(s.jobs, (j) => keyOk(j.k) && METHOD[j.m] && j.n > 0);
  S.trips = arr(s.trips, (t) => PLACE[t.p] && t.left > 0);
  S.meets = arr(s.meets, (i) => !!MEETS[i]);
  S.meet = MEETS[s.meet] ? s.meet : null;
  S.news = arr(s.news, (n) => typeof n.t === 'string');
  const deal = (o) => isReq(o.req) && o.n > 0 && Number.isFinite(o.pay) && typeof o.from === 'string';
  S.offers = arr(s.offers, deal); S.deals = arr(s.deals, (o) => deal(o) && Number.isFinite(o.due));
  for (const o of S.offers.concat(S.deals)) if (typeof o.txt !== 'string') { toSteps(o); o.txt = dealText(seedRnd(S.seed + o.id), o.req, o.noble); }
  S.ask = s.ask && FOLKS[s.ask.f] && (FOLKS[s.ask.f].steps[s.ask.s] || {}).ask ? { f: s.ask.f, s: s.ask.s } : null;
  for (const w of WORKS) {
    if (!S.tech[w.id]) continue;
    const x = obj(obj(s.work)[w.id]);
    S.work[w.id] = { got: w.needs.map((n, i) => clamp(Math.round(+(x.got || [])[i]) || 0, 0, n.n)), last: +x.last || 0, go: +x.go || 0, done: +x.done || 0 };
    if (Array.isArray(x.hint)) S.work[w.id].hint = x.hint.map((h) => (typeof h === 'string' ? h : null));
  }
  if (WORK[s.fresh]) S.fresh = s.fresh;
  if (s.brew && isVec(s.brew.v) && Array.isArray(s.brew.keys) && s.brew.keys.every(keyOk) && s.brew.n > 0) S.brew = { rx: [], fresh: [], ...s.brew };
  for (const k in S.today) if (Number.isFinite(obj(s.today)[k])) S.today[k] = s.today[k];
  if (S.phase === 'day' && S.oi >= S.orders.length) { S.phase = 'morning'; S.oi = 0; S.orders = []; }
  return S;
}
