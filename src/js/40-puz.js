// ===================== «Головоломки»: правила, решатель, генератор =====================
// Вещества свои (38-puz-world.js), с «Открытиями» не пересекаются. Восемь глав, у каждой своё правило:
//   1 Ученик — расчёт и ловушки; 2 Подмастерье — «Тесный стол» (cap: сколько склянок на столе); 3 Аптекарь — «Без этикеток»;
//   4 Алхимик — «Скоропортящееся» (life: сколько смешиваний живёт сваренное); 5 Магистр — «Кляксы» (blot: чем кончится правило, неизвестно);
//   6 Великое делание — всё вместе; 7 Придворный алхимик — «Двойной заказ» (also: вторая цель);
//   8 Хранитель — «Неиссякаемое» (keep: одно из веществ не тратится).
// Уровни 1–80 подобраны заранее (tools/puzgen.js) и лежат строками в 39-puz-levels.js; свободная игра строится по номеру прямо здесь.
// Уровень варки: { kind: 'mix', target, goalN, start: {id: n}, rules: [{a, b, out, n, k, blot}], cap, life: {id: n}, min }
//   Запасы (start) стоят на полке и не портятся; сваренное стоит на столе: занимает склянку (cap) и портится (life).
// Уровень со склянками: { kind: 'bot', items: [id…] (бывают повторы), help: id | null (подписанная склянка), rules, dose, min,
//   note: [id…] — у этих склянок есть приметы, par — сколько опытов хватит, если понять приметы, lim }; min — сколько хватило бы без примет
const PUZ_CHAPTERS = [
  { name: 'Ученик', rule: 'Расчёт', d: 'Всё на виду. Смешивание тратит оба вещества, а часть правил — ловушки.' },
  { name: 'Подмастерье', rule: 'Тесный стол', d: 'Всё сваренное занимает склянки, а их мало. Важен порядок.' },
  { name: 'Аптекарь', rule: 'Без этикеток', d: 'Мастер соскоблил этикетки. Что где — подскажут приметы и опыты.' },
  { name: 'Алхимик', rule: 'Скоропортящееся', d: 'Сваренное портится через несколько смешиваний. Успейте пустить его в дело.' },
  { name: 'Магистр', rule: 'Кляксы', d: 'Итог некоторых правил залит чернилами. Узнаете, только когда смешаете.' },
  { name: 'Великое делание', rule: 'Всё сразу', d: 'Тесный стол, скоропортящееся и кляксы вместе.' },
  { name: 'Придворный алхимик', rule: 'Двойной заказ', d: 'Заказов сразу два, а запасы общие. Потратитесь на один — не хватит на другой.' },
  { name: 'Хранитель', rule: 'Неиссякаемое', d: 'Одно вещество не тратится, сколько его ни бери. Остальные — как обычно.' },
];
const PUZ_N = 10, PUZ_FINAL = 60, PUZ_LAST = 80, PUZ_OPEN = 6; // уровней в главе; финал — Великий магистерий; всего; сколько решить, чтобы открылась следующая глава
const puzCh = (L) => (L > 1000 ? Math.floor(L / 1000) : Math.floor((L - 1) / PUZ_N) + 1); // глава 1…8; свободная игра — номера глава·1000 + n
const PUZ_BLANK = 'pust'; // «Пустышка»: ни с чем не смешивается

