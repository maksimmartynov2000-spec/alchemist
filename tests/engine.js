// Проверка движков всех четырёх режимов (без браузера). Запуск: node tests/engine.js   (быстрее: node tests/engine.js quick)
// Должно закончиться строкой «Всё прошло».
const { load } = require('./load');
// поход «Слияния» проверяется в соседнем процессе, чтобы было быстрее
const quest = require('child_process').spawn(process.execPath, [require('path').join(__dirname, 'quest.js'), ...process.argv.slice(2)], { stdio: ['ignore', 'pipe', 'inherit'] });
let questOut = ''; quest.stdout.on('data', (d) => { questOut += d; });
const { shopBot, SHOP_NAMES } = require('./shopbot');
const W = load(['SUBS', 'SUB', 'RECIPES', 'PAIR', 'BASE', 'FINAL_ID', 'DEPTH', 'USES', 'GLYPH', 'CATS', 'pairKey', 'seedRnd',
  'discNew', 'discMix', 'discSanitize', 'discHint', 'discOpen', 'discOpenAny', 'discHas',
  ...SHOP_NAMES, 'AX_CODE', 'ING_CAP', 'KINDS_N', 'TECH_KN',
  'PSUBS', 'PSUB', 'PRECIPES', 'PMAKES', 'PDEPTH', 'PUZ_LEVELS', 'PUZ_CHAPTERS', 'puzCh', 'puzLevel', 'puzPack', 'puzUnpack', 'puzS0', 'puzRaw', 'puzNoRoom', 'puzDump', 'puzBlots', 'puzOut', 'puzOuts', 'puzPerm', 'puzLuck', 'puzSolve', 'puzCan', 'puzApply', 'puzWon', 'puzStars', 'puzItems',
  'botPar', 'botAll', 'botFit', 'botOut', 'botStars',
  'MG_W', 'MG_H', 'MG_TOP', 'MG_CHAINS', 'mgNew', 'mgPlace', 'mgSanitize', 'mgGroup', 'mgName', 'RIDDLE', 'NOTES', 'discRiddles', 'discMark', 'discTried', 'discPack', 'HOME_ROOMS', 'HOME_ATTIC', 'HOME_MEM', 'HOME_INTRO', 'HOME_FINAL', 'HOME_CHOICE', 'HOME_ENDS', 'HOME_DOOR', 'homeNew', 'homeTick', 'homeLit', 'homeAttic', 'homeDoor', 'homeFresh', 'homeSanitize']);
const QUICK = process.argv.includes('quick');
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; if (fails < 40) console.log('  ✗ ' + msg); } };
const part = (name) => console.log('— ' + name);

