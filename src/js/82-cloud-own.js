// ===================== Облако «Алхимика»: что хранить и как объединять (связь, состояния, окно — 57-cloud.js) =====================
// В облаке — прогресс всех режимов. Звука, вида и запаса (alc:bak) там нет. Запись — JSON, v: 1:
//   d: { f: вещества, r: рецепты, n: что пробовали, s: мечты, o: разгаданные, e: финал, m: смешиваний, w: записей прочитано, u: потрачено подсказок }
//   z: { s: {уровень: звёзды}, f: {глава: свободных}, e: финал, u: потрачено склянок }
//   h: { l: {комната: свечи}, s, g, m, d: {что: 1}, i: вступление, u: потрачено усилений }
//   b: { shop, mg, mq: рекорды }, t: { z: когда включили подсказки заново, l: [закрытые] }
//     → складывается или большее из двух. Подсказки, склянки и усиления тратятся, поэтому хранится, сколько потрачено, а остаток считается:
//       иначе потраченное вернулось бы с другого устройства.
//   p: { shop, quest, merge, cur (начатая головоломка), end (развязка дома): [время, устройство, партия или null, { устройство: его ход, который эта партия уже видела }] }
//     → цельные, не складываются: остаётся та, в которую играли последней; null — закончена.
//   g: { d, z, h, b: когда этот раздел начали заново } — разделы только складываются, поэтому сброс — отметка времени: чья отметка позже, у того раздел
//     и берётся, прежнее не добавляется ни с одного устройства. С отметками запись — v: 2: версия 27 и раньше её не трогает и просит обновиться.
// Чего эта версия не знает, остаётся в записи как было. Повтор с теми же данными даёт тот же текст.
//
// alc:cl — { c: подпись кода, tz: когда включили подсказки заново, p: { партия: { t, s, m, f, n, z } } }:
//   g — отметки «начато заново», как в записи; ad: 1 — вошли по коду, записи ещё не видели: прогресс устройства добавится к ней, что бы ни говорили отметки.
//   t — время последнего хода (у сохранений до версии 26 его нет: 0, самое старое), s — чьи ходы эта партия уже видела, m: 1 — последний ход сделан здесь,
//   f: 1 — с этим кодом партия ещё не встречалась, n: 1 — после входа (или ждёт ответа игрока), z: 1 — начата заново нарочно.
// Партии разошлись (играли и тут, и там, не увидев друг друга):
//   при входе по коду или если здесь открыли устаревшую партию и сразу походили — игрок выбирает сам (clAsk), до ответа обе целы;
//   иначе — та, в которую играли последней. Вторая всегда остаётся в запасе: alc:bak.side = { партия: [время, она] }.
// Открытую партию, в которой уже сходили, облако не меняет: новое подхватится, когда игрок из неё выйдет (clNav).
const CL_V = 2, CL_ERA = ['d', 'z', 'h', 'b'], CL_SOFT = ['cur', 'end'];
let CLM = { p: {} };             // alc:cl
let clQuiet = false, clLate = false, clNoAsk = false, clSay = [];
const CLR = {}, CLW = {};        // партия, какой её записали в прошлый раз, и было ли в ней что терять
const CLT = {}, CL0 = {};        // ходили ли в неё, пока игра на экране; её время, когда игру открыли
const CLC = {}, CLWAIT = {};     // что лежит в облаке; чего пока не трогать
const CLASK = new Set();         // о чём спросить игрока
const clObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const clMax = (a, b) => Math.max(+a || 0, +b || 0);
const clMe = () => String(store.get('dev', '') || '').slice(0, 6);
const clP = (k) => CLM.p[k] || (CLM.p[k] = { t: 0 });
const clSaveM = () => store.set('cl', CLM);
const clWhen = (t) => (t ? 'играли ' + copyDate(t) : 'давно не играли');