// ---------- варка: состояние { inv: {id: сколько}, vol: {id: [сколько смешиваний ещё проживёт, по возрастанию]} } ----------
const puzS0 = (lvl) => ({ inv: { ...lvl.start }, vol: {} });
const puzRaw = (lvl, id) => id in lvl.start;
const puzUsed = (lvl, s) => { let n = 0; for (const id in s.inv) if (!puzRaw(lvl, id)) n += s.inv[id]; return n; };
function puzCan(lvl, s, q) {
  if (q.a === q.b ? (s.inv[q.a] || 0) < 2 : !s.inv[q.a] || !s.inv[q.b]) return false;
  if (q.a === lvl.keep && q.b === lvl.keep) return false;
  return !lvl.cap || puzUsed(lvl, s) - (puzRaw(lvl, q.a) ? 0 : 1) - (puzRaw(lvl, q.b) ? 0 : 1) + q.n <= lvl.cap;
}
// Не хватает только места на столе?
const puzNoRoom = (lvl, s, q) => !!lvl.cap && !puzCan(lvl, s, q) && puzCan({ ...lvl, cap: 0 }, s, q);
function puzTake(s, id) {
  if (!--s.inv[id]) delete s.inv[id];
  if (s.vol[id]) { s.vol[id].shift(); if (!s.vol[id].length) delete s.vol[id]; } // берём то, что испортится раньше
}
// Смешать по правилу q; out — чем кончилось (для клякс). Новое состояние; lost — что испортилось
function puzApply(lvl, s, q, out) {
  const t = { inv: { ...s.inv }, vol: {} }, lost = [], o = out || q.out;
  for (const id in s.vol) t.vol[id] = s.vol[id].slice();
  if (q.a !== lvl.keep) puzTake(t, q.a);
  if (q.b !== lvl.keep) puzTake(t, q.b);
  for (const id in t.vol) {
    t.vol[id] = t.vol[id].map((x) => x - 1);
    while (t.vol[id].length && t.vol[id][0] <= 0) { t.vol[id].shift(); lost.push(id); if (!--t.inv[id]) delete t.inv[id]; }
    if (!t.vol[id].length) delete t.vol[id];
  }
  t.inv[o] = (t.inv[o] || 0) + q.n;
  if (lvl.life[o]) t.vol[o] = (t.vol[o] || []).concat(Array(q.n).fill(lvl.life[o]));
  t.lost = lost;
  return t;
}
// Вылить одну склянку сваренного
function puzDump(s, id) { const t = { inv: { ...s.inv }, vol: {} }; for (const k in s.vol) t.vol[k] = s.vol[k].slice(); puzTake(t, id); return t; }
const puzWon = (lvl, s) => (s.inv[lvl.target] || 0) >= lvl.goalN && (!lvl.also || !!s.inv[lvl.also]);
const puzBlots = (lvl) => lvl.rules.filter((q) => q.blot);
// Чем кончается правило: у кляксы — из раскладки perm (ключ правила → вещество)
const puzOut = (q, perm) => (q.blot ? perm[q.k] : q.out);
function puzPerm(lvl, rnd) { const b = puzBlots(lvl), o = rnd.shuffle(b.map((q) => q.out)); return Object.fromEntries(b.map((q, i) => [q.k, o[i]])); }
// Вещества уровня в постоянном порядке
function puzItems(lvl) {
  const s = new Set(Object.keys(lvl.start || {}).concat(lvl.items || [], lvl.help || []));
  for (const q of lvl.rules) { s.add(q.a); s.add(q.b); s.add(q.out); }
  if (lvl.target) s.add(lvl.target);
  if (lvl.also) s.add(lvl.also);
  return [...s];
}
const puzKey = (s) => { let k = ''; for (const id of Object.keys(s.inv).sort()) k += id + s.inv[id] + (s.vol[id] ? 'v' + s.vol[id].join('') : '') + ' '; return k; };

