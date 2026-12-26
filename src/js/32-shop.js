// ===================== «Лавка»: движок =====================
// День: утро (рынок, котёл, мастерская, огород, походы, заказы, наука) → посетители по одному → вечер (аренда, итог).
// С версии 15 у зелий нет чисел: зелье что-то делает (30 действий EFFS), а помогает ли это посетителю, решает его история (SITS, 31e-sits).
// Игрок не видит заранее ни действий ингредиента, ни того, что выйдет: описание появляется после варки, название — когда зелье показало себя в деле.
// Пустяк (м) решают у прилавка, с бедой (б) посетитель уходит, забрав зелье, и назавтра рассказывает, чем кончилось.
// Долг больше shopDebt — лавку закрывают. Экрана здесь нет: движок грузит tests/load.js.
const SHOP_START_GOLD = 60;
const SHOP_DEBT = 80;
const SHELF = [4, 12];
const JOB_N = 4;

function shopToday() { return { inc: 0, spent: 0, sci: 0, ok: 0, bad: 0, skip: 0, took: 0, rent: 0, tax: 0, rep0: 0, kn: 0, sold: 0, scroll: 0, taste: 0 }; }
function shopNew(seed) {
  return {
    v: 3, seed: seed || RND.int(1, 2 ** 30), day: 1, gold: SHOP_START_GOLD, rep: 10, kn: 0,
    inv: { romashka: 2, lavanda: 2, krapiva: 2, perec: 2, valeriana: 2, ovca: 2 },
    tech: {}, phase: 'morning', ev: null, trader: null, orders: [], oi: 0, pot: [], por: 1, brew: null, fin: null, today: shopToday(),
    shelf: [], log: [], rx: {}, eff: {}, beds: [], jobs: [], trips: [], meets: [], meet: null, news: [], offers: [], deals: [], oid: 1,
    folk: {}, ask: null, work: {}, fresh: null, closed: 0, served: 0, earned: 0, brews: 0,
    back: [], fl: {}, trk: {}, rum: [], talk: [], mk: 10, // кто вернётся завтра, что помнит город, слухи (к утру и сегодняшние), до какой репутации показан рынок
    know: {}, // что узнали об ингредиентах, попробовав щепотку: 1 — главное, 2 — всё
    said: [], seen: [], met: {}, told: [], cases: [], case: null, lets: [],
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
const scrollCost = (S) => Math.round((40 + 40 * shopRank(S)) * (folkDone(S, 'tihon') ? 0.5 : 1) * (S.ev === 'books' ? 0.5 : 1));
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
const folkDone = (S, id) => !!S.folk[id] && !!FOLKS[id] && S.folk[id].s >= FOLKS[id].steps.length;
const folkDoneN = (S) => FOLK.filter((f) => folkDone(S, f.id)).length;

// ---------- величины, которые зависят от науки и от друзей лавки ----------
const shopSlots = (S) => 2 + (has(S, 'k1') ? 1 : 0) + (has(S, 'k3') ? 1 : 0) + (has(S, 'k6') ? 1 : 0) + (has(S, 'k8') ? 1 : 0);
const shopPorMax = (S) => (has(S, 'k7') ? 5 : has(S, 'k2') ? 2 : 1) + (folkDone(S, 'dunya') ? 1 : 0);
const shelfCap = (S) => SHELF[has(S, 't2') ? 1 : 0] + (folkDone(S, 'filimon') ? 3 : 0);
const shelfFree = (S) => Math.max(0, shelfCap(S) - S.shelf.length);
const shopDebt = (S) => (has(S, 't7') ? 250 : SHOP_DEBT);
function shopRent(S, day) {
  let r = Math.min(10 + 5 * Math.floor(((day || S.day) - 1) / 3), 260) + (folkDone(S, 'aristarh') ? 0 : 8 * shopRank(S));
  if (has(S, 't7')) r *= 0.75;
  if (folkDone(S, 'irma')) r *= 0.75;
  return Math.round(r);
}
function shopVisitors(S) {
  return Math.max(2, 3 + (has(S, 't1') ? 1 : 0) + (forkIs(S, 'l6', 'crier') ? 1 : 0) + (folkDone(S, 'pelageya') ? 1 : 0) + Math.min(2, Math.floor(S.rep / 40)) + (S.ev === 'holiday' ? 2 : 0) - (S.ev === 'fog' ? 1 : 0));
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
const effIds = (v) => Object.keys(v).sort((a, b) => v[b] - v[a] || EFF[a].i - EFF[b].i); // самое сильное — первым
// прибавить действие; противоположное сначала убывает
function effAdd(v, e, n) {
  const op = EFF[e].opp;
  if (op && v[op]) { const k = Math.min(n, v[op]); v[op] -= k; n -= k; if (!v[op]) delete v[op]; }
  if (n > 0) v[e] = Math.min(ACT_CAP, (v[e] || 0) + n);
}
// одна обработка: что ингредиент делает теперь, или null, если она ничего не меняет
function methodVec(v0, m) {
  const v = { ...v0 }, top = effIds(v)[0];
  if (!top) return null;
  if (m === 'g') effAdd(v, top, 1);
  else if (m === 'e') effAdd(v, top, 2);
  else if (m === 't') { const op = EFF[top].opp; if (!op) return null; const n = v[top]; delete v[top]; delete v[op]; v[op] = n; }
  else if (m === 'd') effAdd(v, 'teplo', 1);
  else if (m === 'i') effAdd(v, 'holod', 1);
  else if (m === 'u') effAdd(v, 'svet', 1);
  else if (m === 'l') effAdd(v, 'sny', 1);
  else if (m === 's') { for (const e in v) if (e !== top) delete v[e]; }
  const a = Object.keys(v), b = Object.keys(v0);
  return a.length !== b.length || a.some((e) => v[e] !== v0[e]) ? v : null;
}
const VEC_CACHE = {};
function ingVec(k) {
  if (VEC_CACHE[k]) return VEC_CACHE[k];
  let v = { ...ING[keyId(k)].v };
  for (const m of keyM(k)) v = methodVec(v, m) || v;
  return (VEC_CACHE[k] = v);
}
const invN = (S, k) => S.inv[k] || 0;
function invAdd(S, k, n) { S.inv[k] = invN(S, k) + n; if (S.inv[k] <= 0) delete S.inv[k]; }
const invKeys = (S) => Object.keys(S.inv).filter((k) => S.inv[k] > 0).sort((a, b) => ING[keyId(a)].i - ING[keyId(b)].i || (a < b ? -1 : 1));

// ---------- проба: щепотка ингредиента на язык ----------
// Первая проба показывает главное действие, вторая — остальные. Щепотка — одна штука из запаса, в день — TASTE_MAX проб.
const TASTE_MAX = 3;
const tasteLeft = (S) => Math.max(0, TASTE_MAX - S.today.taste);
function tasteWhy(S, k) {
  if (S.know[keyId(k)] === 2) return 'Вы знаете о нём всё';
  if (!tasteLeft(S)) return 'Язык устал: пробовать — завтра';
  if (invN(S, k) - (S.pot.includes(k) ? S.por : 0) < 1) return 'Нужна хотя бы одна штука в запасе';
  return '';
}
function shopTaste(S, k) {
  const why = tasteWhy(S, k), id = keyId(k);
  if (why) return { ok: false, why };
  const l = effIds(ING[id].v), first = !S.know[id];
  invAdd(S, k, -1); S.today.taste++;
  S.know[id] = first && l.length > 1 ? 1 : 2;
  return { ok: true, first, e: first ? l.slice(0, 1) : l.slice(1) };
}
// Что игрок знает об ингредиенте: { l: [[действие, сила]], more: есть ли ещё неизвестное } или null. У обработанного — с учётом обработки
function ingKnow(S, k) {
  const id = keyId(k), n = S.know[id];
  if (!n) return null;
  const base = effIds(ING[id].v), kn = n === 2 ? base : base.slice(0, 1), v = ingVec(k);
  return { l: effIds(v).filter((e) => kn.includes(e) || !base.includes(e)).map((e) => [e, v[e]]), more: n < 2 && !keyM(k).includes('s') };
}
// Почему вышло то, что вышло, — прямыми словами после варки. Имён и действий не называет: учит правилу котла
function brewWhy(S, b) {
  const a = actOf(b.v);
  if (!a.length) {
    const main = b.keys.map((k) => effIds(ingVec(k))[0]), fight = EFFS.filter((x) => x.opp && main.includes(x.id) && main.includes(x.opp)), near = effIds(b.v).filter((e) => b.v[e] === ACT_MIN - 1);
    if (fight.length) return 'Двое тянули в обратные стороны и погасили друг друга. Уберите одного из них.';
    if (near.length === 1) return 'Почти вышло! Добавьте ещё что-нибудь о том же.';
    return 'Каждый тянул в свою сторону, и силы не хватило никому. Нужны двое об одном и том же.';
  }
  if (b.keys.length === 2) return b.rx.length ? '' : a.length > 1 ? 'Этих двоих хватило сразу на два действия.' : ingVec(b.keys[0])[a[0]] && ingVec(b.keys[1])[a[0]] ? 'Вышло у двоих — значит, оба об одном и том же.' : '';
  if (b.keys.some((k) => { const c = actOf(brewCalc(S, b.keys.filter((x) => x !== k)).v); return a.every((e) => c.includes(e)); })) return 'Кто-то из них лишний: вышло бы и без него.';
  return 'Здесь нужны все: уберите любого — не выйдет.';
}

// ---------- рынок ----------
function ingOpen(S, x) {
  if (x.kind === 'w') return false;
  if (x.kind === 'r') return (has(S, 't6') && S.rep >= x.rep) || S.trader === x.id;
  return S.rep >= x.rep;
}
const shopAvail = (S) => INGS.filter((x) => ingOpen(S, x));
// скидки, которые у вас навсегда
const ingCut = (S, x) => (has(S, 't4') ? 0.88 : 1) * (x.kind === 'h' && folkDone(S, 'aglaya') ? 0.85 : 1) * (x.kind === 's' && folkDone(S, 'bruno') ? 0.85 : 1) * (x.kind === 'a' && folkDone(S, 'ustinya') ? 0.85 : 1) * (folkDone(S, 'stepan') ? 0.92 : 1);
// Цена сегодня: своя «погода» у каждого ингредиента (−20…+25 %), события и скидки
function ingPrice(S, x) {
  const r = seedRnd(S.seed * 31 + S.day * 997 + x.i * 13);
  let p = x.price * (0.8 + r() * 0.45);
  if (S.ev === 'fair') p *= 0.7;
  if (S.ev === 'drought' && x.kind === 'h') p *= 1.5;
  if (S.ev === 'mine' && x.kind === 'm') p *= 0.5;
  if (S.ev === 'hunt' && x.kind === 'a') p *= 0.5;
  if (S.ev === 'night' && x.kind === 's') p *= 0.5;
  p *= ingCut(S, x);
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
// Сумма ингредиентов, особые пары (каждая — один раз), противоположное гасится, перегонный куб. Возвращает {v, rx: ключи пар, fight: что погасло}
function brewCalc(S, keys) {
  const v = {}, ids = new Set(keys.map(keyId)), rx = [], fight = [];
  const add = (x, more) => { for (const e in x) v[e] = (v[e] || 0) + x[e] + (more || 0); };
  for (const k of keys) add(ingVec(k));
  if (ids.size > 1) for (const r of REACTS) if (ids.has(r.a) && ids.has(r.b)) { rx.push(r.k); add(r.v, forkIs(S, 'k5', 'react') ? 1 : 0); }
  for (const x of EFFS) {
    if (!x.opp || !v[x.id] || !v[x.opp] || EFF[x.opp].i < x.i) continue;
    const a = v[x.id], b = v[x.opp];
    if (Math.max(a, b) >= ACT_MIN && Math.abs(a - b) < ACT_MIN) fight.push(x.id);
    v[x.id] = Math.max(0, a - b); v[x.opp] = Math.max(0, b - a);
  }
  for (const e in v) if (!v[e]) delete v[e];
  if (has(S, 'k4')) { const t = effIds(v)[0]; if (t) v[t]++; }
  return { v, rx, fight };
}
const ACT_TOP = 3; // больше трёх действий сразу не бывает
const actOf = (v) => effIds(v).filter((e) => v[e] >= ACT_MIN).slice(0, ACT_TOP);
const effKnown = (S, e) => S.eff[e] === 2;
// Название по списку действий: что зелье делает — если это уже видели в деле; иначе только цвет
function actName(S, a) {
  const kn = a.filter((e) => effKnown(S, e));
  if (!a.length) return 'Мутная водица';
  if (!kn.length) return EFF[a[0]].look + ' зелье';
  return EFF[kn[0]].name + kn.slice(1).map((e) => ' ' + EFF[e].name.toLowerCase()).join('') + ' зелье';
}
const potionName = (S, v) => actName(S, actOf(v));
const potionMore = (S, v) => { const a = actOf(v); return a.some((e) => effKnown(S, e)) && a.some((e) => !effKnown(S, e)); }; // делает ещё что-то, пока непонятное
const potionColor = (v) => { const a = actOf(v)[0]; return a ? EFF[a].c : '#8a7a66'; };

// Помогает ли зелье v в этой истории: {ok, x — решение, side — что ещё случилось} или {ok: false, k: dud | half | bad | wrong, e}
function sitJudge(s, v) {
  const a = actOf(v), can = s.sol.filter((x) => x.e.every((e) => a.includes(e))), w = (x) => sum(x.e.map((e) => v[e]));
  const x = can.sort((p, q) => q.e.length - p.e.length || w(q) - w(p))[0];
  const bad = a.find((e) => s.bad[e]);
  if (x && !bad) return { ok: true, x, side: a.find((e) => !x.e.includes(e) && !s.sol.some((y) => y.e.includes(e))) || null };
  if (bad) return { ok: false, k: 'bad', e: bad };
  if (!a.length) return { ok: false, k: 'dud' };
  const half = a.find((e) => s.half[e]);
  return half ? { ok: false, k: 'half', e: half } : { ok: false, k: 'wrong', e: a[0] };
}
const sayFor = (s, t, f) => sayTgt(saySex(t, f), s.g);
// что вышло из неподошедшего зелья — словами посетителя
function failText(s, j, rnd, f) {
  const t = j.k === 'bad' ? s.bad[j.e] : j.k === 'half' ? s.half[j.e] : rnd.pick(j.k === 'dud' ? DUD_SAY[s.kind] : ACT_SAY[j.e][s.kind]) + ' ' + s.still;
  return sayFor(s, t, f);
}

// ---------- подбор состава: только для цен заказов и проверок, игроку он недоступен ----------
const marketPool = (S, real) => shopAvail(S).filter((x) => real || x.id !== S.trader || has(S, 't6')).map((x) => ({ k: x.id, c: real ? ingPrice(S, x) : x.price }));
// запас для знатных гостей: рынок, растолчённое и находки из открытых мест
function richPool(S) {
  const out = marketPool(S);
  for (const p of PLACES) if (has(S, p.tech)) for (const [id] of p.loot) if (ING[id].kind === 'w' && !out.some((x) => x.k === id)) out.push({ k: id, c: ING[id].price });
  if (has(S, 'm1')) for (const x of out.slice()) if (methodVec(ingVec(x.k), 'g')) out.push({ k: x.k + '.g', c: x.c + 2 });
  return out;
}
const SOL_CACHE = new Map();
// Самый дешёвый состав, который делает всё из need; pure — и ничего больше. {c, keys} или null
function findSol(S, need, pool, slots, pure) {
  const sig = need.join() + (pure ? '!' : '') + '|' + slots + (has(S, 'k4') ? 'q' : '') + (forkIs(S, 'k5', 'react') ? 'r' : '') + '|' + pool.map((p) => p.k + p.c).join();
  if (SOL_CACHE.has(sig)) return SOL_CACHE.get(sig);
  const by = pool.slice().sort((a, b) => a.c - b.c), cand = [], inn = new Set();
  const put = (p) => { if (p && !inn.has(p.k)) { inn.add(p.k); cand.push(p); } };
  const each = need.length > 1 ? 7 : 12;
  if (pure) for (const e of need) by.filter((p) => { const v = ingVec(p.k); return v[e] && Object.keys(v).every((q) => need.includes(q)); }).slice(0, 6).forEach(put);
  for (const e of need) {
    // сначала те, у кого это главное, потом побочное, потом особые пары
    by.filter((p) => ingVec(p.k)[e] >= 2).slice(0, each).forEach(put);
    by.filter((p) => ingVec(p.k)[e] === 1).slice(0, 4).forEach(put);
    for (const r of REACTS) if (r.v[e]) { const a = by.find((p) => keyId(p.k) === r.a), b = by.find((p) => keyId(p.k) === r.b); if (a && b) { put(a); put(b); } }
  }
  if (has(S, 'k4')) by.slice(0, 2).forEach(put);
  let best = null;
  const max = Math.min(slots, need.length * 2 + 1), pick = [];
  const go = (from, left, c) => {
    if (best && c >= best.c) return;
    if (!left) {
      const v = brewCalc(S, pick).v, a = actOf(v);
      if (need.every((e) => a.includes(e)) && (!pure || Object.keys(v).length === need.length)) best = { c, keys: pick.slice() };
      return;
    }
    for (let i = from; i <= cand.length - left; i++) {
      if (pick.some((k) => keyId(k) === keyId(cand[i].k))) continue;
      pick.push(cand[i].k); go(i + 1, left - 1, c + cand[i].c); pick.pop();
    }
  };
  cand.sort((a, b) => a.c - b.c);
  for (let n = 2; n <= max && !best; n++) go(0, n, 0);
  if (SOL_CACHE.size > 600) SOL_CACHE.clear();
  SOL_CACHE.set(sig, best);
  return best;
}
// самое дешёвое решение истории: {x, b}; all — все, которые сегодня можно сварить
function sitSolve(S, s, pool, all) {
  const l = s.sol.map((x) => ({ x, b: findSol(S, x.e, pool, shopSlots(S)) })).filter((z) => z.b).sort((p, q) => p.b.c - q.b.c);
  return all ? l : l[0] || null;
}

// ---------- заказы ----------
function eventWant(S) { const w = EV_WANT[S.ev]; return w ? new Set(w) : null; }
function payMul(S, s) {
  let m = (1 + S.rep / 90) * (1 + 0.09 * shopRank(S)) + 0.05 * worksDone(S);
  if (S.day <= 10) m *= 1.25; // поначалу люди щедрее: рецептов ещё нет, ошибок много
  if (forkIs(S, 't5', 'name')) m *= 1.12;
  if (folkDone(S, 'efros')) m *= 1.1;
  if (S.ev === 'rival') m *= 0.8;
  if (S.ev === 'holiday') m *= 1.1;
  if (S.ev === 'fog') m *= 1.25;
  const w = eventWant(S);
  if (w && s && s.sol.some((x) => x.e.some((e) => w.has(e)))) m *= 1.25;
  return m;
}
const payOf = (S, s, c, rnd) => Math.round((c * (1.5 + rnd() * 0.4) + 9) * payMul(S, s));

// ---------- кто приходит и с чем ----------
const SAID_MAX = 2000, SEEN_MAX = 36, TOLD_MAX = 80;
const ring = (a, x, max) => { a.push(x); if (a.length > max) a.splice(0, a.length - max); };
// ситуация доступна: нужные решения приняты (и прошла хотя бы ночь), мешающих нет
// Рассказы соседей о том, как Матвей робеет перед Верой, — только пока их собственные истории не начались: иначе город путается, признался он или нет
const SIT_LOVE = new Set(SITS.filter((s) => /Матве/.test(s.t) && /Вер[аыеу]/.test(s.t)).map((s) => s.id));
const sitOpen = (S, s) => s.need.every((f) => S.fl[f] && S.fl[f] < S.day) && !s.not.some((f) => S.fl[f]) && !(SIT_LOVE.has(s.id) && (S.folk.matvey || S.folk.vera));
// ситуации, после которых у города появляется продолжение: их показываем чаще, иначе последствия почти не встречались бы
const SIT_HEAD = (() => { const need = new Set(SITS.flatMap((s) => s.need)); return new Set(SITS.filter((s) => s.sol.some((x) => x.set.some((f) => need.has(f)))).map((s) => s.id)); })();
function pickSit(S, rnd, busy) {
  const pool = marketPool(S), want = eventWant(S), early = S.day <= 6;
  const open = SITS.filter((s) => sitOpen(S, s) && !busy.has(s.id) && (S.day > 2 || !s.big));
  const heard = new Set(S.said), fresh = open.filter((s) => !heard.has(s.id));
  const tries = [];
  const chain = fresh.filter((s) => s.need.length);
  if (chain.length && rnd() < 0.6) tries.push(chain); // город помнит: последствия — в первую очередь
  if (S.day <= 2) tries.push(fresh.filter((s) => s.id.startsWith('st_')));
  if (want && rnd() < 0.6) tries.push(fresh.filter((s) => s.sol.some((x) => x.e.some((e) => want.has(e)))));
  if (S.day > 2 && rnd() < 0.3) tries.push(fresh.filter((s) => SIT_HEAD.has(s.id)));
  const big = rnd() < 0.3;
  tries.push(fresh.filter((s) => !!s.big === big && !s.need.length), fresh, open.slice().sort((a, b) => S.said.lastIndexOf(a.id) - S.said.lastIndexOf(b.id)).slice(0, 60));
  for (const l of tries) {
    for (const s of rnd.shuffle(l.slice()).slice(0, 80)) { // пока хоть одно решение нельзя сварить — человек подождёт; поначалу решений должно быть хотя бы два
      const z = sitSolve(S, s, pool, true);
      if (z.length >= (early && l !== tries[tries.length - 1] ? 2 : 1)) return { s, z: z[0] };
    }
  }
  return null;
}
function pickWho(S, rnd, sit, busy) {
  const l = CUSTOMERS.map((C, i) => i).filter((i) => sitFits(sit, CUSTOMERS[i])), free = l.filter((i) => !busy.has(i)), fresh = free.filter((i) => !S.seen.includes(i));
  const w = fresh.length ? rnd.pick(fresh) : (free.length ? free : l).slice().sort((a, b) => S.seen.lastIndexOf(a) - S.seen.lastIndexOf(b))[0];
  ring(S.seen, w, SEEN_MAX);
  return w;
}
function pickMood(S, rnd, big) {
  const l = Object.keys(MOODS).filter((m) => S.day >= MOODS[m].from && !(big && (m === 'hurry' || m === 'bet'))), bag = [];
  for (const m of l) for (let i = 0; i < MOODS[m].w; i++) bag.push(m);
  return bag.length && rnd() < 0.25 ? rnd.pick(bag) : null;
}
// чем расплатится, когда нет золота: находки из походов и то, что ещё не продаётся
function pickGoods(S, rnd, worth) {
  const l = INGS.filter((x) => x.kind !== 'r' && x.price <= Math.max(8, worth) && (x.kind === 'w' || !ingOpen(S, x)));
  if (!l.length) return null;
  const x = rnd.pick(l);
  return { [x.id]: clamp(Math.round(worth / x.price), 1, 5) };
}
const patOf = (S, d) => Math.max(2, 4 + (d || 0) + (has(S, 'l1') ? 1 : 0) + (folkDone(S, 'korney') ? 1 : 0) + (S.ev === 'calm' ? 1 : 0));
const BIG_TRY = 3; // столько раз приходят с одной и той же бедой
function genOrder(S, rnd, busySit, busyWho) {
  const g = pickSit(S, rnd, busySit || new Set());
  if (!g) return null;
  const s = g.s, who = pickWho(S, rnd, s, busyWho || new Set()), C = CUSTOMERS[who];
  ring(S.said, s.id, SAID_MAX);
  const core = sayFor(s, s.t, C.f), o = { who, sit: s.id, core, txt: '', len: g.z.x.e.length, pay: Math.round(payOf(S, s, g.z.b.c, rnd) * (C.pay || 1) * (s.big ? 1.6 : 1)), pat: s.big ? BIG_TRY : patOf(S, C.pat) };
  const say = [core], mood = core.length < 200 ? pickMood(S, rnd, s.big) : null;
  if (mood) {
    o.mood = mood; say.push(saySex(rnd.pick(MOODS[mood].say), C.f));
    if (mood === 'hurry') { o.pat = 1; o.pay = Math.round(o.pay * 1.6); }
    if (mood === 'poor') o.pay = Math.max(2, Math.round(o.pay * 0.4));
    if (mood === 'goods') { o.give = pickGoods(S, rnd, o.pay * 0.9); if (o.give) o.pay = Math.max(1, Math.round(o.pay * 0.4)); }
  }
  if (say.length < 2 && core.length < 210 && rnd() < 0.6) say.unshift(saySex(rnd.pick(S.met[C.name] > 0 ? AGAIN_SAY : S.met[C.name] < 0 ? SORRY_SAY : C.hi), C.f));
  o.txt = say.join(' ');
  return o;
}
const sitOf = (o) => (o.folk ? FOLKS[o.folk].steps[o.step] : SIT[o.sit]);
const custSex = (o) => (o.folk ? FOLKS[o.folk].f : (CUSTOMERS[o.who] || {}).f || 0);
const custName = (o) => (o.folk ? FOLKS[o.folk].name : CUSTOMERS[o.who].name);
const sayRnd = (S) => seedRnd(S.seed * 5 + S.day * 409 + S.brews * 31 + S.served * 7 + S.oi * 3 + S.shelf.length * 11 + S.today.bad);
// «Расспросить»: чем бы это могло помочь — со слов знакомых. Одно из решений, стоит одной попытки терпения.
// Второй раз — о том же решении прямым словом: «нужно то, что усыпляет» (решение владельца от 26.12.2026)
function shopAskMore(S) {
  const o = shopCur(S);
  if (!o || S.fin) return { ok: false, why: 'Сейчас не время' };
  if (o.asked === 2) return { ok: false, why: 'Больше ничего не расскажет' };
  if (o.pat <= 1) return { ok: false, why: 'На расспросы не осталось терпения' };
  const z = sitSolve(S, sitOf(o), marketPool(S)), sol = sitOf(o).sol, x = o.asked && sol[o.ax] ? sol[o.ax] : z ? z.x : sol[0], rnd = sayRnd(S);
  o.asked = o.asked ? 2 : 1; o.pat--; o.ax = sol.indexOf(x);
  o.hint = o.asked === 2 ? 'Если прямо, нужно то, что ' + x.e.map((e) => DOES[e]).join(' и ') + '.' : x.e.map((e) => rnd.pick(ACT_SAY[e].ask)).join(' ');
  return { ok: true };
}

// ---------- постоянные гости ----------
const folkAt = (S, f) => (S.folk[f.id] ? S.folk[f.id].at : f.day);
const folkReady = (S) => FOLK.filter((f) => f.steps.length && (!f.from || has(S, f.from)) && !folkDone(S, f.id) && !S.back.some((o) => o.folk === f.id) && S.day >= folkAt(S, f));
function folkOrder(S, f, rnd) {
  const i = (S.folk[f.id] || { s: 0 }).s, st = f.steps[i], z = st && sitSolve(S, st, marketPool(S));
  if (!z) return null; // пока не сварить из того, что продаётся, — человек подождёт
  const pre = (st.pre || []).filter((p) => S.fl[p[0]]).map((p) => p[1]);
  return { folk: f.id, step: i, core: st.t, txt: pre.concat(st.t).join(' '), len: z.x.e.length, pay: Math.round(payOf(S, st, z.b.c, rnd) * (st.big ? 1.6 : 1)), pat: st.big ? BIG_TRY : patOf(S, 1) };
}
// сначала те, чья история уже начата: больше пяти сразу не тянется
function folkQueue(S, rnd, n) {
  const l = rnd.shuffle(folkReady(S)), on = l.filter((f) => (S.folk[f.id] || {}).s > 0), started = FOLK.filter((f) => S.folk[f.id] && S.folk[f.id].s > 0 && !folkDone(S, f.id)).length;
  const q = started >= 5 ? on : rnd() < 0.6 ? on.concat(l) : l, out = [];
  for (const f of q) { if (out.length >= n) break; if (out.some((o) => o.folk === f.id)) continue; const o = folkOrder(S, f, rnd); if (o) out.push(o); }
  return out;
}

// ---------- большие заказы и письма знати ----------
function genOffer(S, rnd, noble) {
  const pool = noble ? richPool(S) : marketPool(S), l = LETS.filter((s) => s.noble === noble && !S.offers.concat(S.deals).some((o) => o.let === s.id)), fresh = l.filter((s) => !S.lets.includes(s.id));
  for (const s of rnd.shuffle((fresh.length ? fresh : l).slice()).slice(0, 25)) {
    const z = sitSolve(S, s, pool);
    if (!z) continue;
    ring(S.lets, s.id, 70);
    const c = payOf(S, s, z.b.c, rnd), more = folkDone(S, 'matvey') ? 1 : 0;
    if (noble) return { id: S.oid++, let: s.id, noble: 1, n: 1, got: 0, len: z.x.e.length, days: rnd.int(4, 6) + more, pay: Math.round((c * 2.4 + 25) * (folkDone(S, 'gugo') ? 1.3 : 1)), rep: 4, kn: 8 };
    const n = rnd.int(3, 4 + Math.floor(shopRank(S) / 3));
    return { id: S.oid++, let: s.id, n, got: 0, len: z.x.e.length, days: 2 + Math.ceil(n / 2) + more, pay: Math.round(c * n * 0.95), rep: 3, kn: 2 * n };
  }
  return null;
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
// решение, за которое платят: у более хитрого — надбавка
const solPay = (x, len) => x.pay * (x.e.length > len ? 1.4 : 1);
// Отправить зелье с полки (at — номер): подошло — уходят все такие же, сколько нужно; нет — одно ушло на пробу, а в ответ написали, что вышло
function shopDeliver(S, id, at) {
  const o = S.deals.find((x) => x.id === id), p = S.shelf[at];
  if (!o || !p) return null;
  const s = LET[o.let], j = sitJudge(s, p.v);
  actSeen(S, p.v);
  if (!j.ok) { S.shelf.splice(at, 1); o.hint = failText(s, j, sayRnd(S), 0); return { ok: false, hint: o.hint }; }
  let n = 0;
  const same = actOf(p.v).join();
  for (let i = S.shelf.length - 1; i >= 0 && o.got < o.n; i--) if (actOf(S.shelf[i].v).join() === same) { S.shelf.splice(i, 1); o.got++; n++; }
  o.hint = '';
  if (o.got < o.n) return { ok: true, n, done: false };
  S.deals.splice(S.deals.indexOf(o), 1);
  const pay = Math.round(o.pay * solPay(j.x, o.len));
  S.gold += pay; S.today.inc += pay; S.earned += pay; S.served += o.n;
  shopKn(S, o.kn);
  const dRep = shopRepAdd(S, o.rep);
  const t = sayFor(s, j.x.t, 0);
  tellAbout(S, s.from, s.t, j.x, t);
  return { ok: true, n, done: true, pay, dRep, kn: o.kn, t };
}
// журнал удач: кто, что говорил, что помогло и чем кончилось
function tellAbout(S, w, t, x, r) { S.told.unshift({ w, t, e: x.e.slice(), r, d: S.day }); if (S.told.length > TOLD_MAX) S.told.length = TOLD_MAX; }
// зелье показало себя в деле — теперь оно зовётся по имени
function actSeen(S, v) { const l = actOf(v).filter((e) => !effKnown(S, e)); for (const e of l) S.eff[e] = 2; return l; }

// ---------- великие работы ----------
function workLeft(S, id) {
  const w = WORK[id], st = S.work[id];
  if (!st) return 'Сначала изучите «' + TECH[id].name + '»';
  if (w.people && folkDoneN(S) < w.people) return 'Нужно закончить истории ' + w.people + ' гостей (сейчас ' + folkDoneN(S) + ')';
  if (w.rep && S.rep < w.rep) return 'Нужна репутация ' + w.rep + ' (сейчас ' + S.rep + ')';
  return '';
}
const workFit = (n, v) => { const a = actOf(v); return n.sol.some((x) => x.e.every((e) => a.includes(e))) && (!n.pure || Object.keys(v).length === 1); };
// мастера смотрят зелье и говорят, что видят
function workText(S, n, v, rnd) {
  const a = actOf(v), half = n.sol.find((x) => x.e.some((e) => a.includes(e)));
  if (!a.length) return 'Мастера понюхали, переглянулись и вежливо назвали это водой.';
  const see = (e) => rnd.pick(ACT_SAY[e].see);
  if (half && n.pure) { const e = effIds(v).find((z) => !half.e.includes(z)); return 'Почти. Но есть лишнее: ' + (v[e] >= ACT_MIN ? see(e) : NEAR_SAY[e]); }
  if (half) return (half.e.length > 2 ? 'Часть чуда на месте, но не всё.' : 'Одно на месте, второго нет.') + ' Мастера видят только вот что: ' + see(half.e.find((e) => a.includes(e)));
  return 'Не то. ' + see(a[0]);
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
  actSeen(S, p.v);
  if (!workFit(w.needs[i], p.v)) { (st.hint = st.hint || [])[i] = workText(S, w.needs[i], p.v, sayRnd(S)); return { ok: false, hint: st.hint[i] }; }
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
  if (d > 1 && S.rep >= 45) d = Math.max(1, Math.round(d * (S.rep < 70 ? 0.6 : 0.35))); // известную лавку одним делом уже не прославить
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
const rxText = (r) => '«' + r.name + '»: ' + ING[r.a].name + ' + ' + ING[r.b].name;
// Выдать награду и вернуть строки для показа
function shopReward(S, w, rnd) {
  const out = [];
  if (w.g) { S.gold = Math.max(S.gold + w.g, Math.min(S.gold, 0)); if (w.g > 0) S.today.inc += w.g; else S.today.spent -= w.g; out.push((w.g > 0 ? '+' : '−') + goldN(Math.abs(w.g))); }
  if (w.kn) { shopKn(S, w.kn); out.push('+' + w.kn + ' ' + plural(w.kn, 'знание', 'знания', 'знаний')); }
  if (w.rep) { const d = shopRepAdd(S, w.rep); if (d) out.push('репутация +' + d); }
  if (w.i) for (const id in w.i) { invAdd(S, id, w.i[id]); out.push(ING[id].name + ' × ' + w.i[id]); }
  if (w.rx) { const r = rxReveal(S, rnd || RND); if (r) out.push('особая пара ' + rxText(r)); }
  return out;
}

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
const growDays = (S, id) => Math.max(1, (ING[id].kind === 'w' || ING[id].price >= 9 ? 4 : ING[id].price >= 6 ? 3 : 2) - (forkIs(S, 'g5', 'glass') ? 1 : 0) - (folkDone(S, 'gavrila') ? 1 : 0));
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
const tripCost = (S, p) => Math.round(p.cost * (folkDone(S, 'marta') ? 0.5 : 1) * (S.ev === 'wind' ? 0.5 : 1));
const tripN = (S, p, pot) => Math.round((p.n + (has(S, 'p2') ? 2 : 0) + (forkIs(S, 'p5', 'scout') ? 3 : 0) + (folkDone(S, 'marta') ? 2 : 0)) * (pot ? 1.5 : 1));
const tripFit = (p, v) => { const a = actOf(v); return p.sol.find((x) => a.includes(x.e[0])) || null; };
// какое зелье подошло бы: только для проверок и бота, игрок выбирает сам
const tripPotion = (S, p) => S.shelf.findIndex((x) => tripFit(p, x.v));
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
  S.trips.push({ p: pid, left: tripDays(S, p), pot: !pot ? 0 : tripFit(p, pot.v) ? 1 : 2, v: pot ? pot.v : null });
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
  const e = r.pick(EVENTS.filter((x) => (x.from || 0) <= day)).id;
  return folkDone(S, 'zoya') && (e === 'rats' || e === 'tax') ? null : e;
}
function shopMorning(S) {
  const r = seedRnd(S.seed * 17 + S.day * 7001);
  S.ev = eventFor(S, S.day); S.trader = null; S.news = [];
  S.today = shopToday();
  S.today.rep0 = S.rep;
  S.phase = 'morning'; S.orders = []; S.oi = 0; S.pot = []; S.por = 1; S.brew = null; S.fin = null; S.ask = null; S.case = null;
  S.talk = S.rum.slice(-3); S.rum = [];
  if (S.ev === 'trader') S.trader = r.pick(INGS.filter((x) => x.kind === 'r')).id;
  if (S.ev === 'tax' && S.gold > 0) { const t = Math.max(5, Math.round(S.gold * 0.1)); S.gold -= t; S.today.tax = t; }
  const news = (g, c, t) => S.news.push({ g, c, t });
  // рынок: что появилось с тех пор, как выросла репутация
  if (S.rep > S.mk) {
    const l = INGS.filter((x) => x.kind !== 'w' && x.kind !== 'r' && x.rep > S.mk && x.rep <= S.rep);
    S.mk = S.rep;
    if (l.length) news('chest', '#ffcc33', 'На рынке новое: ' + l.slice(-4).map((x) => x.name.toLowerCase()).join(', ') + (l.length > 4 ? ' и ещё ' + (l.length - 4) : '') + '.');
  }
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
  // подарки друзей
  if (folkDone(S, 'vera')) { const h = shopAvail(S).filter((x) => x.kind === 'h'), a = r.pick(h), b = r.pick(h); invAdd(S, a.id, 1); invAdd(S, b.id, 1); news('book', '#7ad35a', 'Ученики Веры принесли: ' + (a === b ? a.name + ' × 2' : a.name + ' и ' + b.name.toLowerCase()) + '.'); }
  if (folkDone(S, 'oskar') && S.day % 3 === 1) { const x = r.pick(INGS.filter((z) => (z.kind === 's' || z.kind === 'a') && z.price >= 6)); invAdd(S, x.id, 2); news('star', '#b79cf0', 'Оскар достал из шляпы: ' + x.name + ' × 2.'); }
  if (folkDone(S, 'luiza')) { const g = 10 + Math.round(S.rep / 4); S.gold += g; S.today.inc += g; S.earned += g; news('coin', '#4ad0a0', 'Луиза собрала монетки в фонтане: +' + goldN(g) + '.'); }
  // походы
  for (const t of S.trips.slice()) {
    if (--t.left > 0) continue;
    S.trips.splice(S.trips.indexOf(t), 1);
    const p = PLACE[t.p], got = tripLoot(S, t, r), a = t.v ? actOf(t.v)[0] : null;
    for (const id in got) invAdd(S, id, got[id]);
    shopKn(S, p.kn);
    news(p.g, p.c, p.name + ': ' + Object.keys(got).map((id) => ING[id].name + ' × ' + got[id]).join(', ') + ', +' + p.kn + ' ' + plural(p.kn, 'знание', 'знания', 'знаний') + '.');
    if (t.v) actSeen(S, t.v);
    if (t.pot === 1) S.trk[t.p] = actOf(t.v);
    if (t.pot === 1) news('flask', '#86dc8e', 'Зелье в дороге пригодилось. ' + tripFit(p, t.v).t + ' Находок в полтора раза больше.');
    if (t.pot === 2) news('flask', '#ff9d8c', 'Зелье в дороге не помогло: ' + (a ? '«' + saySex(r.pick(ACT_SAY[a].ya), 0) + '»' : '«Просто вода. Мы её выпили».'));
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
    news('paper', '#ff7d6c', 'Сорван заказ: ' + LET[o.let].from + '. Репутация −' + Math.abs(d) + '.');
  }
  S.offers = S.offers.filter((o) => S.day < o.till);
  const big = S.offers.filter((o) => !o.noble).length, nob = S.offers.filter((o) => o.noble).length, post = folkDone(S, 'matvey') ? 0.2 : 0;
  const put = (o) => { if (o) { o.till = S.day + 3; S.offers.push(o); } };
  if (has(S, 't3') && big < 2 && r() < (big ? 0.25 : 0.6) + post) put(genOffer(S, r, 0));
  if (has(S, 'l5') && nob < 2 && r() < 0.45 + post) put(genOffer(S, r, 1));
  // люди и доходы
  if (has(S, 'l3') && S.day % 3 === 0) { const x = rxReveal(S, r); if (x) news('eye', '#ff8ac8', 'По секрету: есть особая пара ' + rxText(x) + '.'); }
  if (folkDone(S, 'darina') && S.day % 5 === 0) { const x = rxReveal(S, r); if (x) news('wave', '#7fc7e8', 'Дарина слышала у реки: есть особая пара ' + rxText(x) + '.'); }
  const kn = (forkIs(S, 'l6', 'reader') ? 4 : 0) + (has(S, 'l8') ? 6 : 0) + (folkDone(S, 'tishka') ? 2 : 0);
  if (kn && S.day > 1) { shopKn(S, kn); news('book', '#a8c8ff', 'Ученики принесли знания: +' + kn + '.'); }
  if (has(S, 't8') && S.day > 1) { const g = 20 + Math.round(S.rep * 0.7); S.gold += g; S.today.inc += g; S.earned += g; news('tower', '#ffcc33', 'Вторая лавка: +' + goldN(g) + '.'); }
}
// Открыть лавку: сначала те, кто вернулся со вчерашней бедой, потом гости с историями и новые люди
function shopOpen(S, rnd) {
  rnd = rnd || seedRnd(S.seed * 13 + S.day * 7919);
  const n = shopVisitors(S);
  if (S.brew) shopShelve(S);
  const back = S.back.filter((o) => o.due <= S.day), l = folkQueue(S, rnd, n >= 5 ? 2 : 1);
  S.back = S.back.filter((o) => o.due > S.day);
  const sits = new Set(back.map((o) => o.sit)), who = new Set(back.concat(S.back).map((o) => o.who).filter((x) => x !== undefined));
  while (l.length < n) { const o = genOrder(S, rnd, sits, who); if (!o) break; sits.add(o.sit); who.add(o.who); l.push(o); }
  S.orders = back.concat(rnd.shuffle(l));
  S.oi = 0; S.pot = []; S.fin = null; S.phase = 'day';
  if (!S.orders.length) shopEvening(S); else shopTurn(S);
}
const shopCur = (S) => (S.phase === 'day' ? S.orders[S.oi] || null : null);

// ---------- котёл ----------
const potHas = (S, k) => S.pot.some((x) => keyId(x) === keyId(k)); // одинаковые в один котёл не кладут
const potLeft = (S, k) => Math.floor(invN(S, k) / S.por) - S.pot.filter((x) => x === k).length;
function shopPut(S, k) {
  if (S.brew || S.fin || S.pot.length >= shopSlots(S) || potHas(S, k) || potLeft(S, k) <= 0) return false;
  S.pot.push(k); return true;
}
function shopTake(S, i) { if (!S.brew && i >= 0 && i < S.pot.length) S.pot.splice(i, 1); }
// сколько порций можно сварить: котёл, полка и запасы
function shopPorCan(S) {
  let n = Math.min(shopPorMax(S), Math.max(1, shelfFree(S) + (shopCur(S) ? 1 : 0)));
  for (const k of S.pot) n = Math.min(n, invN(S, k));
  return Math.max(1, n);
}
function shopPor(S, n) { S.por = 1; S.por = clamp(n, 1, shopPorCan(S)); return S.por; }
const potKey = (keys) => keys.slice().sort().join('+');
const logFind = (S, keys) => S.log.find((e) => e.k === potKey(keys)) || null;
// Что видно в склянке: по фразе на каждое действие; ничего не вышло — к чему шло дело
function brewSee(v, fight, rnd) {
  const a = actOf(v), near = effIds(v).filter((e) => v[e] === ACT_MIN - 1);
  if (a.length) return a.map((e) => rnd.pick(ACT_SAY[e].see));
  return (fight.length ? [rnd.pick(FIGHT_SEE)] : []).concat(near.slice(0, 2).map((e) => NEAR_SAY[e])).slice(0, 2).concat(fight.length || near.length ? [] : [rnd.pick(DUD_SEE)]);
}
// Сварить: ингредиенты потрачены, что вышло — в S.brew. Дальше: предложить, на полку или вылить.
function shopBrew(S) {
  if (S.brew || S.fin || S.pot.length < 2) return null;
  const keys = S.pot.slice(), n = clamp(S.por, 1, shopPorCan(S));
  for (const k of keys) invAdd(S, k, -n);
  const { v, rx, fight } = brewCalc(S, keys), rnd = seedRnd(S.seed * 3 + S.brews * 977);
  const fresh = rx.filter((k) => S.rx[k] !== 1), act = actOf(v), news = act.filter((e) => !S.eff[e]);
  let kn = 0;
  for (const k of fresh) { kn += S.rx[k] === 2 ? 1 : 3; S.rx[k] = 1; }
  for (const e of news) { S.eff[e] = 1; kn += 2; }
  if (folkDone(S, 'volf')) kn *= 2;
  if (kn) shopKn(S, kn);
  const lk = potKey(keys), e = S.log.find((x) => x.k === lk), see = brewSee(v, fight, rnd);
  if (e) { e.n += n; e.d = S.day; S.log.splice(S.log.indexOf(e), 1); S.log.unshift(e); } else S.log.unshift({ k: lk, n, d: S.day });
  S.log[0].a = act; S.log[0].s = see;
  if (S.log.length > 200) S.log.length = 200;
  S.brews++;
  S.brew = { keys, v, n, see, rx, fresh, news, kn };
  S.pot = []; S.por = 1;
  return S.brew;
}
const potOf = (b) => ({ v: { ...b.v }, k: potKey(b.keys) });
// Сваренное — на полку (что не поместилось, пропадает)
function shopShelve(S) {
  const b = S.brew;
  if (!b) return null;
  const n = Math.min(b.n, shelfFree(S));
  for (let i = 0; i < n; i++) S.shelf.push(potOf(b));
  S.brew = null;
  return { n, lost: b.n - n };
}
function shopPour(S) {
  const b = S.brew;
  if (!b) return null;
  let back = 0;
  if (forkIs(S, 'k5', 'care')) for (let i = 0; i < b.keys.length * b.n; i += 2) { invAdd(S, b.keys[i % b.keys.length], 1); back++; }
  S.brew = null;
  return { back };
}

// ---------- посетитель у прилавка ----------
// S.fin — чем кончилось: карточка на экране, пока игрок не позовёт следующего.
// k: ok — помогло, took — ушёл с зельем до завтра, gone — ушёл ни с чем
function folkLater(S, id) { const f = S.folk[id] || (S.folk[id] = { s: 0, at: 0 }); f.at = S.day + 3; }
function shopNextCust(S) { S.pot = []; S.por = 1; S.oi++; if (S.oi >= S.orders.length) shopEvening(S); else shopTurn(S); }
function shopNext(S) { if (!S.fin) return false; S.fin = null; S.ask = null; shopNextCust(S); return true; }
// подошла очередь того, кто вчера ушёл с зельем: рассказывает, что вышло
function shopTurn(S) {
  const o = shopCur(S);
  if (!o || !o.res) return;
  const v = o.res; o.res = null;
  const seen = actSeen(S, v), s = sitOf(o), j = sitJudge(s, v);
  if (j.ok) { shopPay(S, o, j, false, seen, 1); return; }
  const rnd = sayRnd(S), t = failText(s, j, rnd, custSex(o));
  o.fails = (o.fails || 0) + 1; o.pat--;
  o.txt = saySex(rnd.pick(BACK_SAY), custSex(o)) + ' ' + t;
  if (o.pat <= 0) shopGone(S, o, o.txt); else o.news = seen;
}
// терпение кончилось
function shopGone(S, o, t) {
  const dRep = shopRepAdd(S, -3);
  S.today.bad++;
  if (o.folk) folkLater(S, o.folk); else S.met[CUSTOMERS[o.who].name] = -1;
  S.fin = { k: 'gone', t: t || '', bye: saySex(sayRnd(S).pick(GONE_SAY), custSex(o)), dRep };
}
// Предложить: from — номер зелья на полке, иначе только что сваренное (остальные порции — на полку)
function shopOffer(S, from) {
  const o = shopCur(S), shelf = from !== undefined && from !== null;
  if (!o || S.fin || (shelf ? S.brew : !S.brew)) return null;
  let p, lost = 0;
  if (shelf) { p = S.shelf[from]; if (!p) return null; S.shelf.splice(from, 1); }
  else { p = potOf(S.brew); S.brew.n--; if (S.brew.n > 0) lost = shopShelve(S).lost; S.brew = null; }
  o.tried = (o.tried || 0) + 1; o.hint = '';
  const s = sitOf(o), f = custSex(o), rnd = sayRnd(S);
  if (o.pat && s.big) {
    const { txt, ...rest } = o;
    S.back.push({ ...rest, txt, res: p.v, due: S.day + 1, own: !shelf });
    S.today.took++;
    S.fin = { k: 'took', t: saySex(rnd.pick(TAKE_SAY), f), lost };
    return S.fin;
  }
  const seen = actSeen(S, p.v), j = sitJudge(s, p.v);
  if (j.ok) return shopPay(S, o, j, shelf, seen, 0, lost);
  o.pat--; o.fails = (o.fails || 0) + 1;
  o.hint = failText(s, j, rnd, f); o.news = seen;
  if (o.pat <= 0) { shopGone(S, o, o.hint); return S.fin; }
  return { k: 'no', t: o.hint, seen, lost };
}
// Помогло: история кончилась, посетитель платит
function shopPay(S, o, j, shelf, seen, back, lost) {
  const s = sitOf(o), f = custSex(o), rnd = sayRnd(S), clean = !o.fails && !o.asked;
  const base = Math.round(o.pay * solPay(j.x, o.len)), bet = clean && o.mood === 'bet';
  const tip = clean && !bet ? Math.max(1, Math.round(base * (has(S, 'l4') ? 0.3 : 0.15))) : 0, pay = base * (bet ? 2 : 1) + tip;
  const kn = (S.ev === 'exam' ? 2 : 1) + (clean ? 1 : 0) + (o.mood === 'poor' ? 2 : 0) + (j.x.e.length > 1 ? 1 : 0) + (s.big ? 1 : 0);
  S.gold += pay; S.today.inc += pay; S.today.ok++; S.served++; S.earned += pay;
  shopKn(S, kn);
  // чем выше репутация, тем труднее её поднять: до 25 — каждый довольный посетитель, до 45 — каждый второй, до 65 — третий, дальше — реже
  const every = Math.max(1, (S.rep < 25 ? 1 : S.rep < 45 ? 2 : S.rep < 65 ? 3 : S.rep < 85 ? 5 : 7) - (has(S, 'l4') ? 1 : 0) - (folkDone(S, 'klara') ? 1 : 0));
  const dRep = (S.served % every ? 0 : shopRepAdd(S, 1)) + (o.mood === 'poor' ? shopRepAdd(S, 2) : 0) + (s.big && !o.fails && S.rep < 60 ? shopRepAdd(S, 1) : 0);
  const fin = { k: 'ok', t: sayFor(s, j.x.t, f), pay, tip, kn, dRep, bet: bet ? 1 : 0, clean: clean ? 1 : 0, back, seen, e: j.x.e, lost: lost || 0, more: s.sol.length - 1 };
  if (j.side) fin.side = rnd.pick(ACT_SAY[j.side].side);
  if (o.give) { for (const id in o.give) invAdd(S, id, o.give[id]); fin.give = o.give; }
  for (const x of j.x.set) if (!S.fl[x]) S.fl[x] = S.day;
  if (j.x.rum) S.rum.push(sayFor(s, j.x.rum, f));
  tellAbout(S, o.folk || CUSTOMERS[o.who].name, o.core, j.x, fin.t);
  if (o.folk) {
    const F = FOLKS[o.folk], x = S.folk[o.folk] || (S.folk[o.folk] = { s: 0, at: 0 });
    const { kn: k2, ...get } = s.get || {};
    if (k2) { shopKn(S, k2); fin.kn += k2; }
    fin.got = shopReward(S, get, seedRnd(S.seed + S.day * 53));
    if (s.ask) S.ask = { f: o.folk, s: o.step };
    x.s = o.step + 1; x.at = S.day + 3;
    fin.end = x.s >= F.steps.length ? 1 : 0;
  } else { const C = CUSTOMERS[o.who]; S.met[C.name] = 1; fin.bye = saySex(rnd.pick(C.by), C.f); }
  S.fin = fin;
  return fin;
}
function shopAnswer(S, second) {
  if (!S.ask) return null;
  const st = FOLKS[S.ask.f].steps[S.ask.s].ask;
  S.ask = null;
  const c = second ? st.b : st.a, x = { t: c[1], got: shopReward(S, c[2], seedRnd(S.seed + S.day * 59)) };
  if (S.fin) S.fin.ans = x;
  return x;
}
function shopSkip(S) {
  const o = shopCur(S);
  if (!o || S.brew || S.fin) return null;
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
const potionPrice = (S, v) => Math.max(1, Math.round((4 + 5 * actOf(v).length) * (1 + S.rep / 120)));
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
const isVec = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every((e) => EFF[e] && v[e] > 0 && Number.isFinite(v[e]));
// null — сохранение прежней лавки (до версии 15) или мусор: начинаем новую
function shopSanitize(s) {
  if (!s || typeof s !== 'object' || s.v !== 3 || !Number.isFinite(s.day)) return null;
  const S = shopNew(s.seed);
  for (const k of ['day', 'gold', 'rep', 'kn', 'oi', 'closed', 'served', 'earned', 'brews', 'oid', 'mk']) if (Number.isFinite(s[k])) S[k] = Math.round(s[k]);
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
  const nums = (a, n) => arr(a, (i) => Number.isInteger(i) && i >= 0 && i < n), strs = (a, n) => arr(a, (x) => typeof x === 'string').slice(0, n);
  S.said = arr(s.said, (x) => !!SIT[x]); S.seen = nums(s.seen, CUSTOMERS.length); S.cases = nums(s.cases, CASES.length); S.lets = arr(s.lets, (x) => !!LET[x]);
  S.case = CASES[s.case] ? s.case : null;
  for (const k in obj(s.met)) if (CUSTOMERS.some((c) => c.name === k)) S.met[k] = s.met[k] > 0 ? 1 : -1;
  for (const k in obj(s.fl)) if (/^[a-z0-9_]+$/i.test(k) && s.fl[k] > 0) S.fl[k] = +s.fl[k];
  for (const k in obj(s.trk)) if (PLACE[k] && Array.isArray(s.trk[k]) && s.trk[k].every((e) => EFF[e])) S.trk[k] = s.trk[k];
  for (const k in obj(s.eff)) if (EFF[k]) S.eff[k] = s.eff[k] === 2 ? 2 : 1;
  for (const k in obj(s.know)) if (ING[k]) S.know[k] = s.know[k] === 2 ? 2 : 1;
  S.rum = strs(s.rum, 20); S.talk = strs(s.talk, 3);
  S.told = arr(s.told, (x) => typeof x.t === 'string' && typeof x.w === 'string' && typeof x.r === 'string' && Array.isArray(x.e) && x.e.every((e) => EFF[e])).slice(0, TOLD_MAX);
  const order = (o) => Number.isFinite(o.pay) && Number.isFinite(o.pat) && typeof o.txt === 'string' && typeof o.core === 'string' && !!sitOf(o) && (o.folk || CUSTOMERS[o.who]) && (!o.res || isVec(o.res));
  S.orders = arr(s.orders, order); S.back = arr(s.back, (o) => order(o) && o.res && Number.isFinite(o.due));
  S.pot = arr(s.pot, keyOk).slice(0, shopSlots(S));
  S.por = clamp(Math.round(+s.por) || 1, 1, 6);
  S.shelf = arr(s.shelf, (p) => isVec(p.v) && typeof p.k === 'string');
  S.log = arr(s.log, (e) => typeof e.k === 'string' && e.k.split('+').every(keyOk) && Array.isArray(e.a) && e.a.every((x) => EFF[x]) && Array.isArray(e.s));
  for (const k in obj(s.rx)) if (REACT[k]) S.rx[k] = s.rx[k] === 2 ? 2 : 1;
  S.beds = (Array.isArray(s.beds) ? s.beds : []).map((b) => (b && ING[b.id] && Number.isFinite(b.left) ? { id: b.id, left: Math.max(0, b.left) } : null)).slice(0, bedMax(S));
  shopBeds(S);
  S.jobs = arr(s.jobs, (j) => keyOk(j.k) && METHOD[j.m] && j.n > 0);
  S.trips = arr(s.trips, (t) => PLACE[t.p] && t.left > 0 && (!t.v || isVec(t.v)));
  S.meets = arr(s.meets, (i) => !!MEETS[i]);
  S.meet = MEETS[s.meet] ? s.meet : null;
  S.news = arr(s.news, (n) => typeof n.t === 'string');
  const deal = (o) => !!LET[o.let] && o.n > 0 && Number.isFinite(o.pay);
  S.offers = arr(s.offers, deal); S.deals = arr(s.deals, (o) => deal(o) && Number.isFinite(o.due));
  S.ask = s.ask && FOLKS[s.ask.f] && (FOLKS[s.ask.f].steps[s.ask.s] || {}).ask ? { f: s.ask.f, s: s.ask.s } : null;
  for (const w of WORKS) {
    if (!S.tech[w.id]) continue;
    const x = obj(obj(s.work)[w.id]);
    S.work[w.id] = { got: w.needs.map((n, i) => clamp(Math.round(+(x.got || [])[i]) || 0, 0, n.n)), last: +x.last || 0, go: +x.go || 0, done: +x.done || 0 };
    if (Array.isArray(x.hint)) S.work[w.id].hint = x.hint.map((h) => (typeof h === 'string' ? h : null));
  }
  if (WORK[s.fresh]) S.fresh = s.fresh;
  if (s.brew && isVec(s.brew.v) && Array.isArray(s.brew.keys) && s.brew.keys.every(keyOk) && s.brew.n > 0 && Array.isArray(s.brew.see)) S.brew = { rx: [], fresh: [], news: [], ...s.brew };
  for (const k in S.today) if (Number.isFinite(obj(s.today)[k])) S.today[k] = s.today[k];
  if (S.phase === 'day' && S.oi >= S.orders.length) { S.phase = 'morning'; S.oi = 0; S.orders = []; }
  if (S.phase === 'day' && s.fin && ['ok', 'took', 'gone'].includes(s.fin.k) && typeof s.fin.t === 'string') S.fin = s.fin;
  else if (S.phase === 'day') shopTurn(S);
  return S;
}
