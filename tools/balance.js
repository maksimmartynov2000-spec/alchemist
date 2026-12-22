// Баланс «Лавки»: N партий ботом. node tools/balance.js 12 200 0.3  (партий, дней, доля промахов)
const path = require('path');
const { load } = require(path.join(__dirname, '..', 'tests', 'load.js'));
const { shopBot, SHOP_NAMES } = require(path.join(__dirname, '..', 'tests', 'shopbot.js'));
const W = load(SHOP_NAMES);
const [N, D, M] = [+(process.argv[2] || 8), +(process.argv[3] || 150), +(process.argv[4] || 0.3)];
const med = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : '—'; };
const all = [], t0 = Date.now(), fails = {}, snap = {};
const K0 = +(process.argv[5] || 0); // с какого зерна начинать: части можно гонять одновременно
for (let k = K0 + 1; k <= K0 + N; k++) {
  const S = W.shopNew(k * 977); W.shopMorning(S);
  const st = shopBot(W, S, { days: D, miss: M, seed: k, check: (c, m) => { if (!c) fails[m] = (fails[m] || 0) + 1; },
    onDay: (s) => { if ([1, 3, 5, 8, 12, 20, 30, 45, 60, 90, 120, 150, 180].includes(s.day)) (snap[s.day] = snap[s.day] || []).push([s.gold, s.kn, s.rep, W.techN(s), W.folkDoneN(s), W.worksDone(s), s.today.inc, s.today.spent, s.today.rent, s.orders.length]); } });
  st.S = S; all.push(st);
}
console.log('партий', N, 'дней', D, 'промахи', M, 'время', ((Date.now() - t0) / 1000).toFixed(1) + ' с');
console.log('разорились:', all.filter((s) => s.closed).map((s) => s.closed).join(', ') || 'никто');
console.log('день | золото знания репут. наука истории работы | доход траты аренда посет. (медианы)');
for (const d of Object.keys(snap)) console.log(String(d).padStart(4), '|', snap[d][0].map((_, i) => String(med(snap[d].map((x) => x[i]))).padStart(6)).join(' '), '| мин. золото', Math.min(...snap[d].map((x) => x[0])));
for (const w of W.WORKS) console.log(w.title.padEnd(22), all.map((s) => s.works[w.id] || '—').join(' '));
console.log('первая работа — день', all.map((s) => Math.min(...Object.values(s.works), 999)).join(' '));
console.log('варок', med(all.map((s) => s.brews)), 'заказов невыполнимых', all.reduce((a, s) => a + s.unsat, 0), 'из', all.reduce((a, s) => a + s.orders, 0), 'больших сдано', med(all.map((s) => s.deals)), 'истории', all.map((s) => Object.keys(s.folk).length).join(' '));
if (Object.keys(fails).length) console.log('ОШИБКИ', fails);
