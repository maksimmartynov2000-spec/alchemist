// Проверки облака (57-cloud.js, 82-cloud-own.js) на подставном сервере (tools/cloud-mock.js): два устройства по очереди и сразу, обрыв связи, потерянный ответ,
// выбор партии и запас, чужой прогресс, самое большое сохранение, прежние сохранения, обновление посреди отправки, вид. Настоящий сервер не трогает, коды вымышленные.
//   node tools/cloud.js [only=2,5] [-v]     OLD=папка с index.html прежней версии (для перехода), по умолчанию — версия 25 из истории. Снимки — в .work/cloud/
const { chromium } = require('playwright');
const { mock } = require('./cloud-mock.js');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), PAGE = fs.readFileSync(path.join(ROOT, 'index.html')), WORK = path.join(ROOT, '.work', 'cloud'), V25 = '95fe1f1687786e6df5894191cb29a6ac4546e898';
fs.mkdirSync(WORK, { recursive: true });
const A = 'TEST-2222', B = 'TEST-3333', OFF = 'TEST-4444', PHONE = [393, 852], PAD = [834, 1194];
const ONLY = (process.argv.find((a) => a.startsWith('only=')) || '').slice(5).split(',').filter(Boolean);
let fails = 0, oks = 0;

(async () => {
  let old = null;
  const server = http.createServer((q, r) => { const p = q.url.split('?')[0]; r.writeHead(p === '/' || p === '/old/' ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(p === '/' ? PAGE : p === '/old/' ? old : ''); });
  await new Promise((a) => server.listen(0, '127.0.0.1', a));
  const url = `http://127.0.0.1:${server.address().port}/`, br = await chromium.launch();
  const init = () => {
    window.__noSplash = 1; let hid = false;
    Object.defineProperty(document, 'hidden', { get: () => hid }); Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible') });
    window.__hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); };
    window.__skip = (ms) => { const n = Date.now; Date.now = () => n() + ms; };
  };
  const out = [];
  const part = (name, fn) => { if (!ONLY.length || ONLY.includes(name.split('.')[0])) out.push((async () => {
    const t = Date.now(), log = []; let bad = 0;
    const ok = (c, s) => { if (c) { oks++; if (process.argv.includes('-v')) log.push('  ✓ ' + s); } else { fails++; bad++; log.push('  ✗ ' + s); } return !!c; };
    const srv = (o) => mock(Object.assign({ codes: [A, B], off: [OFF], apps: ['alc'] }, o));
    const T = { ok, srv,
      dev: async (S, size, ctx0) => { const [w, h] = size || PHONE, ctx = ctx0 || await br.newContext({ viewport: { width: w, height: h }, hasTouch: true, locale: 'ru-RU', serviceWorkers: 'block', deviceScaleFactor: 2 }); if (!ctx0) { await S.route(ctx); await ctx.addInitScript(init); } const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e))); await p.goto(url); await p.evaluate(() => { HOME.intro = 1; }); return p; },
      close: async (...ps) => { for (const p of ps) { ok(!p.errs.length, 'без ошибок JS ' + p.errs.slice(0, 2).join(' | ')); await p.context().close(); } },
      login: (p, code, sure) => p.evaluate(async ([c, s]) => { const r = await cloud.login(c, s); if (CLASK.size) clAskSoon(); return r; }, [code || A, sure]),
      push: (p) => p.evaluate(async () => { __skip(61000); await cloud.sync({}); }),
      // свернули (отправил) и вернулись (прочитал)
      away: async (p) => { await p.evaluate(async () => { __hide(true); await new Promise((r) => setTimeout(r, 30)); await cloud.sync({}); await cloud.sync({}); }); await p.waitForTimeout(120); },
      back: async (p) => { await p.evaluate(async () => { __skip(6000); __hide(false); await cloud.sync({}); await cloud.sync({}); }); await p.waitForTimeout(400); },
      state: (p) => p.evaluate(() => cloud.state.join()),
      rec: (S, code) => { const d = S.db[(code || A) + '/alc']; return d && d.data ? JSON.parse(zlib.inflateSync(Buffer.from(d.data, 'base64url')).toString()) : null; },
      shop: (p, day, gold) => p.evaluate(([day, gold]) => { SHOP = shopNew(day * 7 + 1); SHOP.day = day; SHOP.gold = gold || day * 10; SHOP.brews = day * 3; saveShop(); }, [day, gold]),
      day: (p) => p.evaluate(() => [SHOP.day, (store.get('shop', null) || {}).day || 0].join()),
      find: (p, from, n) => p.evaluate(([from, n]) => { for (const s of SUBS.filter((x) => !BASE.includes(x.id)).slice(from, from + n)) { const r = RECIPES.find((q) => q.out === s.id); if (!discHas(DISC, s.id)) { DISC.found.push(s.id); DISC.rec[r.k] = 1; DISC.mixes += 3; if (++DISC.sinceHint >= 5) { DISC.sinceHint = 0; DISC.hints++; } } } saveDisc(); }, [from, n]),
      side: (p) => p.evaluate(() => { const s = (store.get('bak', null) || {}).side || {}; return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v[1].day || v[1].st || v[1].score])); }) };
    try { await fn(T); } catch (e) { ok(false, String(e.stack || e).split('\n').slice(0, 4).join(' ')); }
    console.log(`${bad ? '✗' : '✓'} ${name} (${((Date.now() - t) / 1000).toFixed(0)} с)${log.length ? '\n' + log.join('\n') : ''}`);
  })()); };

  part('1. без кода — в сеть не ходит', async ({ dev, close, find, shop, srv, ok, away, back }) => {
    const S = srv(), p = await dev(S); await find(p, 0, 12); await shop(p, 5); await away(p); await back(p); await p.evaluate(() => { go('puz'); go('shop'); openSettings(); });
    ok(!S.log.length, 'ни одного запроса'); ok(await p.evaluate(() => !cloud.on() && localStorage.getItem('alc:dev') === null && clP('shop').t > 1e12), 'время хода записано, номера устройства нет');
    await close(p);
  });

  part('2. разные открытия складываются', async ({ dev, close, find, srv, ok, away, back, login, push, rec, state }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD);
    await find(a, 0, 14); await find(b, 10, 14);
    await a.evaluate(() => { PUZ.stars = { 1: 3, 2: 1 }; savePuz(); MG.best.score = 900; saveMerge(); HOME.lit.lab = 1; HOME.got.lab1 = 1; TIPS_SEEN = { d1: 1, d2: 1 }; store.set('tips', TIPS_SEEN); discMix(DISC, 'fire', 'fire'); saveDisc(); });
    await b.evaluate(() => { PUZ.stars = { 2: 3, 3: 2 }; savePuz(); MG.best.score = 400; MQ.best.wins = { 1: 2 }; MQ.best.far = 7; saveQuest(); TIPS_SEEN = { d1: 1, p1: 1 }; store.set('tips', TIPS_SEEN); });
    ok(await login(a) === '' && await login(b) === '', 'оба вошли'); await away(a); await back(a);
    const see = (p) => p.evaluate(() => clCan([DISC.found.slice().sort(), Object.keys(DISC.rec).sort(), DISC.hints, PUZ.stars, MG.best.score, MQ.best.wins, HOME.lit, HOME.got, Object.keys(TIPS_SEEN).sort(), DISC.solved, Object.keys(DISC.no).sort(), PUZ.aid, MQ.best.gift]));
    const x = await see(a), y = await see(b); ok(x === y, 'на двух устройствах одно и то же ' + (x === y ? '' : x + '\n' + y));
    ok(await a.evaluate(() => DISC.found.length === 28 && PUZ.stars[1] === 3 && PUZ.stars[2] === 3 && PUZ.stars[3] === 2 && MG.best.score === 900 && mqWins() === 2 && TIPS_SEEN.d2 && TIPS_SEEN.p1 === 1), 'ничего не потеряно: 28 веществ, большие звёзды, рекорды');
    for (const p of [a, b]) { await away(p); await back(p); } // свечи в доме зажглись — ещё одна запись
    const w = S.writes().length, t = JSON.stringify(rec(S)); for (const p of [a, b, a, b]) { await push(p); await back(p); }
    ok(S.writes().length === w && JSON.stringify(rec(S)) === t, 'повтор ничего не переписывает'); ok(await state(a) === 'ok,ok' && await state(b) === 'ok,ok', 'состояние — сохранено');
    // в игре видно без перезапуска, и после перезапуска тоже
    ok((await b.textContent('.prog b')) === '28', 'на экране «Открытий» новое число'); await b.reload(); ok(await b.evaluate(() => DISC.found.length) === 28, 'после перезапуска всё на месте');
    // подсказки: потраченное не возвращается, полученное не теряется
    const h = await a.evaluate(() => DISC.hints); await a.evaluate(() => { discHint(DISC); saveDisc(); }); await away(a); await back(b); ok(await b.evaluate(() => DISC.hints) === h - 1, 'подсказка потрачена на обоих'); await back(a); ok(await a.evaluate(() => DISC.hints) === h - 1, 'и не вернулась');
    await find(b, 24, 10); await away(b); await back(a); ok(await a.evaluate(() => DISC.hints) === h + 1, 'за 10 открытий +2 подсказки на обоих');
    // «Показать подсказки заново» облако не отменяет
    await a.evaluate(() => { ACT.tipsAgain(); }); await away(a); await back(b); await back(a); ok(await a.evaluate(() => Object.keys(TIPS_SEEN).length) === 0 && await b.evaluate(() => Object.keys(TIPS_SEEN).length) === 0, 'подсказки включены заново на обоих');
    await close(a, b);
  });

  part('3. одна «Лавка» на двух: по очереди', async ({ dev, close, srv, ok, away, back, login, shop, day, rec, side }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD); await shop(a, 40, 700); await login(a); await login(b);
    ok(await day(b) === '40,40', 'новое устройство: лавка пришла'); ok(!(await b.evaluate(() => CLASK.size)), 'спрашивать нечего');
    await b.evaluate(() => { go('shop'); SHOP.day = 41; saveShop(); }); await away(b); await a.evaluate(() => { go('shop'); }); await back(a);
    ok(await day(a) === '41,41', 'открытая, но не тронутая лавка обновилась при возвращении в игру'); ok(!Object.keys(await side(a)).length, 'запас пуст: терять было нечего');
    for (let i = 42; i < 46; i++) { const [p, q] = i % 2 ? [b, a] : [a, b]; await p.evaluate((d) => { SHOP.day = d; saveShop(); }, i); await away(p); await back(q); ok(await day(q) === i + ',' + i, 'ход по очереди, день ' + i); await back(p); }
    ok(!(await a.evaluate(() => CLASK.size)) && !Object.keys(await side(b)).length, 'ни вопросов, ни запаса');
    // начали заново — старая не возвращается
    await a.evaluate(() => shopStart()); await away(a); await back(b); ok(await day(b) === '1,1', 'начата заново — и на втором тоже'); await away(b); await back(a); ok(await day(a) === '1,1', 'старая не вернулась');
    ok(rec(S).p.shop[2].day === 1, 'в облаке новая'); await close(a, b);
  });

  part('4. под руками — не меняет; устаревшая — спросит', async ({ dev, close, srv, ok, away, back, login, shop, day, side }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD); await shop(a, 10); await login(a); await login(b);
    // оба на экране, оба в лавке: на b сходили и отправили, потом сходил a
    await a.evaluate(() => { go('shop'); SHOP.gold++; saveShop(); }); await a.evaluate(async () => { __skip(61000); await cloud.sync({}); });
    await back(b); await b.evaluate(() => { go('shop'); SHOP.day = 20; saveShop(); }); await away(b);
    await a.evaluate(async () => { __skip(61000); await cloud.sync({ read: 1 }); }); ok(await day(a) === '10,10', 'в открытую лавку, где уже ходили, новое не влезает');
    await a.evaluate(async () => { go('disc'); await cloud.sync({}); }); await a.waitForTimeout(400); ok(await day(a) === '20,20', 'вышли в другую вкладку — подхватилось'); ok(/день.20/.test(await a.textContent('#toast')), 'и сказано об этом');
    // открыли устаревшую и сразу походили, пока облако не ответило
    await b.evaluate(() => 0); await back(b); await b.evaluate(() => { SHOP.day = 47; saveShop(); }); await a.evaluate(() => go('shop')); await away(a); await away(b);
    S.delay = 400; await a.evaluate(() => { __skip(6000); __hide(false); SHOP.gold += 5; saveShop(); }); await a.waitForTimeout(1500); S.delay = 0;
    await a.waitForSelector('.clp'); const t = (await a.textContent('#sheet')).replace(/\u00a0/g, ' '); ok(/День 20/.test(t) && /День 47/.test(t), 'спросили, какую продолжить: день 20 или день 47');
    ok(await day(a) === '20,20', 'до ответа здесь ничего не изменилось'); await a.screenshot({ path: path.join(WORK, 'ask-stale.png') });
    await a.click('[data-a="clAskNo"]'); await a.evaluate(async () => { SHOP.gold++; saveShop(); __skip(61000); await cloud.sync({}); }); await back(b); ok(await day(b) === '47,47', '«Решу позже» — обе целы');
    await a.evaluate(() => { clNoAsk = false; clAskSoon(); }); await a.waitForSelector('.clp'); await a.click('.clp[data-w="cloud"]'); ok(await day(a) === '47,47' && (await side(a)).shop === 20, 'выбрали облако: день 47, прежняя — в запасе');
    await close(a, b);
  });

  part('5. первый вход: лавка и тут, и там', async ({ dev, close, srv, ok, away, back, login, shop, day, side, rec }) => {
    for (const w of ['here', 'cloud']) {
      const S = srv(), a = await dev(S), b = await dev(S, PAD); await shop(a, 40, 700); await shop(b, 3, 80);
      const run = (p, seed, n) => p.evaluate(([seed, n]) => { MQ.g = mqNew(1, seed); MQ.g.n = n; saveQuest(); MG.g = mgNew(seed); MG.g.n = n * 3; MG.g.score = n * 10; saveMerge(); }, [seed, n]); await run(a, 5, 9); await run(b, 6, 4);
      await login(a);
      await b.evaluate(() => openSettings()); await b.fill('.cl-in', 'test 2222'); await b.click('.cl-f button'); await b.waitForSelector('.clp');
      const t = await b.$$eval('.clp b', (l) => l.map((e) => e.textContent.replace(/\u00a0/g, ' ')).join()); ok(/Какую лавку/.test(await b.textContent('#sheet h2')) && t === 'День 3,День 40', 'показаны обе: день 40 и день 3'); ok(await day(b) === '3,3' && rec(S).p.shop[2].day === 40, 'до ответа обе целы');
      if (w === 'here') await b.screenshot({ path: path.join(WORK, 'ask-pad.png') });
      await b.click(`.clp[data-w="${w}"]`); await b.waitForFunction(() => /поход/.test(document.querySelector('#sheet').textContent) && !document.querySelector('#sheet').hidden); await b.waitForTimeout(100); await b.click(`.clp[data-w="${w}"]`);
      await b.waitForFunction(() => /«Слияния»/.test(document.querySelector('#sheet h2').textContent) && !document.querySelector('#sheet').hidden); await b.click(`.clp[data-w="${w}"]`); await b.waitForTimeout(200);
      await away(b); const mine = w === 'here'; ok(await day(b) === (mine ? '3,3' : '40,40') && rec(S).p.shop[2].day === (mine ? 3 : 40), 'выбрали: ' + w); ok((await side(b)).shop === (mine ? 40 : 3), 'вторая — в запасе');
      ok(rec(S).p.quest[2].seed === (mine ? 6 : 5) && rec(S).p.merge[2].n === (mine ? 12 : 27), 'поход и «Слияние» — тоже по выбору');
      await back(a); ok(await day(a) === (mine ? '3,3' : '40,40'), 'на первом устройстве та же'); await back(b); ok(!(await b.evaluate(() => CLASK.size)), 'второй раз не спрашивает');
      // вернуть из запаса — меняются местами
      await b.evaluate(() => openSettings()); await b.click('[data-a="clSide"][data-k="shop"]'); await b.click('[data-a="clSideGo"]'); ok(await day(b) === (mine ? '40,40' : '3,3') && (await side(b)).shop === (mine ? 3 : 40), 'вернули из запаса, нынешняя ушла туда'); await away(b); await back(a); ok(await day(a) === (mine ? '40,40' : '3,3'), 'и это видно на первом');
      await close(a, b);
    }
  });

  part('6. оба вошли сразу: прежние сохранения без времени', async ({ dev, close, srv, ok, away, back, login, shop, day }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD);
    for (const [p, d] of [[a, 40], [b, 3]]) { await shop(p, d); await p.evaluate(() => { localStorage.removeItem('alc:cl'); }); await p.reload(); ok(await p.evaluate(() => clP('shop').t === 0), 'время прежней партии — самое старое'); }
    S.delay = 60; await Promise.all([login(a), login(b)]); S.delay = 0; await a.waitForTimeout(500);
    const asks = [await a.evaluate(() => CLASK.has('shop')), await b.evaluate(() => CLASK.has('shop'))]; ok(asks.filter(Boolean).length === 1, 'спросило одно устройство: ' + asks); ok(await day(a) === '40,40' && await day(b) === '3,3', 'обе лавки целы');
    const p = asks[0] ? a : b, q = asks[0] ? b : a, keep = asks[0] ? 'here' : 'cloud'; await p.waitForSelector('.clp'); await p.click(`.clp[data-w="${keep}"]`); await away(p); await back(q); ok(await day(a) === '40,40' && await day(b) === '40,40', 'после ответа — одна на двоих'); await close(a, b);
  });

  part('7. играли и тут, и там без связи: остаётся последняя', async ({ dev, close, srv, ok, away, back, login, shop, day, side }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD); await shop(a, 10); await login(a); await login(b); await back(a);
    S.fail = 'net'; await a.evaluate(() => { SHOP.day = 11; saveShop(); }); await away(a); await back(a); await away(a);
    S.fail = null; await b.evaluate(() => { __skip(120000); SHOP.day = 15; saveShop(); }); await away(b); await back(a);
    ok(await day(a) === '15,15' && (await side(a)).shop === 11, 'последней играли на втором: день 15, день 11 — в запасе ' + await day(a));
    await close(a, b);
  });

  part('8. обрыв связи и потерянный ответ', async ({ dev, close, srv, ok, away, back, login, find, state, rec, shop, side }) => {
    const S = srv(), a = await dev(S); await find(a, 0, 6); await shop(a, 7); await a.evaluate(() => { HOME.lit.lab = 1; saveHome(); }); await login(a); // свеча за 15-е вещество уже горит: иначе она зажглась бы посреди проверки
    S.fail = 'net'; await find(a, 6, 4); await away(a); ok(/^(net|offline),wait/.test(await state(a)), 'нет связи — так и сказано: ' + await state(a)); ok(await a.evaluate(() => store.get('disc').found.length) === 14, 'на устройстве всё сохранено');
    S.fail = null; await back(a); await away(a); ok(await state(a) === 'ok,ok' && rec(S).d.f.length === 14, 'связь вернулась — отправилось');
    // записал, а ответ не дошёл
    await back(a); await a.evaluate(() => { SHOP.day = 8; saveShop(); }); await find(a, 10, 1); S.fail = (r) => (r.write ? 'lost' : null); await away(a); ok(rec(S).p.shop[2].day === 8 && await state(a) !== 'ok,ok', 'ответ потерян: сохранённым не считает');
    S.fail = null; await back(a); ok(await state(a) === 'ok,ok', 'прочитал — всё на месте'); ok(!(await a.evaluate(() => CLASK.size)) && !Object.keys(await side(a)).length, 'своя же партия вопросов не вызывает');
    // ответ потерян, а второе устройство успело взять эту версию и сходить
    const b = await dev(S, PAD); await a.evaluate(() => { SHOP.day = 9; saveShop(); }); S.fail = (r) => (r.write ? 'lost' : null); await away(a); S.fail = null; await login(b); await b.evaluate(() => { SHOP.day = 12; saveShop(); }); await away(b); await back(a);
    ok(await a.evaluate(() => SHOP.day) === 12 && !(await a.evaluate(() => CLASK.size)) && !Object.keys(await side(a)).length, 'второе устройство продолжило — первое просто подхватило');
    for (const f of ['html', 'often', 'busy', 'data']) { S.fail = f; await a.evaluate(() => { SHOP.gold++; saveShop(); }); await away(a); await back(a); ok(await state(a) !== 'ok,ok' && await a.evaluate(() => SHOP.day) === 12, 'ошибка сервера «' + f + '»: прогресс цел'); }
    S.fail = null; await a.evaluate(async () => { cloud.again(); await cloud.sync({}); }); await away(a); ok(await state(a) === 'ok,ok', 'повторили — сохранено'); await close(a, b);
  });

  part('9. одновременная запись', async ({ dev, close, srv, ok, login, find, rec, state, back }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD); await login(a); await login(b); await find(a, 0, 10); await find(b, 8, 10); S.delay = 80;
    await Promise.all([a, b].map((p) => p.evaluate(async () => { __skip(61000); await cloud.sync({}); }))); S.delay = 0;
    ok(S.log.some((x) => x.out === 'rev'), 'сервер одному отказал: запись изменилась'); ok(rec(S).d.f.length === 22, 'в облаке открытия обоих'); await back(a); await back(b);
    ok(await a.evaluate(() => DISC.found.length) === 22 && await b.evaluate(() => DISC.found.length) === 22 && (await a.evaluate(async () => { __skip(61000); await cloud.sync({}); return cloud.state.join(); })) === 'ok,ok', 'на обоих 22 вещества'); await close(a, b);
  });

  part('10. отключили и вошли снова; чужой прогресс', async ({ dev, close, srv, ok, away, back, login, find, shop, day, rec, side }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD); await find(a, 0, 9); await shop(a, 6); await login(a); await login(b);
    await a.evaluate(() => openSettings()); await a.click('[data-cl="out"]'); await a.click('[data-cl="yes"]'); ok(await a.evaluate(() => !cloud.on() && DISC.found.length === 13 && SHOP.day === 6), 'отключили — прогресс остался'); ok(rec(S).d.f.length === 13, 'и в облаке остался');
    const n = S.log.length; await find(a, 9, 3); await a.evaluate(() => { SHOP.day = 7; saveShop(); }); await away(a); await back(a); ok(S.log.length === n, 'после отключения в сеть не ходит');
    ok(await login(a) === '' && await day(a) === '7,7' && !(await a.evaluate(() => CLASK.size)), 'вошли снова: там ничего не изменилось — вопроса нет'); await away(a); ok(rec(S).d.f.length === 16 && rec(S).p.shop[2].day === 7, 'сыгранное без облака добавилось');
    // пока отключено, играли на обоих
    await a.evaluate(() => cloud.out()); await back(a); await a.evaluate(() => { SHOP.day = 9; saveShop(); }); await back(b); await b.evaluate(() => { SHOP.day = 30; saveShop(); }); await away(b); await a.evaluate(() => closeSheet()); await login(a); await a.waitForSelector('.clp'); ok(await day(a) === '9,9', 'играли на обоих — спросили'); await a.click('.clp[data-w="cloud"]'); ok(await day(a) === '30,30' && (await side(a)).shop === 9, 'взяли из облака, своя в запасе');
    // код другого человека
    const c = await dev(S); await find(c, 40, 5); await shop(c, 22); await login(c, B); await a.waitForTimeout(3500); await a.evaluate(() => openSettings()); await a.click('[data-cl="form"]'); await a.fill('.cl-in', B); await a.click('.cl-f button'); await a.waitForFunction(() => /объединить/.test(document.querySelector('.cl-f button').textContent)); ok(await a.evaluate(() => cloud.code) === A, 'на устройстве чужой прогресс — сначала переспросили, вход ещё прежний');
    await a.click('.cl-f button'); await a.waitForSelector('.clp'); ok(await a.evaluate(() => cloud.code) === B && await day(a) === '30,30', 'вошли; лавки две — спросили'); await a.click('.clp[data-w="here"]'); await away(a); ok(rec(S, B).d.f.length === 21 && rec(S, B).p.shop[2].day === 30, 'открытия сложились, лавка — выбранная');
    ok(await login(a, 'TEST-9999') === 'code' && await login(a, OFF) === 'off' && await login(a, 'привет') === 'form' && await a.evaluate(() => cloud.code) === B, 'неверный, отключённый и кривой код не сбивают вход'); await close(a, b, c);
  });

  part('11. самое большое сохранение частями', async ({ dev, close, srv, ok, login, away, back, rec, state }) => {
    const S = srv(), a = await dev(S);
    const save = await a.evaluate(() => {
      const r = seedRnd(4); DISC = discNew(); for (const s of SUBS) if (!discHas(DISC, s.id)) DISC.found.push(s.id); for (const q of RECIPES) DISC.rec[q.k] = 1;
      for (let i = 0; i < SUBS.length; i++) for (let j = i; j < SUBS.length; j++) if (!PAIR[pairKey(SUBS[i].id, SUBS[j].id)] && r() < 0.6) DISC.no[i36(i) + i36(j)] = 1;
      for (const k in DREAM) for (const id in DREAM[k]) (DISC.say[id] = DISC.say[id] || []).push(k); DISC.mixes = 9000; saveDisc();
      for (let L = 1; L <= PUZ_LAST; L++) PUZ.stars[L] = 3; for (let c = 1; c <= 8; c++) PUZ.free[c] = 90; savePuz();
      SHOP = shopNew(3); SHOP.day = 200; SHOP.brews = 900; for (const t of TECHS) SHOP.tech[t.id] = t.fork ? t.fork[0].id : 1; const ids = Object.keys(ING); for (const k of ids) SHOP.inv[k] = r.int(1, 40);
      for (let i = 0; i < 900; i++) { const k = [r.pick(ids), r.pick(ids), r.pick(ids)].sort().join('+'); SHOP.log.push({ k, a: [EFFS[r.int(0, 29)].id], s: [r.int(1, 9)], n: r.int(1, 9) }); } for (const s of SITS) SHOP.said.push(s.id); saveShop(); MG.g = mgNew(2); saveMerge(); return ['disc', 'shop', 'puz'].reduce((n, k) => n + localStorage.getItem('alc:' + k).length, 0);
    });
    ok(await login(a) === '', 'вошли'); const n = S.db[A + '/alc'].data.length; ok(n > 20000 && n <= 100000, `в записи ${n} знаков из 100000 (на устройстве ${save})`); ok(await state(a) === 'ok,ok', 'сохранено');
    const b = await dev(S, PAD), k = S.log.length; const t0 = Date.now(); await login(b); const parts = S.log.slice(k).filter((x) => !x.write).length; ok(parts > 1, 'прочитано частями: ' + parts); ok(await b.evaluate(() => DISC.found.length === SUBS.length && SHOP.day === 200 && SHOP.log.length > 800 && Object.keys(PUZ.stars).length === 80), 'на втором устройстве всё, за ' + (Date.now() - t0) + ' мс');
    const ms = await b.evaluate(() => { const d = clJoin(null), l = []; for (let i = 0; i < 7; i++) { const t = performance.now(); clTake(d); JSON.stringify(clJoin(d)); l.push(performance.now() - t); } return Math.round(Math.min(...l)); }); if (process.argv.includes("-v")) console.log("объединение, мс:", ms); ok(ms < 120, `объединение самого большого — ${ms} мс`);
    await a.evaluate(() => render()); await away(a); await back(a); const w = S.writes().filter((x) => x.out === 'ok').length, was = rec(S); await away(b); await back(a); await away(a); const now = rec(S); ok(S.writes().filter((x) => x.out === 'ok').length === w, 'повтор ничего не переписывает ' + Object.keys(now).flatMap((k) => Object.keys(now[k]).filter((q) => JSON.stringify(now[k][q]) !== JSON.stringify(was[k][q])).map((q) => k + '.' + q + ' ' + JSON.stringify(was[k][q]).slice(0, 150) + ' → ' + JSON.stringify(now[k][q]).slice(0, 150))).join('; ')); await close(a, b);
  });

  part('12. переход с прежней версии и обновление посреди отправки', async ({ dev, close, srv, ok, login, away, back, day, rec, state, find }) => {
    old = old || (process.env.OLD ? fs.readFileSync(path.join(process.env.OLD, 'index.html')) : cp.execSync(`git show ${V25}:index.html`, { cwd: ROOT, maxBuffer: 1e8 }));
    const S = srv(), p = await dev(S); await p.goto(url + 'old/');
    const keys = () => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^alc:(cl|cloud|dev)$/.test(k)) o[k] = localStorage.getItem(k); } return JSON.stringify(Object.entries(o).sort()); });
    await p.evaluate(() => { const r = seedRnd(9); for (let i = 0; i < 900; i++) discMix(DISC, r.pick(DISC.found), r.pick(DISC.found), r); saveDisc(); SHOP = shopNew(5); SHOP.day = 33; SHOP.brews = 50; saveShop(); PUZ.stars = { 1: 3, 2: 2 }; puzStart(3, true); savePuz(); MG.g = mgNew(4); for (let i = 0; i < 12; i++) mgPlace(MG.g, MG.g.cells.findIndex((x) => !x)); saveMerge(); MQ.g = mqNew(1, 8); saveQuest(); HOME.intro = 1; HOME.lit.lab = 2; saveHome(); });
    await p.evaluate(() => go('disc')); const was = await keys(); await p.goto(url); ok(await keys() === was, 'версия 26 открыла прежнее и ничего не тронула'); ok(await p.evaluate(() => SHOP.day === 33 && clP('shop').t === 0 && MG.g.n > 5), 'всё читается, партии — самые старые');
    ok(await login(p) === '', 'вошли'); ok(rec(S).p.shop[2].day === 33 && rec(S).p.merge[2].n > 5 && rec(S).p.cur[2].L === 3, 'в облаке всё прежнее');
    // страница перезагрузилась, пока запись в пути
    await find(p, 100, 3); const n = await p.evaluate(() => DISC.found.length); S.fail = (r) => (r.write ? 'net' : null); await away(p); S.fail = null; ok(rec(S).d.f.length < n, 'не дошло'); await p.reload(); await p.waitForTimeout(800); ok(rec(S).d.f.length === n && await state(p) === 'ok,ok', 'после перезапуска отправилось само, не дожидаясь минуты');
    // запись с полями из будущей версии
    const put = (d) => { const k = A + '/alc'; S.db[k] = { rev: S.db[k].rev + 1, data: zlib.deflateSync(JSON.stringify(d)).toString('base64url') }; };
    const f = rec(S); f.new1 = { x: 1 }; f.d.f.push('newsub'); f.d.zz = 5; f.p.newgame = [5, 'aaaaaa', { q: 1 }]; f.p.shop = [Date.now() + 5e6, 'aaaaaa', { v: 9, day: 77 }, { aaaaaa: 5 }]; f.h.g.newthing = 1; put(f);
    await back(p); await p.evaluate(() => { SHOP.day = 34; saveShop(); }); await find(p, 110, 2); await away(p); const g = rec(S); ok(g.new1.x === 1 && g.d.f.includes('newsub') && g.d.zz === 5 && g.p.newgame && g.h.g.newthing === 1 && g.p.shop[2].v === 9 && g.d.f.length === n + 3, 'незнакомое из новой версии осталось в записи'); ok(await day(p) === '34,34', 'непонятную лавку не открыли, своя цела');
    put({ v: 3 }); await p.evaluate(async () => { __skip(6000); __hide(false); await cloud.sync({ read: 1 }); }); ok(await state(p) === 'new,bad', 'запись новой версии — просит обновить игру'); ok(rec(S).v === 3, 'и не трогает её'); await close(p);
  });

  part('13. режимы заново и файл-копия с облаком', async ({ dev, close, srv, ok, login, away, back, find, shop, day }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD); await find(a, 0, 8); await shop(a, 12); await login(a); await login(b);
    await a.evaluate(() => { openSettings(); }); await a.click('[data-a="askReset"][data-m="shop"]'); await a.click('[data-a="doReset"]'); await away(a); await back(b); ok(await day(b) === '1,1', '«Лавка» сбросилась на обоих'); await back(a);
    await shop(b, 18); await away(b); await back(a); await a.waitForTimeout(300); ok(await a.evaluate(() => SHOP.day) === 18, 'новая лавка со второго устройства пришла');
    // файл: лавка из копии — выбор игрока, она последняя
    await a.evaluate(() => { const c = copyMake(); c.d.shop.day = 5; c.d.disc.found = c.d.disc.found.slice(0, 6); COPY_IN = c; }); await Promise.all([a.waitForNavigation(), a.evaluate(() => { copyPut(COPY_IN); })]); await a.waitForTimeout(900);
    ok(await a.evaluate(() => SHOP.day === 5 && DISC.found.length === 12), 'после копии: лавка из неё, открытое вернулось из облака'); await away(a); await back(b); ok(await day(b) === '5,5', 'и на втором'); await close(a, b);
  });

  part('16. начать заново с облаком', async ({ dev, close, srv, ok, login, away, back, find, shop, day, rec, state }) => {
    const S = srv(), a = await dev(S), b = await dev(S, PAD), n = (p) => p.evaluate(() => [DISC.found.length, Object.keys(PUZ.stars).length, SHOP.day, homeLit(HOME), MG.best.score, mqWins(), DISC.hints].join());
    const rst = async (p, m) => { await p.evaluate(() => openSettings()); await p.click(`[data-a="askReset"][data-m="${m}"]`); await p.click('[data-a="doReset"]'); await p.waitForTimeout(150); };
    await find(a, 0, 30); await shop(a, 12); await a.evaluate(() => { PUZ.stars = { 1: 3, 2: 2, 3: 1, 4: 1, 5: 1 }; savePuz(); MG.best.score = 900; saveMerge(); MQ.best.wins = { 1: 1 }; MQ.best.far = 7; saveQuest(); render(); });
    await login(a); await away(a); await back(a); await login(b); await away(b); await back(b); await away(a); await back(a);
    const full = await n(a); ok(full === await n(b) && full.startsWith('34,5,12,') && rec(S).v === 1, 'сначала на обоих одно и то же ' + full);
    // один режим
    await rst(a, 'puz'); await away(a); await back(b); await away(b); await back(a); ok(await b.evaluate(() => Object.keys(PUZ.stars).length === 0 && DISC.found.length === 34) && await a.evaluate(() => Object.keys(PUZ.stars).length) === 0, '«Головоломки» заново на обоих, остальное цело');
    await b.evaluate(() => { PUZ.stars = { 1: 2 }; savePuz(); }); await away(b); await back(a); ok(await a.evaluate(() => PUZ.stars[1]) === 2, 'новые звёзды складываются как обычно');
    // вся игра, без связи; второе устройство тем временем играло
    await b.evaluate(() => { store.del('bak'); }); await find(b, 30, 2); await away(b); await back(a); S.fail = 'net'; await a.evaluate(() => store.del('bak')); await rst(a, 'all');
    ok(await n(a) === '4,0,1,0,0,0,3' && await a.evaluate(() => cloud.on() && UI.tab === 'disc' && !HOME.intro && !Object.keys(HOME.got).length), 'вся игра с нуля, код остался ' + await n(a)); await away(a);
    S.fail = null; await back(b); await find(b, 32, 1); await away(b); ok(await n(b) !== await n(a), 'пока связи не было, второе играет в прежнее');
    await back(a); await away(a); ok(await n(a) === '4,0,1,0,0,0,3' && await state(a) === 'ok,ok', 'связь вернулась — старое не вернулось ' + await n(a));
    const r = rec(S); ok(r.v === 2 && !r.d.r.length && r.p.shop[2].day === 1 && !Object.keys(r.h.g).length && !r.b.mg.score, 'в облаке тоже с нуля');
    await back(b); ok(await n(b) === '4,0,1,0,0,0,3', 'и на втором ' + await n(b)); ok(/заново на другом/.test(await b.textContent('#toast')), 'сказано почему');
    for (const p of [b, a, b, a]) { await away(p); await back(p); } ok(await n(a) === '4,0,1,0,0,0,3' && await n(b) === '4,0,1,0,0,0,3', 'и потом не возвращается');
    await a.reload(); await a.waitForTimeout(700); ok(await n(a) === '4,0,1,0,0,0,3', 'и после перезапуска'); await a.evaluate(() => __skip(3e5));   // перезагрузка сбросила подставные часы
    // новая игра идёт дальше на обоих
    await find(a, 40, 3); await away(a); await back(b); await find(b, 50, 2); await away(b); await back(a); ok(await a.evaluate(() => DISC.found.length) === 9 && await b.evaluate(() => DISC.found.length) === 9, 'новые открытия складываются ' + await n(a) + ' | ' + await n(b) + ' | ' + rec(S).d.f.length + ' ' + await state(a) + ' ' + await state(b));
    // третье устройство входит со своим прогрессом — он добавляется, как и обещано при входе
    const c = await dev(S); await find(c, 60, 4); await login(c); await away(c); await back(a); ok(await a.evaluate(() => DISC.found.length) === 13 && await c.evaluate(() => DISC.found.length) === 13, 'вход со своим прогрессом складывает');
    // передумали
    await a.evaluate(() => openSettings()); ok(/до сброса/.test(await a.textContent('[data-a="copyBack"]')), 'в настройках — вернуть, как было до сброса'); await a.click('[data-a="copyBack"]'); await Promise.all([a.waitForNavigation(), a.click('[data-a="copyGo"]')]); await a.waitForTimeout(900);
    ok(await a.evaluate(() => DISC.found.length >= 36 && SHOP.day === 12 && MG.best.score === 900), 'прежняя игра вернулась ' + await n(a)); await away(a); await back(b); ok(await b.evaluate(() => DISC.found.length >= 36 && SHOP.day === 12), 'и на втором ' + await n(b));
    // отключили код, начали заново здесь, вошли снова: в облаке ничего не пропало
    await a.evaluate(() => { cloud.out(); }); await rst(a, 'all'); ok(await login(a) === '', 'вошли снова'); await away(a); ok(await a.evaluate(() => DISC.found.length) >= 36 && rec(S).d.f.length >= 36, 'сброс без кода облако не стирает');
    await close(a, b, c);
  });

  part('14. вид: вход, состояния, новичок', async ({ dev, close, srv, ok, find, shop, away, back }) => {
    for (const [name, size] of [['small', [320, 568]], ['iphone15', PHONE], ['iphone15-land', [852, 393]], ['ipad', PAD], ['desktop', [1440, 900]]]) {
      const S = srv(), p = await dev(S, size), fit = async (what) => { const r = await p.evaluate(() => { const W = innerWidth, v = [...document.querySelectorAll('#sheet:not([hidden]) *, .clhi')].filter((e) => e.getBoundingClientRect().width && !e.closest('svg')); return { x: document.documentElement.scrollWidth > W, out: v.filter((e) => { const q = e.getBoundingClientRect(); return q.right > W + 1 || q.left < -1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && !e.matches('.sheet')); }).map((e) => e.className || e.tagName).slice(0, 4), low: v.filter((e) => e.tagName === 'BUTTON' && e.getBoundingClientRect().height < 40).length }; }); ok(!r.x && !r.out.length && !r.low, `${name}: ${what} помещается ${JSON.stringify(r)}`); await p.screenshot({ path: path.join(WORK, `${name}-${what}.png`) }); };
      const land = size[1] < 480; ok(await p.isVisible('.clhi') !== land, name + ': на пустой игре — «Войти по коду» (боком — только в настройках)'); await fit('novichok');
      if (size[1] < 700) await p.click('[data-a="tipOk"]'); await (land ? p.evaluate(() => ACT.clOpen()) : p.click('.clhi')); await p.waitForTimeout(300); await fit('vhod'); await p.fill('.cl-in', 'TEST-9999'); await p.click('.cl-f button'); await p.waitForFunction(() => /нет/.test(document.querySelector('.cl-msg').textContent)); await fit('net-koda');
      await p.fill('.cl-in', 'тест'); await p.click('.cl-f button'); await p.fill('.cl-in', 'test2222'); await p.click('.cl-f button'); await p.waitForFunction(() => cloud.on() && !UI.sheet); ok(!(await p.$('.clhi')), name + ': после входа строки нет');
      await find(p, 0, 8); await p.evaluate(() => openSettings()); await p.waitForTimeout(300); await p.evaluate(() => $('#clBox').scrollIntoView({ block: 'start' })); await fit('nastroiki'); await p.click('[data-cl="code"]'); await fit('kod'); await p.click('[data-cl="out"]'); await fit('otkl'); await p.click('[data-cl="back"]');
      await p.evaluate(() => closeSheet()); S.fail = 'app'; await find(p, 8, 1); await p.evaluate(async () => { __skip(6000); __hide(true); __hide(false); await cloud.sync({ read: 1 }); }); await p.waitForTimeout(200); await p.evaluate(() => openSettings()); await p.waitForTimeout(300); await p.evaluate(() => $('#clBox').scrollIntoView({ block: 'start' })); ok(await p.isVisible('.cl-st.bad'), name + ': ошибка видна'); await fit('oshibka'); await close(p);
      // выбор партии
      const S2 = srv(), a = await dev(S2), q = await dev(S2, size); await shop(a, 40, 700); await shop(q, 3, 80); await a.evaluate((c) => cloud.login(c), A); await q.evaluate((c) => { openSettings(); return cloud.login(c).then(() => { closeSheet(); clAsk(); }); }, A); await q.waitForTimeout(400);
      const r = await q.evaluate(() => { const s = $('#sheet'); return [s.scrollHeight <= s.clientHeight + 1, document.documentElement.scrollWidth <= innerWidth, $$('.clp').every((e) => e.scrollWidth <= e.clientWidth + 1)]; }); ok(r[1] && r[2] && (r[0] || size[1] < 600), name + ': выбор лавки помещается ' + r); await q.screenshot({ path: path.join(WORK, name + '-vybor.png') }); await close(a, q);
    }
  });

  await Promise.all(out); await br.close(); server.close();
  console.log(fails ? `НЕ ПРОШЛО: ${fails} (прошло ${oks})` : `Всё прошло (${oks} проверок)`); process.exit(fails ? 1 : 0);
})();
