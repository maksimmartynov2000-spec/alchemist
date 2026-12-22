// Игрок-бот для «Лавки»: играет как человек со средним опытом — часть варок промахивается (miss), покупает на рынке, изучает науку, ходит в походы.
// err — как игрок понимает рассказ посетителя: 0 — всегда верно, 1 — как человек (иногда путает свойство, на ступень ошибается в силе, пропускает «и чтобы не…»),
// а потом поправляется по ответам посетителя.
// Нужен тестам (tests/engine.js) и подбору баланса (tools/balance.js). В самой игре его нет.
function shopBot(W, S, o) {
  const { days = 150, miss = 0.3, seed = 1, err = 0, check = () => {}, onDay = () => {} } = o || {};
  const r = W.seedRnd(seed * 7717 + 3);
  const st = { works: {}, closed: 0, unsat: 0, orders: 0, techDay: {}, folk: {}, gold: [], bad: 0, brews: 0, deals: 0, lost: 0, low: 0, asked: 0, first: 0, sold: 0, left: 0, cases: 0, skip: {} }; // skip — почему отказали
  // что игрок понял из рассказа
  const T = W.TIERS;
  function hear(req) {
    if (!err) return req.map((q) => ({ ...q }));
    const out = [];
    req.forEach((q, i) => {
      if (i && r() < 0.12 * err) return; // пропустил мимо ушей
      const z = { ...q };
      if (!z.no) {
        if (!i && r() < 0.05 * err) { const o = W.seedRnd(S.day * 91 + S.oi * 7 + seed)(); z.ax = (z.ax + 1 + (o < 0.5 ? 0 : 1)) % 3; }
        const x = r();
        if (x < 0.13 * err) z.min = T[Math.max(0, W.tierOf(z.min) - 1)]; else if (x < 0.25 * err) z.min = T[Math.min(4, W.tierOf(z.min) + 1)];
        delete z.max;
      }
      if (!i || !out.some((p) => p.ax === z.ax)) out.push(z);
    });
    if (req[0].max && r() > 0.12 * err) out[0].max = out[0].min + 2;
    return out;
  }
  // поправился по ответу: главное неверно — понял верно, иначе — первое, на что пожаловались
  function learn(got, req, v) {
    const m = W.reqMiss(req, v)[0];
    if (!m) return got;
    const rest = got.filter((q) => (m.i ? q.ax !== m.q.ax : q !== got[0]));
    const fix = { ...m.q };
    return m.i ? rest.concat([fix]) : [fix].concat(rest.filter((q) => q.ax !== fix.ax));
  }

  // состав из запасов и рынка: запасы дешевле (они уже куплены), количество проверяем и при нехватке убираем ингредиент из набора
  // (набор запасов — утренний, чтобы таблица подбора строилась раз в день)
  let stockKeys = [];
  function plan(req) {
    const m = W.marketPool(S, true);
    const have = stockKeys.map((k) => ({ k, v: W.ingVec(k), c: Math.round(W.ING[W.keyId(k)].price * 0.6) }));
    for (const pool of have.length ? [m.concat(have), m] : [m]) {
      const b = W.findBrew(S, req, pool, W.shopSlots(S), req.some((q) => q.min > 14) ? 20 : 15);
      if (!b) continue;
      const cnt = {}; b.keys.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
      if (Object.keys(cnt).every((k) => m.some((p) => p.k === k) || (S.inv[k] || 0) >= cnt[k])) { b.cnt = cnt; return b; }
    }
    return null;
  }
  const cost = (b) => W.sum(Object.keys(b.cnt).map((k) => { const lack = b.cnt[k] - (S.inv[k] || 0); return lack > 0 ? lack * W.ingPrice(S, W.ING[k]) : 0; }));
  function cook(b, por) {
    for (const k in b.cnt) { const lack = b.cnt[k] * por - (S.inv[k] || 0); if (lack > 0 && !W.shopBuy(S, k, lack).ok) return false; }
    S.pot = []; S.por = 1;
    for (const k of b.keys) check(W.shopPut(S, k), 'ингредиент ложится в котёл');
    check(W.shopPor(S, por) === por, 'порции: ' + por);
    st.brews++;
    return !!W.shopBrew(S);
  }
  // сварить на полку n зелий под требование; варим, пока хватает золота
  function stock(req, n, reserve) {
    for (let g = 0; g < 8 && n > 0; g++) {
      const have = S.shelf.filter((p) => W.orderOk({ req }, p.v)).length;
      if (have >= n) return true;
      const b = plan(req); if (!b) return false;
      const por = Math.min(W.shopPorMax(S), W.shelfFree(S), n - have);
      if (por < 1) return false;
      let c = 0; for (const k in b.cnt) { const lack = b.cnt[k] * por - (S.inv[k] || 0); if (lack > 0) { if (W.ING[k] && W.ingOpen(S, W.ING[k])) c += lack * W.ingPrice(S, W.ING[k]); else c += 1e6; } }
      let p2 = por; if (c >= 1e6) { p2 = 1; c = cost(b); }
      if (S.gold - c < reserve) return false;
      if (!cook(b, p2)) return false;
      W.shopShelve(S);
    }
    return S.shelf.filter((p) => W.orderOk({ req }, p.v)).length >= n;
  }
  function morning() {
    if (S.meet !== null) W.shopMeet(S, r() < 0.5);
    if (S.case !== null) { st.cases++; const x = W.shopCase(S, r() < 0.5); check(x && x.t, 'случай у прилавка'); }
    if (S.fresh) { st.works[S.fresh] = S.day; S.fresh = null; }
    stockKeys = Object.keys(S.inv).filter((k) => S.inv[k] >= 3 && !W.ingOpen(S, W.ING[k] || { kind: 'w' })).slice(0, 12);
    const rent = W.shopRent(S), keep = 40 + rent;
    // наука: самое дешёвое из доступного
    for (let g = 0; g < 3; g++) {
      const c = W.TECHS.filter((t) => W.techState(S, t) === 'open' && S.kn >= t.kn && S.gold - t.gold >= keep).sort((a, b) => a.row - b.row || (r() - 0.5));
      if (!c.length) break;
      const t = c[0], x = W.shopLearn(S, t.id, t.fork ? r.pick(t.fork).id : undefined);
      check(x.ok, 'наука: ' + t.id); st.techDay[t.id] = S.day;
    }
    if (S.gold - W.scrollCost(S) > keep * 2 && S.gold > 6 * S.kn) check(W.shopScroll(S).ok, 'рукопись');
    S.beds.forEach((b, i) => { if (b && !b.left) W.shopPick(S, i); });
    S.beds.forEach((b, i) => {
      if (b) return;
      const c = W.INGS.filter((x) => W.canGrow(S, x.id) && (S.inv[x.id] || (W.ingOpen(S, x) && S.gold > keep + W.ingPrice(S, x)))).sort((a, b2) => b2.price - a.price);
      if (!c.length) return;
      const x = c[Math.min(c.length - 1, r.int(0, 2))];
      if (!S.inv[x.id]) W.shopBuy(S, x.id, 1);
      check(W.shopPlant(S, i, x.id).ok, 'посадка');
    });
    while (S.jobs.length < W.jobMax(S)) {
      const c = Object.keys(S.inv).filter((k) => !W.keyM(k) && S.inv[k] >= 3 && !W.jobWhy(S, k, 'g')).sort((a, b) => W.ING[b].price - W.ING[a].price);
      if (!c.length || !W.shopJob(S, c[0], 'g', 99).ok) break;
    }
    const pl = W.PLACES.filter((p) => W.has(S, p.tech));
    while (pl.length && S.trips.length < W.tripMax(S)) { const p = r.pick(pl); if (S.gold - W.tripCost(S, p) < keep) break; const i = W.tripPotion(S, p); if (!W.shopTrip(S, p.id, i >= 0 && r() > 0.3 * err ? i : null).ok) break; }
    for (const of of S.offers.slice()) if (S.deals.length < 2 && plan(of.req)) { check(W.shopAccept(S, of.id).ok, 'заказ взят'); }
    for (const d of S.deals.slice()) { stock(d.req, d.n - d.got, keep / 2); for (let g = 0; g < 6; g++) { const i = S.shelf.findIndex((p) => W.orderOk(d, p.v)); if (i < 0) break; const x = W.shopDeliver(S, d.id, i); check(x && x.ok, 'сдали с полки'); if (x.done) { st.deals++; break; } } }
    for (const w of W.WORKS) {
      if (!S.work[w.id] || S.work[w.id].done || S.work[w.id].go || W.workLeft(S, w.id)) continue;
      w.needs.forEach((n, i) => {
        if (S.work[w.id].got[i] >= n.n || (w.gap && S.work[w.id].last === S.day)) return;
        if (!stock(n.r, 1, keep)) return;
        const x = W.workGive(S, w.id, i, S.shelf.findIndex((p) => n.r.every((q) => W.reqOk(q, p.v)))); check(x.ok, 'Великая работа приняла зелье'); if (x.done) { st.works[w.id] = S.day; }
      });
    }
  }
  // предложили: взял, торгуется или ждёт дальше
  function offer(from) {
    const g = W.shopOffer(S, from);
    if (!g) return null;
    if (g.ok) { st.sold++; if (g.first) st.first++; if (g.fin) st.folk[g.folk] = S.day; return g; }
    check(typeof g.hint === 'string' && g.hint.length > 5 && !/undefined|NaN|\{/.test(g.hint), 'ответ посетителя — словами: ' + g.hint);
    if (g.near) { if (r() < 0.5 || W.shopCur(S).pat <= 0) { const l = W.shopLow(S); check(l.ok, 'взял дешевле'); st.low++; return l; } if (from !== undefined) W.shopKeep(S); }
    return g;
  }
  const heard = {};
  while (st.closed === 0 && S.day < days) {
    morning();
    W.shopOpen(S);
    while (S.phase === 'day') {
      const c = W.shopCur(S);
      if (heard.c !== c) { heard.c = c; st.orders++; if (!W.findBrew(S, c.req, W.marketPool(S, false), W.shopSlots(S))) st.unsat++; }
      if (heard.o !== c) { heard.o = c; heard.r = hear(c.req); }
      const sh = S.shelf.findIndex((p) => W.orderOk({ req: heard.r }, p.v));
      if (sh >= 0 && !S.deals.length) {
        const v = S.shelf[sh].v, g = offer(sh);
        if (!err) check(g.ok, 'с полки');
        if (!g.ok) heard.r = learn(heard.r, c.req, v);
        if (S.ask) W.shopAnswer(S, r() < 0.5); continue;
      }
      if (err && !c.asked && c.tried && c.pat > 2 && r() < 0.2) { check(W.shopAskMore(S).ok && c.hint, 'расспросить'); st.asked++; heard.r = c.req.map((q) => ({ ...q })); continue; }
      const b = plan(heard.r);
      if (!b || S.gold < cost(b) || (!c.folk && cost(b) > c.pay * 0.95)) { const w = !b ? 'no' : S.gold < cost(b) ? 'gold' : c.mood === 'poor' ? 'poor' : c.fails ? 'fail' : 'dear'; st.skip[w] = (st.skip[w] || 0) + 1; W.shopSkip(S); continue; }
      if (r() < miss && c.pat > 1) {
        // промах: один ингредиент не тот
        const ks = Object.keys(S.inv).filter((k) => S.inv[k] > 1);
        if (ks.length > 1) { S.pot = []; S.por = 1; W.shopPut(S, r.pick(ks)); W.shopPut(S, r.pick(ks)); if (S.pot.length === 2) { W.shopBrew(S); st.bad++; const x = r() < 0.4 || W.orderOk(c, S.brew.v) ? offer() : null; if (S.brew) { if (r() < 0.5 && W.shelfFree(S)) W.shopShelve(S); else W.shopPour(S); } if (x && !x.ok && x.left) st.left++; if (S.ask) W.shopAnswer(S, r() < 0.5); continue; } S.pot = []; }
      }
      if (!cook(b, 1)) { W.shopSkip(S); continue; }
      const v = S.brew.v, g = offer();
      if (!err) check(g.ok, 'подобранный состав подходит, зелье отдано');
      if (!g.ok) { heard.r = learn(heard.r, c.req, v); const x = W.shelfFree(S) ? W.shopShelve(S) : W.shopPour(S); if (x.left) st.left++; }
      if (S.ask) W.shopAnswer(S, r() < 0.5);
      check(Number.isInteger(S.gold) && Number.isInteger(S.kn) && S.rep >= 0 && S.rep <= 100, 'золото и знания целые, репутация 0…100');
    }
    if (S.closed) { st.closed = S.day; break; }
    while (S.shelf.length > 3 && W.shopSellShelf(S, 0));
    st.gold.push(S.gold);
    onDay(S);
    W.shopNextDay(S);
  }
  if (S.fresh) st.works[S.fresh] = S.day;
  return st;
}
const SHOP_NAMES = ['ING', 'INGS', 'METHODS', 'METHOD', 'REACTS', 'REACT', 'TECHS', 'TECH', 'BRANCHES', 'RANKS', 'WORKS', 'WORK', 'EVENTS', 'CUSTOMERS', 'PLACES', 'PLACE', 'MEETS', 'FOLK', 'FOLKS', 'TIERS', 'tierOf', 'dirC', 'SITS', 'SIT_BY', 'sitFits', 'saySex', 'MOODS', 'CASES', 'EXTRA_SAY', 'NO_SAY', 'MISS_SAY', 'ASK_SAY', 'THANKS', 'DEAL_SAY', 'NOBLE_SAY',
  'shopNew', 'shopSanitize', 'shopMorning', 'shopOpen', 'shopCur', 'shopBuy', 'shopPut', 'shopTake', 'shopPor', 'shopPorMax', 'shopPorCan', 'shopBrew', 'shopShelve', 'shopPour', 'shopGive', 'shopOffer', 'shopLow', 'shopKeep', 'shopAskMore', 'shopCase', 'reqMiss', 'missText', 'nearOk', 'askText', 'genReq', 'genOrder', 'genOffer', 'shopSkip', 'shopNextDay', 'shopLearn', 'shopScroll', 'scrollCost', 'scrollKn', 'shopRank', 'shopRent', 'shopDebt', 'shopSlots', 'shopVisitors',
  'shopAccept', 'shopDeliver', 'shopJob', 'shopJobUndo', 'shopPlant', 'shopPick', 'shopTrip', 'shopMeet', 'shopAnswer', 'shopSellShelf', 'shopReward', 'workGive', 'workLeft', 'worksDone', 'folkDone', 'folkDoneN', 'folkOrder', 'techState', 'techN', 'has',
  'jobMax', 'jobSize', 'jobWhy', 'jobVec', 'jobOut', 'methodVec', 'methodsOf', 'ingVec', 'ingOpen', 'ingPrice', 'keyId', 'keyM', 'canGrow', 'growDays', 'growN', 'tripMax', 'tripCost', 'tripDays', 'tripN', 'tripPotion', 'shelfCap', 'shelfFree', 'brewCalc', 'potionName', 'reqOk', 'orderOk', 'reqText', 'reqP', 'findBrew', 'marketPool', 'richPool', 'eventFor', 'rxText', 'seedRnd', 'sum'];
module.exports = { shopBot, SHOP_NAMES };