// ---------- цельные партии ----------
// get — что хранится, worth — есть что терять, put — открыть эту (false — не читается: из более новой версии), open — она сейчас на экране
const CLG = {
  shop: {
    get: () => store.get('shop', null), worth: (s) => !!s && !s.closed && (s.day > 1 || s.brews > 0 || Object.keys(s.tech || {}).length > 0),
    put: (v) => { const S = shopSanitize(v); if (!S) return false; SHOP = S; Object.assign(SUI, { view: 'hub', m: null, logF: null, fresh: false, boil: null }); return store.set('shop', SHOP); },
    open: () => UI.tab === 'shop', q: 'Какую лавку продолжить?', it: 'Лавка', a: 'лавку', n1: 'Эту лавку',
    sum: (s) => ['День ' + s.day, goldN(s.gold) + ' · ' + RANKS[shopRank(s)][1]],
  },
  quest: {
    get: () => { const g = store.get('quest', null); return g && g.over ? null : g; }, worth: (g) => !!g && !g.over && (g.st > 0 || g.n > 0),
    put: (v) => { const g = v ? mqSanitize(v) : null; if (v && !g) return false; MQ.g = g; MQ.arm = MQ.from = null; MQ.ask = 0; if (!g && MG.view === 'run') MG.view = 'hub'; return store.set('quest', g); },
    open: () => UI.tab === 'merge' && MG.view === 'run', q: 'Какой поход продолжить?', it: 'Поход', a: 'поход', n1: 'Этот поход',
    sum: (g) => ['Этап ' + (g.st + 1) + ' из ' + MQ_N, (MQ_KINDS[g.kind] || { name: '' }).name + ' · жар ' + g.heat],
  },
  merge: {
    get: () => { const g = store.get('merge', null); return g && g.over ? null : g; }, worth: (g) => !!g && !g.over && g.n > 5,
    put: (v) => { const g = v ? mgSanitize(v) : null; if (v && !g) return false; MG.g = g; if (!g && MG.view === 'end') MG.view = 'hub'; return store.set('merge', g); },
    open: () => UI.tab === 'merge' && MG.view === 'end', q: 'Какую партию «Слияния» продолжить?', it: '«Слияние»', a: 'партию «Слияния»', n1: 'Эту партию',
    sum: (g) => [fmt(g.score) + ' ' + plural(g.score, 'очко', 'очка', 'очков'), 'Ход ' + g.n],
  },
  cur: {
    get: () => (store.get('puz', null) || {}).cur || null, worth: () => false,
    put: (v) => { let c = null; try { c = puzCurOk(v); } catch (e) { /* не читается */ } if (v && !c) return false; PUZ.cur = c; if (!c) PUZ.view = 'list'; return store.set('puz', PUZ); },
    open: () => UI.tab === 'puz' && PUZ.view === 'level',
  },
  end: {
    get: () => (store.get('home', null) || {}).end || null, worth: () => false,
    put: (v) => { if (v && !HOME_ENDS[v]) return false; HOME.end = v || ''; if (v) HOME.ends[v] = 1; return store.set('home', HOME); },
    open: () => UI.tab === 'home' && UI.over,
  },
};
const CL_KEYS = Object.keys(CLG);
// одинаковое по смыслу — одинаковый текст, в каком бы порядке ни лежали поля
const clCan = (v) => JSON.stringify(v === undefined ? null : v, (_, x) => (clObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const clStr = (v) => JSON.stringify(v === undefined ? null : v);
function clKnow(k) { const v = CLG[k].get(); CLR[k] = clStr(v); CLW[k] = CLG[k].worth(v); }

// партия записана: поменялась — это ход, запомнить время
function clMove(k, v) {
  const s = clStr(v), m = clP(k), G = CLG[k];
  if (s === CLR[k]) return false;
  const was = CLW[k], old = CLR[k]; CLR[k] = s; CLW[k] = G.worth(v);
  if (k === 'shop' && !v) { m.t = 0; delete m.m; clSaveM(); return true; }
  if (k === 'merge' && v && v.n === 0 && old === 'null') return false;   // пустое поле появилось само, ходов ещё нет
  if (CLW[k]) delete m.z; else if (was) m.z = 1;
  m.t = Math.max(Date.now(), (m.t || 0) + 1); m.m = 1; CLT[k] = 1; clSaveM();
  return true;
}
// что поменялось в хранилище (store.set, store.del). mile — веха: можно отправить, не дожидаясь сворачивания
const CLN = {};
function clWatch(k, v) {
  if (clQuiet || !COPY_KEYS.includes(k) || k === 'mgView') return;
  if (CLG[k]) { const last = clStr(v && v.over ? null : v); if (!clMove(k, last === 'null' ? null : v)) return; }
  if (k === 'puz') clMove('cur', (v && v.cur) || null);
  if (k === 'home') clMove('end', (v && v.end) || null);
  cloud.touch();
  const n = !v ? 0 : k === 'disc' ? v.found.length : k === 'puz' ? sum(Object.values(v.stars || {})) : k === 'shop' ? v.day : k === 'quest' ? v.st + 1 : undefined;
  if (n !== undefined) { if (CLN[k] !== undefined && CLN[k] !== n) cloud.save(); CLN[k] = n; }
}

// ---------- сколько подсказок, склянок и усилений получено за всё время ----------
const clGifts = (to) => sum(HOME_ROOMS.map((r) => sum(r.items.map((x, i) => (HOME.got[homeKey(r.id, i)] && x.get.to === to ? x.get.n : 0))))) + (HOME.got.end ? sum(HOME_END_GIFT.filter((g) => g.to === to).map((g) => g.n)) : 0);
const clHints = () => DISC_HINTS0 + Math.floor((DISC.found.length - BASE.length - DISC.sinceHint) / DISC_HINT_EVERY) + Math.floor(DISC.solved.length / DISC_RID_HINT) + clGifts('disc');
const clNew = () => DISC.found.length <= BASE.length && !DISC.mixes;
const clSpent = () => ({ d: clNew() ? null : clHints() - DISC.hints, z: clGifts('puz') - PUZ.aid, h: clGifts('merge') - MQ.best.gift });

// ---------- запись ----------
function clParse(text) {
  const d = JSON.parse(text); if (!clObj(d) || !(d.v >= 1)) return null; if (d.v > CL_V) return 'new';
  const o = (x) => (clObj(x) ? x : {}), strs = (x) => (Array.isArray(x) ? x.filter((y) => typeof y === 'string') : []);
  for (const k of ['d', 'z', 'h', 'b', 't', 'p', 'g']) d[k] = o(d[k]);
  d.d.f = strs(d.d.f); d.d.r = strs(d.d.r); d.d.o = strs(d.d.o); d.d.n = typeof d.d.n === 'string' ? d.d.n : ''; d.d.s = o(d.d.s);
  for (const k in d.d.s) d.d.s[k] = strs(d.d.s[k]);
  d.z.s = o(d.z.s); d.z.f = o(d.z.f); for (const k of ['l', 's', 'g', 'm', 'd']) d.h[k] = o(d.h[k]);
  for (const k of ['shop', 'mg', 'mq']) d.b[k] = o(d.b[k]);
  d.b.mq.wins = o(d.b.mq.wins); d.b.mq.ups = o(d.b.mq.ups); d.t.l = strs(d.t.l);
  for (const k in d.p) if (!Array.isArray(d.p[k]) || !Number.isFinite(d.p[k][0])) delete d.p[k];
  return d;
}
const clAdd = (list, more) => { const has = new Set(list); for (const x of more) if (!has.has(x)) { has.add(x); list.push(x); } return list; };
const clPairs = (a, b) => [...new Set((a.match(/.{4}/g) || []).concat(b))].sort().join('');
const clUp = (o, k, v) => { if ((+v || 0) > (+o[k] || 0)) o[k] = +v; };
// ---------- «начать заново» ----------
const clEra = (o, k) => (clObj(o.g) && Number.isFinite(o.g[k]) ? o.g[k] : 0);
// запись, где разделов, начатых здесь заново позже, уже нет
function clDrop(d) {
  const e = clParse('{"v":1}'); let out = d;
  for (const k of CL_ERA) if (clEra(CLM, k) > clEra(d, k)) { if (out === d) out = Object.assign({}, d, { g: Object.assign({}, d.g) }); out[k] = e[k]; out.g[k] = CLM.g[k]; out.v = CL_V; }
  return out;
}
// без кода отметки не нужны: войдут по коду — прогресс сложится, как при любом входе
function clRestart(keys) {
  if (!cloud.on()) return;
  if (!clObj(CLM.g)) CLM.g = {};
  for (const k of keys) CLM.g[k] = Math.max(Date.now(), clEra(CLM, k) + 1);
  clSaveM();
}
const CL_WIPE = {
  d: () => { DISC = discNew(); Object.assign(DUI, { sel: [], cat: 'all', lastNew: null, res: null, say: null, hint: 0 }); },
  z: () => { PUZ = puzNewState(); },
  h: () => { HOME = homeNew(); HM.room = ''; HM.say = []; },
  b: () => { SHOP_BEST = { days: 0, earned: 0, runs: 0, fin: 0 }; Object.assign(MG.best, { score: 0, top: 0, quint: 0, games: 0 }); MQ.best = { wins: {}, far: 0, runs: 0, ups: {}, heat: 1, gift: 0 }; },
};
// запись + всё, что есть на устройстве
function clJoin(was) {
  const d = was ? JSON.parse(JSON.stringify(clDrop(was))) : clParse('{"v":1}'), u = clSpent(), used = (o, n) => { if (n !== null && !(o.u >= n)) o.u = n; };
  clAdd(d.d.f, DISC.found); clAdd(d.d.r, Object.keys(DISC.rec)); clAdd(d.d.o, DISC.solved); d.d.n = clPairs(d.d.n, Object.keys(DISC.no));
  for (const k in DISC.say) d.d.s[k] = clAdd(d.d.s[k] || [], DISC.say[k]);
  clUp(d.d, 'e', DISC.fin); clUp(d.d, 'm', DISC.mixes); clUp(d.d, 'w', DISC.seenN); used(d.d, u.d);
  for (const k in PUZ.stars) clUp(d.z.s, k, PUZ.stars[k]);
  for (const k in PUZ.free) clUp(d.z.f, k, PUZ.free[k]);
  clUp(d.z, 'e', PUZ.fin); used(d.z, u.z);
  for (const k in HOME.lit) clUp(d.h.l, k, HOME.lit[k]);
  for (const [a, b] of [['s', 'seen'], ['g', 'got'], ['m', 'mem'], ['d', 'ends']]) for (const k in HOME[b]) if (HOME[b][k]) d.h[a][k] = 1;
  clUp(d.h, 'i', HOME.intro); used(d.h, u.h);
  for (const k in SHOP_BEST) clUp(d.b.shop, k, SHOP_BEST[k]);
  for (const k in MG.best) clUp(d.b.mg, k, MG.best[k]);
  for (const k of ['far', 'runs']) clUp(d.b.mq, k, MQ.best[k]);
  for (const k in MQ.best.wins) clUp(d.b.mq.wins, k, MQ.best.wins[k]);
  for (const k in MQ.best.ups) if (MQ.best.ups[k]) d.b.mq.ups[k] = 1;
  const tips = Object.keys(TIPS_SEEN), z = CLM.tz || 0;
  if (z > (d.t.z || 0)) { d.t.z = z; d.t.l = tips; } else if (z === (d.t.z || 0)) clAdd(d.t.l, tips);
  for (const k of CL_KEYS) {
    const m = clP(k), C = d.p[k]; if (CLWAIT[k] || (C && !(m.t > C[0]))) continue;
    const v = CLG[k].get(); if ((C || m.t > 0 || v) && (k !== 'shop' || v)) d.p[k] = [m.t, clMe(), v, Object.assign({}, m.s, { [clMe()]: m.t })];
  }
  return d;
}
// добавить на устройство то, чего здесь нет
function clTake(d) {
  for (const k in CLWAIT) delete CLWAIT[k];
  CLASK.clear();
  const adopt = CLM.ad; if (adopt) { CLM.g = Object.assign({}, d && d.g); delete CLM.ad; clSaveM(); }
  if (!d) { for (const k of CL_KEYS) clParty(k); return { any: false, full: false }; }
  let any = false, ok = true;
  const all = () => ({ disc: Object.assign(discPack(DISC), { no: clPairs('', Object.keys(DISC.no)) }), puz: PUZ, home: HOME, shopBest2: SHOP_BEST, mgBest: MG.best, mqBest: MQ.best, tips: TIPS_SEEN }), was = {}, a = all();
  for (const k in a) was[k] = clCan(a[k]);
  clQuiet = true;
  try {
    // на другом устройстве начали заново: здешнее — в запас, раздел — с нуля
    const gone = CL_ERA.filter((k) => clEra(d, k) > clEra(CLM, k));
    if (gone.length) {
      if (!clEmpty()) { copyKeep(); clSay.push('Игру начали заново на другом устройстве. Прежнее — в запасе, в настройках'); }
      if (!clObj(CLM.g)) CLM.g = {};
      for (const k of gone) { CL_WIPE[k](); CLM.g[k] = d.g[k]; }
      if (gone.includes('h')) for (const k in d.h.g) if (d.h.g[k]) HOME.got[k] = 1;   // от подарков зависит, сколько потрачено
      clKnow('cur'); clKnow('end');
    }
    d = clDrop(d);
    const u = clSpent(), more = (o, v) => Math.max(o === null ? -Infinity : o, Number.isFinite(v) ? v : -Infinity);
    // дом — первым: от подарков зависит, сколько всего получено
    for (const r of HOME_ROOMS) HOME.lit[r.id] = clamp(clMax(HOME.lit[r.id], d.h.l[r.id]), 0, 4);
    HOME.intro = clMax(HOME.intro, d.h.i) ? 1 : 0;
    for (const [p, q] of [['s', 'seen'], ['g', 'got'], ['m', 'mem'], ['d', 'ends']]) for (const k in d.h[p]) if (d.h[p][k]) HOME[q][k] = 1;
    Object.assign(HOME, homeSanitize(HOME));
    const n = DISC.found.length;
    const say = Object.assign({}, DISC.say); for (const k in d.d.s) say[k] = clAdd((say[k] || []).slice(), d.d.s[k]);
    const D = discSanitize(Object.assign({}, DISC, { found: clAdd(DISC.found.slice(), d.d.f), rec: Object.assign({}, DISC.rec, Object.fromEntries(d.d.r.map((k) => [k, 1]))), no: clPairs(d.d.n, Object.keys(DISC.no)), say, solved: clAdd(DISC.solved.slice(), d.d.o),
      fin: clMax(DISC.fin, d.d.e), mixes: clMax(DISC.mixes, d.d.m), seenN: clMax(DISC.seenN, d.d.w) }));
    if (D.found.length > n) D.sinceHint = (D.found.length - BASE.length) % DISC_HINT_EVERY;
    Object.assign(DISC, D);
    const ud = more(u.d, d.d.u); if (ud > -Infinity) DISC.hints = Math.max(0, clHints() - ud);
    for (const k in d.z.s) if (+k >= 1 && +k <= PUZ_LAST && [1, 2, 3].includes(d.z.s[k])) PUZ.stars[k] = clMax(PUZ.stars[k], d.z.s[k]);
    for (let c = 1; c <= PUZ_CHAPTERS.length; c++) if (d.z.f[c] > 0) PUZ.free[c] = Math.min(990, clMax(PUZ.free[c], d.z.f[c]));
    PUZ.fin = clMax(PUZ.fin, d.z.e) ? 1 : 0; PUZ.aid = clamp(clGifts('puz') - more(u.z, d.z.u), 0, 99);
    for (const k in SHOP_BEST) SHOP_BEST[k] = clMax(SHOP_BEST[k], d.b.shop[k]);
    for (const k in MG.best) MG.best[k] = clMax(MG.best[k], d.b.mg[k]);
    const q = MQ.best, Q = d.b.mq; q.far = Math.min(MQ_N, clMax(q.far, Q.far)); q.runs = clMax(q.runs, Q.runs);
    for (let h = 1; h <= 5; h++) if (Q.wins[h] > 0) q.wins[h] = clMax(q.wins[h], Q.wins[h]);
    for (const x of MQ_UPS) if (Q.ups[x.id]) q.ups[x.id] = 1;
    q.gift = clamp(clGifts('merge') - more(u.h, d.h.u), 0, 99);
    const z = CLM.tz || 0, cz = d.t.z || 0;
    if (cz >= z) { if (cz > z) { CLM.tz = cz; TIPS_SEEN = {}; } for (const k of d.t.l) TIPS_SEEN[k] = 1; }
    const b = all(); for (const k in b) if (clCan(b[k]) !== was[k]) { any = true; if (!store.set(k, b[k])) ok = false; }
    for (const k of CL_KEYS) if (clParty(k, d.p[k])) any = true;
    clSaveM();
  } finally { clQuiet = false; }
  if (CLASK.size) clAskSoon();
  return { any, full: !ok };
}
// одна партия: оставить свою, взять из облака, спросить. true — взяли новую
function clParty(k, C) {
  const m = clP(k), G = CLG[k], soft = CL_SOFT.includes(k), me = clMe();
  if (!C) { delete CLC[k]; return false; }
  const [ct, cd, cv] = C, cs = clObj(C[3]) ? C[3] : {}, v = G.get(), has = m.s || {};
  CLC[k] = C;
  const know = () => { m.s = Object.assign({}, m.s, cs, { [cd]: Math.max(ct, cs[cd] || 0) }); delete m.n; delete m.f; };
  const keep = () => { m.t = Math.max(m.t, ct + 1); m.m = 1; know(); return false; };
  const wait = () => { CLWAIT[k] = 1; return false; };
  const take = () => {
    // открыта под руками: не менять, пока игрок из неё не выйдет
    if (G.open() && ((CLT[k] && !m.n) || UI.over || SUI.boil || MG.busy || (UI.sheet && !$('#clBox')))) { clLate = true; CL0[k] = { t: m.t, m: m.m }; return wait(); }
    if (!clPut(k, cv, ct)) return wait();   // из более новой версии игры: здесь не открыть, в облаке не трогать
    know(); if (!soft && G.worth(cv) && !UI.sheet) clSay.push(G.it + ' — с другого устройства: ' + G.sum(cv)[0].toLowerCase());
    return true;
  };
  if (clCan(v) === clCan(cv)) { if (!m.m || m.t <= ct || m.f) { m.t = ct; if (cd !== me) delete m.m; } know(); return false; }
  const saw = (o, id, t) => o[id] !== undefined && o[id] >= t;
  if (cd === me ? ct <= m.t : saw(has, cd, ct)) { delete m.n; delete m.f; return false; }   // в облаке нового нет
  if (!(m.f ? v : m.m) || saw(cs, me, m.t)) return take();                                  // облако уже видело всё, что сыграно здесь
  // партии разошлись
  if (soft) return m.f || m.n ? (cv ? take() : keep()) : ct >= m.t ? take() : keep();
  const lw = G.worth(v), cw = G.worth(cv), first = m.f || m.n;
  if (!lw && !(m.z && !m.f)) return take();
  if (!cw && first) return keep();
  const stale = CLT[k] && CL0[k] && (!CL0[k].m || saw(cs, me, CL0[k].t));   // открыли уже устаревшую и сразу походили
  if (lw && cw && (first || stale)) { try { G.sum(cv); } catch (e) { return wait(); } m.n = 1; CLASK.add(k); return wait(); }
  if (ct >= m.t) { const t = m.t, r = take(); if (r) clKeep(k, v, t); return r; }
  if (cw) { clKeep(k, cv, ct); clSay.push(G.it + ': продолжаем последнюю. Та, что с другого устройства, — в запасе, в настройках'); }
  return keep();
}
// открыть партию v; время её последнего хода — t
function clPut(k, v, t) {
  const q = clQuiet, m = clP(k); clQuiet = true;
  let ok = false; try { ok = CLG[k].put(v ? JSON.parse(JSON.stringify(v)) : null); } catch (e) { ok = false; } finally { clQuiet = q; }
  if (!ok) return false;
  m.t = t; delete m.m; delete m.z; delete CLT[k]; CL0[k] = { t }; clKnow(k);
  return true;
}
// в запас: партия, которую не продолжили
function clKeep(k, v, t) {
  if (!CLG[k].worth(v)) return;
  const b = store.get('bak', null) || { app: 'alchemist', v: 1 }; b.side = Object.assign({}, b.side, { [k]: [t || 0, v] }); store.set('bak', b);
}

// ---------- экран ----------
let clDown = false, clT = 0;
for (const [ev, on] of typeof document === 'undefined' ? [] : [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) document.addEventListener(ev, () => { clDown = on; }, true);
const clBusy = () => !SPLASH.done || clDown || UI.over || SUI.boil || MG.busy || DUI.busy || DUI.land || DUI.sel.length > 1 || !!$('#fx').childElementCount;
// пришло новое: перерисовать, когда ничего не доигрывается и палец не на экране
function clFresh() {
  clearTimeout(clT);
  if (clBusy()) { clT = setTimeout(clFresh, 300); return; }
  const y = window.scrollY; render(); window.scrollTo(0, y);
  if (clSay.length && !document.hidden) { toast(clSay.join('. '), 4500); clSay = []; }
}
function clNav() { if (clLate && cloud.on()) { clLate = false; cloud.sync({}); } }
function clTipsReset() { CLM.tz = Math.max(Date.now(), (CLM.tz || 0) + 1); clSaveM(); }

const clEmpty = () => clNew() && !Object.keys(PUZ.stars).length && !MG.best.score && !MQ.best.runs && !CL_KEYS.some((k) => CLG[k].worth(CLG[k].get()));
const cloud = cloudMake({
  app: 'alc', max: 100000, get: (k, def) => store.get(k, def), del: (k) => store.del(k),
  set: (k, v) => { if (k === 'cloud' && v && v.code && v.code !== (store.get('cloud', null) || {}).code) clLogin(v.was); return store.set(k, v); },
  parse: clParse, text: (d) => JSON.stringify(d), join: clJoin, take: clTake, count: () => 0, less: (d) => d,
  busy: () => !!(SUI.boil || MG.busy || DUI.busy || DUI.land || DUI.sel.length > 1 || UI.over), empty: clEmpty, fresh: clFresh,
});
// вошли по коду: партии, которые есть и тут, и там, сами не решаются
function clLogin(sig) {
  for (const k of CL_KEYS) { const m = clP(k); m.n = 1; if (CLM.c !== sig) { m.f = 1; delete m.s; } }
  CLM.c = sig; CLM.ad = 1; clNoAsk = false; clSay = []; clSaveM();
}
function clVisit() { for (const k of CL_KEYS) { delete CLT[k]; CL0[k] = { t: clP(k).t, m: clP(k).m }; } clNoAsk = false; if (CLASK.size) clAskSoon(); }
function clStart() {
  const m = store.get('cl', null); if (clObj(m) && clObj(m.p)) CLM = m;
  for (const k of CL_KEYS) { if (!clObj(CLM.p[k])) CLM.p[k] = { t: 0 }; if (!Number.isFinite(CLM.p[k].t)) CLM.p[k].t = 0; clKnow(k); }
  // сравнивать с тем, что в памяти: порядок полей у прежних сохранений мог быть другим
  if (CLR.shop !== 'null' && SHOP) CLR.shop = clStr(SHOP);
  if (CLR.cur !== 'null') CLR.cur = clStr(PUZ.cur);
  clVisit(); storeWatch = clWatch;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) clVisit(); });
  cloud.start();
}