// Кратчайшее число смешиваний из состояния s (−1 — решения нет). Выливать можно бесплатно.
// Если есть кляксы, know — {ключ правила: вещество} — что уже выяснено; ответ — сколько смешиваний хватит при любом раскладе.
function puzSolve(lvl, s, know, max) {
  s = s || puzS0(lvl);
  if (puzWon(lvl, s)) return 0;
  if (puzBlots(lvl).length) return puzSure(lvl, s, know || {}, max || 14);
  const seen = new Set([puzKey(s)]);
  let front = [s];
  for (let d = 1; front.length && seen.size < 60000 && d <= (max || 40); d++) {
    if (lvl.cap) for (let i = 0; i < front.length; i++) for (const id in front[i].inv) if (!puzRaw(lvl, id)) { const t = puzDump(front[i], id), k = puzKey(t); if (!seen.has(k)) { seen.add(k); front.push(t); } }
    const next = [];
    for (const x of front) for (const q of lvl.rules) {
      if (!puzCan(lvl, x, q)) continue;
      const t = puzApply(lvl, x, q);
      if (puzWon(lvl, t)) return d;
      const k = puzKey(t);
      if (!seen.has(k)) { seen.add(k); next.push(t); }
    }
    front = next;
  }
  return -1;
}
// Можно ли ещё решить: 0 — отсюда можно; N — нужно вернуться на N ходов; −1 — и в начале истории уже нельзя.
// hist — прежние состояния [{s}], последнее — последним. Самого пути не показывает
function puzWay(lvl, s, know, hist) {
  if (puzSolve(lvl, s, know) >= 0) return 0;
  for (let i = hist.length - 1, n = 1; i >= 0; i--, n++) if (puzSolve(lvl, hist[i].s, know) >= 0) return n;
  return -1;
}
// Кляксы: верное решение при худшем раскладе (перебор «мой ход — ответ кляксы» с углублением)
function puzOuts(lvl, q, know) {
  if (!q.blot) return [q.out];
  if (know[q.k]) return [know[q.k]];
  const left = puzBlots(lvl).map((x) => x.out);
  for (const k in know) { const i = left.indexOf(know[k]); if (i >= 0) left.splice(i, 1); }
  return [...new Set(left)];
}
function puzSure(lvl, s0, know0, max) {
  const memo = new Map(); // состояние → [глубина, на которой точно не выходит; глубина, на которой точно выходит]
  let work = 0;
  const win = (s, know, d) => {
    if (puzWon(lvl, s)) return true;
    if (d <= 0 || work > 150000) return false;
    const key = puzKey(s) + '|' + Object.keys(know).sort().map((k) => k + know[k]).join(' ');
    let m = memo.get(key);
    if (!m) memo.set(key, m = [0, 99]);
    if (d <= m[0]) return false;
    if (d >= m[1]) return true;
    work++;
    for (const q of lvl.rules) {
      if (!puzCan(lvl, s, q)) continue;
      const outs = puzOuts(lvl, q, know);
      if (outs.every((o) => win(puzApply(lvl, s, q, o), q.blot ? { ...know, [q.k]: o } : know, d - 1))) { m[1] = Math.min(m[1], d); return true; }
    }
    if (lvl.cap) for (const id in s.inv) if (!puzRaw(lvl, id) && win(puzDump(s, id), know, d)) { m[1] = Math.min(m[1], d); return true; }
    m[0] = Math.max(m[0], d);
    return false;
  };
  for (let d = 1; d <= max; d++) if (win(s0, know0, d)) return d;
  return -1;
}
// Вероятность решить наугад (нажимая любые доступные правила до тупика) — мера трудности для генератора
function puzLuck(lvl) {
  const memo = new Map();
  let over = false;
  const go = (s, know, dep) => {
    if (puzWon(lvl, s)) return 1;
    if (over || dep > 60) { over = true; return 0; } // неиссякаемое может множить вещества без конца — такой уровень не годится
    const key = puzKey(s) + '|' + Object.keys(know).sort().map((k) => k + know[k]).join(' ');
    if (memo.has(key)) return memo.get(key);
    if (memo.size > 9000) { over = true; return 0; }
    memo.set(key, 0);
    let p = 0, n = 0;
    for (const q of lvl.rules) if (puzCan(lvl, s, q)) { n++; const outs = puzOuts(lvl, q, know); for (const o of outs) p += go(puzApply(lvl, s, q, o), q.blot ? { ...know, [q.k]: o } : know, dep + 1) / outs.length; }
    if (!n && lvl.cap) for (const id in s.inv) if (!puzRaw(lvl, id)) { n++; p += go(puzDump(s, id), know, dep + 1); }
    const r = n ? p / n : 0;
    memo.set(key, r);
    return r;
  };
  const p = go(puzS0(lvl), {}, 0);
  return over ? null : { p, states: memo.size };
}

