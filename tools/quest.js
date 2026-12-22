#!/usr/bin/env node
'use strict';
// Баланс похода «Слияния»: node tools/quest.js [походов] [жар] [первое зерно] — четыре процесса; доля прошедших каждый этап и польза усилений
const path = require('path'), { fork } = require('child_process');
const load = require('../tests/load.js').load;
if (process.send) {
  const W = load(['MG_W', 'MG_H', 'mgNb', 'mqNew', 'mqPlace', 'mqTool', 'mqPick', 'mqGroup', 'mqHas', 'mqIs', 'mqFeeds', 'mqCools', 'MQ_FURN', 'seedRnd']), bot = require('../tests/questbot.js');
  process.on('message', ({ from, n, heat }) => { const out = []; for (let k = 0; k < n; k++) { const s = bot(W, W.mqNew(heat, (from + k) * 7717 + 3), { seed: from + k }); out.push(s); } process.send(out); process.exit(0); });
} else {
  const n = +process.argv[2] || 80, heat = +process.argv[3] || 1, from = +process.argv[4] || 1, P = 4, all = [], t0 = Date.now(); let left = P;
  for (let i = 0; i < P; i++) { const c = fork(path.resolve(__filename)); c.send({ from: from + i * Math.ceil(n / P), n: Math.ceil(n / P), heat }); c.on('message', (r) => { all.push(...r); if (!--left) done(); }); }
  const done = () => {
    const pc = (a, b) => (b ? (100 * a / b).toFixed(0) + '%' : '—'), kinds = {}, ups = {};
    for (const s of all) { s.stages.forEach((q) => { const k = (kinds[q.kind] = kinds[q.kind] || [0, 0, 0]); k[0]++; k[1]++; k[2] += q.left; }); const k = (kinds[s.kind] = kinds[s.kind] || [0, 0, 0]); k[0]++; if (s.over === 'win') k[1]++; else if (s.why === 'full') k[3] = (k[3] || 0) + 1; new Set(s.picks).forEach((id) => { const u = (ups[id] = ups[id] || [0, 0, 0]); u[0]++; if (s.over === 'win') u[1]++; u[2] += s.st; }); }
    console.log(`жар ${heat}: походов ${all.length}, дошли до печи ${pc(all.filter((s) => s.st === 6).length, all.length)}, победы ${pc(all.filter((s) => s.over === 'win').length, all.length)}, ходов в среднем ${(all.reduce((a, s) => a + s.n, 0) / all.length).toFixed(0)}, ${((Date.now() - t0) / 1000).toFixed(0)} с`);
    console.log('этапы (пройдено, запас ходов): ' + Object.entries(kinds).map(([k, v]) => `${k} ${pc(v[1], v[0])} (${v[1] ? (v[2] / v[1]).toFixed(1) : '—'}${v[3] ? ', тесно ' + v[3] : ''})`).join(', '));
    if (process.argv[5] !== '-') console.log('усиления (победы среди взявших): ' + Object.entries(ups).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([k, v]) => `${k} ${pc(v[1], v[0])}/${v[0]}`).join(', '));
  };
}
