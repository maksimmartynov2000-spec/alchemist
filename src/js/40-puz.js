// ===================== «Головоломки»: генератор уровней и решатель =====================
// Вещества и рецепты — свои (38-puz-world.js), с «Открытиями» не пересекаются.
// Уровень: стартовые вещества (со счётом), правила «А + Б → В» (иногда «→ 2 В») и цель — получить вещество (×N).
// Смешивание расходует по одному А и Б. Есть правила-ловушки: они тратят нужное. Уровни строятся по номеру (зерно), без интернета.
// Каждый уровень проверяется решателем (поиск в ширину): он решаем, и известен самый короткий путь.
const PUZ_CHAPTERS = ['Ученик', 'Подмастерье', 'Аптекарь', 'Алхимик', 'Магистр', 'Великое делание'];
const PUZ_FINAL = 60;
const PUZ_FORCED = { 10: 'ugolek', 20: 'govor', 30: 'karman', 40: 'chasy', 50: 'klyuch', 60: 'magist' };
const puzChapter = (L) => (L <= PUZ_FINAL ? PUZ_CHAPTERS[Math.floor((L - 1) / 10)] : 'Свободная игра');

function puzParams(L) {
  const x = Math.min(L, 80);
  return {
    steps: clamp(2 + Math.floor((x - 1) / 4), 2, 16),     // смешиваний в задуманном решении
    traps: clamp(Math.floor((x + 2) / 5), 0, 7),          // правил-ловушек
    double: x >= 12 ? 0.3 : 0,                              // доля правил «→ 2 В»
    goal2: x >= 22 ? 0.35 : 0,                              // цель ×2
  };
}

// Построить уровень L (try — запасное зерно, если вдруг вышло слишком просто)
function puzBuild(L, tryN) {
  const r = seedRnd(L * 7919 + 101 + (tryN || 0) * 104729);
  const P = puzParams(L);
  const forward = (rc) => PDEPTH[rc.a] < PDEPTH[rc.out] && PDEPTH[rc.b] < PDEPTH[rc.out];
  let target = PUZ_FORCED[L];
  if (!target) {
    // в каждой десятке уровней цели разные: свой перемешанный список на десятку
    const band = Math.floor((L - 1) / 10);
    const lo = band < 4 ? 2 + band * 2 : 7, hi = band < 4 ? 4 + band * 2 : 13;
    const pool = PSUBS.filter((s) => PDEPTH[s.id] >= lo && PDEPTH[s.id] <= hi && !Object.values(PUZ_FORCED).includes(s.id)).map((s) => s.id);
    seedRnd(band * 4241 + 17).shuffle(pool);
    target = pool[((L - 1) % 10 + (tryN || 0) * 3) % pool.length];
  }
  const goalN = r() < P.goal2 ? 2 : 1;
  const need = { [target]: goalN };
  const rules = {}; // ключ рецепта → {a, b, out, n}
  const order = [];
  let steps = 0;
  const canExpand = (id) => PMAKES[id].some(forward);
  while (steps < P.steps) {
    const cands = Object.keys(need).filter((id) => need[id] > 0 && canExpand(id));
    if (!cands.length) break;
    // раскрываем самое «сложное» (самое глубокое) вещество, при равенстве — случайное
    cands.sort((a, b) => PDEPTH[b] - PDEPTH[a] || r() - 0.5);
    const id = cands[0];
    let rule = Object.values(rules).find((q) => q.out === id);
    if (!rule) {
      const rc = r.pick(PMAKES[id].filter(forward));
      rule = { a: rc.a, b: rc.b, out: id, n: r() < P.double ? 2 : 1, k: rc.k };
      rules[rc.k] = rule;
      order.push(rc.k);
    }
    const times = Math.ceil(need[id] / rule.n);
    if (steps + times > P.steps + 2 && steps > 0) break;
    delete need[id];
    need[rule.a] = (need[rule.a] || 0) + times;
    need[rule.b] = (need[rule.b] || 0) + times;
    steps += times;
  }
  const start = {};
  for (const id in need) if (need[id] > 0) start[id] = need[id];
  // ловушки: другие рецепты из тех же веществ
  const seen = new Set(Object.keys(start).concat(Object.values(rules).map((q) => q.out)));
  const trapPool = PRECIPES.filter((rc) => !rules[rc.k] && seen.has(rc.a) && seen.has(rc.b) && rc.out !== target);
  r.shuffle(trapPool);
  for (const rc of trapPool.slice(0, P.traps)) rules[rc.k] = { a: rc.a, b: rc.b, out: rc.out, n: 1, k: rc.k, trap: 1 };
  const list = r.shuffle(Object.values(rules));
  const lvl = { L, target, goalN, start, rules: list, plan: steps };
  lvl.min = puzSolve(lvl);
  return lvl;
}
const PUZ_CACHE = {};
function puzLevel(L) {
  if (PUZ_CACHE[L]) return PUZ_CACHE[L];
  let lvl = null;
  for (let t = 0; t < 12; t++) {
    lvl = puzBuild(L, t);
    // уровень должен решаться, и решение не должно быть совсем коротким (если задумано длиннее)
    if (lvl.min > 0 && lvl.min >= Math.min(lvl.plan, 2)) break;
  }
  PUZ_CACHE[L] = lvl;
  return lvl;
}

// Вещества уровня в постоянном порядке
function puzItems(lvl) {
  const s = new Set(Object.keys(lvl.start));
  for (const q of lvl.rules) { s.add(q.a); s.add(q.b); s.add(q.out); }
  s.add(lvl.target);
  return [...s];
}
const puzCan = (inv, q) => (q.a === q.b ? (inv[q.a] || 0) >= 2 : (inv[q.a] || 0) >= 1 && (inv[q.b] || 0) >= 1);
function puzApply(inv, q) {
  const out = { ...inv };
  out[q.a]--; out[q.b]--;
  out[q.out] = (out[q.out] || 0) + q.n;
  for (const k in out) if (!out[k]) delete out[k];
  return out;
}
const puzWon = (lvl, inv) => (inv[lvl.target] || 0) >= lvl.goalN;
// Кратчайшее решение из состояния inv (по умолчанию — со старта): число смешиваний или −1, если решения нет
function puzSolve(lvl, inv, limit) {
  const items = puzItems(lvl);
  const idx = Object.fromEntries(items.map((id, i) => [id, i]));
  const rules = lvl.rules.map((q) => ({ a: idx[q.a], b: idx[q.b], o: idx[q.out], n: q.n }));
  const t = idx[lvl.target];
  const s0 = items.map((id) => (inv || lvl.start)[id] || 0);
  if (s0[t] >= lvl.goalN) return 0;
  const seen = new Set([s0.join(',')]);
  let front = [s0];
  const cap = limit || 300000;
  for (let d = 1; front.length && seen.size < cap; d++) {
    const next = [];
    for (const s of front) {
      for (const q of rules) {
        if (q.a === q.b ? s[q.a] < 2 : s[q.a] < 1 || s[q.b] < 1) continue;
        const n = s.slice();
        n[q.a]--; n[q.b]--; n[q.o] += q.n;
        if (n[t] >= lvl.goalN) return d;
        const key = n.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(n);
      }
    }
    front = next;
  }
  return -1;
}
// Звёзды: 3 — без отмен и по кратчайшему пути; 2 — по кратчайшему пути с отменами (до 3) ; 1 — решено
function puzStars(lvl, moves, undos) {
  if (moves > lvl.min) return 1;
  if (undos === 0) return 3;
  return undos <= 3 ? 2 : 1;
}