// ---------- склянки без этикеток ----------
const botRule = (lvl, x, y) => lvl.rules.find((q) => (q.a === x && q.b === y) || (q.a === y && q.b === x));
const botOut = (lvl, x, y) => { const q = botRule(lvl, x, y); return q ? q.out : ''; };
// Все разные раскладки: что в склянках А, Б, В… (последней дописана подписанная, если есть)
function botAll(lvl) {
  const out = [], used = Array(lvl.items.length).fill(false), cur = [];
  const go = () => {
    if (cur.length === lvl.items.length) { out.push(lvl.help ? cur.concat(lvl.help) : cur.slice()); return; }
    const tried = new Set();
    lvl.items.forEach((id, i) => { if (used[i] || tried.has(id)) return; tried.add(id); used[i] = true; cur.push(id); go(); cur.pop(); used[i] = false; });
  };
  go();
  return out;
}
// Раскладки, которые не противоречат опытам log: [{i, j, out}]
const botFit = (lvl, log, all) => (all || botAll(lvl)).filter((p) => log.every((e) => botOut(lvl, p[e.i], p[e.j]) === e.out));
// Первый опыт, которому противоречит ответ p (что в склянках), или null
const botClash = (lvl, log, p) => { const all = p.concat(lvl.help || []); return log.find((e) => botOut(lvl, all[e.i], all[e.j]) !== e.out) || null; };
// Из каких пар мог выйти такой опыт: [[a, b]] — по списку правил
function botFrom(lvl, out) {
  const cnt = {}; for (const x of lvl.items.concat(lvl.help || [])) cnt[x] = (cnt[x] || 0) + 1;
  return lvl.rules.filter((q) => (!out || q.out === out) && cnt[q.a] && cnt[q.b] && (q.a !== q.b || cnt[q.a] > 1)).map((q) => [q.a, q.b]);
}
const botDose = (lvl, log, i) => (lvl.dose && i < lvl.items.length ? lvl.dose - log.filter((e) => e.i === i || e.j === i).length : 99);
// Сколько опытов хватит при любой раскладке (−1 — не различить). note — вещества, которые уже узнали по приметам: ставим их в первые склянки
function botPar(lvl, max, note) {
  const kn = note ? lvl.items.filter((x) => note.includes(x)) : [];
  const N = lvl.items.length + (lvl.help ? 1 : 0), all = botAll(lvl).filter((p) => kn.every((x, i) => p[i] === x)), B = new Set(lvl.rules.map((q) => q.out)).size + 1;
  const T = {}; // ответ на пару веществ
  for (const x of new Set(lvl.items.concat(lvl.help || []))) for (const y of new Set(lvl.items.concat(lvl.help || []))) T[x + '|' + y] = botOut(lvl, x, y);
  let work = 0;
  const can = (c, d, log) => {
    if (c.length <= 1) return true;
    if (d <= 0 || c.length > B ** d || work > 400000) return false;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      if (!kn.length && !log.length && !(i === 0 && (j === 1 || j === N - 1))) continue; // вначале все склянки одинаковы
      if (lvl.dose && (botDose(lvl, log, i) < 1 || botDose(lvl, log, j) < 1)) continue;
      if (log.some((e) => e.i === i && e.j === j)) continue;
      work += c.length;
      const cls = {};
      for (const p of c) { const o = T[p[i] + '|' + p[j]]; (cls[o] = cls[o] || []).push(p); }
      const ks = Object.keys(cls);
      if (ks.length < 2) continue;
      if (ks.every((o) => can(cls[o], d - 1, log.concat({ i, j })))) return true;
    }
    return false;
  };
  for (let d = 1; d <= max; d++) { work = 0; if (can(all, d, [])) return d; }
  return -1;
}

// У каких склянок будут приметы: у одной, а если склянок пять и больше — у двух веществ. Из всех наборов — те, после которых ещё есть что выяснять
function botNotes(lvl) {
  const k = [...new Set(lvl.items)].filter((x) => x !== PUZ_BLANK).sort(), sets = lvl.items.length < 5 ? k.map((x) => [x]) : k.flatMap((x, i) => k.slice(i + 1).map((y) => [x, y]));
  const all = sets.map((note) => ({ note, par: botPar(lvl, 6, note) })), top = Math.max(...all.map((x) => x.par)), fit = all.filter((x) => x.par === top);
  const best = seedRnd(lvl.L * 97 + 5).pick(fit);
  lvl.note = best.note; lvl.par = best.par; lvl.lim = best.par + 2;
}
// Примета склянки i при раскладке p ('' — стекло закопчено). Начиная с 26-го уровня вторая примета слабее; у одинаковых веществ приметы разные
function botNote(lvl, p, i) {
  const id = p[i], w = (lvl.note || []).indexOf(id), same = p.slice(0, i).filter((x) => x === id).length;
  if (w < 0) return '';
  const weak = w === 1 && puzSer(lvl.L) >= 6 && lvl.items.filter((x) => x === id).length === 1;
  return weak ? PSAY[id]['н'][0] : PSAY[id]['п'][(same + lvl.L) % 2];
}
const puzSer = (L) => (L > 1000 ? 9 : (L - 1) % PUZ_N + 1); // который уровень в главе
// Загадка цели вместо названия
const puzAsk = (lvl, id) => PSAY[id || lvl.target]['ц'][Math.floor(lvl.L / 7) % 2];

