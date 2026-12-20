// Проверка игры в браузере: вид на телефонах и планшетах (обе ориентации), все четыре режима,
// сохранение после перезагрузки, заставка, самообновление, работа без интернета.
// Скриншоты — в .work/check/ (посмотреть глазами).
// Запуск: node tools/check.js   (нужен Playwright)      node tools/check.js quick — только iPhone 15 и iPad Pro 11
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORK = path.join(ROOT, '.work', 'check');
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });
const QUICK = process.argv.includes('quick');

// копия сайта во временной папке: в ней меняем метку, чтобы изобразить «вышла новая версия»
const SITE = path.join(ROOT, '.work', 'site');
fs.mkdirSync(SITE, { recursive: true });
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const put = (build) => fs.writeFileSync(path.join(SITE, 'index.html'), SRC.replace(/(name="app-build" content=")[^"]*/, '$1' + build));
put(SRC.match(/name="app-build" content="([^"]*)"/)[1]);
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) fs.copyFileSync(path.join(ROOT, f), path.join(SITE, f));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = path.join(SITE, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(SITE) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(p));
});

let fails = 0;
const ok = (cond, what) => { if (!cond) { console.log('  ✗ ' + what); fails++; } else if (process.argv.includes('-v')) console.log('  ✓ ' + what); return cond; };
const part = (s) => console.log('— ' + s);

const DEVICES = [
  ['iphone15', 393, 852], ['ipadpro11', 834, 1194], ['ipadpro11-land', 1194, 834],
  ['ipadmini', 744, 1133], ['ipadmini-land', 1133, 744], ['small', 360, 640], ['iphone15-land', 852, 393], ['desktop', 1440, 900],
];
const noSplash = () => { window.__noSplash = 1; };