// ---------- выбор: какую партию продолжить ----------
let clAskT = 0;
function clAskSoon() {
  clearTimeout(clAskT);
  if (!CLASK.size || clNoAsk) return;
  if (document.hidden || clBusy() || UI.sheet) { clAskT = setTimeout(clAskSoon, 300); return; }
  clAsk();
}
function clAsk() {
  const k = [...CLASK][0]; if (!k) return;
  const G = CLG[k], m = clP(k), card = (v, t, name, a) => { const s = G.sum(v); return '<button type="button" class="pickb clp" data-a="clPick" data-k="' + k + '" data-w="' + a + '"><span class="grow"><small>' + name + '</small><b>' + esc(s[0]) + '</b><small>' + esc(s[1]) + '</small><small>' + esc(clWhen(t)) + '</small></span><i>Продолжить</i></button>'; };
  openSheet(G.q, '<p class="muted" style="margin-top:0">Здесь и в облаке — разные. Сложить их нельзя: выберите одну. Вторая останется в запасе, её можно вернуть в настройках.</p><div class="picks">'
    + card(G.get(), m.t, 'На этом устройстве', 'here') + card(CLC[k][2], CLC[k][0], 'В облаке', 'cloud') + '</div><button type="button" class="btn wide ghost" style="margin-top:12px" data-a="clAskNo">Решу позже</button>');
}
ACT.clAskNo = () => { clNoAsk = true; closeSheet(); };
ACT.clAskGo = () => { clNoAsk = false; closeSheet(); clAsk(); };
ACT.clPick = (el) => {
  const k = el.dataset.k, m = clP(k), G = CLG[k], C = CLC[k]; if (!C || !CLASK.has(k)) return;
  const v = G.get(), t = m.t;
  if (el.dataset.w === 'cloud') { if (!clPut(k, C[2], C[0])) { toast('Эта партия из новой версии игры. Обновите игру', 3000); return; } clKeep(k, v, t); } else { clKeep(k, C[2], C[0]); m.t = Math.max(Date.now(), C[0] + 1, t); m.m = 1; }
  m.s = Object.assign({}, m.s, C[3], { [C[1]]: C[0] }); CL0[k] = { t: m.t, m: m.m }; delete CLT[k]; delete m.n; delete m.f; delete CLWAIT[k]; CLASK.delete(k); clSaveM();
  sfx('clink'); closeSheet(); render(); cloud.touch(); cloud.sync({});
  toast('Продолжаем ' + G.a + '. Вторая — в запасе, в настройках', 3400);
  if (CLASK.size) setTimeout(clAskSoon, 600);
};
const clAskRow = () => (CLASK.size ? '<button type="button" class="btn wide" style="margin-top:4px" data-a="clAskGo">Выбрать, что продолжить</button>' : '');