// ---------- звёзды: только за эту попытку («Заново» — новая попытка с чистого листа) ----------
// Варка: 3 — кратчайший путь без отмен; 2 — на одно смешивание длиннее или до трёх отмен; иначе 1.
function puzStars(lvl, moves, undos) {
  if (moves <= lvl.min && !undos) return 3;
  return moves <= lvl.min + 1 && undos <= 3 ? 2 : 1;
}
// Склянки: 3 — опытов не больше нужного и верно с первой проверки; 2 — на один опыт или на одну проверку больше; иначе 1. bad — неверных проверок
function botStars(lvl, n, bad) {
  if (n <= lvl.par && !bad) return 3;
  return n <= lvl.par + 1 && bad <= 1 ? 2 : 1;
}

// ---------- уровни строками ----------
// Варка: цель*N|запасы id2.id1|правила a+b>c*2,a+b>?c|c3|v id2.id1|m7, в конце бывает |t вторая цель и |k неиссякаемое; склянки: #|id.id.id|правила|h id|d2|m3
const idN = (x) => { const m = /^([a-z]+)(\d*)$/.exec(x); return [m[1], +m[2] || 1]; };
const packN = (o) => Object.keys(o).map((k) => k + (o[k] > 1 ? o[k] : '')).join('.');
const unpackN = (t) => Object.fromEntries(t.split('.').filter(Boolean).map(idN));
const packR = (rules) => rules.map((q) => q.a + '+' + q.b + '>' + (q.blot ? '?' : '') + q.out + (q.n > 1 ? '*' + q.n : '')).join(',');
const unpackR = (t) => t.split(',').filter(Boolean).map((x) => { const m = /^([a-z]+)\+([a-z]+)>(\??)([a-z]+)(?:\*(\d))?$/.exec(x); return { a: m[1], b: m[2], out: m[4], n: +m[5] || 1, blot: m[3] ? 1 : 0, k: pairKey(m[1], m[2]) }; });
function puzPack(l) {
  if (l.kind === 'bot') return ['#', l.items.join('.'), packR(l.rules), 'h' + (l.help || ''), 'd' + (l.dose || 0), 'm' + l.min].join('|');
  return [l.target + (l.goalN > 1 ? '*' + l.goalN : ''), packN(l.start), packR(l.rules), 'c' + (l.cap || 0), 'v' + packN(l.life), 'm' + l.min].concat(l.also ? 't' + l.also : [], l.keep ? 'k' + l.keep : []).join('|');
}
function puzUnpack(t, L) {
  const p = t.split('|');
  if (p[0] === '#') { const min = +p[5].slice(1); return { L, kind: 'bot', items: p[1].split('.'), rules: unpackR(p[2]), help: p[3].slice(1) || null, dose: +p[4].slice(1), min, lim: min + 2 }; }
  const [target, n] = p[0].split('*'), more = (c) => (p.slice(6).find((x) => x[0] === c) || '').slice(1) || null;
  return { L, kind: 'mix', target, goalN: +n || 1, start: unpackN(p[1]), rules: unpackR(p[2]), cap: +p[3].slice(1), life: unpackN(p[4].slice(1)), min: +p[5].slice(1), also: more('t'), keep: more('k') };
}