// ---------- мир ----------
part('Мир: вещества и рецепты');
{
  const names = new Set(), ids = new Set();
  for (const s of W.SUBS) {
    ok(!ids.has(s.id), 'повтор id ' + s.id); ids.add(s.id);
    ok(!names.has(s.name), 'повтор имени ' + s.name); names.add(s.name);
    ok(W.GLYPH[s.g], 'нет знака у ' + s.id + ': ' + s.g);
    ok(W.CATS.some((c) => c.id === s.cat), 'нет раздела у ' + s.id);
    ok(/^#[0-9a-f]{6}$/i.test(s.c), 'цвет ' + s.id);
    ok(!s.d || s.d.length > 5, 'описание ' + s.id);
    if (s.cat === 'opus' || s.cat === 'met') ok(s.d, 'у металлов и веществ Великого делания есть описание: ' + s.id);
  }
  ok(W.SUBS.length >= 60, 'веществ меньше 60: ' + W.SUBS.length);
  ok(W.RECIPES.length >= 100, 'рецептов меньше 100: ' + W.RECIPES.length);
  const outs = new Set();
  for (const r of W.RECIPES) {
    ok(W.SUB[r.a] && W.SUB[r.b] && W.SUB[r.out], 'рецепт с неизвестным веществом ' + r.k);
    ok(W.PAIR[W.pairKey(r.a, r.b)] === r, 'пара не уникальна ' + r.k);
    ok(r.out !== r.a && r.out !== r.b, 'рецепт даёт сам себя ' + r.k);
    outs.add(r.out);
  }
  for (const s of W.SUBS) {
    if (W.BASE.includes(s.id)) continue;
    ok(outs.has(s.id), 'вещество не получается ни одним рецептом: ' + s.id);
    ok(Number.isFinite(W.DEPTH[s.id]), 'недостижимо из четырёх стихий: ' + s.id);
  }
  ok(W.DEPTH[W.FINAL_ID] >= 8, 'Философский камень слишком близко: ' + W.DEPTH[W.FINAL_ID]);
}

// ---------- открытия ----------
part('Открытия: от четырёх стихий до всех веществ');
{
  for (const seed of QUICK ? [1, 2] : [1, 2, 3, 4, 5, 6]) {
    const d = W.discNew(), rnd = W.seedRnd(seed);
    let guard = 0, finSeen = 0;
    // игрок перебирает случайные пары из известного, пока не откроет всё
    while (d.found.length < W.SUBS.length && guard++ < 200000) {
      const a = rnd.pick(d.found), b = rnd.pick(d.found);
      const r = W.discMix(d, a, b);
      if (r.res === 'new') { ok(W.SUB[r.out], 'новое вещество без описания'); if (r.fin) finSeen++; }
      if (r.res === 'none') ok(!W.PAIR[W.pairKey(a, b)], 'none при существующем рецепте');
    }
    ok(d.found.length === W.SUBS.length, 'открыто не всё (зерно ' + seed + '): ' + d.found.length);
    ok(finSeen === 1, 'финал должен сработать ровно один раз, было ' + finSeen);
    ok(new Set(d.found).size === d.found.length, 'повторы в открытом');
  }
  // подсказки: сначала одно вещество, потом оба; подсказка ведёт к реально новому
  const d = W.discNew();
  ok(d.hints === 3, 'в начале 3 подсказки');
  const h = W.discHint(d, W.seedRnd(3));
  ok(h && h.lv === 1 && d.hints === 2, 'первая подсказка — уровень 1');
  const h2 = W.discHint(d, W.seedRnd(3));
  ok(h2 && h2.lv === 2 && d.hints === 1, 'вторая по той же — уровень 2');
  const r = W.PAIR[h2.k];
  ok(W.discHas(d, r.a) && W.discHas(d, r.b) && !W.discHas(d, r.out), 'подсказка из известного к новому');
  W.discMix(d, r.a, r.b);
  ok(d.hint === null, 'подсказка гаснет, когда рецепт найден');
  // +1 подсказка за 4 открытия
  const e = W.discNew(); e.hints = 0;
  let got = 0; const rr = W.seedRnd(9);
  while (got < 4) { const op = W.discOpen(e); const q = rr.pick(op); W.discMix(e, q.a, q.b); got++; }
  ok(e.hints === 1, 'за 4 открытия — одна подсказка, стало ' + e.hints);
  // восстановление сохранения
  const bad = W.discSanitize({ found: ['fire', 'nope', 'steam', 'steam'], rec: { 'x+y': 1 }, hints: -3, hint: { k: 'zzz' } });
  ok(bad.found.includes('water') && bad.found.includes('steam') && !bad.found.includes('nope'), 'sanitize: вещества');
  ok(bad.found.filter((x) => x === 'steam').length === 1, 'sanitize: без повторов');
  ok(!bad.rec['x+y'] && bad.hints === 3 && bad.hint === null, 'sanitize: рецепты, подсказки');
  ok(W.discSanitize(null).found.length === 4 && W.discSanitize('мусор').found.length === 4, 'sanitize: мусор');
}

part('Открытия: знаки котла и дневник мастера');
{
  // загадка есть у каждого вещества, кроме стихий, и не называет ответ
  const text = new Set();
  for (const s of W.SUBS) {
    const t = W.RIDDLE[s.id];
    if (W.BASE.includes(s.id)) { ok(!t, 'у стихии загадки нет: ' + s.id); continue; }
    ok(t && /[.?!]»?$/.test(t) && t.length <= 125, 'загадка: ' + s.name + (t ? ' ' + t.length : ''));
    ok(!text.has(t), 'загадка повторяется: ' + s.name); text.add(t);
    for (const w of s.name.toLowerCase().split(' ')) if (w.length > 2) ok(!(t || '').toLowerCase().split(/[^а-яё]+/).some((x) => x.startsWith(w.slice(0, Math.max(3, w.length - 2))) && Math.abs(x.length - w.length) < 4), 'загадка называет ответ: ' + s.name);
  }
  ok(Object.keys(W.RIDDLE).length === W.SUBS.length - 4, 'лишние загадки');
  W.NOTES.forEach((n, i) => ok(n[0] <= W.SUBS.length && (!i || n[0] > W.NOTES[i - 1][0]) && n[1].length > 40, 'запись мастера ' + (i + 1)));
  const seen = { smoke: 0, spark: 0, hum: 0 };
  for (const seed of QUICK ? [3] : [3, 4, 5, 6]) {
    const d = W.discNew(), r = W.seedRnd(seed);
    W.discRiddles(d, r);
    ok(d.rid.length === 3, 'в начале — три загадки');
    for (let k = 0; k < 2600; k++) {
      const a = r.pick(d.found), b = r.pick(d.found), open = W.discOpenAny(d);
      const mates = (x) => open.filter((q) => q.a === x || q.b === x).map((q) => W.SUB[q.a === x ? q.b : q.a].cat);
      const was = d.rid.slice(), hints = d.hints, res = W.discMix(d, a, b);
      if (res.res === 'none') {
        for (const [x, y] of [[a, b], [b, a]]) {
          const g = res.signs.find((q) => q.id === x), m = mates(x);
          ok(!!g === m.length > 0, 'искры — только если пара есть: ' + x);
          if (g) ok(!!g.cat === m.includes(W.SUB[y].cat), 'гул — только если пара в разделе второго: ' + x + ' + ' + y);
          if (g) { const mk = W.discMark(d, x); ok(mk && (!g.cat || mk.cats.includes(g.cat)), 'знак остаётся на веществе'); }
        }
        ok(W.discTried(d, a, b) && W.discTried(d, b, a), 'пробу запомнили');
        seen[!res.signs.length ? 'smoke' : res.signs.some((q) => q.cat) ? 'hum' : 'spark']++;
      }
      if (res.res === 'new') { ok(res.rid === was.includes(res.out), 'разгадана ли загадка'); if (res.rid) ok(d.solved.includes(res.out) && !d.rid.includes(res.out), 'страница сменилась'); ok(d.hints - hints <= 2, 'подсказок не больше двух за раз'); }
      const can = new Set(W.discOpen(d).map((q) => q.out));
      ok(d.rid.every((id) => !W.discHas(d, id)) && d.rid.length === Math.min(3, Math.max(d.rid.length, can.size)), 'загадки — о неоткрытом, страница полная');
      ok(d.rid.every((id) => can.has(id)), 'загадку можно разгадать уже сейчас');
    }
    // сохранение и восстановление
    const e = W.discSanitize(JSON.parse(JSON.stringify(W.discPack(d))));
    ok(JSON.stringify(Object.keys(e.no).sort()) === JSON.stringify(Object.keys(d.no).sort()), 'пробы пережили сохранение');
    for (const k of ['found', 'rid', 'solved', 'sg', 'hints']) ok(JSON.stringify(e[k]) === JSON.stringify(d[k]), 'сохранение: ' + k);
  }
  ok(seen.smoke > 50 && seen.spark > 50 && seen.hum > 50, 'все три знака встречаются: ' + JSON.stringify(seen));
  // сохранение версии 10 (без дневника) открывается, загадки появляются сами
  const old = W.discSanitize({ found: ['fire', 'water', 'earth', 'air', 'steam', 'lava'], rec: { 'fire+water': 1, 'earth+fire': 1 }, hints: 5, hint: null, mixes: 9, sinceHint: 2, fin: 0 });
  ok(old.found.length === 6 && old.hints === 5 && old.rid.length === 3 && old.seenN === 0, 'сохранение версии 10');
  const junk = W.discSanitize({ found: ['fire'], no: 'zzzz0001!!', sg: { fire: { zzz: 1 }, nope: 1 }, rid: ['nope', 'fire'], solved: ['steam'], seenN: 99 });
  ok(!junk.solved.length && !junk.sg.nope && !Object.keys(junk.sg.fire).length && junk.seenN <= W.NOTES.length && junk.rid.length === 3, 'мусор в сохранении дневника');
}

// ---------- лавка ----------
part('Лавка: ингредиенты, наука, реакции, истории');
{
  for (const x of W.INGS) {
    ok(W.GLYPH[x.g], 'нет знака у ингредиента ' + x.id);
    ok(x.price > 0 && Number.isInteger(x.price), 'цена ' + x.id);
    ok(x.v.length === 3 && x.v.every((n) => Number.isInteger(n) && Math.abs(n) <= W.ING_CAP) && x.v.some(Boolean), 'свойства ' + x.id);
    for (const m of W.METHODS) { const v = W.ingVec(x.id + '.' + m.id); ok(v.every((n) => Number.isInteger(n) && Math.abs(n) <= W.ING_CAP), 'обработка не выходит за пределы: ' + x.id + '.' + m.id); }
  }
  ok(new Set(W.INGS.map((x) => x.name)).size === W.INGS.length, 'ингредиенты без повторов');
  // наука: 6 ветвей по 9 ступеней, нужное всегда выше, всё достижимо, ветви переплетаются
  ok(W.TECHS.length === 54, 'исследований 54: ' + W.TECHS.length);
  const at = new Set(); let cross = 0;
  for (const t of W.TECHS) {
    ok(W.GLYPH[t.g], 'нет знака у исследования ' + t.id);
    ok(t.name && t.s && t.d, 'подписи исследования ' + t.id);
    ok(t.s.split(' ').every((w) => w.length <= 9), 'короткое имя не длиннее 9 букв в слове: ' + t.s);
    ok(!at.has(t.col + ':' + t.row), 'место в дереве занято: ' + t.id); at.add(t.col + ':' + t.row);
    ok(t.row === 1 ? !t.needs.length : t.needs.length > 0, 'условия исследования ' + t.id);
    for (const n of t.needs) { ok(W.TECH[n] && W.TECH[n].row < t.row, 'нужное — ступенью выше: ' + t.id + ' ← ' + n); if (W.TECH[n] && W.TECH[n].col !== t.col) cross++; }
    ok(t.kn === W.TECH_KN[t.row] && t.gold > 0, 'цена исследования ' + t.id);
    if (t.fork) ok(t.fork.length === 2 && t.fork.every((f) => f.id && f.name && f.d), 'развилка ' + t.id);
  }
  ok(cross >= 20, 'ветви переплетаются: связей между ветвями ' + cross);
  // реакции
  const rk = new Set();
  for (const r of W.REACTS) { ok(W.ING[r.a] && W.ING[r.b] && r.a !== r.b && r.v.some(Boolean), 'реакция ' + r.k); ok(!rk.has(r.k), 'реакция повторяется ' + r.k); rk.add(r.k); }
  // походы, встречи, гости, события
  for (const p of W.PLACES) { ok(W.TECH[p.tech] && W.GLYPH[p.g] && p.loot.every(([id]) => W.ING[id]), 'поход ' + p.id); }
  for (const x of W.INGS.filter((q) => q.kind === 'w')) ok(W.PLACES.some((p) => p.loot.some((l) => l[0] === x.id)), 'дикий ингредиент нигде не найти: ' + x.id);
  const S0 = W.shopNew(3); W.TECHS.forEach((t) => { S0.tech[t.id] = t.fork ? t.fork[1].id : 1; });
  const good = (list, what) => { ok(Array.isArray(list) && list.every((t) => typeof t === 'string' && t.length > 1 && !/undefined|NaN|null|\[object/.test(t)), what + ': ' + JSON.stringify(list)); };
  for (const m of W.MEETS) { ok(W.PLACE[m.p] && m.t && m.a.length === 3 && m.b.length === 3, 'встреча ' + m.id); for (const o of [m.a, m.b]) good(W.shopReward(S0, o[2]), 'награда встречи ' + m.id); }
  for (const f of W.FOLK) {
    ok(W.GLYPH[f.g] && f.perk && f.steps.length === 5, 'гость ' + f.id);
    for (const s of f.steps) { ok(s.say && s.ans && s.req.length, 'шаг истории ' + f.id); good(W.shopReward(S0, s.get || {}), 'награда ' + f.id); if (s.ask) for (const o of [s.ask.a, s.ask.b]) good(W.shopReward(S0, o[2]), 'выбор ' + f.id); }
  }
  for (const e of W.EVENTS) ok(W.GLYPH[e.g] && e.name && e.d, 'событие ' + e.id);
}

part('Лавка: правила котла, посетителей и вечера');
{
  const S = W.shopNew(11); W.shopMorning(S);
  ok(W.shopSlots(S) === 2 && W.shopPorMax(S) === 1, 'в начале — два места и одна порция');
  const inv0 = JSON.stringify(S.inv);
  ok(W.shopPut(S, 'romashka') && W.shopPut(S, 'krapiva') && !W.shopPut(S, 'myata'), 'в котёл входит ровно два');
  W.shopTake(S, 0); W.shopTake(S, 0); ok(!S.pot.length && JSON.stringify(S.inv) === inv0, 'вынули — запасы не тронуты');
  W.shopPut(S, 'romashka'); W.shopPut(S, 'krapiva');
  const b = W.shopBrew(S);
  ok(b && b.v.join() === [0, 1, 2].map((a) => W.ING.romashka.v[a] + W.ING.krapiva.v[a]).join() && S.inv.romashka === 1, 'варка складывает свойства и тратит запасы');
  ok(b.kn >= 2 && S.log.length === 1 && Object.keys(S.kinds).length === 1, 'новый вид зелья — знания, варка в журнале');
  ok(!W.shopPut(S, 'myata') && !W.shopBrew(S), 'пока зелье не убрано, варить нельзя');
  W.shopShelve(S); ok(S.shelf.length === 1, 'на полку');
  // посетитель ждёт столько варок, сколько у него терпения, потом уходит
  W.shopOpen(S); while (S.orders.length < 5) S.orders.push(JSON.parse(JSON.stringify(S.orders[0])));
  const o = W.shopCur(S); o.req = W.reqP('S9'); o.pat = 2; o.folk = null; const rep = S.rep, oi = S.oi;
  S.inv = { sol: 9 };
  W.shopPut(S, 'sol'); W.shopPut(S, 'sol'); W.shopBrew(S);
  ok(o.pat === 2, 'пока зелье не предложили и не убрали, терпение на месте — иначе видно, подошло ли');
  ok(!W.shopGive(S).ok, 'неподходящее не отдать');
  const no = W.shopOffer(S);
  ok(!no.ok && no.hint && o.hint === no.hint && o.pat === 1 && S.brew.shown && !W.shopOffer(S), 'предложили не то — ответ словами, терпения меньше, второй раз то же не предложить');
  W.shopPour(S); ok(o.pat === 1 && S.oi === oi, 'предложенное вылили — терпение второй раз не тратится');
  W.shopPut(S, 'sol'); W.shopPut(S, 'sol'); W.shopBrew(S); W.shopPour(S);
  ok(S.oi === oi + 1 && S.rep === rep - 3 && S.today.bad === 1, 'терпение кончилось — посетитель ушёл, репутация −3');
  // почти подошло — возьмёт дешевле; расспросить можно один раз
  const on = W.shopCur(S); on.req = W.reqP('S4'); on.pat = 3; on.folk = null; on.who = 0; on.pay = 20; on.mood = null; on.give = null;
  ok(W.shopAskMore(S).ok && on.pat === 2 && !W.shopAskMore(S).ok, 'расспросить: один раз, стоит терпения');
  S.brew = { keys: ['sol', 'sol'], v: [0, 0, 3], n: 1, rx: [], fresh: [], kind: 0, kn: 0 };
  const nr = W.shopOffer(S), gn = S.gold; ok(!nr.ok && nr.near && nr.near.pay === 12, 'почти то — предлагает меньше');
  const lw = W.shopLow(S); ok(lw.ok && lw.low && S.gold === gn + 12 && !S.brew, 'отдали дешевле');
  // с полки можно отдать подходящее
  const o2 = W.shopCur(S); o2.req = W.reqP('L1'); o2.folk = null; const g0 = S.gold;
  o2.mood = null; o2.give = null; o2.pat = 3;
  const g = W.shopOffer(S, 0); ok(g.ok && S.gold === g0 + g.pay && !S.shelf.length, 'отдали с полки, золото пришло');
  while (S.phase === 'day') W.shopSkip(S);
  ok(S.today.rent === W.shopRent(S), 'вечером — аренда');
  // разориться можно: лавка, которая всем отказывает
  const Z = W.shopNew(5); W.shopMorning(Z); let d = 0;
  while (!Z.closed && d++ < 200) { W.shopOpen(Z); while (Z.phase === 'day') W.shopSkip(Z); W.shopNextDay(Z); }
  ok(Z.closed && Z.gold < -W.shopDebt(Z), 'кто всем отказывает — разоряется (день ' + Z.day + ')');
  ok(Z.day >= 8, 'но не за пару дней: день ' + Z.day);
  // прежнее сохранение и мусор — новая лавка
  ok(W.shopSanitize({ day: 9, gold: 500, up: { slot3: 1 }, inv: {} }) === null && W.shopSanitize('мусор') === null && W.shopSanitize(null) === null, 'прежнее сохранение не переносится');
  const z = W.shopSanitize({ v: 2, day: -4, gold: 'x', inv: { nope: 5, 'romashka.zz': 2 }, tech: { k1: 1, k5: 'нет', nope: 1 }, phase: 'nonsense', pot: ['nope'], shelf: [{ v: 1 }], log: [{ k: 'nope+x' }], beds: [{ id: 'nope' }], jobs: [{}], trips: [{ p: 'x' }], deals: [{}], ask: { f: 'x', s: 9 }, meet: 999, work: { k9: 5 }, brew: { v: 5 } });
  ok(z && z.day === 1 && z.phase === 'morning' && !Object.keys(z.inv).length && Object.keys(z.tech).join() === 'k1' && !z.pot.length && !z.shelf.length && !z.log.length && !z.jobs.length && !z.deals.length && !z.ask && z.meet === null && !z.brew, 'мусор в сохранении отброшен');
}

part('Лавка: рассказы посетителей');
{
  // чисел и названий свойств в речи нет, пол подставлен, фраз хватает любому посетителю на каждую беду
  const WORDS = /(^|[^а-яё])(жар|холод|жизнь|жизни|смерть|смерти|свет от|тьма|тьмы|от \d)(?=[^а-яё]|$)/i;
  const clean = (t, what) => ok(typeof t === 'string' && t.length > 3 && !/[{}|<>]|undefined|NaN|  /.test(t) && /[.!?…»]$/.test(t), what + ': ' + t);
  ok(W.SITS.length >= 300, 'ситуаций не меньше трёхсот: ' + W.SITS.length);
  ok(W.CUSTOMERS.length >= 44 && new Set(W.CUSTOMERS.map((c) => c.name)).size === W.CUSTOMERS.length, 'посетителей 44, без повторов');
  ok(new Set(W.SITS.map((s) => s.t)).size === W.SITS.length, 'ситуации без повторов');
  for (const s of W.SITS) { for (const f of [0, 1]) clean(W.saySex(s.t, f), 'ситуация ' + s.k); ok(!/\d/.test(s.t), 'цифр в рассказе нет: ' + s.t); ok(!WORDS.test(s.t), 'свойство названо прямо: ' + s.t); ok(W.CUSTOMERS.some((c) => W.sitFits(s, c)), 'некому рассказать: ' + s.t); }
  for (const c of W.CUSTOMERS) {
    for (const x of c.hi.concat(c.by)) clean(W.saySex(x, c.f), 'слова: ' + c.name);
    for (const k in W.SIT_BY) ok(W.SIT_BY[k].filter((s) => W.sitFits(s, c)).length >= 1, 'нечего рассказать: ' + c.name + ' ' + k);
  }
  for (const k in W.SIT_BY) ok(W.SIT_BY[k].length >= 8, 'ситуаций на ступень мало: ' + k);
  for (const c of W.CASES) { ok(c.who ? W.CUSTOMERS.some((x) => x.name === c.who) : W.GLYPH[c.g] && c.c, 'лицо случая: ' + c.t); clean(c.t, 'случай'); for (const o of [c.a, c.b]) { ok(o.length === 3 && o[0].length <= 26, 'кнопка случая: ' + o[0]); clean(o[1], 'итог случая'); ok(Object.keys(o[2].i || {}).every((i) => W.ING[i]), 'награда случая: ' + c.t); } ok(JSON.stringify(c.a[2]) !== JSON.stringify(c.b[2]), 'выбор без разницы: ' + c.t); }
  // сила — только из пяти ступеней; заказ, письмо, ответ и расспросы — словами
  const S = W.shopNew(21); S.rep = 90; S.day = 40;
  for (const t of W.TECHS) if (t.row < 7) S.tech[t.id] = t.fork ? t.fork[0].id : 1;
  W.shopMorning(S);
  const r = W.seedRnd(5), seen = {}, last = [];
  for (let i = 0; i < (QUICK ? 150 : 600); i++) {
    const o = W.genOrder(S, r);
    ok(o.req.every((q, n) => q.no || (W.TIERS.includes(q.min) && (!n || q.min <= 6))), 'сила — одна из ступеней: ' + JSON.stringify(o.req));
    clean(o.txt, 'заказ'); ok(!last.includes(o.core), 'та же просьба подряд: ' + o.core); last.push(o.core); if (last.length > 40) last.shift();
    clean(W.askText(o.req, r, 1), 'расспросы');
    for (const v of [[0, 0, 0], [3, -3, 3], [-9, 4, -5], o.req.reduce((a, q) => { if (!q.no) a[q.ax] = q.dir * (q.min - 1); return a; }, [0, 0, 0]), o.req.reduce((a, q) => { a[q.ax] = q.dir * (q.no ? 4 : q.min + 5); return a; }, [0, 0, 0])]) if (!W.orderOk(o, v)) clean(W.missText(o.req, v, r, 0), 'ответ');
    const t = W.tierOf(o.req[0].min); seen[t] = (seen[t] || 0) + 1;
  }
  ok([0, 1, 2, 3].every((t) => seen[t] > 5), 'в середине игры бывают и пустяки, и беды: ' + JSON.stringify(seen));
  for (let i = 0; i < 40; i++) { const o = W.genOffer(S, r, i % 2); if (o) clean(o.txt, 'письмо'); }
  for (const w of W.WORKS) for (const n of w.needs) clean(n.say, 'Великая работа словами');
  for (const p of W.PLACES) clean(p.ask, 'поход словами');
  for (const f of W.FOLK) for (const s of f.steps) ok(s.req.every((q, n) => q.no || (W.TIERS.includes(q.min) && (!n || q.min <= 6))), 'сила гостя — одна из ступеней: ' + f.id);
  // сохранение версии 9: были числа — появился рассказ, партия цела
  const old = JSON.parse(JSON.stringify(S));
  for (const k of ['said', 'seen', 'met', 'told', 'cases', 'case', 'trk']) delete old[k];
  old.orders = [{ who: 3, txt: 'Нужно Жизнь', req: [{ ax: 1, dir: 1, min: 5, max: 7 }, { ax: 0, dir: 1, min: 1 }, { ax: 2, dir: -1, no: 1 }], pay: 20, pat: 3 }, { folk: 'aglaya', txt: 'x', req: [{ ax: 1, dir: 1, min: 3 }], pay: 20, pat: 3 }];
  old.deals = [{ id: 5, from: 'Больница', req: [{ ax: 1, dir: 1, min: 7 }], n: 3, got: 1, pay: 90, kn: 3, due: 44 }];
  const nw = W.shopSanitize(old);
  ok(nw && nw.orders.length === 2 && nw.orders[0].req.length === 2 && nw.orders[0].req[0].min === 4 && nw.orders[0].req[0].max === 6 && nw.deals[0].req[0].min === 6 && nw.deals[0].got === 1, 'прежние заказы — на ступенях: ' + JSON.stringify(nw && [nw.orders, nw.deals]));
  if (nw) { nw.orders.forEach((o) => clean(o.txt, 'прежний заказ')); nw.deals.forEach((o) => clean(o.txt, 'прежнее письмо')); }
}

part('Лавка: Великие работы и истории выполнимы');
{
  // каждую Великую работу можно сварить (с обработкой), но не из одних сырых ингредиентов рынка все сразу
  const S = W.shopNew(5); S.rep = 100; S.day = 70;
  for (const t of W.TECHS) S.tech[t.id] = t.fork ? t.fork[0].id : 1;
  W.shopMorning(S);
  const pool = [];
  for (const x of W.INGS) for (const k of [x.id, ...W.METHODS.map((m) => x.id + '.' + m.id)]) { const v = W.ingVec(k); if (!pool.some((p) => p.v.join() === v.join() && p.c <= x.price)) pool.push({ k, v, c: x.price + (k.includes('.') ? 3 : 0) }); }
  for (const w of W.WORKS) for (const n of w.needs) {
    const q = W.findBrew(S, n.r, pool, 6, 22);
    ok(q, 'Великую работу не сварить: ' + w.id + ' ' + n.req);
    if (q) ok(W.orderOk({ req: n.r }, W.brewCalc(S, q.keys).v), 'состав Великой работы подходит: ' + w.id);
  }
  for (const f of W.FOLK) for (const s of f.steps) ok(W.findBrew(S, s.req, pool, 6, 15), 'историю не закончить: ' + f.id + ' ' + s.req.map(W.reqText).join(', '));
}

part('Лавка: партии бота');
{
  const runs = QUICK ? [[1, 22, 0.3, 0]] : [[1, 45, 0.3, 0], [2, 30, 0.75, 0], [3, 30, 0.3, 1]];
  for (const [seed, days, miss, err] of runs) {
    const S = W.shopNew(seed * 977 + 5); W.shopMorning(S);
    const errs = {}; let trips = 0;
    const st = shopBot(W, S, { days, miss, seed, err, check: (c, m) => { if (!c) errs[m] = (errs[m] || 0) + 1; },
      onDay: (q) => { if (q.day % 4 === 0) { trips++; const a = JSON.parse(JSON.stringify(q)), z = W.shopSanitize(JSON.parse(JSON.stringify(q))); const st = (v) => JSON.stringify(v, (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort((x, y) => (x[0] < y[0] ? -1 : 1))) : o)); for (const k in a) ok(st(a[k]) === st(z[k]), 'сохранение не меняет партию: ' + k + ' (день ' + q.day + ')'); } } });
    ok(!Object.keys(errs).length, 'бот нашёл ошибки: ' + JSON.stringify(errs));
    ok(!st.closed, 'бот разорился на ' + st.closed + '-й день');
    ok(st.unsat === 0, 'заказов, которые нельзя выполнить с рынка: ' + st.unsat + ' из ' + st.orders);
    ok(W.techN(S) >= (miss > 0.5 ? days * 0.4 : days * 0.6), 'наука движется: ' + W.techN(S) + ' за ' + days + ' дней');
    ok(W.techN(S) < W.TECHS.length, 'за ' + days + ' дней всё не изучить');
    console.log('  день ' + S.day + ': золото ' + S.gold + ', изучено ' + W.techN(S) + ', репутация ' + S.rep + ', историй закончено ' + W.folkDoneN(S));
  }
}

// ---------- головоломки ----------
part('Головоломки: свой мир, рецепты «Открытий» не выдают');
{
  const norm = (x) => x.toLowerCase().replace(/ё/g, 'е'), open = new Set(W.SUBS.map((s) => norm(s.name))), mine = new Set(), pairs = new Set();
  W.PSUBS.forEach((x) => {
    ok(!open.has(norm(x.name)), 'вещество головоломок есть в «Открытиях»: ' + x.name);
    ok(!mine.has(norm(x.name)), 'повтор названия: ' + x.name); mine.add(norm(x.name));
    ok(W.GLYPH[x.g] && /^#[0-9a-f]{6}$/i.test(x.c), 'знак и цвет: ' + x.id);
    ok(W.PMAKES[x.id].length === Math.min(2, W.PDEPTH[x.id]), 'рецептов у вещества головоломок: ' + x.id);
    for (const r of W.PMAKES[x.id]) { ok(W.PSUB[r.a] && W.PSUB[r.b] && W.PDEPTH[r.a] < W.PDEPTH[x.id] && W.PDEPTH[r.b] < W.PDEPTH[x.id], 'рецепт головоломок ' + r.k); ok(!pairs.has(r.k), 'пара дважды: ' + r.k); pairs.add(r.k); }
  });
  ok(!open.has('пустышка'), 'Пустышки в «Открытиях» нет');
}
part('Головоломки: уровни всех глав');
{
  ok(W.PUZ_LEVELS.length === 60 && W.PUZ_CHAPTERS.length === 6, 'уровней 60, глав 6');
  const reg = {}, uses = {}, KIND = [['mix'], ['mix'], ['bot'], ['mix'], ['mix'], ['mix', 'bot']], luck = [];
  // одинаковая пара во всех уровнях даёт одно и то же; что в «склянках» не смешивается, не смешивается нигде
  const same = (L, k, out) => { ok(!(k in reg) || reg[k] === out, 'уровень ' + L + ': пара ' + k + ' в другом уровне даёт другое'); reg[k] = out; };
  for (const r of W.PRECIPES) reg[r.k] = r.out;
  for (let L = 1; L <= 60; L++) {
    const l = W.puzLevel(L), c = W.puzCh(L), ids = W.puzItems(l);
    ok(W.puzPack(l) === W.PUZ_LEVELS[L - 1], 'уровень ' + L + ': запись и чтение совпадают');
    ok(KIND[c - 1].includes(l.kind) && ids.every((id) => W.PSUB[id]), 'уровень ' + L + ': вещества и вид');
    ok(new Set(l.rules.map((q) => q.k)).size === l.rules.length, 'уровень ' + L + ': пара в правилах один раз');
    for (const q of l.rules) same(L, q.k, q.out);
    if (l.kind === 'bot') {
      const kinds = [...new Set(l.items.concat(l.help || []))];
      for (const x of kinds) for (const y of kinds) if (x !== y || l.items.filter((z) => z === x).length > 1) same(L, W.pairKey(x, y), W.botOut(l, x, y));
      if (!QUICK || L <= 27) ok(W.botPar(l, 6) === l.min, 'склянки ' + L + ': хватит ' + W.botPar(l, 6) + ' опытов, записано ' + l.min);
      ok(l.min >= 2 && l.lim === l.min + 2 && (!l.dose || l.items.length * l.dose >= l.min), 'склянки ' + L + ': пределы');
      if (l.items.includes('pust')) ok(!l.rules.some((q) => q.a === 'pust' || q.b === 'pust'), 'Пустышка ни с чем не смешивается');
      continue;
    }
    uses[l.target] = (uses[l.target] || 0) + 1;
    const blots = W.puzBlots(l), d = W.puzSolve(l), k = W.puzLuck(l);
    ok(d === l.min && d >= 2, 'уровень ' + L + ': решение ' + d + ', записано ' + l.min);
    ok(!Object.keys(l.life).some((id) => id in l.start) && !(l.target in l.life), 'уровень ' + L + ': портится только сваренное, цель — нет');
    ok(!l.rules.some((q) => q.out in l.start), 'уровень ' + L + ': запасы не варятся');
    const x = [0, l.cap ? 0 : 1, 0, Object.keys(l.life).length ? 0 : 1, blots.length ? 0 : 1, 0][c - 1];
    ok(!x, 'уровень ' + L + ': есть правило своей главы');
    if (c === 6) ok((l.cap ? 1 : 0) + (Object.keys(l.life).length ? 1 : 0) + (blots.length ? 1 : 0) >= 2, 'уровень ' + L + ': два правила сразу');
    luck.push([L, k.p]);
    // правило главы мешает: без него тот же уровень решался бы короче или наугад чаще
    if (l.cap) ok(W.puzLuck({ ...l, cap: 0 }).p > k.p, 'уровень ' + L + ': тесный стол мешает');
    if (Object.keys(l.life).length) ok(W.puzLuck({ ...l, life: {} }).p > k.p, 'уровень ' + L + ': порча мешает');
    // проходим по решателю: каждый шаг приближает к цели (кляксы — при трёх разных раскладках)
    for (let t = 0; t < (blots.length ? 3 : 1); t++) {
      const perm = W.puzPerm(l, W.seedRnd(L * 10 + t)), know = {};
      let s = W.puzS0(l), left = l.min, used = 0;
      while (!W.puzWon(l, s) && used < 30) {
        let step = null;
        for (const q of l.rules) { if (!W.puzCan(l, s, q)) continue; const worst = Math.max(...W.puzOuts(l, q, know).map((o) => { const v = W.puzSolve(l, W.puzApply(l, s, q, o), q.blot ? { ...know, [q.k]: o } : know, left); return v < 0 ? 99 : v; })); if (worst < left) { step = q; break; } }
        if (!step) { const id = Object.keys(s.inv).find((x2) => l.cap && !W.puzRaw(l, x2) && W.puzSolve(l, W.puzDump(s, x2), know, left) === left); if (!id) break; s = W.puzDump(s, id); continue; }
        const o = W.puzOut(step, perm); if (step.blot) know[step.k] = o;
        s = W.puzApply(l, s, step, o); used++; const v = W.puzSolve(l, s, know, left); left = v < 0 ? 99 : v;
      }
      ok(W.puzWon(l, s) && used <= l.min, 'уровень ' + L + ': проходится за ' + l.min + ', вышло ' + used);
    }
  }
  ok(Object.values(uses).every((n) => n <= 2), 'одна цель — не больше двух раз');
  // решить наугад к концу главы почти нельзя, а первый уровень главы — просто
  for (const [L, p] of luck) ok(p <= (L % 10 === 1 ? 0.6 : L % 10 >= 6 || L % 10 === 0 ? 0.15 : 0.35), 'уровень ' + L + ' слишком легко решается наугад: ' + (p * 100).toFixed(0) + '%');
  console.log('  наугад: 1-й уровень ' + (luck[0][1] * 100).toFixed(0) + '%, 10-й ' + (luck[9][1] * 100).toFixed(1) + '%, 60-й ' + (luck[luck.length - 1][1] * 100).toFixed(1) + '%');
}
part('Головоломки: правила стола, порчи, склянок; свободная игра');
{
  const U = (t) => W.puzUnpack(t, 0);
  // тесный стол: нет места — не смешать; вылили — можно; запасы места не занимают
  const T = U('penka|iskr3.rosin3|iskr+rosin>ship,ship+ship>penka,iskr+iskr>chad|c1|v|m3');
  let s = W.puzApply(T, W.puzS0(T), T.rules[0]);
  ok(!W.puzCan(T, s, T.rules[2]) && W.puzNoRoom(T, s, T.rules[2]), 'стол занят: второе не поставить');
  s = W.puzDump(s, 'ship'); ok(W.puzCan(T, s, T.rules[2]) && !s.inv.ship && s.inv.iskr === 2, 'вылили — место есть, запасы целы');
  // порча: живёт одно смешивание — на следующем пропадает, если не пошло в дело
  const V = U('zyb|iskr4.rosin4|iskr+rosin>ship,iskr+iskr>chad,ship+chad>zyb|c0|vship|m3');
  let v = W.puzApply(V, W.puzS0(V), V.rules[0]); ok(v.vol.ship[0] === 1, 'только сварили — проживёт одно');
  const w = W.puzApply(V, v, V.rules[1]); ok(!w.inv.ship && w.lost[0] === 'ship', 'не пустили в дело — испортилось');
  v = W.puzApply(V, W.puzApply(V, W.puzS0(V), V.rules[1]), V.rules[0]); ok(W.puzWon(V, W.puzApply(V, v, V.rules[2])), 'успели — цель есть');
  ok(W.puzSolve(V) === 3 && W.puzSolve(T) === -1, 'решатель знает про порчу и тесноту');
  // звёзды
  ok(W.puzStars({ min: 3 }, 3, 0) === 3 && W.puzStars({ min: 3 }, 3, 2) === 2 && W.puzStars({ min: 3 }, 4, 0) === 2 && W.puzStars({ min: 3 }, 6, 0) === 1 && W.puzStars({ min: 3 }, 3, 9) === 1, 'звёзды варки');
  ok(W.botStars({ min: 3 }, 3, 1, 0) === 3 && W.botStars({ min: 3 }, 2, 4, 0) === 2 && W.botStars({ min: 3 }, 4, 1, 0) === 2 && W.botStars({ min: 3 }, 3, 1, 1) === 2 && W.botStars({ min: 3 }, 5, 1, 0) === 1, 'звёзды склянок');
  // склянки: опыты сужают ответ до верного, верная раскладка не выпадает никогда
  for (const L of [21, 24, 26, 28]) {
    const l = W.puzLevel(L), r = W.seedRnd(L), all = W.botAll(l), p = r.pick(all), log = [];
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { log.push({ i, j, out: W.botOut(l, p[i], p[j]) }); const f = W.botFit(l, log, all); ok(f.some((x) => x.join() === p.join()), 'склянки ' + L + ': верный ответ не потерян'); }
    ok(W.botFit(l, log, all).length === 1, 'склянки ' + L + ': все опыты вместе дают один ответ');
  }
  // свободная игра: своя у каждой главы, строится по номеру, решается
  for (let c = 1; c <= 6; c++) for (let n = 1; n <= (QUICK ? 3 : 14); n++) {
    const l = W.puzLevel(c * 1000 + n);
    ok(l && l.min >= 2 && (l.kind === 'bot' ? W.botPar(l, 6) : W.puzSolve(l)) === l.min, 'свободная игра ' + c + '/' + n);
    ok(c === 3 ? l.kind === 'bot' : c === 2 || c === 6 ? l.cap : c === 4 ? Object.keys(l.life).length : c === 5 ? W.puzBlots(l).length : !l.cap, 'свободная игра ' + c + '/' + n + ': правило главы');
  }
}

// ---------- слияние ----------
part('Слияние: правила поля');
{
  for (const ch of W.MG_CHAINS) { ok(ch.tiers.length === W.MG_TOP + 1, 'в цепочке ' + (W.MG_TOP + 1) + ' ступеней'); for (const t of ch.tiers) ok(W.GLYPH[t[1]], 'нет знака ' + t[1]); }
  const N = W.MG_W * W.MG_H;
  let moves = [], tops = [];
  for (let k = 1; k <= (QUICK ? 6 : 30); k++) {
    const G = W.mgNew(k * 31337), rnd = W.seedRnd(k);
    let guard = 0;
    while (!G.over && guard++ < 3000) {
      const it = G.next[0];
      // жадный игрок: клетка, где сразу будет слияние, иначе случайная
      const cand = [];
      for (let p = 0; p < N; p++) if (it.c === 'x' ? G.cells[p] : !G.cells[p]) cand.push(p);
      ok(cand.length > 0, 'нет хода, а партия не окончена');
      if (!cand.length) break;
      let best = cand.filter((p) => { if (it.c === 'x') return false; const t = G.cells.slice(); t[p] = it.c === 'w' ? { c: 0, t: 0 } : it; return W.mgGroup(t, p).length >= 3; });
      const p = best.length ? rnd.pick(best) : rnd.pick(cand);
      const before = G.cells.filter(Boolean).length, sc = G.score;
      const ev = W.mgPlace(G, p);
      ok(ev && ev.length, 'ход не прошёл');
      ok(G.score >= sc, 'очки уменьшились');
      for (let q = 0; q < N; q++) if (G.cells[q] && typeof G.cells[q].c === 'number') ok(W.mgGroup(G.cells, q).length < 3, 'на поле осталась несобранная тройка');
      for (const e of ev) if (e.k === 'merge') ok(e.from.length >= 3 && G.cells[e.p] && e.it.t >= 1, 'слияние меньше трёх');
      ok(G.cells.filter(Boolean).length <= before + 1, 'элементов стало больше чем на один');
      ok(W.mgSanitize(JSON.parse(JSON.stringify(G))), 'sanitize отверг настоящую партию');
    }
    ok(G.over, 'партия не закончилась за 3000 ходов');
    moves.push(G.n); tops.push(G.top);
  }
  const avg = moves.reduce((a, b) => a + b, 0) / moves.length;
  console.log('  жадный игрок: в среднем ' + Math.round(avg) + ' ходов, высшая ступень ' + Math.max(...tops));
  ok(avg >= 80, 'слишком короткие партии: ' + avg);
  ok(W.mgSanitize({ cells: [1, 2], next: [] }) === null && W.mgSanitize(null) === null, 'sanitize: мусор');
  // ручная проверка: три одинаковых рядом — слияние
  const G = W.mgNew(5); G.cells.fill(null); G.cells[0] = { c: 0, t: 0 }; G.cells[1] = { c: 0, t: 0 }; G.next[0] = { c: 0, t: 0 };
  const ev = W.mgPlace(G, 2);
  ok(ev.some((e) => e.k === 'merge') && G.cells[2] && G.cells[2].t === 1 && !G.cells[0] && !G.cells[1], 'три в ряд сливаются на месте последнего');
  const H = W.mgNew(6); H.cells.fill(null); H.cells[0] = { c: 1, t: 2 }; H.next[0] = { c: 'x' };
  W.mgPlace(H, 0); ok(!H.cells[0], 'тигель сжигает элемент');
  const Q = W.mgNew(7); Q.cells.fill(null); Q.cells[0] = { c: 2, t: W.MG_TOP }; Q.cells[1] = { c: 2, t: W.MG_TOP }; Q.next[0] = { c: 2, t: W.MG_TOP };
  const qe = W.mgPlace(Q, 2); ok(qe.some((e) => e.k === 'quint') && Q.cells.every((x) => !x) && Q.quint === 1, 'три высших — Квинтэссенция');
}

part('Дом мастера: свечи, вещи, подарки, дверца');
{
  const RM = W.HOME_ROOMS, H = W.homeNew(), max = { lab: W.SUBS.length, cab: 60, shop: W.TECHS.length, cel: 7 }, names = new Set();
  const txt = (t, m) => ok(t.length >= 40 && t.length <= 330 && !/ - |\.\.\.|"/.test(t) && !/\d/.test(t), 'текст: ' + m + ' (' + t.length + ')');
  ok(RM.length === 4 && RM.map((r) => r.tab).sort().join() === 'disc,merge,puz,shop', 'четыре комнаты — четыре режима');
  const to = {};
  for (const r of RM) {
    ok(r.need.length === 4 && r.items.length === 4 && r.need.every((n, i) => n > 0 && n <= max[r.id] && (!i || n > r.need[i - 1])), r.id + ': пороги достижимы и растут');
    for (const x of r.items) { names.add(x.name); txt(x.t, x.name); ok(W.GLYPH[x.g], 'знак ' + x.g); ok(x.get.to !== r.tab && (x.get.to === 'shop' ? Object.keys(x.get.i).every((k) => W.ING[k]) : x.get.n > 0), x.name + ': подарок — другому режиму'); (to[x.get.to] = to[x.get.to] || new Set()).add(r.id); }
  }
  ok(names.size === 16 && Object.keys(to).length === 4 && Object.values(to).every((s) => s.size >= 2), 'подарки получает каждый режим, и не из одного места');
  ok(W.FOLK.every((f) => W.HOME_MEM[f.id]) && Object.keys(W.HOME_MEM).length === W.FOLK.length, 'мастера помнят все восемь гостей'); for (const k in W.HOME_MEM) txt(W.HOME_MEM[k], k);
  W.HOME_ATTIC.forEach((x, i) => txt(x[1], 'тетрадь ' + i)); W.HOME_INTRO.forEach((x, i) => txt(x, 'вступление ' + i)); W.HOME_FINAL.forEach((x, i) => txt(x[1], 'финал ' + i));
  for (const [e, t, d] of W.HOME_CHOICE) { ok(W.HOME_ENDS[e] && t && d, 'развязка ' + e); W.HOME_ENDS[e].p.forEach((x, i) => txt(x[1], e + i)); ok(W.HOME_ENDS[e].after.length > 20 && W.GLYPH[W.HOME_ENDS[e].g], 'после ' + e); }
  // к дверце уже прочитано всё, что нужно для понимания: тетрадь Леи и записи мастера
  ok(W.HOME_ATTIC.every((x) => x[0] <= 4 * W.HOME_DOOR), 'тетрадь дочитана до дверцы'); ok(W.NOTES.every((x) => x[0] <= RM[0].need[W.HOME_DOOR - 1]), 'записи мастера открыты до дверцы');
  // свечи зажигаются и не гаснут
  ok(!W.homeTick(H, {}).length && W.homeLit(H) === 0 && !W.homeFresh(H), 'в начале темно');
  ok(W.homeTick(H, { lab: 50, cab: 5 }).join() === 'lab,cab' && H.lit.lab === 2 && H.lit.cab === 1 && W.homeAttic(H) === 1 && W.homeFresh(H) === 4 && W.homeFresh(H, 'lab') === 2, 'накопленное раньше засчитано сразу');
  ok(!W.homeTick(H, { lab: 4, cab: 0 }).length && H.lit.lab === 2, 'режим начат заново — свечи горят');
  ok(W.homeTick(H, { folk: { aglaya: 1, marta: 2 } }).join() === 'hall' && H.mem.marta && !H.mem.aglaya, 'гость вспоминает после второй помощи');
  ok(!W.homeDoor(H), 'дверца закрыта'); W.homeTick(H, { lab: 90, cab: 30, shop: 19, cel: 5 }); ok(!W.homeDoor(H) && W.homeLit(H) === 11, 'в подвале две свечи — закрыта'); W.homeTick(H, { cel: 6 }); ok(W.homeDoor(H) && W.homeLit(H) === 12, 'по три в каждой комнате — открыта');
  H.got.lab1 = 1; H.seen.lab1 = 1; H.ends.b = 1; H.end = 'b'; ok(JSON.stringify(W.homeSanitize(JSON.parse(JSON.stringify(H)))) === JSON.stringify(H), 'сохранение читается без потерь');
  const j = W.homeSanitize({ v: 1, lit: { lab: 99, cab: 'x' }, got: { cab1: 1, zz: 1 }, end: 'a', ends: { q: 1 }, mem: { nobody: 1 } }); ok(j.lit.lab === 4 && !j.lit.cab && !j.got.cab1 && !j.got.zz && j.end === '' && !Object.keys(j.ends).length && !Object.keys(j.mem).length, 'мусор в сохранении дома'); ok(W.homeSanitize(null).v === 1, 'пустое сохранение дома');
}

quest.on('close', (code) => {
  process.stdout.write(questOut); if (code) fails++;
  console.log(fails ? `Не прошло: ${fails} из ${checks}` : `Всё прошло (${checks} проверок)`);
  process.exit(fails ? 1 : 0);
});
