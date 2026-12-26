// Проверка движков всех четырёх режимов (без браузера). Запуск: node tests/engine.js   (быстрее: node tests/engine.js quick)
// Должно закончиться строкой «Всё прошло».
const { load } = require('./load');
// поход «Слияния» проверяется в соседнем процессе, чтобы было быстрее
const quest = require('child_process').spawn(process.execPath, [require('path').join(__dirname, 'quest.js'), ...process.argv.slice(2)], { stdio: ['ignore', 'pipe', 'inherit'] });
let questOut = ''; quest.stdout.on('data', (d) => { questOut += d; });
const { shopBot, SHOP_NAMES } = require('./shopbot');
const { sitCheck, folkCheck, ROD } = require('../tools/sitcheck');
const W = load(['PSAY', 'OVEN', 'botNote', 'puzAsk', 'mgName', 'SUBS', 'SUB', 'RECIPES', 'PAIR', 'BASE', 'FINAL_ID', 'DEPTH', 'USES', 'GLYPH', 'CATS', 'pairKey', 'seedRnd',
  'discTrio', 'discPart', 'DOES', 'TASTE', 'TASTE_MAX', 'tasteLeft', 'tasteWhy', 'shopTaste', 'ingKnow', 'brewWhy', 'sitOf', 'puzWay', 'botClash', 'botFrom',
  'discNew', 'discMix', 'discSanitize', 'discHint', 'discOpen', 'discOpenAny', 'discHas',
  ...SHOP_NAMES, 'TECH_KN', 'ING_ART', 'sitOpen',
  'PSUBS', 'PSUB', 'PRECIPES', 'PMAKES', 'PDEPTH', 'PUZ_LEVELS', 'PUZ_CHAPTERS', 'puzCh', 'puzLevel', 'puzPack', 'puzUnpack', 'puzS0', 'puzRaw', 'puzNoRoom', 'puzDump', 'puzBlots', 'puzOut', 'puzOuts', 'puzPerm', 'puzLuck', 'puzSolve', 'puzCan', 'puzApply', 'puzWon', 'puzStars', 'puzItems',
  'botPar', 'botAll', 'botFit', 'botOut', 'botStars',
  'MG_W', 'MG_H', 'MG_TOP', 'MG_CHAINS', 'mgNew', 'mgPlace', 'mgSanitize', 'mgGroup', 'mgName', 'RIDDLE', 'NOTES', 'discRiddles', 'discHeard', 'discEcho', 'DREAM', 'SILENCE', 'discTried', 'discPack', 'HOME_ROOMS', 'HOME_ATTIC', 'HOME_MEM', 'HOME_INTRO', 'HOME_FINAL', 'HOME_CHOICE', 'HOME_ENDS', 'HOME_DOOR', 'homeNew', 'homeTick', 'homeLit', 'homeAttic', 'homeDoor', 'homeFresh', 'homeSanitize']);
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
  // подсказки: сначала говорит одно вещество, потом безымянный отклик; ведут к реально новому, ответа нигде нет
  const d = W.discNew();
  ok(d.hints === 3, 'в начале 3 подсказки');
  const h = W.discHint(d, W.seedRnd(3));
  ok(h && h.lv === 1 && d.hints === 2, 'первая подсказка — уровень 1');
  const h2 = W.discHint(d, W.seedRnd(3));
  ok(h2 && h2.lv === 2 && d.hints === 1, 'вторая по той же — уровень 2');
  {
    // «одно из трёх»: верное среди них, лишние точно не смешиваются, при перерисовке не меняется
    let n = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const t = W.discNew(), z = W.seedRnd(seed);
      for (let k = 0; k < seed * 14; k++) { const o = z.pick(W.discOpen(t)); W.discMix(t, o.a, o.b, z); }
      t.hints = 3; t.hint = null; W.discHint(t, z); W.discHint(t, z); const q = W.discHint(t, z), l = W.discTrio(t, q), good = W.discPart(q.k, q.id);
      ok(q.lv === 3 && t.hints === 0 && l.includes(good) && l.length === 3 && new Set(l).size === 3 && l.every((x) => W.discHas(t, x)), 'третья — одно из трёх: ' + l);
      ok(l.filter((x) => W.PAIR[W.pairKey(x, q.id)]).length === 1 && l.join() === W.discTrio(t, q).join(), 'верное одно, порядок прежний'); n += l[0] === good;
      ok(W.discSanitize(JSON.parse(JSON.stringify(W.discPack(t)))).hint.lv === 3, 'третья ступень сохраняется');
      t.hints = 1; ok(W.discHint(t, z).lv === 1 && t.hint.k !== q.k, 'четвёртая — о другом рецепте');
    }
    ok(n < 8, 'верное не всегда первое');
  }
  const r = W.PAIR[h2.k];
  ok(W.discHas(d, r.a) && W.discHas(d, r.b) && !W.discHas(d, r.out), 'подсказка из известного к новому');
  W.discMix(d, r.a, r.b);
  ok(d.hint === null, 'подсказка гаснет, когда рецепт найден');
  const h1 = Object.assign({}, W.discHint(d, W.seedRnd(4)));
  ok(W.discHeard(d, h1.id)[0] === h1.k && d.hints === 0 && W.discHint(d, W.seedRnd(4)) === null && d.hint.lv === 1, 'подсказка запомнилась как мечта; без подсказок прежняя остаётся');
  d.hints = 3; W.discHint(d, W.seedRnd(4)); W.discHint(d, W.seedRnd(4)); const h3 = W.discHint(d, W.seedRnd(4));
  ok(h3.lv === 1 && h3.k !== h1.k && d.hints === 0, 'четвёртая — уже о другом рецепте');
  // +1 подсказка за 5 открытий
  const e = W.discNew(); e.hints = 0;
  let got = 0; const rr = W.seedRnd(9);
  while (got < 5) { const op = W.discOpen(e); const q = rr.pick(op); W.discMix(e, q.a, q.b); got++; }
  ok(e.hints === 1, 'за 5 открытий — одна подсказка, стало ' + e.hints);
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
  // мечты: у каждого рецепта — обе стороны, ни второго вещества, ни итога по имени
  {
    const low = (t) => t.toLowerCase().replace(/ё/g, 'е').split(/[^а-я]+/), all = [];
    const names = (t, id) => W.SUB[id].name.toLowerCase().replace(/ё/g, 'е').split(' ').some((w) => w.length > 2 && low(t).some((x) => x.startsWith(w.slice(0, Math.max(4, w.length - 2))) && Math.abs(x.length - w.length) < 4));
    for (const r of W.RECIPES) for (const id of new Set([r.a, r.b])) {
      const t = (W.DREAM[r.k] || {})[id] || '';
      ok(t.length >= 25 && t.length <= 95 && /^[А-ЯЁ«]/.test(t) && /[.!?…]$/.test(t), 'мечта: ' + r.k + ' ' + id + ' «' + t + '»');
      ok(!names(t, r.a === id ? r.b : r.a) && !names(t, r.out), 'мечта называет ответ: ' + r.k + ' ' + id + ' «' + t + '»');
      all.push(t);
    }
    ok(new Set(all).size === all.length && Object.keys(W.DREAM).every((k) => W.PAIR[k]), 'мечты не повторяются, лишних нет');
    ok(W.SILENCE.length >= 20 && new Set(W.SILENCE).size === W.SILENCE.length, 'строк тишины хватает');
  }
  const seen = { mute: 0, say: 0, again: 0 };
  for (const seed of QUICK ? [3] : [3, 4, 5, 6]) {
    const d = W.discNew(), r = W.seedRnd(seed);
    W.discRiddles(d, r);
    ok(d.rid.length === 3, 'в начале — три загадки');
    for (let k = 0; k < 2600; k++) {
      const a = r.pick(d.found), b = r.pick(d.found), open = W.discOpenAny(d);
const can1 = (x) => open.filter((q) => q.a === x || q.b === x).map((q) => q.k), had = JSON.parse(JSON.stringify(d.say));
      const was = d.rid.slice(), hints = d.hints, res = W.discMix(d, a, b, r);
      if (res.res === 'none') {
        const q = res.say, quiet = !can1(a).length && !can1(b).length;
        ok(!q === quiet && typeof res.mute === 'string', 'молчат, только если обоим не с кем');
        if (q) {
          ok((q.id === a || q.id === b) && can1(q.id).includes(q.k) && W.DREAM[q.k][q.id], 'говорит одно из двух — о паре, которая уже открыта');
          ok(W.discHeard(d, q.id)[0] === q.k, 'сказанное помнится');
          if (q.warm) { seen.warm = (seen.warm || 0) + 1; ok(a !== b && W.SUB[W.discPart(q.k, q.id)].cat === W.SUB[q.id === a ? b : a].cat, '«тепло» — раздел верный'); }
          else ok(a === b || W.SUB[W.discPart(q.k, q.id)].cat !== W.SUB[q.id === a ? b : a].cat, 'раздел верный — значит, «тепло»');
          const news = [a, b].some((x) => can1(x).some((k) => !(had[x] || []).includes(k)));
          ok(!news || !(had[q.id] || []).includes(q.k), 'сперва то, чего ещё не слышали');
        }
        ok(W.discTried(d, a, b) && W.discTried(d, b, a), 'пробу запомнили');
        seen[!q ? 'mute' : (had[q.id] || []).includes(q.k) ? 'again' : 'say']++;
      }
      if (res.res === 'new') { ok(res.rid === was.includes(res.out), 'разгадана ли загадка'); if (res.rid) ok(d.solved.includes(res.out) && !d.rid.includes(res.out), 'страница сменилась'); ok(d.hints - hints <= 2, 'подсказок не больше двух за раз'); }
      const can = new Set(W.discOpen(d).map((q) => q.out));
      ok(d.rid.every((id) => !W.discHas(d, id)) && d.rid.length === Math.min(3, Math.max(d.rid.length, can.size)), 'загадки — о неоткрытом, страница полная');
      ok(d.rid.every((id) => can.has(id)), 'загадку можно разгадать уже сейчас');
    }
    // сохранение и восстановление
    const e = W.discSanitize(JSON.parse(JSON.stringify(W.discPack(d))));
    ok(JSON.stringify(Object.keys(e.no).sort()) === JSON.stringify(Object.keys(d.no).sort()), 'пробы пережили сохранение');
    for (const k of ['found', 'rid', 'solved', 'say', 'hints']) ok(JSON.stringify(e[k]) === JSON.stringify(d[k]), 'сохранение: ' + k);
  }
  ok(seen.warm > 20 && seen.mute > 50 && seen.say > 50 && seen.again > 50, 'бывает по-всякому: ' + JSON.stringify(seen));
  // сохранение версии 10 (без дневника) открывается, загадки появляются сами
  const old = W.discSanitize({ found: ['fire', 'water', 'earth', 'air', 'steam', 'lava'], rec: { 'fire+water': 1, 'earth+fire': 1 }, hints: 5, hint: null, mixes: 9, sinceHint: 2, fin: 0 });
  ok(old.found.length === 6 && old.hints === 5 && old.rid.length === 3 && old.seenN === 0, 'сохранение версии 10');
  const junk = W.discSanitize({ found: ['fire'], no: 'zzzz0001!!', say: { fire: ['zzz', 'fire+water', 'fire+water', 'air+water'], nope: 1, water: 5 }, sg: { fire: { land: 1 } }, rid: ['nope', 'fire'], solved: ['steam'], seenN: 99 });
  ok(!junk.solved.length && JSON.stringify(junk.say) === '{"fire":["fire+water"]}' && junk.seenN <= W.NOTES.length && junk.rid.length === 3, 'мусор в сохранении дневника');
}

