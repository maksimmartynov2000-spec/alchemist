// Игрок-бот для «Лавки»: играет как человек со средним опытом — не всегда догадывается, какое зелье поможет (err), часть варок промахивается (miss),
// покупает на рынке, изучает науку, ходит в походы. err и miss — доли ошибок с первой попытки; каждая новая попытка с тем же человеком — вдвое удачнее.
// Нужен тестам (tests/engine.js) и подбору баланса (tools/balance.js). В самой игре его нет.
function shopBot(W, S, o) {
  const { days = 150, miss = 0.2, seed = 1, err = 0, check = () => {}, onDay = () => {} } = o || {};
  const r = W.seedRnd(seed * 7717 + 3);
  const st = { works: {}, closed: 0, orders: 0, techDay: {}, folk: {}, gold: [], bad: 0, brews: 0, deals: 0, asked: 0, first: 0, sold: 0, left: 0, took: 0, cases: 0, sits: new Set(), dbl: 0, chain: 0, skip: {} };
  const stock = (S) => Object.keys(S.inv).filter((k) => !W.ingOpen(S, W.ING[W.keyId(k)]) || W.keyM(k)).map((k) => ({ k, c: Math.round(W.ING[W.keyId(k)].price * 0.6) }));
  const pool = (n) => W.marketPool(S, true).concat(stock(S).filter((p) => (S.inv[p.k] || 0) >= (n || 1)));
  const solve = (e, pure, n) => W.findSol(S, e, pool(n), W.shopSlots(S), pure);
  const cost = (b, n) => W.sum(b.keys.map((k) => { const lack = (n || 1) - (S.inv[k] || 0); return lack <= 0 ? 0 : W.keyM(k) || !W.ingOpen(S, W.ING[k]) ? 1e6 : lack * W.ingPrice(S, W.ING[k]); }));
  function cook(keys, n) {
    for (const k of keys) { const lack = n - (S.inv[k] || 0); if (lack > 0 && !W.shopBuy(S, k, lack).ok) return null; }
    S.pot = []; S.por = 1;
    for (const k of keys) check(W.shopPut(S, k), 'ингредиент ложится в котёл: ' + k);
    if (n > 1) check(W.shopPor(S, n) === n, 'порции: ' + n);
    st.brews++;
    const b = W.shopBrew(S);
    check(b && b.see.length > 0 && b.see.every((t) => typeof t === 'string' && t.length > 10), 'после варки видно, что вышло');
    return b;
  }
  // сварить на полку n зелий, которые принимает fit; sols — какие действия годятся
  function store(sols, fit, n, reserve, pure) {
    for (let g = 0; g < 8; g++) {
      const have = S.shelf.filter((p) => fit(p.v)).length;
      if (have >= n) return true;
      const por = Math.min(W.shopPorMax(S), W.shelfFree(S), n - have);
      if (por < 1) return false;
      let b = null, m = por;
      for (; m > 0 && !b; m--) b = sols.map((e) => solve(e, pure, m)).filter((x) => x && cost(x, m) < 1e6).sort((p, q) => cost(p, m) - cost(q, m))[0];
      m++;
      if (!b || S.gold - cost(b, m) < reserve || !cook(b.keys, m)) return false;
      W.shopShelve(S);
    }
    return false;
  }
  function morning() {
    if (S.meet !== null) W.shopMeet(S, r() < 0.5);
    if (S.case !== null) { st.cases++; const x = W.shopCase(S, r() < 0.5); check(x && x.t, 'случай у прилавка'); }
    if (S.fresh) { st.works[S.fresh] = S.day; S.fresh = null; }
    const rent = W.shopRent(S), keep = 40 + rent;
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
      const wash = S.work.m9 && !S.work.m9.done && r() < 0.5, m = wash ? 's' : 'g';
      const want = wash ? ['imbir', 'ovca', 'ognecvet', 'myata', 'sosulka', 'ledmokh', 'loskut', 'mysh', 'hameleon'] : null;
      if (want) for (const id of want) if (!S.inv[id] && W.ingOpen(S, W.ING[id]) && S.gold > keep + 40) W.shopBuy(S, id, 2);
      const c = Object.keys(S.inv).filter((k) => !W.keyM(k) && S.inv[k] >= (want ? 1 : 3) && (!want || want.includes(k)) && !W.jobWhy(S, k, m)).sort((a, b) => W.ING[b].price - W.ING[a].price);
      if (!c.length || !W.shopJob(S, want ? r.pick(c) : c[0], m, 99).ok) break;
    }
    const pl = W.PLACES.filter((p) => W.has(S, p.tech));
    while (pl.length && S.trips.length < W.tripMax(S)) { const p = r.pick(pl); if (S.gold - W.tripCost(S, p) < keep) break; const i = W.tripPotion(S, p); if (!W.shopTrip(S, p.id, i >= 0 && r() > err ? i : null).ok) break; }
    for (const of of S.offers.slice()) if (S.deals.length < 2 && W.LET[of.let].sol.some((x) => solve(x.e))) check(W.shopAccept(S, of.id).ok, 'заказ взят');
    for (const d of S.deals.slice()) {
      const L = W.LET[d.let], fit = (v) => W.sitJudge(L, v).ok;
      store(L.sol.map((x) => x.e), fit, d.n - d.got, keep / 2);
      for (let g = 0; g < 6; g++) { const i = S.shelf.findIndex((p) => fit(p.v)); if (i < 0) break; const x = W.shopDeliver(S, d.id, i); check(x && x.ok, 'сдали с полки'); if (x.done) { check(x.t.length > 10, 'ответ на заказ'); st.deals++; break; } }
    }
    for (const w of W.WORKS) {
      if (!S.work[w.id] || S.work[w.id].done || S.work[w.id].go || W.workLeft(S, w.id)) continue;
      w.needs.forEach((n, i) => {
        if (S.work[w.id].got[i] >= n.n || (w.gap && S.work[w.id].last === S.day)) return;
        const fit = (v) => W.workFit(n, v);
        if (!store(n.sol.map((x) => x.e), fit, 1, keep, n.pure)) return;
        const x = W.workGive(S, w.id, i, S.shelf.findIndex((p) => fit(p.v))); check(x.ok, 'Великая работа приняла зелье'); if (x.done) st.works[w.id] = S.day;
      });
    }
  }
  while (st.closed === 0 && S.day < days) {
    morning();
    W.shopOpen(S);
    let guard = 0;
    while (S.phase === 'day' && guard++ < 200) {
      if (S.fin) {
        const f = S.fin;
        check(typeof f.t === 'string' && !/undefined|NaN|[{}\[\]|]/.test(f.t + (f.side || '') + (f.bye || '')), 'карточка исхода: ' + f.t);
        if (f.k === 'ok') { st.sold++; if (f.clean) st.first++; if (f.e.length > 1) st.dbl++; if (f.end) st.folk[W.shopCur(S).folk] = S.day; }
        if (f.k === 'gone') st.left++;
        if (f.k === 'took') st.took++;
        if (S.ask) check(W.shopAnswer(S, r() < 0.5).t, 'ответ гостя');
        W.shopNext(S);
        continue;
      }
      const c = W.shopCur(S), s = W.sitOf(c);
      if (!c.bot) { c.bot = 1; st.orders++; if (c.sit && !c.fails) { st.sitN = (st.sitN || 0) + 1; st.sits.add(c.sit); if (s.need.length) st.chain++; } check(!/undefined|NaN|[{}\[\]|]/.test(c.txt), 'рассказ: ' + c.txt); }
      // догадался ли, что нужно; каждая неудача с этим человеком подсказывает
      const k = (c.fails || 0) + (c.asked ? 1 : 0), guess = r() >= err / 2 ** k;
      if (!guess && !c.asked && c.pat > 2 && r() < 0.3) { check(W.shopAskMore(S).ok && c.hint, 'расспросить'); st.asked++; continue; }
      const sols = s.sol.map((x) => ({ e: x.e, b: solve(x.e), p: x.e.length > 1 ? 1.4 : 1 })).filter((x) => x.b && cost(x.b) <= S.gold);
      const right = sols.sort((a, b) => b.p * c.pay - cost(b.b) - (a.p * c.pay - cost(a.b)))[0];
      if (guess && right) {
        const i = S.shelf.findIndex((p) => W.sitJudge(s, p.v).ok);
        if (i >= 0 && !S.deals.length) { const g = W.shopOffer(S, i); check(g && g.k !== 'no', 'с полки'); continue; }
      }
      if (!right || cost(right.b) > c.pay * 1.2 + 6) { const w = !right ? 'no' : 'dear'; st.skip[w] = (st.skip[w] || 0) + 1; W.shopSkip(S); continue; }
      let keys = right.b.keys;
      if (!guess) { const e = W.EFFS.map((x) => solve([x.id])).filter((x) => x && cost(x) <= S.gold); if (e.length) keys = r.pick(e).keys; }
      if (r() < miss / 2 ** (c.tried || 0)) { // промах с составом: два случайных ингредиента
        const m = W.shopAvail(S).filter((x) => W.ingPrice(S, x) * 2 <= S.gold), a = r.pick(m), b = r.pick(m);
        if (a && b && a !== b) { const z = cook([a.id, b.id], 1); if (z) { st.bad++; if (r() < 0.6 && W.shelfFree(S)) W.shopShelve(S); else W.shopPour(S); } if (st.bad > 3000) return st; if (r() < 0.7) continue; }
      }
      const b = cook(keys, 1);
      if (!b) { W.shopSkip(S); continue; }
      const g = W.shopOffer(S);
      check(!!g, 'зелье предложено');
      if (guess && !err) check(g.k === 'ok' || g.k === 'took', 'подобранный состав подходит: ' + (c.sit || c.folk) + ' ' + keys.join('+'));
      if (g.k === 'no') check(g.t.length > 10 && !/undefined|NaN|[{}\[\]|]/.test(g.t), 'ответ посетителя: ' + g.t);
      check(Number.isInteger(S.gold) && Number.isInteger(S.kn) && S.rep >= 0 && S.rep <= 100, 'золото и знания целые, репутация 0…100');
    }
    check(guard < 200, 'день кончается');
    if (S.closed) { st.closed = S.day; break; }
    while (S.shelf.length > 3 && W.shopSellShelf(S, 0));
    st.gold.push(S.gold);
    onDay(S);
    W.shopNextDay(S);
  }
  if (S.fresh) st.works[S.fresh] = S.day;
  return st;
}
const SHOP_NAMES = ['EFFS', 'EFF', 'ACT_MIN', 'ACT_SAY', 'NEAR_SAY', 'DUD_SAY', 'ING', 'INGS', 'METHODS', 'METHOD', 'REACTS', 'REACT', 'TECHS', 'TECH', 'BRANCHES', 'RANKS', 'WORKS', 'WORK', 'EVENTS', 'EV_WANT', 'CUSTOMERS', 'PLACES', 'PLACE', 'MEETS', 'FOLK', 'FOLKS', 'SITS', 'SIT', 'SIT_ERR', 'LETS', 'LET', 'sitFits', 'saySex', 'sayTgt', 'MOODS', 'CASES',
  'shopNew', 'shopSanitize', 'shopMorning', 'shopOpen', 'shopCur', 'shopBuy', 'shopPut', 'shopTake', 'shopPor', 'shopPorMax', 'shopPorCan', 'shopBrew', 'shopShelve', 'shopPour', 'shopOffer', 'shopNext', 'shopTurn', 'shopAskMore', 'shopCase', 'genOrder', 'genOffer', 'shopSkip', 'shopNextDay', 'shopLearn', 'shopScroll', 'scrollCost', 'scrollKn', 'shopRank', 'shopRent', 'shopDebt', 'shopSlots', 'shopVisitors', 'shopAvail',
  'shopAccept', 'shopDeliver', 'shopJob', 'shopJobUndo', 'shopPlant', 'shopPick', 'shopTrip', 'shopMeet', 'shopAnswer', 'shopSellShelf', 'shopReward', 'workGive', 'workLeft', 'workFit', 'worksDone', 'folkDone', 'folkDoneN', 'folkOrder', 'folkQueue', 'techState', 'techN', 'has',
  'jobMax', 'jobSize', 'jobWhy', 'jobVec', 'jobOut', 'methodVec', 'methodsOf', 'ingVec', 'ingOpen', 'ingPrice', 'keyId', 'keyM', 'canGrow', 'growDays', 'growN', 'tripMax', 'tripCost', 'tripDays', 'tripN', 'tripPotion', 'tripFit', 'shelfCap', 'shelfFree', 'brewCalc', 'actOf', 'potionName', 'potionMore', 'sitJudge', 'sitSolve', 'sitOf', 'findSol', 'marketPool', 'richPool', 'eventFor', 'rxText', 'seedRnd', 'sum'];
module.exports = { shopBot, SHOP_NAMES };