// ---------- генератор ----------
// Рецепты мира: пара → что выходит ('' — точно не смешивается). Одна пара во всех уровнях даёт одно и то же.
const PUZ_REG = {};
for (const r of PRECIPES) PUZ_REG[r.k] = r.out;
function puzReg(l, reg) {
  for (const q of l.rules) reg[q.k] = q.out;
  if (l.kind === 'bot') { const s = [...new Set(l.items.concat(l.help || []))]; for (const x of s) for (const y of s) { const k = pairKey(x, y); if (!(k in reg)) reg[k] = ''; } }
}
// Задание генератору: шагов, ловушек, склянок, скоропортящихся, клякс; пределы по итогу
// { steps, traps, cap, life, blot, dbl, goal2, band: [от, до] глубины цели, min: [от, до], luck: не больше, rules: не больше }
function puzGenMix(r, P, reg, target) {
  const pool = PSUBS.filter((s) => PDEPTH[s.id] >= P.band[0] && PDEPTH[s.id] <= P.band[1]);
  target = target || r.pick(pool).id;
  const also = P.two ? r.pick(pool.filter((s) => s.id !== target)).id : null, goals = [target, also];
  const goalN = r() < (P.goal2 || 0) ? 2 : 1, need = also ? { [target]: goalN, [also]: 1 } : { [target]: goalN }, rules = {}, mine = {};
  // палитра уровня: немного веществ, чтобы правила спорили за одно и то же
  const low = PSUBS.filter((s) => !goals.includes(s.id) && PDEPTH[s.id] <= Math.max(1, PDEPTH[target] - 1) && PDEPTH[s.id] >= Math.max(0, PDEPTH[target] - (P.deep || 7))).map((s) => s.id);
  const pal = r.shuffle(low.slice()).slice(0, P.pal || 8).sort((a, b) => PDEPTH[a] - PDEPTH[b] || a.localeCompare(b));
  const rank = Object.fromEntries(pal.map((id, i) => [id, i])); rank[target] = 99; if (also) rank[also] = 98;
  const free = (a, b, out) => { const k = pairKey(a, b); return !mine[k] && (!(k in reg) || reg[k] === out); };
  let steps = 0;
  while (steps < P.steps) {
    const cands = Object.keys(need).filter((id) => rank[id] > 1).sort((a, b) => rank[b] - rank[a]);
    if (!cands.length) break;
    const id = steps && r() < 0.3 ? r.pick(cands) : cands[0];
    let rule = rules[id];
    if (!rule) {
      const below = pal.filter((x) => rank[x] < rank[id]), pairs = [];
      for (const a of below) for (const b of below) if (a <= b && free(a, b, id)) pairs.push([a, b]);
      if (!pairs.length) break;
      // охотнее — вещества, которые уже в деле
      const w = (x) => (need[x] ? 3 : 1) * (rank[x] >= 2 ? 1.6 : 1);
      let tot = 0; for (const p of pairs) tot += w(p[0]) * w(p[1]) * (p[0] === p[1] ? 0.35 : 1);
      let x = r() * tot, pick = pairs[0];
      for (const p of pairs) { x -= w(p[0]) * w(p[1]) * (p[0] === p[1] ? 0.35 : 1); if (x <= 0) { pick = p; break; } }
      rule = rules[id] = { a: pick[0], b: pick[1], out: id, n: !goals.includes(id) && r() < (P.dbl || 0) ? 2 : 1, blot: 0, k: pairKey(pick[0], pick[1]) };
      mine[rule.k] = 1;
    }
    const times = Math.ceil(need[id] / rule.n);
    if (steps && steps + times > P.steps + 1) break;
    delete need[id];
    need[rule.a] = (need[rule.a] || 0) + times; need[rule.b] = (need[rule.b] || 0) + times;
    steps += times;
  }
  if (Object.keys(need).some((id) => rules[id] || goals.includes(id))) return null; // запас и сваренное не совпадают
  const list = Object.values(rules), items = new Set(Object.keys(need).concat(Object.keys(rules)));
  // ловушки: те же вещества, другой итог — иногда то, что и так нужно
  for (let i = 0; i < P.traps * 6 && list.length < Object.keys(rules).length + P.traps; i++) {
    const l = [...items].filter((x) => !goals.includes(x)), a = r.pick(l), b = r.pick(l), k = pairKey(a, b);
    if (mine[k]) continue;
    let out = k in reg ? reg[k] : r() < 0.7 ? r.pick(l) : r.pick(pal);
    if (!out || out === a || out === b || goals.includes(out) || out in need || !free(a, b, out)) continue;
    mine[k] = 1; list.push({ a, b, out, n: k in reg ? 1 : r() < (P.dbl || 0) / 2 ? 2 : 1, blot: 0, k });
  }
  if (list.length > (P.rules || 9)) return null;
  // правила, до которых не добраться, не показываем
  const can = new Set(Object.keys(need));
  for (let was = -1; was !== can.size;) { was = can.size; for (const q of list) if (can.has(q.a) && can.has(q.b)) can.add(q.out); }
  const lvl = { kind: 'mix', target, goalN, start: need, rules: r.shuffle(list.filter((q) => can.has(q.a) && can.has(q.b))), cap: P.cap || 0, life: {}, min: 0, also, keep: null };
  if (P.keep) { // не тратится то, чего иначе нужно несколько: одной порции хватает на всё
    const c = Object.keys(need).filter((id) => need[id] > 1 && !list.some((q) => q.a === id && q.b === id));
    if (!c.length) return null;
    lvl.keep = r.pick(c); lvl.start[lvl.keep] = 1;
  }
  if (P.life) { const made = r.shuffle([...new Set(list.map((q) => q.out))].filter((x) => !goals.includes(x))); for (const id of made.slice(0, P.life)) lvl.life[id] = r.int(1, P.lifeN || 2); }
  return lvl;
}
// Кляксы и запас на пробы: несколько вариантов на один уровень, берём первый подходящий
function puzBlotUp(l, P, r) {
  const start = l.start, rules = l.rules, ids = Object.keys(start);
  if (puzSolve(l, null, null, P.min[1]) < 2) return false;
  for (let t = 0; t < 14; t++) {
    l.start = { ...start }; l.rules = rules.map((q) => ({ ...q }));
    for (let i = r.int(1, P.blot + 1); i > 0; i--) l.start[r.pick(ids)]++;
    const o = new Set();
    for (const q of r.shuffle(l.rules.filter((x) => x.n === 1))) if (o.size < P.blot && !o.has(q.out)) { q.blot = 1; o.add(q.out); }
    if (o.size === P.blot && puzCheckMix(l, P)) return true;
  }
  return false;
}
// Подходит ли уровень под задание; считает min и удачу
function puzCheckMix(l, P) {
  const n = sum(Object.values(l.start)), made = Object.keys(l.life);
  if (n > (P.stock || 12) || Object.keys(l.start).length > 5 || Object.keys(l.start).length < 2) return false;
  if (made.some((id) => puzRaw(l, id))) return false;
  l.min = puzSolve(l, null, null, P.min[1]);
  if (l.min < P.min[0]) return false;
  const luck = puzLuck(l);
  if (!luck || luck.p > P.luck) return false;
  l.luck = luck.p;
  // правило главы действительно мешает: без него наугад выходит заметно легче
  const base = (x) => { const y = puzLuck({ ...l, ...x }); return y ? y.p : 1; };
  if (P.cap && base({ cap: 0 }) < luck.p * (P.bite || 2)) return false;
  if (P.life && base({ life: {} }) < luck.p * (P.bite || 2)) return false;
  if (P.keep && !l.rules.some((q) => q.out !== l.target && (q.a === l.keep || q.b === l.keep))) return false;
  if (P.blot) { // кляксы заставляют пробовать: при известном раскладе хватает меньшего, и наугад так не выйдет
    const open = { ...l, rules: l.rules.map((q) => ({ ...q, blot: 0 })) };
    l.open = puzSolve(open, null, null, P.min[1]);
    if (l.open < 0 || l.min <= l.open) return false;
  }
  return true;
}
function puzGenBot(r, P, reg) {
  const low = PSUBS.filter((s) => PDEPTH[s.id] <= P.band[1] && PDEPTH[s.id] >= P.band[0]).map((s) => s.id), hi = PSUBS.filter((s) => PDEPTH[s.id] > P.band[1] && PDEPTH[s.id] <= P.band[1] + 6).map((s) => s.id);
  const kinds = r.shuffle(low).slice(0, P.n - (P.dup ? 1 : 0) - (P.blank ? 1 : 0));
  const help = P.help ? r.shuffle(low.filter((x) => !kinds.includes(x)))[0] : null, outs = r.shuffle(hi).slice(0, P.outs), rules = [], all = kinds.concat(help || []);
  const pairs = [];
  all.forEach((a, i) => all.forEach((b, j) => { if (i < j) pairs.push([a, b]); }));
  r.shuffle(pairs);
  for (const [a, b] of pairs) { const k = pairKey(a, b); if (k in reg) { if (reg[k]) rules.push({ a, b, out: reg[k], n: 1, blot: 0, k }); } else if (rules.length < P.rules) rules.push({ a, b, out: r.pick(outs), n: 1, blot: 0, k }); }
  if (rules.length > P.rules || rules.length < 2 || kinds.some((x) => !rules.some((q) => q.a === x || q.b === x))) return null;
  const items = kinds.slice();
  if (P.dup) { const d = r.pick(kinds); items.push(d); if (rules.some((q) => q.a === d && q.b === d)) return null; }
  if (P.blank) items.push(PUZ_BLANK);
  return { kind: 'bot', items: r.shuffle(items), help, rules, dose: P.dose || 0, min: 0, lim: 0 };
}
function puzCheckBot(l, P) {
  l.min = botPar(l, P.min[1]);
  l.lim = l.min + 2;
  return l.min >= P.min[0];
}
const puzGen = (r, P, reg, target) => (P.n ? puzGenBot(r, P, reg) : puzGenMix(r, P, reg, target));
const puzCheck = (l, P, r) => (l.kind === 'bot' ? puzCheckBot(l, P) : P.blot ? puzBlotUp(l, P, r) : puzCheckMix(l, P));