async function layoutOk(page, label, w, h) {
  const r = await page.evaluate(() => {
    const vis = (el) => { const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const sw = document.documentElement.scrollWidth;
    const small = [...document.querySelectorAll('#app *, #sheet *, #over *, .appbar *, .tabbar *')].filter((el) => {
      if (!vis(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
      return parseFloat(getComputedStyle(el).fontSize) < 12;
    }).map((el) => el.className || el.tagName);
    const btns = [...document.querySelectorAll('button')].filter((b) => vis(b) && !b.closest('#updbar') && !b.disabled)
      .filter((b) => { const q = b.getBoundingClientRect(); return q.height < 40 || q.width < 40; }).map((b) => (b.textContent.trim().slice(0, 16) || b.className) + ' ' + Math.round(b.getBoundingClientRect().width) + '×' + Math.round(b.getBoundingClientRect().height));
    // текст не вылезает из своей карточки
    const out = [...document.querySelectorAll('.card, .it, .ing, .rule, .cell')].filter((c) => vis(c) && c.scrollWidth > c.clientWidth + 2).map((c) => c.className);
    return { sw, small, btns, out };
  });
  ok(r.sw <= w, `${label}: нет прокрутки вбок (${r.sw} ≤ ${w})`);
  ok(r.small.length === 0, `${label}: нет текста мельче 12px ${[...new Set(r.small)].slice(0, 3).join(', ')}`);
  ok(r.btns.length === 0, `${label}: кнопки не меньше 40px ${r.btns.slice(0, 4).join(' | ')}`);
  ok(r.out.length === 0, `${label}: содержимое не вылезает из карточек ${r.out.slice(0, 3).join(', ')}`);
}
// подходящий следующий ход в головоломке (по кратчайшему пути)
const puzNext = () => { const C = PUZ.cur, lvl = puzLevel(C.L); if (puzWon(lvl, C.inv)) return -1; const d = puzSolve(lvl, C.inv);
  for (let i = 0; i < lvl.rules.length; i++) { const q = lvl.rules[i]; if (puzCan(C.inv, q) && puzSolve(lvl, puzApply(C.inv, q)) === d - 1) return i; } return -2; };

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- вид всех экранов на всех устройствах ----------
  part('Вид на устройствах');
  for (const [name, w, h] of QUICK ? DEVICES.slice(0, 3) : DEVICES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(noSplash);
    await ctx.addInitScript(() => { if (!localStorage.getItem('alc:tips')) localStorage.setItem('alc:tips', JSON.stringify(Object.fromEntries(['d1', 'd2', 'd3', 's1', 's2', 's3', 's4', 'k1', 'p1', 'p2', 'm1', 'm2', 'm3', 'm4'].map((k) => [k, 1])))); });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    const shot = (s) => page.screenshot({ path: path.join(WORK, `${name}-${s}.png`) });
    await page.goto(url);
    await page.waitForTimeout(300);
    // Открытия: смешать, новое вещество, книга, описание вещества
    await layoutOk(page, `${name} открытия`, w, h); await shot('1-disc');
    await page.click('[data-id="fire"]'); await page.click('[data-id="water"]');
    await page.waitForSelector('#over:not([hidden])'); await page.waitForTimeout(500);
    await layoutOk(page, `${name} новое вещество`, w, h); await shot('2-new');
    await page.click('#over'); await page.waitForTimeout(150);
    await page.click('[data-a="discBook"]'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} книга`, w, h); await shot('3-book');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    // открыто всё: все разделы на экране, страница не шире экрана (разделы переносятся на новые строки)
    const disc0 = await page.evaluate(() => { const k = JSON.stringify(DISC); DISC.found = SUBS.map((x) => x.id); render(); return k; });
    await layoutOk(page, `${name} открыто всё`, w, h); await shot('3b-all');
    await page.evaluate((k) => { DISC = JSON.parse(k); render(); window.scrollTo(0, 0); }, disc0);
    // Лавка: утро, посетитель, рынок, улучшения
    await page.click('[data-tab="shop"]'); await page.waitForTimeout(200);
    await layoutOk(page, `${name} лавка утро`, w, h); await shot('4-shop');
    await page.click('[data-a="shopMarket"]'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} рынок`, w, h); await shot('5-market');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.click('[data-a="shopUps"]'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} улучшения`, w, h);
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(200);
    const ids = await page.evaluate(() => { const b = shopCheapest(SHOP, shopCur(SHOP), false); return b ? b.ids : []; });
    for (const id of ids) { await page.click(`[data-a="shopPut"][data-id="${id}"]`); await page.waitForTimeout(60); }
    await page.waitForTimeout(400); await page.evaluate(() => window.scrollTo(0, 0));
    await layoutOk(page, `${name} посетитель`, w, h); await shot('6-customer');
    // Головоломки: список и уровень
    await page.click('[data-tab="puz"]'); await page.waitForTimeout(200);
    await layoutOk(page, `${name} головоломки`, w, h); await shot('7-puz');
    await page.click('.lv[data-l="1"]'); await page.waitForTimeout(250);
    await layoutOk(page, `${name} уровень`, w, h); await shot('8-level');
    // Слияние: поле целиком видно над нижним меню (кроме самых маленьких экранов)
    await page.click('[data-tab="merge"]'); await page.waitForTimeout(250);
    await layoutOk(page, `${name} слияние`, w, h); await shot('9-merge');
    const fit = await page.evaluate(() => document.querySelector('#mgBoard').getBoundingClientRect().bottom <= document.querySelector('.tabbar').getBoundingClientRect().top);
    if (h >= 700) ok(fit, `${name}: поле слияния целиком на экране`);
    await page.click('#abSet'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} настройки`, w, h); await shot('10-settings');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.click('#abHelp'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} правила`, w, h);
    ok(errs.length === 0, `${name}: без ошибок JS ${errs.join('; ')}`);
    await ctx.close();
  }

  // ---------- игра в каждом режиме и сохранение ----------
  part('Игра и сохранение');
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await ctx.addInitScript(noSplash);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(url); await page.waitForTimeout(300);
    // Открытия: 12 новых веществ касаниями
    for (let k = 0; k < 12; k++) {
      const r = await page.evaluate(() => { const q = discOpen(DISC)[0]; return q && [q.a, q.b]; });
      await page.click(`[data-a="discPick"][data-id="${r[0]}"]`); await page.waitForTimeout(80);
      if (r[0] === r[1]) { await page.waitForTimeout(400); }
      await page.click(`[data-a="discPick"][data-id="${r[1]}"]`);
      await page.waitForSelector('#over:not([hidden])', { timeout: 3000 }); await page.waitForTimeout(250);
      await page.click('#over'); await page.waitForTimeout(100);
    }
    ok(await page.evaluate(() => DISC.found.length) === 16, 'открытия: 12 новых веществ касаниями');
    await page.click('[data-id="fire"]'); await page.click('[data-id="fire"]'); await page.waitForTimeout(500);
    if (await page.isVisible('#over')) await page.click('#over');
    await page.click('[data-a="discHint"]'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => !!DISC.hint && !!document.querySelector('.it.hint')), 'подсказка подсвечивает вещество');
    // Лавка: два дня целиком
    await page.click('[data-tab="shop"]');
    for (let day = 0; day < 2; day++) {
      await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(150);
      for (let k = 0; k < 8; k++) {
        const st = await page.evaluate(() => { const o = shopCur(SHOP); if (!o) return null; const b = shopCheapest(SHOP, o, false); return b ? b.ids : []; });
        if (st === null) break;
        if (!st.length) { await page.click('[data-a="shopSkipGo"]'); await page.waitForTimeout(150); continue; }
        for (const id of st) await page.click(`[data-a="shopPut"][data-id="${id}"]`);
        await page.click('[data-a="shopBrewGo"]'); await page.waitForTimeout(150);
      }
      ok(await page.isVisible('[data-a="shopNext"]'), `лавка: вечер дня ${day + 1}`);
      if (day === 0) await page.screenshot({ path: path.join(WORK, 'shop-evening.png') });
      await page.click('[data-a="shopNext"]'); await page.waitForTimeout(150);
      const buy = await page.$('[data-a="shopMarket"]'); if (buy) { await buy.click(); await page.waitForTimeout(300); const b = await page.$('[data-a="shopBuyGo"]:not([disabled])'); if (b) await b.click(); await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
    }
    const shop1 = await page.evaluate(() => JSON.stringify({ d: SHOP.day, g: SHOP.gold, i: SHOP.inv }));
    ok(await page.evaluate(() => SHOP.day) === 3 && await page.evaluate(() => SHOP.today.ok + SHOP.served) > 0, 'лавка: два дня, есть проданные зелья');
    // Головоломки: уровни 1–3 по кратчайшему пути — три звезды
    await page.click('[data-tab="puz"]');
    for (let L = 1; L <= 3; L++) {
      await page.click(`.lv[data-l="${L}"]`); await page.waitForTimeout(200);
      for (let k = 0; k < 30; k++) {
        const i = await page.evaluate(puzNext);
        if (i < 0) { ok(i === -1, `уровень ${L}: есть ход`); break; }
        await page.click(`[data-a="puzRule"][data-i="${i}"]`); await page.waitForTimeout(80);
        if (await page.isVisible('#over')) break;
      }
      await page.waitForSelector('#over:not([hidden])', { timeout: 3000 }).catch(() => {});
      if (L === 1) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(WORK, 'puz-win.png') }); }
      await page.click('[data-a="puzToList"]'); await page.waitForTimeout(150);
    }
    ok(await page.evaluate(() => PUZ.max === 4 && [1, 2, 3].every((L) => PUZ.stars[L] === 3)), 'головоломки: три уровня на три звезды, открыт четвёртый');
    await page.click('.lv[data-l="4"]'); await page.waitForTimeout(150);
    const i4 = await page.evaluate(puzNext); await page.click(`[data-a="puzRule"][data-i="${i4}"]`);
    await page.click('[data-a="puzUndo"]'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => PUZ.cur.moves === 0 && PUZ.cur.undos === 1), 'головоломки: отмена хода');
    // Слияние: 25 ходов
    await page.click('[data-tab="merge"]');
    for (let k = 0; k < 25; k++) {
      const p = await page.evaluate(() => { const G = MG.g; const x = G.next[0].c === 'x'; const c = []; G.cells.forEach((it, i) => { if (!!it === x) c.push(i); }); return c[Math.floor(Math.random() * c.length)]; });
      await page.click(`[data-a="mgTap"][data-p="${p}"]`);
      await page.waitForFunction(() => !MG.busy, null, { timeout: 3000 });
    }
    const mg1 = await page.evaluate(() => JSON.stringify(MG.g));
    ok(await page.evaluate(() => MG.g.n === 25), 'слияние: 25 ходов');
    // перезагрузка: всё на месте
    await page.reload(); await page.waitForTimeout(400);
    ok(await page.evaluate(() => DISC.found.length) === 16, 'после перезагрузки открытия на месте');
    ok(await page.evaluate(() => JSON.stringify({ d: SHOP.day, g: SHOP.gold, i: SHOP.inv })) === shop1, 'после перезагрузки лавка на месте');
    ok(await page.evaluate(() => PUZ.max === 4 && PUZ.stars[3] === 3), 'после перезагрузки звёзды на месте');
    ok(await page.evaluate(() => JSON.stringify(MG.g)) === mg1, 'после перезагрузки поле слияния на месте');
    ok(await page.evaluate(() => UI.tab) === 'merge', 'после перезагрузки открыт тот же режим');
    // сброс режима — через подтверждение
    await page.click('#abSet'); await page.waitForTimeout(300);
    await page.click('[data-a="askReset"][data-m="disc"]').catch(() => {}); await page.waitForTimeout(300);
    const can = await page.$('[data-a="doReset"]');
    ok(!!can, 'сброс спрашивает подтверждение');
    if (can) { await can.click(); await page.waitForTimeout(200); }
    ok(await page.evaluate(() => DISC.found.length) === 4 && await page.evaluate(() => SHOP.day) === 3, 'сброс «Открытий» не трогает лавку');
    ok(errs.length === 0, 'игра без ошибок JS ' + errs.join('; '));
    await ctx.close();
  }

  // ---------- одноразовые подсказки ----------
  part('Подсказки');
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await ctx.addInitScript(noSplash);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(url); await page.waitForTimeout(300);
    const tip = () => page.evaluate(() => [...document.querySelectorAll('.tip')].map((t) => t.dataset.tip).join(','));
    ok(await tip() === 'd1', 'открытия: при первом заходе — подсказка «как смешивать»');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-disc.png') });
    await page.click('[data-a="tipOk"]'); await page.waitForTimeout(150);
    ok(await tip() === '', '«Понятно» убирает подсказку');
    await page.click('[data-id="fire"]'); await page.click('[data-id="earth"]'); await page.waitForTimeout(700);
    if (await page.isVisible('#over')) await page.click('#over');
    ok(await tip() === 'd2', 'после первого смешивания — следующая подсказка');
    await page.reload(); await page.waitForTimeout(300);
    ok(await tip() === 'd2', 'после перезагрузки: прочитанная не возвращается, непрочитанная на месте');
    await page.click('[data-a="tipOk"]');
    await page.click('[data-tab="shop"]'); await page.waitForTimeout(150);
    ok(await tip() === 's1', 'лавка утром — подсказка про закупки');
    await page.click('[data-a="tipOk"]'); await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(150);
    ok(await tip() === 's2', 'лавка днём — подсказка про заказ');
    await page.click('[data-a="tipOk"]');
    const id = await page.evaluate(() => Object.keys(SHOP.inv)[0]);
    await page.click(`[data-a="shopPut"][data-id="${id}"]`); await page.waitForTimeout(400);
    ok(await tip() === 's3', 'в котле что-то есть — подсказка про полоски');
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-shop.png') });
    await page.click('.brew [data-a="shopMarket"]'); await page.waitForTimeout(450);
    ok(await page.$('#sheet .tip[data-tip="k1"]') && (await page.$$('#sheet .mk2 .ib')).length >= 10, 'рынок: подсказка про полоски и полоски у каждого ингредиента');
    await page.screenshot({ path: path.join(WORK, 'tip-market.png') });
    await page.click('#sheet [data-a="tipOk"]'); await page.waitForTimeout(150);
    ok(!(await page.$('#sheet .tip')) && await page.$('#sheet .mk2'), 'рынок: «Понятно» убирает подсказку, окно остаётся');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.click('[data-tab="puz"]'); await page.waitForTimeout(150);
    ok(await tip() === 'p1', 'головоломки — подсказка про звёзды');
    await page.click('.lv[data-l="1"]'); await page.waitForTimeout(150);
    ok(await tip().then((t) => t.includes('p2')), 'уровень — подсказка про правила');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-puz.png') });
    await page.click('[data-tab="merge"]'); await page.waitForTimeout(150);
    ok(['m1', 'm3', 'm4'].includes(await tip()), 'слияние — подсказка как ставить');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-merge.png') });
    await layoutOk(page, 'подсказка в слиянии', 393, 852);
    await page.click('#abSet'); await page.waitForTimeout(300);
    await page.click('[data-a="tipsAgain"]'); await page.waitForTimeout(300);
    await page.click('[data-tab="disc"]'); await page.waitForTimeout(150);
    ok(await tip() === 'd1', '«Показать заново» в настройках возвращает подсказки');
    ok(errs.length === 0, 'подсказки без ошибок JS ' + errs.join('; '));
    await ctx.close();
  }

  // ---------- самообновление ----------
  part('Самообновление');
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await ctx.addInitScript(noSplash);
    const page = await ctx.newPage();
    put('2026-01-01·aaaaaaaa');
    await page.goto(url);
    await page.waitForTimeout(1900);
    ok(await page.evaluate(() => window.__upd.on && window.__upd.found === null), 'та же сборка — ничего не происходит');
    put('2026-01-02·bbbbbbbb');
    await page.evaluate(() => window.__upd.check());
    await page.waitForFunction(() => window.__upd && window.__upd.build === '2026-01-02·bbbbbbbb', null, { timeout: 6000 }).catch(() => {});
    ok(await page.evaluate(() => window.__upd.build) === '2026-01-02·bbbbbbbb', 'новая сборка, игрок ничего не делает — обновилось само');
    ok(!/[?&]v=/.test(page.url()), 'адрес после обновления чистый');
    await page.click('[data-tab="merge"]');
    const p = await page.evaluate(() => MG.g.cells.findIndex((x) => !x));
    await page.click(`[data-a="mgTap"][data-p="${p}"]`);
    const mg = await page.evaluate(() => JSON.stringify(MG.g));
    put('2026-01-03·cccccccc');
    await page.evaluate(() => window.__upd.check());
    await page.waitForTimeout(700);
    ok(await page.evaluate(() => window.__upd.build) === '2026-01-02·bbbbbbbb', 'игрок играет — не перезагрузилось');
    ok(await page.isVisible('#updbar'), 'показана плашка «Обновить»');
    await page.screenshot({ path: path.join(WORK, 'updbar.png') });
    await page.click('#updbar [data-upd="go"]');
    await page.waitForFunction(() => window.__upd && window.__upd.build === '2026-01-03·cccccccc', null, { timeout: 6000 }).catch(() => {});
    ok(await page.evaluate(() => window.__upd.build) === '2026-01-03·cccccccc', 'кнопка «Обновить» — обновилось');
    ok(await page.evaluate(() => JSON.stringify(MG.g)) === mg && await page.evaluate(() => UI.tab) === 'merge', 'после обновления партия на месте');
    await ctx.close();
    put(SRC.match(/name="app-build" content="([^"]*)"/)[1]);
  }

  // ---------- заставка ----------
  part('Заставка');
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    const seen = [];
    for (let k = 0; k < 6; k++) { await page.goto(url); await page.waitForTimeout(150); seen.push(await page.evaluate(() => document.getElementById('spScene').dataset.scene)); }
    ok(seen.every((x, i) => !i || x !== seen[i - 1]), `при новом запуске — другая сцена (${seen.join(', ')})`);
    ok(errs.length === 0, 'заставка без ошибок JS ' + errs.join('; '));
    await ctx.close();
  }
  // все шесть сцен: всё помещается, текст крупный, ничего не вылезает за экран
  for (const [w, h] of QUICK ? [[393, 852], [1194, 834]] : [[393, 852], [834, 1194], [1194, 834], [744, 1133], [360, 640], [852, 393]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (let k = 1; k <= 6; k++) {
      await page.goto(url + '?scene=' + k); await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const q = (s) => document.querySelector(s).getBoundingClientRect();
        const lbl = q('#spLbl'), sc = q('#spScene'), t = q('.sp-title'), bar = q('.sp-bar');
        const tl = document.querySelector('.sp-title');
        return { lbl, sc, t, bar, lines: Math.round(t.height / parseFloat(getComputedStyle(tl).lineHeight || 50)), subFs: parseFloat(getComputedStyle(document.getElementById('spSub')).fontSize),
          res: q('#spR').width };
      });
      const inside = (b) => b.left >= -1 && b.right <= w + 1 && b.top >= -1 && b.bottom <= h + 1;
      ok(inside(r.lbl) && inside(r.sc) && inside(r.t) && inside(r.bar), `заставка ${w}×${h} сцена ${k}: всё на экране`);
      ok(r.subFs >= 13, `заставка ${w}×${h}: подпись не мельче 13 px`);
      ok(r.sc.width >= Math.min(w, h) * 0.55 || r.sc.width >= 500, `заставка ${w}×${h}: сцена крупная (${Math.round(r.sc.width)} px)`);
      if (k === 6) await page.screenshot({ path: path.join(WORK, `splash-${w}x${h}.png`) });
    }
    await ctx.close();
  }
  // касание: не раньше 5-й секунды; без касания — сама через 10 секунд
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(url + '?scene=1');
    await page.waitForTimeout(1500);
    await page.mouse.click(196, 426); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !SPLASH.done), 'касание раньше 5-й секунды не закрывает заставку');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.sp-tap')).opacity === '0'), 'надписи «Коснитесь» сначала нет');
    await page.waitForFunction(() => document.getElementById('splash').classList.contains('tap'), null, { timeout: 9000 });
    const t = await page.evaluate(() => performance.now());
    ok(t >= 4990, `«Коснитесь, чтобы начать» — не раньше 5-й секунды (${Math.round(t)} мс)`);
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(WORK, 'splash-tap.png') });
    await page.mouse.click(196, 426);
    await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 3000 }).catch(() => {});
    const t2 = await page.evaluate(() => performance.now());
    ok(await page.evaluate(() => SPLASH.done && !document.getElementById('splash')), 'касание открывает игру');
    ok(t2 < 9500, `открылось раньше 10 секунд (${Math.round(t2)} мс)`);
    ok(await page.evaluate(() => !UI.over && DISC.mixes === 0 && document.querySelectorAll('.slot .med').length === 0), 'касание не нажало ничего в игре');
    await page.goto(url + '?scene=2');
    await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 16000 }).catch(() => {});
    const t3 = await page.evaluate(() => performance.now());
    ok(t3 >= 9990 && t3 < 12500, `без касания заставка уходит сама через 10 секунд (${Math.round(t3)} мс)`);
    await ctx.close();
  }
  // «уменьшение движения»: сразу последний кадр, без анимаций
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url + '?scene=4'); await page.waitForTimeout(300);
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && document.getElementById('splash').contains(a.effect && a.effect.target)).length);
    ok(n === 0, `уменьшение движения: на заставке нет анимаций (${n})`);
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('spR')).opacity === '1' && getComputedStyle(document.querySelector('.sp-title')).opacity === '1'), 'уменьшение движения: сразу готовый кадр');
    await page.screenshot({ path: path.join(WORK, 'splash-reduce.png') });
    await ctx.close();
  }

  // ---------- без интернета (service worker работает только на https или localhost) ----------
  part('Без интернета');
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await ctx.addInitScript(noSplash);
    const page = await ctx.newPage();
    const lurl = url.replace('127.0.0.1', 'localhost');
    await page.goto(lurl);
    await page.evaluate(() => navigator.serviceWorker.register('sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForTimeout(500);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForTimeout(300);
    ok(await page.isVisible('[data-id="fire"]'), 'без интернета игра открывается');
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log(fails ? `\nНе прошло: ${fails}` : `\nВсё прошло. Скриншоты — в .work/check/`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
