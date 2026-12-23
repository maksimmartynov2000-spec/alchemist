// Подбор уровней «Головоломок»: node tools/puzgen.js → src/js/39-puz-levels.js (минуты две, четыре процесса).
// Для каждого уровня перебирает сотни вариантов и берёт самый строгий: решение есть, наугад почти не выходит, правило главы мешает.
// node tools/puzgen.js show — показать, что получилось. node tools/puzgen.js 12 47 — подобрать заново только эти уровни.
const path = require('path'), fs = require('fs'), { fork } = require('child_process');
const { load } = require('../tests/load.js');
const FILE = path.join(__dirname, '..', 'src', 'js', '39-puz-levels.js');
const M = (steps, traps, min, luck, x) => ({ steps, traps, min, luck, band: [2, 9], pal: 7, dbl: 0, ...x });
const B = (n, outs, rules, min, x) => ({ n, outs, rules, min, band: [1, 6], ...x });
// задания по уровням; t — заданная цель (последние уровни глав)
const SPEC = [
  // 1. Расчёт
  M(2, 1, [2, 2], 0.6, { band: [2, 3] }), M(3, 2, [3, 3], 0.4, { band: [2, 4] }), M(4, 2, [4, 4], 0.25, { band: [3, 5] }), M(4, 3, [4, 4], 0.16, { band: [3, 6] }), M(5, 3, [5, 5], 0.12, { dbl: 0.2 }),
  M(5, 4, [5, 6], 0.08, { dbl: 0.25 }), M(6, 4, [6, 6], 0.05, { dbl: 0.25 }), M(6, 4, [6, 7], 0.035, { dbl: 0.25, goal2: 0.5 }), M(7, 4, [7, 8], 0.02, { dbl: 0.3, stock: 14 }), M(8, 5, [8, 9], 0.012, { dbl: 0.3, stock: 14, t: 'ugolek' }),
  // 2. Тесный стол
  M(4, 1, [3, 5], 0.6, { cap: 2, band: [2, 6], bite: 1.2 }), M(4, 1, [4, 5], 0.4, { cap: 2, bite: 1.4 }), M(5, 1, [5, 5], 0.25, { cap: 2, bite: 1.5 }), M(5, 2, [5, 6], 0.15, { cap: 2, dbl: 0.2 }), M(6, 2, [6, 7], 0.1, { cap: 3, dbl: 0.3 }),
  M(6, 3, [6, 7], 0.06, { cap: 3, dbl: 0.3 }), M(7, 2, [7, 8], 0.045, { cap: 3, dbl: 0.3, stock: 14 }), M(7, 3, [7, 8], 0.03, { cap: 3, dbl: 0.35, stock: 14 }), M(8, 3, [8, 9], 0.018, { cap: 3, dbl: 0.3, stock: 14 }), M(9, 3, [9, 10], 0.01, { cap: 4, dbl: 0.35, stock: 16, t: 'govor', band: [2, 12] }),
  // 3. Без этикеток
  B(3, 2, 2, [2, 2]), B(4, 3, 4, [3, 3]), B(4, 2, 4, [3, 4]), B(4, 2, 3, [3, 4], { blank: 1 }), B(4, 2, 5, [3, 4], { help: 1, dose: 2 }),
  B(5, 3, 5, [3, 4], { dup: 1 }), B(5, 3, 7, [4, 4]), B(5, 3, 7, [4, 5], { dose: 2 }), B(5, 2, 6, [4, 5], { blank: 1, help: 1 }), B(6, 3, 8, [5, 5], { dup: 1, dose: 3 }),
  // 4. Скоропортящееся
  M(4, 0, [3, 4], 0.7, { life: 2, band: [2, 6], bite: 1.15, lifeN: 1 }), M(4, 1, [4, 5], 0.35, { life: 2, bite: 1.4 }), M(5, 1, [5, 6], 0.2, { life: 3, bite: 1.6 }), M(5, 2, [5, 6], 0.12, { life: 3, dbl: 0.2 }), M(6, 2, [6, 7], 0.09, { life: 3, dbl: 0.2 }),
  M(6, 3, [6, 7], 0.06, { life: 3, dbl: 0.25 }), M(7, 2, [7, 8], 0.045, { life: 4, dbl: 0.3, stock: 14 }), M(7, 3, [7, 8], 0.03, { life: 4, dbl: 0.3, stock: 14 }), M(8, 3, [8, 9], 0.018, { life: 4, dbl: 0.3, stock: 14, lifeN: 3 }), M(9, 3, [9, 10], 0.01, { life: 5, dbl: 0.3, stock: 16, lifeN: 3, t: 'chasy', band: [2, 14] }),
  // 5. Кляксы
  M(3, 1, [3, 4], 0.6, { blot: 2, band: [2, 5] }), M(4, 1, [4, 5], 0.45, { blot: 2 }), M(4, 2, [4, 6], 0.3, { blot: 2 }), M(4, 2, [4, 6], 0.3, { blot: 3 }), M(5, 2, [5, 7], 0.2, { blot: 3 }),
  M(5, 2, [5, 7], 0.2, { blot: 3, dbl: 0.15, stock: 13 }), M(6, 2, [6, 8], 0.16, { blot: 3, dbl: 0.2, stock: 14 }), M(6, 3, [6, 8], 0.12, { blot: 3, dbl: 0.2, stock: 14 }), M(6, 2, [7, 9], 0.14, { blot: 3, dbl: 0.25, stock: 15 }), M(7, 3, [7, 10], 0.08, { blot: 3, dbl: 0.25, stock: 16, t: 'klyuch', band: [2, 14] }),
  // 6. Всё сразу
  M(6, 2, [6, 7], 0.08, { cap: 3, life: 2, dbl: 0.2, bite: 1.3 }), M(5, 2, [5, 7], 0.12, { cap: 3, blot: 2, dbl: 0.15, bite: 1.2 }), M(5, 2, [5, 7], 0.12, { life: 2, blot: 2, dbl: 0.15, bite: 1.2 }), B(6, 4, 8, [4, 5], { dup: 1, blank: 1, help: 1, dose: 3 }), M(7, 3, [7, 8], 0.03, { cap: 3, life: 3, dbl: 0.25, bite: 1.4, stock: 14 }),
  M(6, 2, [6, 9], 0.14, { cap: 3, blot: 2, dbl: 0.25, bite: 1.1, stock: 14 }), M(6, 2, [6, 8], 0.1, { life: 2, blot: 3, dbl: 0.2, bite: 1.2, stock: 14 }), M(8, 3, [8, 9], 0.012, { cap: 3, life: 4, dbl: 0.3, bite: 1.4, stock: 16, lifeN: 3 }), M(6, 2, [6, 9], 0.08, { cap: 3, life: 2, blot: 2, dbl: 0.2, bite: 1.1, stock: 15 }), M(8, 3, [8, 11], 0.05, { cap: 4, life: 3, blot: 3, dbl: 0.25, bite: 1.1, stock: 18, lifeN: 3, t: 'magist', band: [2, 20] }),
  // 7. Двойной заказ
  M(3, 1, [3, 4], 0.45, { two: 1, band: [1, 4] }), M(4, 1, [4, 5], 0.3, { two: 1, band: [2, 6] }), M(4, 2, [4, 5], 0.2, { two: 1 }), M(5, 2, [5, 6], 0.13, { two: 1 }), M(5, 2, [5, 6], 0.1, { two: 1, dbl: 0.2 }),
  M(6, 2, [6, 7], 0.07, { two: 1, dbl: 0.25 }), M(6, 3, [6, 7], 0.05, { two: 1, dbl: 0.25 }), M(7, 2, [7, 8], 0.035, { two: 1, dbl: 0.3, stock: 14 }), M(7, 2, [7, 8], 0.03, { two: 1, cap: 3, bite: 1.3, dbl: 0.3, stock: 14 }), M(8, 3, [8, 9], 0.015, { two: 1, dbl: 0.3, stock: 15 }),
  // 8. Неиссякаемое
  M(3, 1, [3, 4], 0.5, { keep: 1, band: [2, 5] }), M(4, 2, [4, 5], 0.3, { keep: 1, band: [2, 7] }), M(5, 2, [4, 6], 0.2, { keep: 1 }), M(5, 3, [5, 6], 0.13, { keep: 1 }), M(6, 3, [5, 7], 0.1, { keep: 1, dbl: 0.15 }),
  M(6, 3, [6, 7], 0.07, { keep: 1, dbl: 0.2 }), M(7, 3, [6, 8], 0.05, { keep: 1, dbl: 0.2 }), M(7, 3, [6, 8], 0.04, { keep: 1, cap: 3, bite: 1.3, dbl: 0.2, stock: 14 }), M(7, 3, [7, 8], 0.03, { keep: 1, dbl: 0.25, stock: 14 }), M(8, 3, [7, 9], 0.02, { keep: 1, two: 1, dbl: 0.25, stock: 14 }),
];
const NAMES = ['PUZ_REG', 'PUZ_LEVELS', 'PSUB', 'puzGen', 'puzCheck', 'puzPack', 'puzUnpack', 'puzReg', 'puzLuck', 'puzSolve', 'seedRnd', 'puzItems'];