// ---------- свободная игра: своя для каждой главы, трудность понемногу растёт ----------
const PUZ_FREE = [
  { steps: 5, traps: 4, dbl: 0.25, goal2: 0.2, pal: 7, band: [4, 14], min: [4, 7], luck: 0.12 },
  { steps: 5, traps: 2, cap: 3, dbl: 0.2, pal: 7, band: [4, 14], min: [4, 7], luck: 0.15, bite: 1.5 },
  { n: 4, outs: 3, rules: 5, band: [1, 6], min: [2, 5] },
  { steps: 5, traps: 2, life: 3, dbl: 0.2, pal: 7, band: [4, 14], min: [4, 7], luck: 0.15, bite: 1.5 },
  { steps: 4, traps: 2, blot: 2, dbl: 0.1, pal: 7, band: [4, 14], min: [4, 7], luck: 0.35 },
  { steps: 5, traps: 2, cap: 3, life: 2, dbl: 0.1, pal: 7, band: [4, 14], min: [4, 7], luck: 0.15, bite: 1.2 },
  { steps: 5, traps: 2, two: 1, dbl: 0.2, pal: 7, band: [3, 12], min: [4, 7], luck: 0.15 },
  { steps: 5, traps: 3, keep: 1, dbl: 0.1, pal: 7, band: [3, 14], min: [4, 7], luck: 0.15 },
];
function puzFree(L) {
  const ch = puzCh(L), n = L % 1000, P = { ...PUZ_FREE[ch - 1] };
  if (ch === 3) { if (n % 3 === 1) P.dup = 1; if (n % 3 === 2) P.blank = 1; if (n > 6) { P.n = 5; P.rules = 7; } if (n % 4 === 0) P.help = 1; } else if (n > 8) { P.steps += 1; P.min = [P.min[0] + 1, P.min[1] + 1]; P.luck *= 0.7; }
  const reg = puzRegAll(ch > 6 ? PUZ_LAST : PUZ_FINAL); // у первых шести глав уровни свободной игры те же, что были до версии 22
  let best = null;
  for (let t = 0; t < 400; t++) {
    const r = seedRnd(L * 7919 + t * 104729 + 13), l = puzGen(r, P, reg);
    if (!l) continue;
    if (puzCheck(l, P, r)) return l;
    // запасной вариант — без лишней строгости
    if (!best) { const m = l.kind === 'bot' ? botPar(l, 6) : puzSolve(l, null, null, 9); if (m > 1) { l.min = m; l.lim = m + 2; best = l; } }
  }
  return best;
}
const PUZ_REGA = {};
function puzRegAll(n) { if (!PUZ_REGA[n]) { PUZ_REGA[n] = { ...PUZ_REG }; for (const t of PUZ_LEVELS.slice(0, n)) puzReg(puzUnpack(t, 0), PUZ_REGA[n]); } return PUZ_REGA[n]; }
const PUZ_CACHE = {};
function puzLevel(L) {
  if (!PUZ_CACHE[L]) { PUZ_CACHE[L] = L <= PUZ_LAST ? puzUnpack(PUZ_LEVELS[L - 1], L) : puzFree(L); PUZ_CACHE[L].L = L; if (PUZ_CACHE[L].kind === 'bot') botNotes(PUZ_CACHE[L]); }
  return PUZ_CACHE[L];
}