// ---------- запас ----------
function clSideRows() {
  const s = (store.get('bak', null) || {}).side || {};
  return Object.keys(s).filter((k) => CLG[k] && CLG[k].worth(s[k][1])).map((k) => '<button type="button" class="btn wide ghost" style="margin-top:10px" data-a="clSide" data-k="' + k + '">Вернуть ' + CLG[k].a + ' из запаса · ' + esc(CLG[k].sum(s[k][1])[0].toLowerCase()) + '</button>').join('');
}
ACT.clSide = (el) => {
  const k = el.dataset.k, G = CLG[k], s = (store.get('bak', null) || {}).side[k], v = G.get(), has = G.worth(v);
  openSheet('Вернуть ' + G.a + '?', '<p style="margin-top:0">В запасе: <b>' + esc(G.sum(s[1]).join(' · ')) + '</b>.</p><p class="muted">' + (has ? 'Сейчас: ' + esc(G.sum(v).join(' · ')) + '. Поменяются местами: нынешнее останется в запасе.' : 'Продолжите с того же места.') + '</p><div class="btns"><button type="button" class="btn" data-a="closeSheet">Отмена</button><button type="button" class="btn pri" data-a="clSideGo" data-k="' + k + '">Вернуть</button></div>');
};
ACT.clSideGo = (el) => {
  const k = el.dataset.k, G = CLG[k], b = store.get('bak', null), s = b && b.side && b.side[k], v = G.get(), m = clP(k), t = m.t; if (!s) return;
  if (!clPut(k, s[1], Math.max(Date.now(), t + 1))) { toast('Не получилось: запас не читается', 3000); return; }
  m.m = 1; if (G.worth(v)) b.side[k] = [t, v]; else delete b.side[k]; store.set('bak', b); clSaveM();
  closeSheet(); sfx('clink'); render(); cloud.touch(); cloud.save(); toast('Готово: ' + G.sum(G.get())[0].toLowerCase());
};

// ---------- вход ----------
const CL_ICO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.02A4 4 0 0 1 17.5 18.5z"/></svg>';
function clBoxOn(again) {
  const el = $('#clBox'); if (!el) return;
  cloudBox(el, cloud, { ico: CL_ICO, done: (inn) => {
    render();
    if (inn && CLASK.size) { closeSheet(); clAsk(); return; }
    if (again) { const y = $('#sheet').scrollTop; again(); $('#sheet').scrollTop = y; } else closeSheet();
    toast(inn ? 'Готово: прогресс теперь общий для ваших устройств' : 'Код отключён. Прогресс остался здесь и в облаке', 3400);
  } });
}
// на пустой игре — вход одной строкой под полкой «Открытий»
const clHello = () => (cloud.on() || !clEmpty() ? '' : '<button type="button" class="clhi" data-a="clOpen">Играли на другом устройстве? <b>Войти по коду</b></button>');
ACT.clOpen = () => { sfx('tap'); openSheet('Войти по коду', '<div class="cl solo" id="clBox"></div>'); clBoxOn(null); $('.cl-in').focus(); };