if (process.send) { // работник: перебирает зёрна для одного уровня
  const W = load(NAMES);
  process.on('message', ({ L, reg, avoid, budget, k }) => {
    const P = SPEC[L - 1], ok = [], t0 = Date.now();
    let t = 0;
    for (; t < 60000 && ok.length < 40 && Date.now() - t0 < budget; t++) {
      const r = W.seedRnd(L * 100003 + (t + k * 60000) * 7 + 1), l = W.puzGen(r, P, reg, P.t);
      if (!l || (!P.t && l.target && [l.target, l.also].some((x) => avoid.includes(x)))) continue;
      if (!W.puzCheck(l, P, r)) continue;
      // лучше: труднее наугад, меньше правил и запасов на экране
      ok.push({ s: W.puzPack(l), score: l.kind === 'bot' ? -l.rules.length * 0.1 : -Math.abs(Math.log((l.luck + 1e-5) / (P.luck * 0.5))) + Math.min(3, Object.keys(l.start).length) * 0.4 - l.rules.length * 0.1 });
    }
    ok.sort((a, b) => b.score - a.score);
    process.send({ L, list: ok.slice(0, 6).map((x) => x.s), tried: t, n: ok.length, ms: Date.now() - t0 });
  });
} else {
  const W = load(NAMES), arg = process.argv.slice(2);
  const show = (t, L) => {
    const l = W.puzUnpack(t, L), nm = (id) => W.PSUB[id].name;
    if (l.kind === 'bot') return L + '. склянки: ' + l.items.map(nm).join(', ') + (l.help ? ' + подписана ' + nm(l.help) : '') + (l.dose ? ' · доз ' + l.dose : '') + ' · опытов ' + l.min + ' · правил ' + l.rules.length;
    const k = W.puzLuck(l);
    return L + '. ' + nm(l.target) + '×' + l.goalN + (l.also ? ' и ' + nm(l.also) : '') + (l.keep ? ' · не тратится ' + nm(l.keep) : '') + ' · мин ' + l.min + ' · наугад ' + (k ? (k.p * 100).toFixed(1) + '%' : '?') + ' · запасов ' + Object.values(l.start).reduce((a, b) => a + b, 0) + ' (' + Object.keys(l.start).length + ') · правил ' + l.rules.length + (l.cap ? ' · склянок ' + l.cap : '') + (Object.keys(l.life).length ? ' · портится ' + JSON.stringify(l.life) : '') + (l.rules.some((q) => q.blot) ? ' · клякс ' + l.rules.filter((q) => q.blot).length : '');
  };
  if (arg[0] === 'show') { W.PUZ_LEVELS.forEach((t, i) => console.log(show(t, i + 1))); process.exit(0); }
  const only = arg.map(Number).filter(Boolean), out = only.length ? SPEC.map((_, i) => W.PUZ_LEVELS[i] || null) : Array(SPEC.length).fill(null), reg = { ...W.PUZ_REG };
  const todo = only.length ? only.slice() : SPEC.map((_, i) => i + 1).sort((a, b) => (SPEC[b - 1].n ? 1 : 0) - (SPEC[a - 1].n ? 1 : 0) || a - b);
  if (only.length) out.forEach((t, i) => { if (t && !only.includes(i + 1)) W.puzReg(W.puzUnpack(t, i + 1), reg); });
  const budget = only.length ? 15000 : 9000, retry = {};
  const FIX = SPEC.map((x) => x.t).filter(Boolean);
  // цель не повторяется в своей главе и встречается не больше двух раз за всю игру (в главах 7 и 8 — не больше трёх)
  const targets = (L) => { const c = {}, top = L > 60 ? 3 : 2, ch = Math.floor((L - 1) / 10); out.forEach((t, i) => { if (!t || t[0] === '#') return; const l = W.puzUnpack(t, i + 1); for (const x of [l.target, l.also]) if (x) c[x] = (c[x] || 0) + (Math.floor(i / 10) === ch ? top : 1); }); return FIX.concat(Object.keys(c).filter((k) => c[k] >= top)); };
  const agree = (l) => l.rules.every((q) => !(q.k in reg) || reg[q.k] === q.out);
  let left = todo.length;
  const done = () => { fs.writeFileSync(FILE, '// Уровни «Головоломок» 1–80. Собирает tools/puzgen.js — руками не править. Запись строки — puzPack в 40-puz.js.\nconst PUZ_LEVELS = [\n' + out.map((t) => "  '" + (t || '') + "',").join('\n') + '\n];\n'); console.log('записано; пустых ' + out.filter((x) => !x).length); process.exit(0); };
  for (let i = 0; i < 4; i++) {
    const w = fork(__filename);
    const next = () => { const L = todo.shift(); if (!L) { w.kill(); return; } w.send({ L, reg, avoid: targets(L), k: retry[L] || 0, budget: budget * (1 + (retry[L] || 0)) }); };
    w.on('message', (m) => {
      const pick = m.list.find((t) => { const l = W.puzUnpack(t, m.L); if (!agree(l) || (l.target && !SPEC[m.L - 1].t && [l.target, l.also].some((x) => targets(m.L).includes(x)))) return false; if (l.kind === 'bot') { const c = {}; W.puzReg(l, c); return Object.keys(c).every((k) => !(k in reg) || reg[k] === c[k]); } return true; });
      if (pick) { out[m.L - 1] = pick; W.puzReg(W.puzUnpack(pick, m.L), reg); console.log(show(pick, m.L) + '  [' + m.n + ' из ' + m.tried + ', ' + m.ms + ' мс]'); left--; }
      else if ((retry[m.L] = (retry[m.L] || 0) + 1) < 2) todo.push(m.L);
      else { console.log(m.L + '. НЕ ПОДОБРАН: подошло ' + m.n + ' из ' + m.tried); left--; }
      if (!left) return done();
      next();
    });
    next();
  }
}