// ---------- лавка ----------
part('Лавка: ингредиенты, действия, наука, особые пары');
{
  ok(W.EFFS.length === 30 && W.EFFS.every((x) => x.name && x.look && /^#[0-9a-f]{6}$/i.test(x.c) && (!x.opp || W.EFF[x.opp].opp === x.id)), 'тридцать действий, противоположные — взаимно');
  const vec = (v) => Object.keys(v).length > 0 && Object.keys(v).every((e) => W.EFF[e] && Number.isInteger(v[e]) && v[e] > 0 && v[e] <= 4);
  for (const x of W.INGS) {
    ok(W.ING_ART[x.id] && !/<text|<image|<script|id=|class=|style=|url\(/.test(W.ING_ART[x.id]), 'нет рисунка у ингредиента ' + x.id);
    ok(x.price > 0 && Number.isInteger(x.price), 'цена ' + x.id);
    ok(vec(x.v), 'действия ' + x.id);
    ok(Object.keys(x.v).every((e) => !W.EFF[e].opp || !x.v[W.EFF[e].opp]), 'ингредиент спорит сам с собой: ' + x.id);
    for (const m of W.METHODS) { const v = W.methodVec(x.v, m.id); ok(!v || vec(v), 'обработка: ' + x.id + '.' + m.id); }
  }
  ok(new Set(W.INGS.map((x) => x.name)).size === W.INGS.length && W.INGS.length === 90, 'девяносто ингредиентов без повторов');
  for (const e of W.EFFS) ok(W.INGS.filter((x) => x.v[e.id] && x.kind !== 'w' && x.kind !== 'r').length + W.REACTS.filter((r) => r.v[e.id]).length >= 3, 'на действие ' + e.id + ' мало ингредиентов с рынка');
  // обработка по правилам
  const mv = (v, m) => JSON.stringify(W.methodVec(v, m));
  ok(mv({ son: 2 }, 'g') === '{"son":3}' && mv({ son: 4 }, 'g') === 'null' && mv({ teplo: 1, bodr: 2 }, 's') === '{"bodr":2}' && mv({ son: 2 }, 's') === 'null' && mv({ teplo: 2 }, 'i') === '{"teplo":1}' && mv({ holod: 1 }, 'd') === 'null' + '' || mv({ holod: 1 }, 'd') === '{}' , 'обработка: растолочь, очистить, остудить');
  ok(mv({ son: 3 }, 't') === '{"bodr":3}' && mv({ smeh: 2 }, 't') === 'null', 'превращение: в противоположное, если оно есть');
  // наука: 6 ветвей по 9 ступеней, нужное всегда выше, всё достижимо, ветви переплетаются
  ok(W.TECHS.length === 54, 'исследований 54: ' + W.TECHS.length);
  const at = new Set(); let cross = 0;
  for (const t of W.TECHS) {
    ok(W.GLYPH[t.g], 'нет знака у исследования ' + t.id);
    ok(t.name && t.s && t.d, 'подписи исследования ' + t.id);
    ok(!/свойств|реакци|Жизн|Смерт|Тьм/.test(t.d + t.name), 'в описании исследования прежние слова: ' + t.id);
    ok(t.s.split(' ').every((w) => w.length <= 9), 'короткое имя не длиннее 9 букв в слове: ' + t.s);
    ok(!at.has(t.col + ':' + t.row), 'место в дереве занято: ' + t.id); at.add(t.col + ':' + t.row);
    ok(t.row === 1 ? !t.needs.length : t.needs.length > 0, 'условия исследования ' + t.id);
    for (const n of t.needs) { ok(W.TECH[n] && W.TECH[n].row < t.row, 'нужное — ступенью выше: ' + t.id + ' ← ' + n); if (W.TECH[n] && W.TECH[n].col !== t.col) cross++; }
    ok(t.kn === W.TECH_KN[t.row] && t.gold > 0, 'цена исследования ' + t.id);
    if (t.fork) ok(t.fork.length === 2 && t.fork.every((f) => f.id && f.name && f.d), 'развилка ' + t.id);
  }
  ok(cross >= 20, 'ветви переплетаются: связей между ветвями ' + cross);
  const rk = new Set();
  for (const r of W.REACTS) { ok(W.ING[r.a] && W.ING[r.b] && r.a !== r.b && vec(r.v) && r.name, 'особая пара ' + r.k); ok(!rk.has(r.k), 'пара повторяется ' + r.k); rk.add(r.k); }
  for (const p of W.PLACES) { ok(W.TECH[p.tech] && W.GLYPH[p.g] && p.loot.every(([id]) => W.ING[id]) && p.sol.length >= 2 && p.sol.every((x) => W.EFF[x.e[0]] && x.t.length > 10), 'поход ' + p.id); }
  for (const x of W.INGS.filter((q) => q.kind === 'w')) ok(W.PLACES.some((p) => p.loot.some((l) => l[0] === x.id)), 'дикий ингредиент нигде не найти: ' + x.id);
  const S0 = W.shopNew(3); W.TECHS.forEach((t) => { S0.tech[t.id] = t.fork ? t.fork[1].id : 1; });
  const good = (list, what) => { ok(Array.isArray(list) && list.every((t) => typeof t === 'string' && t.length > 1 && !/undefined|NaN|null|\[object/.test(t)), what + ': ' + JSON.stringify(list)); };
  for (const m of W.MEETS) { ok(W.PLACE[m.p] && m.t && m.a.length === 3 && m.b.length === 3, 'встреча ' + m.id); for (const o of [m.a, m.b]) good(W.shopReward(S0, o[2]), 'награда встречи ' + m.id); }
  for (const f of W.FOLK) for (const s of f.steps) { good(W.shopReward(S0, s.get || {}), 'награда ' + f.id); if (s.ask) for (const o of [s.ask.a, s.ask.b]) good(W.shopReward(S0, o[2]), 'выбор ' + f.id); }
  for (const e of W.EVENTS) ok(W.GLYPH[e.g] && e.name && e.d, 'событие ' + e.id);
}

part('Лавка: котёл — только по смыслу');
{
  const S = W.shopNew(11); W.shopMorning(S);
  ok(W.shopSlots(S) === 2 && W.shopPorMax(S) === 1, 'в начале — два места и одна порция');
  const inv0 = JSON.stringify(S.inv);
  ok(W.shopPut(S, 'valeriana') && !W.shopPut(S, 'valeriana') && W.shopPut(S, 'ovca') && !W.shopPut(S, 'perec'), 'в котёл входит ровно два, одинаковые — нет');
  W.shopTake(S, 0); W.shopTake(S, 0); ok(!S.pot.length && JSON.stringify(S.inv) === inv0, 'вынули — запасы не тронуты');
  W.shopPut(S, 'valeriana'); W.shopPut(S, 'ovca');
  const b = W.shopBrew(S);
  ok(b && W.actOf(b.v).join() === 'son' && b.v.son === W.ING.valeriana.v.son + W.ING.ovca.v.son && S.inv.valeriana === 1, 'два ингредиента про сон — сонное: ' + JSON.stringify(b.v));
  ok(b.see.length === 1 && W.ACT_SAY.son.see.includes(b.see[0]) && W.potionName(S, b.v) === W.EFF.son.look + ' зелье' && S.eff.son === 1 && b.kn >= 2 && S.log.length === 1, 'после варки — примета, а не название; новое действие — знания');
  ok(!W.shopPut(S, 'perec') && !W.shopBrew(S), 'пока зелье не убрано, варить нельзя');
  W.shopShelve(S); ok(S.shelf.length === 1, 'на полку');
  // разное — мутная водица, противоположное гаснет, две порции — вдвое больше запасов
  const calc = (k) => W.brewCalc(S, k.split('+'));
  ok(!W.actOf(calc('perec+lavanda').v).length && !W.actOf(calc('sol+mak').v).length, 'про разное — ничего не выходит');
  const f = calc('mak+valeriana+kofe+drozhzhi'); ok(!f.v.son || !f.v.bodr, 'сон и бодрость гасят друг друга');
  ok(W.actOf({ son: 3, teplo: 3, smeh: 4, svet: 5 }).join() === 'svet,smeh,son', 'не больше трёх действий, сильные первыми');
  ok(W.EFFS.every((x) => W.potionName(S, { [x.id]: 3 }).endsWith(' зелье')) && W.potionName(S, { son: 2 }) === 'Мутная водица', 'названия');
}

part('Лавка: щепотка на язык, заметки, «почему так вышло»');
{
  ok(W.EFFS.every((x) => W.DOES[x.id] && W.TASTE[x.id] && W.TASTE[x.id].length > 20) && new Set(Object.values(W.DOES)).size === 30 && Object.keys(W.DOES).length === 30, 'слово и вкус — у каждого действия');
  const S = W.shopNew(5), g = S.gold;
  ok(W.ingKnow(S, 'valeriana') === null && W.tasteLeft(S) === W.TASTE_MAX, 'сначала ничего не известно');
  const a = W.shopTaste(S, 'valeriana');
  ok(a.ok && a.first && a.e.join() === 'son' && S.inv.valeriana === 1 && S.gold === g, 'первая проба — главное, щепотка потрачена');
  const k1 = W.ingKnow(S, 'valeriana'); ok(JSON.stringify(k1) === '{"l":[["son",2]],"more":true}', 'в заметках — только главное: ' + JSON.stringify(k1));
  ok(JSON.stringify(W.ingKnow(S, 'valeriana.g').l) === '[["son",3]]' && W.ingKnow(S, 'valeriana.s').more === false && W.ingKnow(S, 'valeriana.d').l.some((x) => x[0] === 'teplo'), 'обработка в заметках учтена');
  const b = W.shopTaste(S, 'valeriana'); ok(b.ok && !b.first && b.e.join() === 'pokoy' && !S.inv.valeriana && W.ingKnow(S, 'valeriana').more === false, 'вторая — остальное');
  ok(!W.shopTaste(S, 'valeriana').ok, 'больше узнавать нечего');
  S.pot = ['perec']; S.inv.perec = 1; ok(!W.shopTaste(S, 'perec').ok && S.inv.perec === 1, 'из котла не пробуют'); S.pot = [];
  ok(W.shopTaste(S, 'ovca').ok && !W.tasteLeft(S) && !W.shopTaste(S, 'krapiva').ok && S.inv.krapiva === 2, 'три пробы в день');
  const Z = W.shopSanitize(JSON.parse(JSON.stringify(S))); ok(JSON.stringify(Z.know) === '{"valeriana":2,"ovca":1}' && !W.tasteLeft(Z), 'заметки и пробы сохраняются');
  const old = JSON.parse(JSON.stringify(S)); delete old.know; delete old.today.taste; old.know2 = 1; const O = W.shopSanitize(old); ok(JSON.stringify(O.know) === '{}' && W.tasteLeft(O) === 3 && O.day === S.day, 'прежнее сохранение открывается');
  ok(JSON.stringify(W.shopSanitize({ ...old, know: { nope: 1, mak: 7, sol: 2 } }).know) === '{"mak":1,"sol":2}', 'мусор в заметках');
  S.phase = 'evening'; W.shopNextDay(S); ok(W.tasteLeft(S) === 3, 'назавтра — снова три');
  for (const x of W.INGS) { const T = W.shopNew(1); T.inv = { [x.id]: 5 }; W.shopTaste(T, x.id); W.shopTaste(T, x.id); ok(T.know[x.id] === 2 && JSON.stringify(Object.fromEntries(W.ingKnow(T, x.id).l)) === JSON.stringify(Object.fromEntries(W.ingKnow(T, x.id).l.map(([e]) => [e, x.v[e]]))) && W.ingKnow(T, x.id).l.length === Object.keys(x.v).length, 'двух проб хватает: ' + x.name); }
  // объяснение после варки не врёт
  const r = W.seedRnd(8), seen = {}, act = (v) => W.actOf(v).join();
  for (let i = 0; i < (QUICK ? 1500 : 8000); i++) {
    const T = W.shopNew(2), n = r.int(2, 4), keys = r.shuffle(W.INGS.map((x) => x.id)).slice(0, n), v = W.brewCalc(T, keys), t = W.brewWhy(T, { keys, v: v.v, rx: v.rx }), a = W.actOf(v.v);
    const cut = keys.map((k) => W.actOf(W.brewCalc(T, keys.filter((x) => x !== k)).v)), key = t.slice(0, 12); seen[key] = (seen[key] || 0) + 1;
    if (!a.length) ok(/погасили|Почти|свою сторону/.test(t), 'мутная водица объяснена');
    { const m = keys.map((k) => Object.keys(W.ING[k].v)[0]); if (!a.length) ok(/погасили/.test(t) === m.some((e) => m.includes(W.EFF[e].opp)), 'погасили — если главные действия обратные: ' + keys); }
    if (/Почти/.test(t)) ok(Object.values(v.v).filter((x) => x === 2).length === 1, 'почти — значит, не хватило единицы');
    if (/лишний/.test(t)) ok(cut.some((c) => a.every((e) => c.includes(e))), 'лишний и правда лишний');
    if (/нужны все/.test(t)) ok(!cut.some((c) => a.every((e) => c.includes(e))), 'нужны все');
    if (/оба об одном/.test(t)) ok(keys.every((k) => W.ING[k].v[a[0]]), 'оба об одном: ' + keys);
    ok(!Object.values(W.DOES).some((w) => t.includes(w)), 'действий не называет');
  }
  ok(Object.keys(seen).length >= 6, 'объяснения разные: ' + JSON.stringify(seen));
}

part('Лавка: посетители — пустяк у прилавка, беда до завтра');
{
  const S = W.shopNew(11); W.shopMorning(S);
  const s1 = W.SIT.st_son, s2 = W.SITS.find((s) => s.big && s.sol.some((x) => x.e.length === 1) && !s.need.length && !s.bad.son && !s.half.son && !s.sol.some((x) => x.e.includes('son')));
  const one = s2.sol.find((x) => x.e.length === 1).e[0], ord = (s, pat) => ({ who: W.CUSTOMERS.findIndex((c) => W.sitFits(s, c)), sit: s.id, core: s.t, txt: s.t, len: 1, pay: 20, pat });
  const pot = (v) => ({ v, k: 'mak+valeriana' });
  W.shopOpen(S);
  S.orders = [ord(s1, 2), ord(s1, 2), ord(s2, 3), ord(s1, 1)]; S.shelf = [pot({ holod: 3 }), pot({ son: 3 }), pot({ holod: 3 }), pot({ son: 4 }), pot({ holod: 4 })];
  const g0 = S.gold, r0 = S.rep;
  const no = W.shopOffer(S, 0), o = W.shopCur(S);
  ok(no.k === 'no' && o.pat === 1 && S.shelf.length === 4 && S.eff.holod === 2 && no.t.endsWith(W.sayTgt(W.saySex(s1.still, W.CUSTOMERS[o.who].f), s1.g)), 'не то — рассказал, что вышло, и всё по-прежнему: ' + no.t);
  ok(!W.shopAskMore(S).ok, 'на расспросы не осталось терпения');
  const yes = W.shopOffer(S, 0);
  ok(yes.k === 'ok' && S.fin === yes && S.gold === g0 + yes.pay && yes.pay === 20 && !yes.clean && S.oi === 0 && S.eff.son === 2 && S.told[0].e.join() === 'son' && S.told[0].r === yes.t, 'помогло — плата, карточка, журнал удач');
  ok(!W.shopOffer(S, 0) && !W.shopSkip(S), 'пока карточка на экране, следующего нет');
  W.shopNext(S); ok(S.oi === 1 && !S.fin, 'следующий');
  W.shopOffer(S, 0); W.shopOffer(S, 1); // холод, потом холод ещё раз
  ok(S.fin && S.fin.k === 'gone' && S.rep === r0 + 1 - 3 && S.today.bad === 1, 'терпение кончилось — ушёл, репутация −3');
  W.shopNext(S); W.shopOffer(S, 0);
  ok(S.fin.k === 'took' && S.back.length === 1 && S.back[0].due === S.day + 1, 'беда: зелье забрали');
  W.shopNext(S);
  ok(W.shopAskMore(S).ok === false, 'с одной попыткой не расспросить'); W.shopCur(S).pat = 4; ok(W.shopAskMore(S).ok && W.shopCur(S).pat === 3 && W.shopCur(S).hint.length > 10, 'расспросить: стоит попытки');
  { const c = W.shopCur(S), x = W.sitOf(c).sol[c.ax], t1 = c.hint; ok(W.shopAskMore(S).ok && c.asked === 2 && c.pat === 2 && c.hint !== t1 && x.e.every((e) => c.hint.includes(W.DOES[e])) && !W.shopAskMore(S).ok, 'второй раз — прямо и о том же решении: ' + c.hint); }
  W.shopSkip(S); ok(S.phase === 'evening' && S.today.rent === W.shopRent(S), 'вечером — аренда');
  W.shopNextDay(S); W.shopOpen(S);
  const bk = W.shopCur(S); ok(bk.sit === s2.id && bk.fails === 1 && bk.pat === 2 && !S.back.length && bk.txt !== s2.t, 'назавтра пришёл первым и рассказал, что вышло: ' + bk.txt);
  S.shelf = [pot({ [one]: 4 })]; W.shopOffer(S, 0); W.shopNext(S); while (S.phase === 'day') (S.fin ? W.shopNext : W.shopSkip)(S); W.shopNextDay(S); const g1 = S.gold; W.shopOpen(S);
  ok(S.fin && S.fin.k === 'ok' && S.fin.back && S.gold === g1 + S.fin.pay, 'помогло — пришёл рассказать и заплатил');
  // судья: двойное лучше одиночного, порча важнее всего, половина — словами
  const q = { sol: [{ e: ['son'], t: 'a' }, { e: ['son', 'teplo'], t: 'b' }, { e: ['smeh', 'svet'], t: 'c' }], half: { smeh: 'h' }, bad: { nevid: 'n' } };
  const J = (v) => W.sitJudge(q, v);
  ok(J({ son: 3 }).x.t === 'a' && J({ son: 3, teplo: 4 }).x.t === 'b' && J({ son: 5, teplo: 2 }).x.t === 'a' && J({ smeh: 3 }).k === 'half' && J({ son: 4, nevid: 3 }).k === 'bad' && J({ smeh: 3, svet: 3 }).x.t === 'c' && J({ sila: 3 }).k === 'wrong' && J({ son: 2 }).k === 'dud' && J({ son: 3, sila: 3 }).side === 'sila' && J({ son: 3, teplo: 3 }).side === null, 'какое решение сработало');
  // последствия решений: только с другого дня
  const C = W.SITS.find((s) => s.need.length === 1 && W.SITS.some((x) => x.sol.some((y) => y.set.includes(s.need[0])))), P = W.SITS.find((x) => x.sol.some((y) => y.set.includes(C.need[0]))), x = P.sol.find((y) => y.set.includes(C.need[0]));
  const K = W.shopNew(4); W.shopMorning(K); K.day = 9; K.phase = 'day'; K.orders = [{ ...ord({ ...P, need: [], not: [] }, 3), sit: P.id }]; K.orders[0].who = Math.max(0, W.CUSTOMERS.findIndex((c) => W.sitFits(P, c))); K.orders[0].res = Object.fromEntries(x.e.map((e) => [e, 4])); W.shopTurn(K);
  ok(K.fl[C.need[0]] === 9 && !W.sitOpen(K, C), 'город запомнил решение, но последствия — не в тот же день'); K.day = 10; ok(W.sitOpen(K, C), 'а назавтра — уже да');
  // разориться можно: лавка, которая всем отказывает
  const Z = W.shopNew(5); W.shopMorning(Z); let d = 0;
  while (!Z.closed && d++ < 200) { W.shopOpen(Z); while (Z.phase === 'day') (Z.fin ? W.shopNext : W.shopSkip)(Z); W.shopNextDay(Z); }
  ok(Z.closed && Z.gold < -W.shopDebt(Z) && Z.day >= 8, 'кто всем отказывает — разоряется, но не за пару дней: день ' + Z.day);
  // прежнее сохранение и мусор — новая лавка
  ok(W.shopSanitize({ v: 2, day: 9, gold: 500, inv: {} }) === null && W.shopSanitize('мусор') === null && W.shopSanitize(null) === null, 'прежнее сохранение не переносится');
  const z = W.shopSanitize({ v: 3, day: -4, gold: 'x', inv: { nope: 5, 'romashka.zz': 2 }, tech: { k1: 1, k5: 'нет', nope: 1 }, phase: 'nonsense', pot: ['nope'], shelf: [{ v: 1 }, { v: { nope: 3 }, k: 'x' }], log: [{ k: 'nope+x' }], beds: [{ id: 'nope' }], jobs: [{}], trips: [{ p: 'x' }], deals: [{}], back: [{}], orders: [{ sit: 'nope' }], ask: { f: 'x', s: 9 }, meet: 999, work: { k9: 5 }, brew: { v: 5 }, fin: { k: 'zz' }, said: ['nope'], eff: { nope: 1 }, fl: { '<b>': 1 }, rum: [5] });
  ok(z && z.day === 1 && z.phase === 'morning' && !Object.keys(z.inv).length && Object.keys(z.tech).join() === 'k1' && ![z.pot, z.shelf, z.log, z.jobs, z.deals, z.back, z.orders, z.said, z.rum].some((a) => a.length) && !Object.keys(z.eff).length && !Object.keys(z.fl).length && !z.ask && !z.fin && z.meet === null && !z.brew, 'мусор в сохранении отброшен');
}

part('Лавка: тысяча ситуаций, гости, письма');
{
  ok(!W.SIT_ERR.length, 'тексты читаются: ' + W.SIT_ERR.slice(0, 5).join('; '));
  const sets = new Set(); const steps = W.FOLK.flatMap((f) => f.steps);
  for (const s of W.SITS.concat(steps)) for (const x of s.sol) x.set.forEach((q) => sets.add(q));
  const errs = sitCheck(W, W.SITS, W.SITS, sets, 'sit').concat(sitCheck(W, steps, steps, sets, 'folk'), sitCheck(W, W.LETS, W.LETS, sets, 'let'), folkCheck(W, W.FOLK));
  checks += W.SITS.length * 8 + steps.length * 8 + W.LETS.length * 6; for (const e of errs) ok(false, e);
  ok(W.SITS.length >= 1000, 'ситуаций не меньше тысячи: ' + W.SITS.length);
  ok(W.CUSTOMERS.length >= 120 && new Set(W.CUSTOMERS.map((c) => c.name)).size === W.CUSTOMERS.length, 'посетителей не меньше 120, без повторов: ' + W.CUSTOMERS.length);
  ok(W.FOLK.length >= 24 && W.FOLK.every((f) => f.perk && f.steps.length === 5 && (!f.from || W.TECH[f.from])), 'гостей двадцать четыре, у каждого пять встреч: ' + W.FOLK.length);
  ok(W.LETS.filter((s) => s.noble).length >= 30 && W.LETS.filter((s) => !s.noble).length >= 50, 'писем хватает: ' + W.LETS.length);
  for (const e of W.EFFS) ok(W.SITS.filter((s) => s.sol.some((x) => x.e.includes(e.id))).length >= 25, 'действие ' + e.id + ' редко пригождается');
  ok(!ROD.test(JSON.stringify([W.ACT_SAY, W.DUD_SAY, W.CUSTOMERS, W.AGAIN_SAY, W.SORRY_SAY, W.TAKE_SAY, W.BACK_SAY, W.MOODS])), 'род: «пошёл{|ла}» читается как «пошёлла»');
  const clean = (t, what) => ok(typeof t === 'string' && t.length > 3 && !/[{}|<>\[\]]|undefined|NaN|  /.test(t) && /[.!?…»]$/.test(t), what + ': ' + t);
  for (const c of W.CUSTOMERS) { for (const x of c.hi.concat(c.by)) clean(W.saySex(x, c.f), 'слова: ' + c.name); ok(W.SITS.filter((s) => W.sitFits(s, c)).length >= 8, 'мало историй: ' + c.name); }
  for (const e of W.EFFS) for (const k of ['see', 'ya', 'ch', 'zv', 've', 'side', 'ask']) for (const t of W.ACT_SAY[e.id][k]) clean(W.sayTgt(W.saySex(t, 1), 1), e.id + ' ' + k);
  for (const e of W.EFFS) clean(W.NEAR_SAY[e.id], 'почти ' + e.id);
  for (const c of W.CASES) { ok(c.who ? W.CUSTOMERS.some((x) => x.name === c.who) : W.GLYPH[c.g] && c.c, 'лицо случая: ' + c.t); clean(c.t, 'случай'); for (const o of [c.a, c.b]) { ok(o.length === 3 && o[0].length <= 26, 'кнопка случая: ' + o[0]); clean(o[1], 'итог случая'); ok(Object.keys(o[2].i || {}).every((i) => W.ING[i]), 'награда случая: ' + c.t); } ok(JSON.stringify(c.a[2]) !== JSON.stringify(c.b[2]), 'выбор без разницы: ' + c.t); }
  ok(W.CASES.length >= 100, 'случаев у прилавка не меньше ста: ' + W.CASES.length);
  for (const w of W.WORKS) for (const n of w.needs) clean(n.say, 'Великая работа словами');
  for (const p of W.PLACES) clean(p.ask, 'поход словами');
  // просьбы, письма: каждую можно выполнить тем, что продаётся; подряд не повторяются
  for (const [day, rep, row] of [[1, 10, 0], [5, 25, 1], [14, 55, 3], [40, 95, 7]]) {
    const S = W.shopNew(21 + day); S.rep = rep; S.day = day; for (const t of W.TECHS) if (t.row <= row) S.tech[t.id] = t.fork ? t.fork[0].id : 1;
    W.shopMorning(S); S.day = day;
    const r = W.seedRnd(5 + day), last = [], pool = W.marketPool(S);
    for (let i = 0; i < (QUICK ? 40 : 150); i++) {
      const o = W.genOrder(S, r); ok(o, 'есть кому прийти: день ' + day); if (!o) break;
      clean(o.txt, 'заказ'); ok(!last.includes(o.sit), 'та же просьба подряд: ' + o.sit); last.push(o.sit); if (last.length > (day < 3 ? 6 : 40)) last.shift();
      const z = W.sitSolve(S, W.SIT[o.sit], pool, true); ok(z.length >= 1, 'просьбу не выполнить: ' + o.sit); if (day <= 6) ok(z.length >= 2 || last.length > 30, 'поначалу верных ответов хотя бы два: ' + o.sit);
      ok(o.pay > 0 && Number.isInteger(o.pay) && o.pat > 0 && o.pat < 9, 'плата и терпение');
    }
    if (row) for (let i = 0; i < 40; i++) { const o = W.genOffer(S, r, i % 2); if (o) ok(o.n > 0 && o.days > 1 && Number.isInteger(o.pay) && W.sitSolve(S, W.LET[o.let], i % 2 ? W.richPool(S) : pool), 'письмо выполнимо: ' + o.let); }
  }
}

part('Лавка: Великие работы и истории выполнимы');
{
  const S = W.shopNew(5); S.rep = 100; S.day = 70;
  for (const t of W.TECHS) S.tech[t.id] = t.fork ? t.fork[0].id : 1;
  W.shopMorning(S);
  const base = W.richPool(S), pool = base.concat(base.filter((p) => !W.keyM(p.k)).flatMap((p) => W.METHODS.filter((m) => m.id !== 'g' && W.methodVec(W.ingVec(p.k), m.id)).map((m) => ({ k: p.k + '.' + m.id, c: p.c + 3 }))));
  for (const w of W.WORKS) for (const n of w.needs) {
    const l = n.sol.map((x) => W.findSol(S, x.e, pool, 6, n.pure)).filter(Boolean);
    ok(l.length, 'Великую работу не сварить: ' + w.id + ' ' + n.t);
    for (const q of l) ok(W.workFit(n, W.brewCalc(S, q.keys).v), 'состав Великой работы подходит: ' + w.id + ' ' + q.keys.join('+'));
  }
  for (const f of W.FOLK) for (const s of f.steps) ok(W.sitSolve(S, s, base), 'историю не закончить: ' + s.id);
  for (const p of W.PLACES) ok(p.sol.some((x) => W.findSol(S, x.e, base, 6)), 'в дорогу нечего дать: ' + p.id);
}

part('Лавка: партии бота');
{
  const runs = QUICK ? [[1, 22, 0.2, 0]] : [[1, 45, 0.2, 0], [2, 30, 0.6, 0.6], [3, 30, 0.2, 0.4]];
  for (const [seed, days, miss, err] of runs) {
    const S = W.shopNew(seed * 977 + 5); W.shopMorning(S);
    const errs = {};
    const st = shopBot(W, S, { days, miss, seed, err, check: (c, m) => { checks++; if (!c) errs[m] = (errs[m] || 0) + 1; },
      onDay: (q) => { if (q.day % 4 === 0) { const a = JSON.parse(JSON.stringify(q)), z = W.shopSanitize(JSON.parse(JSON.stringify(q))); const st = (v) => JSON.stringify(v, (_, o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort((x, y) => (x[0] < y[0] ? -1 : 1))) : o)); for (const k in a) ok(st(a[k]) === st(z[k]), 'сохранение не меняет партию: ' + k + ' (день ' + q.day + ')'); } } });
    ok(!Object.keys(errs).length, 'бот нашёл ошибки: ' + JSON.stringify(errs).slice(0, 900));
    ok(!st.closed, 'бот разорился на ' + st.closed + '-й день');
    ok(!st.skip.no, 'заказов, которые нельзя выполнить с рынка: ' + st.skip.no + ' из ' + st.orders);
    ok(W.techN(S) >= days * (err > 0.5 ? 0.3 : 0.45), 'наука движется: ' + W.techN(S) + ' за ' + days + ' дней');
    ok(W.techN(S) < W.TECHS.length, 'за ' + days + ' дней всё не изучить');
    ok(st.sits.size >= st.sitN * 0.9, 'истории почти не повторяются: ' + st.sits.size + ' из ' + st.sitN);
    console.log('  день ' + S.day + ': золото ' + S.gold + ', изучено ' + W.techN(S) + ', репутация ' + S.rep + ', историй закончено ' + W.folkDoneN(S) + ', разных ситуаций ' + st.sits.size);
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
part('Загадки: цели, приметы, просьбы печи');
{
  // ни названия, ни однокоренных слов: первые 4–5 букв каждого слова названия в тексте не встречаются
  const root = (name) => name.toLowerCase().split(' ').filter((w) => w.length > 3).map((w) => w.slice(0, Math.min(5, w.length - 1)));
  const clean = (t, name, who) => { const low = t.toLowerCase(); for (const r of root(name)) ok(!low.split(/[^а-яё]+/).some((w) => w.startsWith(r)), who + ': в загадке слышно ответ «' + r + '»: ' + t); };
  const all = [];
  for (const s of W.PSUBS) { const P = W.PSAY[s.id] || {}; ok((P['ц'] || []).length === 2 && (P['п'] || []).length === 2 && (P['н'] || []).length === 1, s.name + ': две цели, две приметы, намёк'); for (const k of ['ц', 'п', 'н']) for (const t of P[k] || []) { all.push(t); clean(t, s.name, s.name); } }
  for (let c = 0; c < 4; c++) for (let t = 1; t <= 6; t++) { const O = W.OVEN[c + '-' + t] || []; ok(O.length >= (t === 2 || t === 3 ? 8 : 2), 'печь: просьбы ' + c + '-' + t); for (const x of O) { all.push(x); clean(x, W.mgName({ c, t }), 'печь'); } }
  for (const k of ['ring', 'soot']) { ok(W.OVEN[k].length >= 4, 'печь: ' + k); all.push(...W.OVEN[k]); }
  ok(new Set(all).size === all.length, 'загадки не повторяются');
  ok(all.every((t) => t.length <= 100 && /[.!?…]$/.test(t) && !/[|"]/.test(t)), 'загадки: длина и точка: ' + all.filter((t) => t.length > 100 || !/[.!?…]$/.test(t)).join(' / '));
}
part('Головоломки: уровни всех глав');
{
  ok(W.PUZ_LEVELS.length === 80 && W.PUZ_CHAPTERS.length === 8, 'уровней 80, глав 8');
  const reg = {}, uses = {}, KIND = [['mix'], ['mix'], ['bot'], ['mix'], ['mix'], ['mix', 'bot'], ['mix'], ['mix']], luck = [];
  // одинаковая пара во всех уровнях даёт одно и то же; что в «склянках» не смешивается, не смешивается нигде
  const same = (L, k, out) => { ok(!(k in reg) || reg[k] === out, 'уровень ' + L + ': пара ' + k + ' в другом уровне даёт другое'); reg[k] = out; };
  for (const r of W.PRECIPES) reg[r.k] = r.out;
  for (let L = 1; L <= 80; L++) {
    const l = W.puzLevel(L), c = W.puzCh(L), ids = W.puzItems(l);
    ok(W.puzPack(l) === W.PUZ_LEVELS[L - 1], 'уровень ' + L + ': запись и чтение совпадают');
    ok(KIND[c - 1].includes(l.kind) && ids.every((id) => W.PSUB[id]), 'уровень ' + L + ': вещества и вид');
    ok(new Set(l.rules.map((q) => q.k)).size === l.rules.length, 'уровень ' + L + ': пара в правилах один раз');
    for (const q of l.rules) same(L, q.k, q.out);
    if (l.kind === 'bot') {
      const kinds = [...new Set(l.items.concat(l.help || []))];
      for (const x of kinds) for (const y of kinds) if (x !== y || l.items.filter((z) => z === x).length > 1) same(L, W.pairKey(x, y), W.botOut(l, x, y));
      if (!QUICK || L <= 27) ok(W.botPar(l, 6) === l.min, 'склянки ' + L + ': хватит ' + W.botPar(l, 6) + ' опытов, записано ' + l.min);
      ok(l.par >= 1 && l.par < l.min && l.par === W.botPar(l, 6, l.note) && l.lim === l.par + 2 && (!l.dose || l.items.length * l.dose >= l.par), 'склянки ' + L + ': пределы');
      ok(l.note.length === (l.items.length < 5 ? 1 : 2) && l.note.every((x) => l.items.includes(x) && x !== 'pust'), 'склянки ' + L + ': у кого приметы');
      const p0 = W.seedRnd(L).pick(W.botAll(l)), told = p0.map((x, i) => W.botNote(l, p0, i));
      ok(p0.every((x, i) => !!told[i] === l.note.includes(x)) && new Set(told.filter(Boolean)).size === told.filter(Boolean).length && told.some((t) => !t), 'склянки ' + L + ': примета у своих, у одинаковых веществ разная, часть склянок закопчена');
      if (l.items.includes('pust')) ok(!l.rules.some((q) => q.a === 'pust' || q.b === 'pust'), 'Пустышка ни с чем не смешивается');
      continue;
    }
    for (const x of [l.target, l.also]) if (x) uses[x] = (uses[x] || 0) + 1;
    if (l.also) ok(l.also !== l.target && !(l.also in l.start) && !(l.also in l.life) && W.puzAsk(l, l.also).length > 20 && !W.puzWon(l, { inv: { [l.target]: l.goalN }, vol: {} }), 'уровень ' + L + ': нужны обе цели');
    if (l.keep) ok(l.start[l.keep] === 1 && W.puzSolve({ ...l, keep: null }) === -1, 'уровень ' + L + ': без неиссякаемого не решить');
    const blots = W.puzBlots(l), d = W.puzSolve(l), k = W.puzLuck(l);
    ok(W.puzAsk(l).length > 20, 'уровень ' + L + ': цель загадана');
    ok(d === l.min && d >= 2, 'уровень ' + L + ': решение ' + d + ', записано ' + l.min);
    ok(!Object.keys(l.life).some((id) => id in l.start) && !(l.target in l.life), 'уровень ' + L + ': портится только сваренное, цель — нет');
    ok(!l.rules.some((q) => q.out in l.start), 'уровень ' + L + ': запасы не варятся');
    const x = [0, l.cap ? 0 : 1, 0, Object.keys(l.life).length ? 0 : 1, blots.length ? 0 : 1, 0, l.also ? 0 : 1, l.keep ? 0 : 1][c - 1];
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
  ok(Object.values(uses).every((n) => n <= 3), 'одна цель — не больше трёх раз');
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
  ok(W.botStars({ par: 3 }, 3, 0) === 3 && W.botStars({ par: 3 }, 2, 0) === 3 && W.botStars({ par: 3 }, 4, 0) === 2 && W.botStars({ par: 3 }, 3, 1) === 2 && W.botStars({ par: 3 }, 5, 0) === 1 && W.botStars({ par: 3 }, 3, 2) === 1, 'звёзды склянок');
  // склянки: опыты сужают ответ до верного, верная раскладка не выпадает никогда
  for (const L of [21, 24, 26, 28]) {
    const l = W.puzLevel(L), r = W.seedRnd(L), all = W.botAll(l), p = r.pick(all), log = [];
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { log.push({ i, j, out: W.botOut(l, p[i], p[j]) }); const f = W.botFit(l, log, all); ok(f.some((x) => x.join() === p.join()), 'склянки ' + L + ': верный ответ не потерян'); }
    ok(W.botFit(l, log, all).length === 1, 'склянки ' + L + ': все опыты вместе дают один ответ');
  }
  // свободная игра: своя у каждой главы, строится по номеру, решается
  for (let c = 1; c <= 8; c++) for (let n = 1; n <= (QUICK ? 3 : 14); n++) {
    const l = W.puzLevel(c * 1000 + n);
    ok(l && l.min >= 2 && (l.kind === 'bot' ? W.botPar(l, 6) : W.puzSolve(l)) === l.min, 'свободная игра ' + c + '/' + n);
    ok(c === 3 ? l.kind === 'bot' : c === 2 || c === 6 ? l.cap : c === 4 ? Object.keys(l.life).length : c === 5 ? W.puzBlots(l).length : c === 7 ? l.also : c === 8 ? l.keep : !l.cap, 'свободная игра ' + c + '/' + n + ': правило главы');
  }
}

// ---------- слияние ----------
part('Головоломки: «ещё можно решить?» и что следует из опыта');
{
  const rnd = W.seedRnd(12); let bad = 0, slow = 0;
  for (let L = 1; L <= 80; L++) {
    const l = W.puzLevel(L);
    if (l.kind === 'bot') {
      const p = rnd.shuffle(l.items.slice()), all = p.concat(l.help || []), log = [];
      for (let i = 0; i < 4; i++) { const x = rnd.int(0, all.length - 2), y = rnd.int(x + 1, all.length - 1), out = W.botOut(l, all[x], all[y]); log.push({ i: x, j: y, out });
        if (out) ok(W.botFrom(l, out).some(([a, b]) => [a, b].sort().join() === [all[x], all[y]].sort().join()), 'верная пара — среди названных'); else ok(!W.botFrom(l).some(([a, b]) => [a, b].sort().join() === [all[x], all[y]].sort().join()), 'ничего — пары в списке нет'); }
      ok(W.botClash(l, log, p) === null, 'верный ответ опытам не противоречит');
      const fit = new Set(W.botFit(l, log).map((q) => q.join())); for (const q of W.botAll(l).slice(0, 40)) ok(fit.has(q.join()) === (W.botClash(l, log, q.slice(0, p.length)) === null), 'спор с опытом найден верно');
      continue;
    }
    let s = W.puzS0(l), know = {}; const hist = [], perm = W.puzPerm(l, rnd);
    ok(W.puzWay(l, s, know, hist) === 0, 'в начале путь есть: ' + L);
    for (let i = 0; i < 6 && !W.puzWon(l, s); i++) {
      const c = l.rules.filter((q) => W.puzCan(l, s, q)); if (!c.length) break;
      const q = rnd.pick(c), out = W.puzOut(q, perm); hist.push({ s }); if (q.blot) know = { ...know, [q.k]: out };
      s = W.puzApply(l, s, q, out); delete s.lost;
      const t0 = Date.now(), n = W.puzWay(l, s, know, hist); slow = Math.max(slow, Date.now() - t0);
      if (n > 0) { bad++; ok(W.puzSolve(l, s, know) < 0 && W.puzSolve(l, hist[hist.length - n].s, know) >= 0, 'отмен столько, сколько нужно: ' + L); } else ok(n === 0, 'в начало вернуться можно всегда: ' + L);
    }
  }
  ok(bad > 20, 'тупики находятся: ' + bad); ok(slow < 1500, 'ответ быстрый: ' + slow + ' мс'); console.log('  самый долгий ответ — ' + slow + ' мс');
}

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
  ok(Object.keys(W.HOME_MEM).length === 8 && Object.keys(W.HOME_MEM).every((k) => W.FOLKS[k]), 'мастера помнят восемь гостей'); for (const k in W.HOME_MEM) txt(W.HOME_MEM[k], k);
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
