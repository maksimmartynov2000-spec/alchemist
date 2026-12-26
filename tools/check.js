// Проверка игры в браузере: вид на телефонах и планшетах (обе ориентации), все четыре режима,
// сохранение после перезагрузки, заставка, обновление в фоне, работа без интернета.
// Скриншоты — в .work/check/ (посмотреть глазами).
// Запуск: node tools/check.js   (нужен Playwright)      node tools/check.js quick — только iPhone 15 и iPad Pro 11
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORK = path.join(ROOT, '.work', 'check');
const QUICK = process.argv.includes('quick');
const DEVICES = [
  ['iphone15', 393, 852], ['ipadpro11', 834, 1194], ['ipadpro11-land', 1194, 834],
  ['ipadmini', 744, 1133], ['ipadmini-land', 1133, 744], ['small', 360, 640], ['iphone15-land', 852, 393], ['desktop', 1440, 900],
];
// Проверка идёт частями в отдельных процессах, по четыре сразу. Одна часть: node tools/check.js --part=play (или look-iphone15, tips, upd, splash, offline)
const PART = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7);
if (!PART) {
  const { spawn } = require('child_process');
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(WORK, { recursive: true });
  const queue = ['play', 'splash', ...(QUICK ? DEVICES.slice(0, 3) : DEVICES).map((d) => 'look-' + d[0]), 'tips', 'handy', 'levels', 'upd', 'offline'];
  let bad = 0, run = 0;
  const next = () => {
    while (run < 4 && queue.length) {
      const name = queue.shift(), t0 = Date.now(); run++;
      const c = spawn(process.execPath, [__filename, '--part=' + name, ...process.argv.slice(2)]);
      let out = '';
      c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
      c.on('close', (code) => {
        run--; if (code) bad++;
        console.log(`${code ? '✗' : '✓'} ${name} (${Math.round((Date.now() - t0) / 1000)} с)` + (out.trim() ? '\n' + out.trimEnd() : ''));
        if (!run && !queue.length) { console.log(bad ? `\nНе прошло частей: ${bad}` : '\nВсё прошло. Скриншоты — в .work/check/'); process.exit(bad ? 1 : 0); }
        next();
      });
    }
  };
  next();
  return;
}
fs.mkdirSync(WORK, { recursive: true });
const on = (p) => PART === p;

// копия сайта во временной папке: в ней меняем метку, чтобы изобразить «вышла новая версия»
const SITE = path.join(ROOT, '.work', 'site-' + PART + (process.argv.some((a) => a.startsWith('--src=')) ? '-src' : ''));
fs.mkdirSync(SITE, { recursive: true });
// --src=папка — проверить не эту версию, а другую (index.html и sw.js из папки): так видно, что новая проверка ловит прежнюю ошибку
const FROM = (process.argv.find((a) => a.startsWith('--src=')) || '').slice(6) || ROOT;
const SRC = fs.readFileSync(path.join(FROM, 'index.html'), 'utf8');
const SW = fs.readFileSync(path.join(FROM, 'sw.js'), 'utf8');
const putPage = (build) => fs.writeFileSync(path.join(SITE, 'index.html'), SRC.replace(/(name="app-build" content=")[^"]*/, '$1' + build));
const putSw = (build) => fs.writeFileSync(path.join(SITE, 'sw.js'), SW.replace(/^(const BUILD = ')[^']*/m, '$1' + build));
const put = (build) => { putPage(build); putSw(build); };
put(SRC.match(/name="app-build" content="([^"]*)"/)[1]);
for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) fs.copyFileSync(path.join(ROOT, f), path.join(SITE, f));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = path.join(SITE, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(SITE) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(p));
});

let fails = 0;
const ok = (cond, what) => { if (!cond) { console.log('  ✗ ' + what); fails++; } else if (process.argv.includes('-v')) console.log('  ✓ ' + what); return cond; };

const noSplash = () => { window.__noSplash = 1; };
// Буквы как на iPhone: шрифт Apple шире здешнего (по скриншоту владельца 22.12.2026: текст на 4 %, заголовки на 18 %), иначе наезды видно только на устройстве
const appleWidth = () => { const add = () => { const s = document.createElement('style'); s.textContent = '@font-face{font-family:NYlike;src:local("DejaVu Serif Bold");size-adjust:95%}:root{--f-title:NYlike,serif!important}body,button,input{letter-spacing:.32px}.tn span:last-child{letter-spacing:.08px!important}@media(max-width:374px){.tn span:last-child{letter-spacing:-.25px!important}.chips.tight .chip{letter-spacing:0!important}}'; document.head.append(s); }; if (document.head) add(); else document.addEventListener('DOMContentLoaded', add); };

async function layoutOk(page, label, w, h) {
  const r = await page.evaluate(() => {
    const vis = (el) => { const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const sw = document.documentElement.scrollWidth;
    const small = [...document.querySelectorAll('#app *, #sheet *, #over *, .appbar *, .tabbar *')].filter((el) => {
      if (!vis(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
      return parseFloat(getComputedStyle(el).fontSize) < 12;
    }).map((el) => el.className || el.tagName);
    const btns = [...document.querySelectorAll('button')].filter((b) => vis(b) && !b.disabled)
      .filter((b) => { const q = b.getBoundingClientRect(); return q.height < 40 || q.width < 40; }).map((b) => (b.textContent.trim().slice(0, 16) || b.className) + ' ' + Math.round(b.getBoundingClientRect().width) + '×' + Math.round(b.getBoundingClientRect().height));
    // текст не вылезает из своей карточки
    const out = [...document.querySelectorAll('.card, .it, .ing, .rule, .cell, .tile, .pot, .bed, .mk2, .fork, .chips, .loot button')].filter((c) => vis(c) && !c.matches('.cell.fur') && c.scrollWidth > c.clientWidth + 2).map((c) => c.className);
    // наезды: текст, кнопки, значки и полоски одного слоя не перекрывают друг друга, текст кнопки — внутри кнопки, ничего не обрезано
    const top = !document.querySelector('#over').hidden ? '#over' : !document.querySelector('#sheet').hidden ? '#sheet' : '#app, .appbar, .tabbar, .tip';
    const root = [...document.querySelectorAll(top)], B = [], cut = [];
    const layer = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const q = getComputedStyle(e).position; if (q === 'fixed' || q === 'sticky') return e; } return null; };
    const clip = (el, q) => { let [l, t, rr, b] = [q.left, q.top, q.right, q.bottom]; for (let e = el; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (c.overflowX !== 'visible' || c.overflowY !== 'visible') { const z = e.getBoundingClientRect(); l = Math.max(l, z.left); rr = Math.min(rr, z.right); t = Math.max(t, z.top); b = Math.min(b, z.bottom); } } return rr - l > 1 && b - t > 1 ? { l, t, r: rr, b } : null; };
    const inn = [];
    for (const R of root) {
      const tw = document.createTreeWalker(R, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) {
        const el = n.parentElement; if (!n.textContent.trim() || !vis(el) || el.closest('svg') || el.matches('.iv .n, .iv .lf, .inf, .cell .tier, .tn i, .tn .ck, .tile .dot, .tool > i, .fw i, .hbtn i')) continue; // значок-счётчик поверх рисунка — так и задумано
        const g = document.createRange(); g.selectNodeContents(n);
        for (const q of g.getClientRects()) { const c = clip(el, q); if (!c) continue; const pad = (q.height) * 0.2; B.push({ el, l: c.l, r: c.r, t: c.t + pad, b: c.b - pad, x: n.textContent.trim().slice(0, 18), txt: 1 });
          const bt = el.closest('button, .pill, .req'); if (bt) { const z = bt.getBoundingClientRect(); if ((q.left < z.left - 1 || q.right > z.right + 1) && !bt.matches('.tn')) inn.push(n.textContent.trim().slice(0, 20)); } }
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'hidden' && el.clientWidth) cut.push(n.textContent.trim().slice(0, 24));
      }
      for (const el of R.querySelectorAll('button, .med, .pill, .prog-line, .bar, .ib, .slot, input')) { if (!vis(el)) continue; const c = clip(el, el.getBoundingClientRect()); if (c) B.push({ el, ...c, x: (el.className.baseVal ?? el.className) + (el.tagName === 'BUTTON' ? ':' + el.textContent.trim().slice(0, 14) : '') }); }
    }
    for (const q of B) q.lay = layer(q.el);
    B.sort((a, b) => a.t - b.t); const hit = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length && B[j].t < B[i].b - 2; j++) {
      const a = B[i], b = B[j]; if (a.lay !== b.lay || a.el.contains(b.el) || b.el.contains(a.el) || (!a.txt && !b.txt && !(a.el.tagName === 'BUTTON' && b.el.tagName === 'BUTTON'))) continue;
      if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) hit.push(a.x + ' × ' + b.x);
    }
    // соседние карточки не слипаются
    const C = [...document.querySelectorAll('.card, .tile, .lab')].filter((c) => vis(c) && root.some((R) => R.contains(c))).map((el) => ({ el, q: el.getBoundingClientRect(), lay: layer(el) })), glue = [];
    for (const a of C) for (const b of C) if (a !== b && a.lay === b.lay && !a.el.contains(b.el) && !b.el.contains(a.el) && b.q.top >= a.q.top && b.q.top < a.q.bottom + 5 && b.q.top > a.q.bottom - 30 && Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left) > 20) glue.push(a.el.textContent.trim().slice(0, 14) + ' / ' + b.el.textContent.trim().slice(0, 14));
    return { glue, sw, small, btns, out, hit: [...new Set(hit)], inn: [...new Set(inn)], cut: [...new Set(cut)] };
  });
  ok(r.hit.length === 0, `${label}: ничего не наезжает друг на друга — ${r.hit.slice(0, 4).join(' | ')}`);
  ok(r.glue.length === 0, `${label}: карточки не слипаются — ${r.glue.slice(0, 3).join(' | ')}`);
  ok(r.inn.length === 0, `${label}: текст помещается в кнопки — ${r.inn.slice(0, 4).join(' | ')}`);
  ok(r.cut.length === 0, `${label}: текст не обрезан — ${r.cut.slice(0, 4).join(' | ')}`);
  ok(r.sw <= w, `${label}: нет прокрутки вбок (${r.sw} ≤ ${w})`);
  ok(r.small.length === 0, `${label}: нет текста мельче 12px ${[...new Set(r.small)].slice(0, 3).join(', ')}`);
  ok(r.btns.length === 0, `${label}: кнопки не меньше 40px ${r.btns.slice(0, 4).join(' | ')}`);
  ok(r.out.length === 0, `${label}: содержимое не вылезает из карточек ${r.out.slice(0, 3).join(', ')}`);
}
// телефон: полка — в окне, на планшете — на странице
const fromShelf = async (page) => { if (await page.isVisible('[data-a="shopShelf"]')) { await page.click('[data-a="shopShelf"]'); await page.waitForTimeout(350); await page.click('#sheet [data-a="shopFromShelf"]'); } else await page.click('[data-a="shopFromShelf"]'); };
// утром может случиться встреча или случай у прилавка: выбрать первое и закрыть
const choose = async (page) => { while (await page.isVisible('#over')) { const c = await page.$('[data-a="shopChA"]'); if (c) await c.click(); else await page.click('#over .ov-hint'); await page.waitForTimeout(150); } };
// следующее касание в головоломке по решателю: правило, склянка, которую вылить, или -1 — готово
// ---------- «Дом мастера» ----------
async function homeLook(page, name, w, h, shot) {
  const say = async (label, pic) => { await layoutOk(page, `${name} ${label}`, w, h); if (pic) await shot(pic); };
  await page.evaluate(() => { HOME = homeNew(); go('disc'); HOME.lit = { lab: 0, cab: 0, shop: 0, cel: 0 }; }); await page.click('#abHome'); await page.waitForTimeout(900);
  for (let i = 0; i < 3; i++) { await say('дом: вступление ' + i, i ? '' : '12-home-intro'); await page.click('[data-a="homeIn"]'); await page.waitForTimeout(150); }
  await say('дом в начале', '12-home0');
  const set = (o) => page.evaluate((o) => { Object.assign(HOME, { intro: 1, seen: {}, got: {}, ends: {}, end: '', mem: {} }, o); HM.room = ''; closeOverSilently(); render(); window.scrollTo(0, 0); }, o);
  const mem = { aglaya: 1, tishka: 1, prohor: 1, marta: 1, nikodim: 1, irma: 1, foma: 1, gugo: 1 };
  await set({ lit: { lab: 3, cab: 1, shop: 2, cel: 2 }, mem: { aglaya: 1, tishka: 1 } }); await page.waitForTimeout(150); await say('дом в середине', '12-home1');
  await set({ lit: { lab: 4, cab: 4, shop: 4, cel: 4 }, mem }); await page.waitForTimeout(150); await say('дом: дверца открывается', '12-home2'); await page.screenshot({ path: path.join(WORK, `${name}-12-home2-all.png`), fullPage: true });
  for (const r of ['attic', 'lab', 'cab', 'shop', 'hall', 'cel']) {
    await page.click(`.hr[data-r="${r}"]`); await page.waitForTimeout(200); await say('комната ' + r, '12-room-' + r);
    const keys = await page.evaluate(() => [...document.querySelectorAll('.hit[data-k]')].map((x) => x.dataset.k));
    for (const k of keys) { await page.click(`.hit[data-k="${k}"]`); await page.waitForTimeout(k === 'clock' ? 350 : 60); await say('вещь ' + k, ['lab3', 'attic1', 'm_marta', 'cel4'].includes(k) ? '12-item-' + k : ''); if (k === 'clock') { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } else await page.evaluate(() => { closeOver(); }); }
    await page.click('#abBack'); await page.waitForTimeout(80);
  }
  for (const e of ['a', 'b', 'c']) {
    await page.evaluate(() => { HM.end = ''; homeStory(0); });
    if (e === 'a') for (let i = 0; i < 5; i++) { await page.waitForTimeout(i ? 80 : 750); await say('финал ' + i, i === 2 ? '12-fin' : ''); await page.click('[data-a="homePage"]'); } else await page.evaluate(() => ACT.homePage({ dataset: { i: 5 } }));
    await page.waitForTimeout(100); await say('выбор', e === 'a' ? '12-choice' : ''); await page.click(`[data-e="${e}"]`);
    for (let i = 0; i < 3; i++) { await page.waitForTimeout(80); await say('развязка ' + e + i); await page.click('[data-a="homePage"]'); }
    await page.waitForTimeout(500); await say('развязка ' + e, '12-end-' + e); await page.evaluate(() => { closeOver(); window.scrollTo(0, 0); }); await page.waitForTimeout(120); await say('дом после ' + e, '12-home-' + e);
  }
  await page.evaluate(() => { MQ.g = null; MQ.best.gift = 3; MQ.best.heat = 1; go('merge'); mgGo('hub'); ACT.mqStart(); }); await page.waitForTimeout(500); await say('усиление в дорогу', '12-gift'); await page.click('[data-a="mqGiftNo"]'); await page.waitForTimeout(100);
  await page.evaluate(() => { closeOver(); MQ.g = null; mgGo('hub'); PUZ.aid = 2; go('puz'); ACT.puzPlay({ dataset: { l: 25 } }); const C = PUZ.cur, l = puzLevel(25), N = l.items.length; for (let i = 0; i < N && C.log.length < l.lim; i++) for (let j = i + 1; j < N && C.log.length < l.lim; j++) C.log.push({ i, j, out: botOut(l, C.p[i], C.p[j]) }); render(); }); await page.waitForTimeout(250);
  ok(await page.isVisible('[data-a="puzAid"]'), `${name}: запасная склянка предложена`); await say('запасная склянка', '12-aid'); await page.click('[data-a="puzAid"]'); ok(await page.evaluate(() => PUZ.aid === 1 && PUZ.cur.plus === 1) && !(await page.isVisible('[data-a="puzAid"]')), `${name}: запасная склянка дала опыт`);
  await page.evaluate(() => { PUZ.cur = null; PUZ.view = 'list'; go('disc'); }); await page.waitForTimeout(100);
  await page.click('#abHome'); await page.click('#abHelp'); await page.waitForTimeout(350); await say('правила дома', '11-help-home'); await page.keyboard.press('Escape'); await page.waitForTimeout(250); await page.evaluate(() => go('disc'));
}
// касаниями: свеча зажглась сама, вещь, подарок пришёл, перезагрузка, дверца, развязка и вторая
async function homePlay(page) {
  await page.evaluate(() => { closeOverSilently(); closeSheet(); HOME = homeNew(); saveHome(); shopStart(); MQ.best = { wins: {}, far: 0, runs: 0, ups: {}, heat: 1, gift: 0 }; MQ.g = null; saveQuest(); DISC = discNew(); PUZ = puzNewState(); savePuz(); const r = seedRnd(3); while (DISC.found.length < 14) discMix(DISC, r.pick(DISC.found), r.pick(DISC.found)); $('#toast').hidden = true; go('disc'); saveDisc(); });
  await page.waitForTimeout(150); ok(await page.evaluate(() => HOME.lit.lab === 0 && !document.querySelector('#abHome').classList.contains('new')), 'дом: 14 веществ — темно');
  await page.evaluate(() => { const r = discOpen(DISC)[0]; discMix(DISC, r.a, r.b); saveDisc(); render(); }); await page.waitForTimeout(150);
  ok((await page.textContent('#toast')).includes('зажглась свеча') && await page.isVisible('#abHome.new'), 'дом: пятнадцатое вещество зажгло свечу, на значке огонёк');
  await page.click('#abHome'); await page.waitForTimeout(200); await page.mouse.click(5, 5); await page.waitForTimeout(100); ok(await page.isVisible('[data-a="homeIn"]'), 'дом: вступление не закрывается мимо'); for (let i = 0; i < 3; i++) { await page.click('[data-a="homeIn"]'); await page.waitForTimeout(80); }
  ok(!(await page.isVisible('[data-a="homeDoorGo"]')), 'дом: дверца заперта'); await page.click('.hr-lab'); await page.waitForTimeout(100); ok((await page.$$('.hit[data-k]')).length === 1 && (await page.$$('.hit.off')).length === 3, 'лаборатория: одна вещь');
  const inv = await page.evaluate(() => invN(SHOP, 'ognecvet')); await page.click('.hit[data-k="lab1"]'); await page.waitForTimeout(100); await page.keyboard.press('Escape'); await page.waitForTimeout(80); ok(await page.evaluate(() => HOME.seen.lab1 === 1 && !HOME.got.lab1), 'посмотреть, но не взять'); await page.click('.hit[data-k="lab1"]'); await page.waitForTimeout(100);
  await page.click('[data-a="homeTake"]'); await page.waitForTimeout(150); ok(await page.evaluate((n) => HOME.got.lab1 === 1 && invN(SHOP, 'ognecvet') === n + 3, inv), 'подарок пришёл в «Лавку»');
  await page.click('.hit[data-k="lab1"]'); await page.waitForTimeout(100); ok(!(await page.isVisible('[data-a="homeTake"]')), 'второй раз подарка нет'); await page.click('#over'); await page.waitForTimeout(80);
  await page.reload(); await page.waitForTimeout(400); ok(await page.evaluate(() => UI.tab === 'home' && HOME.got.lab1 === 1 && HOME.lit.lab === 1), 'дом: после перезагрузки на месте');
  // подсказки, склянки, усиление
  await page.evaluate(() => { HOME.lit = { lab: 3, cab: 3, shop: 3, cel: 3 }; saveHome(); render(); }); const h0 = await page.evaluate(() => [DISC.hints, PUZ.aid, MQ.best.gift]);
  for (const k of ['cab1', 'lab2', 'lab3']) { await page.evaluate((k) => ACT.homeSee({ dataset: { k } }), k); await page.waitForTimeout(80); await page.click('[data-a="homeTake"]'); await page.waitForTimeout(80); } ok(await page.evaluate((h) => DISC.hints === h[0] + 1 && PUZ.aid === h[1] + 2 && MQ.best.gift === h[2] + 2, h0), 'подсказка, склянки и усиления пришли');
  // дверца и развязка
  await page.click('[data-a="homeDoorGo"]'); for (let i = 0; i < 5; i++) { await page.waitForTimeout(60); await page.click('[data-a="homePage"]'); } await page.waitForTimeout(80); ok((await page.$$('[data-a="homeEnd"]')).length === 3, 'дверца: три решения'); await page.click('[data-e="b"]'); for (let i = 0; i < 3; i++) { await page.waitForTimeout(60); await page.click('[data-a="homePage"]'); } await page.waitForTimeout(100);
  ok(await page.evaluate((h) => HOME.end === 'b' && HOME.ends.b === 1 && HOME.got.end === 1 && DISC.hints === h[0] + 4, h0) && (await page.textContent('#over')).includes('Вечный огонь'), 'развязка записана, подарки пришли'); await page.click('#over'); await page.waitForTimeout(100);
  await page.click('[data-a="homeDoorGo"]'); await page.evaluate(() => ACT.homePage({ dataset: { i: 5 } })); await page.waitForTimeout(80); ok((await page.textContent('[data-e="b"]')).includes('было'), 'увиденная развязка помечена'); await page.click('[data-e="a"]'); for (let i = 0; i < 3; i++) { await page.waitForTimeout(60); await page.click('[data-a="homePage"]'); } await page.waitForTimeout(80); ok(await page.evaluate((h) => HOME.end === 'a' && Object.keys(HOME.ends).length === 2 && DISC.hints === h[0] + 4, h0), 'к дверце можно вернуться, подарок один раз'); await page.click('#over'); await page.waitForTimeout(80);
  // усиление в дорогу
  await page.evaluate(() => { MQ.g = null; mgGo('hub'); go('merge'); }); const g0 = await page.evaluate(() => MQ.best.gift); await page.click('[data-a="mqStart"]'); await page.waitForTimeout(200); await page.click('[data-a="mqGiftGo"]'); await page.waitForTimeout(150); ok(await page.evaluate((g) => MQ.g.ups.length === 1 && MQ.best.gift === g - 1, g0), 'поход начат с усилением из дома'); await page.click('#over'); await page.waitForTimeout(80);
  await page.evaluate(() => { MQ.g = null; mgGo('hub'); }); await page.click('#abSet'); await page.waitForTimeout(300); await page.click('[data-a="askReset"][data-m="home"]'); await page.waitForTimeout(300); await page.click('[data-a="doReset"]'); await page.waitForTimeout(200); ok(await page.evaluate(() => !HOME.end && HOME.got.lab1 === 1 && HOME.lit.lab === 1), 'сброс дома: история заново, подарки — нет');
}
// ---------- «Слияние»: поход к печи ----------
// на всех экранах: каждый вид этапа с полным набором инструментов, выбор усиления, итоги, круг стихий, усиления
async function questLook(page, name, w, h, shot) {
  const inView = () => page.evaluate(() => document.querySelector('#mgBoard').getBoundingClientRect().bottom <= document.querySelector('.tabbar').getBoundingClientRect().top);
  for (const [i, kind] of ['melt', 'ring', 'soot', 'rock', 'wind', 'damp', 'two', 'furn'].entries()) {
    await page.evaluate(({ kind, i }) => {
      const G = MQ.g = mqNew(1 + i % 5, 40 + i); while (G.st < (kind === 'melt' ? 0 : kind === 'ring' ? 1 : kind === 'furn' ? 6 : 3)) { G.goals.forEach((g) => { g.have = g.n; }); mqSettle(G, []); mqPick(G, G.pick[0]); }
      if (G.kind !== kind) { let s = 41; while (mqKinds(s)[3] !== kind) s++; G.seed = s; mqStage(G); }
      G.ups = i % 2 ? ['tongs', 'shelf', 'ladle', 'bellows', 'swap', 'drain'] : i ? ['tube', 'calm', 'warm'] : []; G.ch = { tongs: 2, ladle: 3, bellows: 1, drain: 4 }; if (i % 2) G.hold = { c: 1, t: 2 };
      const R = seedRnd(9); for (let k = 0; k < 9; k++) { const f = []; G.cells.forEach((x, q) => { if (!x) f.push(q); }); if (G.next[0].c === 'x') G.next[0] = { c: 0, t: 0 }; mqPlace(G, R.pick(f)); if (G.done) break; }
      G.over = 0; G.pick = null; G.done = 0; if (i === 3) MQ.arm = 'tongs'; MG.view = 'run'; saveQuest(); closeOver(); render(); window.scrollTo(0, 0);
    }, { kind, i }); await page.waitForTimeout(250);
    ok(await page.evaluate(() => MQ.g.kind) === kind, `${name}: этап ${kind}`);
    await layoutOk(page, `${name} поход ${kind}`, w, h); await shot('9q-' + kind); if (h >= 700) ok(await inView(), `${name}: поле похода (${kind}) целиком на экране`);
    await page.evaluate(() => { MQ.arm = null; render(); mqIntro(); }); await page.waitForTimeout(420); await layoutOk(page, `${name} этап ${kind}: начало`, w, h); if (i === 6 || i === 7) await shot('9q-intro-' + kind); await page.evaluate(() => closeOver()); await page.waitForTimeout(120);
  }
  for (const [a, f] of [['mqWheel', 'wheel'], ['mqMine', 'mine']]) { await page.click(`[data-a="${a}"]`); await page.waitForTimeout(350); await layoutOk(page, `${name} поход: ${f}`, w, h); await shot('9q-' + f); await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
  // самые длинные усиления — по три; потом победа и поражение
  for (const pick of [['broom', 'sealA', 'ladle'], ['shelf', 'breath', 'sealE']]) { await page.evaluate((p) => { const G = MQ.g; G.pick = p; G.done = 1; G.bonus = 5; G.left = 12; render(); }, pick); await page.waitForTimeout(700); await layoutOk(page, `${name} выбор усиления`, w, h); await shot('9q-pick'); await page.evaluate(() => { MQ.g.pick = null; closeOverSilently(); }); await page.waitForTimeout(100); }
  for (const o of ['lose', 'win']) { await page.evaluate((o) => { const G = MQ.g || mqNew(1, 5); MQ.g = G; MG.view = 'run'; G.ups = ['tongs', 'shelf', 'ladle', 'bellows', 'swap', 'drain']; G.over = o; G.chain = 4; G.left = 0; render(); }, o); await page.waitForTimeout(700); await layoutOk(page, `${name} поход: ${o}`, w, h); await shot('9q-' + o); await page.click('[data-a="mqToHub"]'); await page.waitForTimeout(200); }
  await page.evaluate(() => { MQ.best.wins = { 1: 3, 2: 1 }; MQ.best.heat = 3; MQ.best.runs = 24; MQ_UPS.slice(0, 17).forEach((u) => { MQ.best.ups[u.id] = 1; }); render(); }); await page.waitForTimeout(150); await layoutOk(page, `${name} слияние: выбор с победами`, w, h); await shot('9-hub2');
  await page.click('[data-a="mqBook"]'); await page.waitForTimeout(350); await layoutOk(page, `${name} все усиления`, w, h); await shot('9q-book'); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
}
// касаниями: начать поход, пройти этап, выбрать усиление, инструменты, перезагрузка, поражение и победа, следующий жар
async function questPlay(page) {
  const idle = () => page.waitForFunction(() => !MG.busy, null, { timeout: 9000 });
  const step = async () => { const p = await page.evaluate(() => { const G = MQ.g, h = [...mqHints(G)]; if (h.length) return h[0]; if (G.next[0].c === 'x') return -1; const f = []; G.cells.forEach((x, i) => { if (!x) f.push(i); }); return f[Math.floor(Math.random() * f.length)]; }); if (p < 0) return page.evaluate(() => { MQ.g.next[0] = { c: 0, t: 0 }; render(); }); await page.click(`[data-a="mqTap"][data-p="${p}"]`); await idle(); };
  ok(await page.isVisible('[data-a="mqStart"]') && await page.isVisible('[data-a="mgEndGo"]'), 'слияние: выбор — поход или на рекорд');
  ok(await page.isDisabled('.hbtn[data-h="2"]'), 'второй жар закрыт до победы');
  await page.click('[data-a="mqStart"]'); await page.waitForTimeout(400); ok(await page.isVisible('#over'), 'поход: рассказ об этапе'); await page.click('#over'); await page.waitForTimeout(300);
  for (let k = 0; k < 6; k++) await step(); ok(await page.evaluate(() => MQ.g.n === 6 && MQ.g.left === MQ_MOVES.melt - 6), 'поход: шесть ходов');
  const g1 = await page.evaluate(() => JSON.stringify(MQ.g)); await page.reload(); await page.waitForTimeout(400); ok(await page.evaluate(() => JSON.stringify(MQ.g)) === g1 && await page.isVisible('#mgBoard'), 'поход: после перезагрузки на том же месте');
  // последнее слияние этапа: цель почти готова, рядом кормим и гасим
  await page.evaluate(() => { const G = MQ.g, g = G.goals[0]; G.cells = Array(42).fill(null); g.have = g.n - 1; g.c = 0; g.t = 1; [6, 7].forEach((p) => { G.cells[p] = { c: 0, t: 0 }; }); G.cells[2] = { c: 2, t: 1 }; G.cells[9] = { c: 1, t: 2 }; G.next[0] = { c: 0, t: 0 }; render(); });
  await page.click('[data-a="mqTap"][data-p="8"]'); await idle(); await page.waitForTimeout(700);
  ok(await page.evaluate(() => MQ.g.cells[2].t === 2 && MQ.g.cells[9].t === 1 && MQ.g.pick.length === 3), 'поход: слияние накормило Землю и погасило Воду, этап пройден');
  ok((await page.$$('#over [data-a="mqPick"]')).length === 3, 'поход: выбор из трёх усилений'); await page.mouse.click(5, 5); await page.keyboard.press('Escape'); await page.waitForTimeout(300); ok(await page.isVisible('[data-a="mqPick"]'), 'выбор усиления не закрывается мимо');
  await page.reload(); await page.waitForTimeout(700); ok(await page.isVisible('[data-a="mqPick"]'), 'после перезагрузки выбор усиления на месте');
  await page.click('[data-a="mqPick"]'); await page.waitForTimeout(400); ok(await page.evaluate(() => MQ.g.st === 1 && MQ.g.ups.length === 1), 'поход: второй этап'); await page.click('#over'); await page.waitForTimeout(300);
  // инструменты
  await page.evaluate(() => { const G = MQ.g; G.ups = ['tongs', 'ladle', 'shelf', 'swap']; G.ch = { tongs: 1, ladle: 1 }; G.cells = Array(42).fill(null); G.cells[0] = { c: 0, t: 0 }; G.cells[5] = { c: 1, t: 0 }; G.next = [{ c: 0, t: 0 }, { c: 1, t: 0 }, { c: 2, t: 0 }, { c: 0, t: 0 }, { c: 1, t: 0 }]; render(); }); const left = await page.evaluate(() => MQ.g.left);
  await page.click('.tool[data-id="tongs"]'); await page.waitForTimeout(100); await page.click('[data-a="mqTap"][data-p="20"]'); await page.waitForTimeout(500); ok(await page.evaluate(() => MQ.arm === 'tongs' && MQ.g.ch.tongs === 1), 'щипцы по пустой клетке — ничего'); await page.click('[data-a="mqTap"][data-p="0"]'); await idle(); await page.waitForTimeout(150); ok(await page.evaluate(() => !MQ.g.cells[0] && !MQ.arm) && await page.isDisabled('.tool[data-id="tongs"]'), 'щипцы убрали элемент, заряд кончился');
  await page.click('.tool[data-id="ladle"]'); await page.waitForTimeout(100); await page.click('[data-a="mqTap"][data-p="5"]'); await page.waitForTimeout(100); await page.click('[data-a="mqTap"][data-p="30"]'); await idle(); ok(await page.evaluate(() => MQ.g.cells[30] && !MQ.g.cells[5]), 'черпак переставил');
  await page.click('.tool[data-id="swap"]'); await idle(); await page.waitForTimeout(150); await page.click('.tool[data-id="shelf"]'); await idle(); ok(await page.evaluate((l) => MQ.g.hold && MQ.g.hold.c === 1 && MQ.g.next[0].c === 0 && MQ.g.left === l, left), 'два ковша и полка, ходы не потрачены');
  // назад к выбору и снова в поход
  await page.evaluate(() => mgHub()); await page.waitForTimeout(150); ok(await page.isVisible('[data-a="mqResume"]'), 'поход можно отложить'); await page.click('[data-a="mqResume"]'); await page.waitForTimeout(150);
  // поражение: последний ход
  await page.evaluate(() => { const G = MQ.g; G.left = 1; G.ups = []; G.cells = Array(42).fill(null); render(); }); await page.click('[data-a="mqTap"][data-p="0"]'); await idle(); await page.waitForTimeout(800); ok(await page.evaluate(() => !MQ.g && MQ.best.far === 1) && await page.isVisible('[data-a="mqAgain"]'), 'поход: кончились ходы — поражение'); await page.click('[data-a="mqToHub"]'); await page.waitForTimeout(200);
  // победа: печь получает последнее
  await page.click('[data-a="mqStart"]'); await page.waitForTimeout(300); await page.click('#over'); await page.waitForTimeout(250);
  await page.evaluate(() => { const G = MQ.g; while (G.st < 6) { G.goals.forEach((g) => { g.have = g.n; }); mqSettle(G, []); mqPick(G, G.pick[0]); } G.ups = []; const g = G.goals[0]; g.have = g.n - 1; g.want[g.n - 1] = { c: 0, t: 1 }; G.cells = G.cells.map((x) => (x && x.c === 'f' ? x : null)); G.cells[13] = G.cells[19] = { c: 0, t: 0 }; G.next[0] = { c: 0, t: 0 }; render(); });
  await page.click('[data-a="mqTap"][data-p="14"]'); await idle(); await page.waitForTimeout(900); ok(await page.evaluate(() => !MQ.g && MQ.best.wins[1] === 1 && MQ.best.heat === 2) && (await page.textContent('#over')).includes('Печь накормлена'), 'поход: победа, открыт жар 2');
  await page.click('[data-a="mqToHub"]'); await page.waitForTimeout(200); ok(!(await page.isDisabled('.hbtn[data-h="2"]')), 'второй жар открыт');
}
const puzNext = () => { const C = PUZ.cur; if (!C) return -1; const lvl = puzLevel(C.L), s = C.s, know = C.know; if (puzWon(lvl, s)) return -1; const d = puzSolve(lvl, s, know);
  for (let i = 0; i < lvl.rules.length; i++) { const q = lvl.rules[i]; if (puzCan(lvl, s, q) && puzOuts(lvl, q, know).every((o) => { const v = puzSolve(lvl, puzApply(lvl, s, q, o), q.blot ? { ...know, [q.k]: o } : know); return v >= 0 && v < d; })) return `[data-a="puzRule"][data-i="${i}"]`; }
  if (lvl.cap) for (const id in s.inv) if (!puzRaw(lvl, id) && puzSolve(lvl, puzDump(s, id), know) === d) return `[data-a="puzPour"][data-id="${id}"]`;
  return -2; };
// решить уровень касаниями: варка — по решателю, склянки — приметы поняты верно, остальное опытами, пока ответ не станет единственным
async function puzPlayOut(page) {
  if (await page.evaluate(() => puzLevel(PUZ.cur.L).kind === 'bot')) {
    for (let k = 0; k < 8; k++) {
      const pr = await page.evaluate(() => { const C = PUZ.cur, l = puzLevel(C.L), N = l.items.length + (l.help ? 1 : 0), f = botFit(l, C.log).filter((q) => q.every((x, i) => !botNote(l, C.p, i) || x === C.p[i])); if (f.length === 1) return null; let best = null, bn = 1e9; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { if (C.log.some((e) => e.i === i && e.j === j) || botDose(l, C.log, i) < 1 || botDose(l, C.log, j) < 1) continue; const c = {}; for (const q of f) { const o = botOut(l, q[i], q[j]); c[o] = (c[o] || 0) + 1; } const m = Math.max(...Object.values(c)); if (m < bn) { bn = m; best = [i, j]; } } return best; });
      if (!pr) break;
      for (const i of pr) { await page.click(`[data-a="botPick"][data-i="${i}"]`); await page.waitForTimeout(40); }
    }
    const ans = await page.evaluate(() => PUZ.cur.p.map((id, i) => i + ':' + id));
    for (const k of ans) for (let t = 0; t < 2; t++) await page.click(`[data-a="botMark"][data-k="${k}"]`);
    await page.click('[data-a="botCheck"]');
  } else for (let k = 0; k < 40; k++) {
    const sel = await page.evaluate(puzNext);
    if (sel === -1) break;
    if (sel === -2) { ok(false, 'головоломка: хода нет'); break; }
    await page.click(sel); await page.waitForTimeout(60); if (/Pour/.test(sel)) { await page.click('.iv.arm'); await page.waitForTimeout(60); }
  }
  await page.waitForSelector('#over:not([hidden])', { timeout: 3000 }).catch(() => ok(false, 'головоломка не решилась'));
}

// состав, который поможет посетителю, — из запасов и рынка (в самой игре подбора нет, это помощник проверки)
const planFor = () => { const o = shopCur(SHOP); if (!o) return null; const z = sitSolve(SHOP, sitOf(o), marketPool(SHOP, true)); return z ? z.b.keys : []; };
// лавка в середине игры: открыто почти всё, на каждой странице есть что показать
const midShop = () => {
  const S = shopNew(9); S.day = 33; S.rep = 72; S.gold = 2450; S.kn = 66;
  for (const t of TECHS.slice().sort((a, b) => a.row - b.row).slice(0, 36)) S.tech[t.id] = t.fork ? t.fork[0].id : 1;
  for (const w of ['k9', 'l9']) { S.tech[w] = 1; S.work[w] = { got: WORK[w].needs.map(() => 0), last: 0, go: 0, done: 0 }; }
  for (const x of INGS) S.inv[x.id] = 1 + x.i % 7;
  S.inv['romashka.g'] = 3; S.inv['ognecvet.gu'] = 4;
  for (const [id, n] of [['aglaya', 5], ['tishka', 3], ['marta', 1], ['foma', 5], ['vera', 5], ['klara', 2]]) S.folk[id] = { s: n, at: n === 5 ? 0 : 99 };
  for (const e of ['son', 'zdorov', 'teplo', 'smeh', 'svet', 'bodr']) S.eff[e] = 2;
  for (const e of ['holod', 'nevid', 'sny']) S.eff[e] = 1;
  const put = (keys, n) => { const v = brewCalc(S, keys).v, see = brewSee(v, [], seedRnd(n)); S.log.push({ k: potKey(keys), n: 1 + n % 3, d: 3 + n, a: actOf(v), s: see }); return { v, k: potKey(keys) }; };
  const l = ['mak+valeriana', 'romashka+shalfey', 'perec+imbir', 'sosulka+ledmokh', 'svetlyak+svecha', 'mak+valeriana+petuh', 'ognecvet.gu+perec.g+zvezda', 'romashka+sol', 'mysh+loskut+sova+rosa'].map((k, i) => put(k.split('+'), i));
  S.shelf = [l[0], l[0], l[1], l[3], l[6], l[7], l[8]].map((p) => ({ v: { ...p.v }, k: p.k }));
  shopBeds(S); S.beds[0] = { id: 'mandragora', left: 1 }; S.beds[1] = { id: 'med', left: 4 };
  S.jobs = [{ k: 'romashka', m: 'g', n: 4 }]; S.trips = [{ p: 'gory', left: 1, pot: 1, v: { teplo: 4 } }, { p: 'les', left: 2, pot: 0, v: null }];
  REACTS.slice(0, 5).forEach((r, i) => { S.rx[r.k] = i === 2 ? 2 : 1; });
  S.mk = S.rep; SHOP = S; shopMorning(S); S.meet = null; S.case = null; S.fresh = null; S.ask = null;
  for (let i = 0; i < 2; i++) { const o = genOffer(S, seedRnd(i + 4), i); if (o) S.offers.push(o); }
  const d = genOffer(S, seedRnd(8), 0) || S.offers.shift(); d.due = S.day + 1; S.deals = [d];
  shopJob(S, 'imbir', 'g', 3); shopTrip(S, 'boloto', null);
  S.trk = { les: ['teplo'] };
  S.talk = SITS.filter((x) => x.sol.some((y) => y.rum)).slice(0, 2).map((x) => sayFor(x, x.sol.find((y) => y.rum).rum, 0));
  for (const x of SITS.slice(20, 26)) { const w = CUSTOMERS.find((c) => sitFits(x, c)); if (w) tellAbout(S, w.name, sayFor(x, x.t, w.f), x.sol[0], sayFor(x, x.sol[0].t, w.f)); }
  if (FOLKS.aglaya && FOLKS.aglaya.steps[4]) tellAbout(S, 'aglaya', FOLKS.aglaya.steps[4].t, FOLKS.aglaya.steps[4].sol[0], FOLKS.aglaya.steps[4].sol[0].t);
  S.deals[0].hint = failText(LET[d.let], { k: 'wrong', e: 'smeh' }, seedRnd(2), 0); S.work.k9.hint = [workText(S, WORK.k9.needs[0], l[2].v, seedRnd(3)), null];
  SUI.view = 'hub'; saveShop(); render(); window.scrollTo(0, 0);
};

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- вид всех экранов на всех устройствах ----------
  for (const [name, w, h] of DEVICES.filter((d) => on('look-' + d[0]))) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(noSplash); await ctx.addInitScript(appleWidth);
    await ctx.addInitScript(() => { if (!localStorage.getItem('alc:tips')) localStorage.setItem('alc:tips', JSON.stringify(Object.fromEntries('d1 d2 d3 d5 d6 s5 s6 s7 s8 s9 s14 d7 p11 k1 l1 n1 w1 g1 t1 b1 u1 p1 p2 p3 p4 p5 p6 q1 q2 q3 m1 m2 m3 m4'.split(' ').map((k) => [k, 1])))); });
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
    // подсказка на экране, описание вещества
    await page.click('[data-a="discHint"]'); await page.waitForTimeout(250); await layoutOk(page, `${name} подсказка`, w, h); await shot('3d-hint');
    await page.evaluate(() => { const L = SUBS.slice().sort((a, b) => b.name.length + b.d?.length - a.name.length - a.d?.length); DISC.found = SUBS.map((x) => x.id); ACT.discInfo({ dataset: { id: L[0].id } }); }); await page.waitForTimeout(350);
    await layoutOk(page, `${name} описание вещества`, w, h); await shot('3e-info'); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.evaluate((k) => { DISC = JSON.parse(k); render(); window.scrollTo(0, 0); }, disc0);
    // знаки котла и дневник: середина игры, выбрано вещество с парой, самая длинная загадка, все записи и полсотни разгаданных
    await page.evaluate(() => { const r = seedRnd(5); for (let i = 0; i < 1500 && DISC.found.length < 60; i++) discMix(DISC, r.pick(DISC.found), r.pick(DISC.found)); DISC.seenN = notesOpen(DISC.found.length); DISC.rid = Object.keys(RIDDLE).filter((x) => !discHas(DISC, x)).sort((a, b) => RIDDLE[b].length - RIDDLE[a].length).slice(0, 3); DUI.sel = [DISC.found.slice().sort((x, y) => discHeard(DISC, y).length - discHeard(DISC, x).length)[0]]; render(); });
    await page.waitForTimeout(150); await layoutOk(page, `${name} мечта и загадка`, w, h); await shot('3f-signs');
    const sgn = await page.evaluate(() => ({ was: document.querySelectorAll('.it.was').length, say: document.querySelectorAll('.it .say').length, tell: !!document.querySelector('.rid.tells .med') }));
    ok(sgn.was && sgn.say && sgn.tell, `${name}: видно, что пробовали, у кого есть мечта и какая — ` + JSON.stringify(sgn));
    await page.evaluate(() => { DUI.sel = []; DISC.seenN = 0; render(); }); await page.waitForTimeout(100); await layoutOk(page, `${name} новая запись`, w, h);
    await page.click('[data-a="discDiary"]'); await page.waitForTimeout(350); await layoutOk(page, `${name} дневник`, w, h); await shot('3g-diary');
    ok(await page.evaluate(() => document.querySelectorAll('#sheet .page-p').length >= 3 + notesOpen(DISC.found.length) && DISC.seenN === notesOpen(DISC.found.length)), `${name}: в дневнике загадки и записи`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.evaluate((k) => { DISC = JSON.parse(k); render(); window.scrollTo(0, 0); }, disc0);
    // что ещё не открыто: названия и силуэты, без рецептов
    await page.click('[data-a="discLeft"]'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} ещё не открыто`, w, h); await shot('3c-left');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    // Лавка в начале: утро, рынок, посетитель, варка
    await page.click('[data-tab="shop"]'); await page.waitForTimeout(200);
    await layoutOk(page, `${name} лавка утро`, w, h); await shot('4-shop');
    await page.click('[data-a="shopMarket"]'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} рынок`, w, h); await shot('5-market');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(200);
    // листают запасы: между котлом и меню (или подсказкой) остаётся место хотя бы на два ряда, и каждый ингредиент можно достать
    if (h > 560) {
      const r = await page.evaluate(async () => {
        const its = [...document.querySelectorAll('.itm')], seen = new Set(), low = document.querySelector('#app .tip:not(.inl)') || document.querySelector('#tabbar'); let gap = 1e4;
        for (let y = 0; y <= document.documentElement.scrollHeight - innerHeight; y += 30) {
          window.scrollTo(0, y); await new Promise((f) => requestAnimationFrame(f));
          for (const b of its) { const q = b.getBoundingClientRect(), e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (e && e.closest('.itm') === b) seen.add(b); }
          const c = document.querySelector('.cbar'), t = getComputedStyle(c).position === 'sticky' && c.getBoundingClientRect().right > its[0].getBoundingClientRect().left ? c.getBoundingClientRect().bottom : document.querySelector('.appbar').getBoundingClientRect().bottom;
          gap = Math.round(low.getBoundingClientRect().top - t);
        }
        return { all: seen.size === its.length, gap };
      });
      ok(r.all, `${name}: каждый ингредиент можно достать`); ok(r.gap >= 200, `${name}: под котлом видно запасы (${r.gap} px)`);
    }
    for (const id of ['valeriana', 'romashka']) { await page.click(`[data-a="shopPut"][data-id="${id}"]`); await page.waitForTimeout(60); }
    await page.waitForTimeout(400); await page.evaluate(() => window.scrollTo(0, 0));
    await layoutOk(page, `${name} посетитель`, w, h); await shot('6-customer');
    await page.click('[data-a="shopBrewGo"]'); await page.waitForTimeout(1500); await page.evaluate(() => window.scrollTo(0, 0));
    await layoutOk(page, `${name} сварилось`, w, h); await shot('6b-brew');
    // Лавка в середине игры: все страницы
    await page.evaluate(midShop); await page.evaluate(() => { for (const x of INGS) if (x.i % 3) SHOP.know[x.id] = x.i % 3; saveShop(); render(); }); await page.waitForTimeout(150);
    await layoutOk(page, `${name} лавка, середина игры`, w, h); await shot('s0-hub');
    for (const v of ['lab', 'stock', 'sci', 'work', 'garden', 'trips', 'deals', 'folk', 'works']) {
      await page.click(`.tile[data-v="${v}"]`); await page.waitForTimeout(150);
      await layoutOk(page, `${name} лавка: ${v}`, w, h);
      await page.screenshot({ path: path.join(WORK, `${name}-s-${v}.png`), fullPage: true });
      if (v === 'sci') {
        const bad = await page.evaluate(() => { const R = [...document.querySelectorAll('.tn')].map((t) => ({ id: t.dataset.id, w: t.getBoundingClientRect().width, s: (() => { const g = document.createRange(); g.selectNodeContents(t.querySelector('span:last-child')); return g.getBoundingClientRect(); })() }));
          return R.filter((a) => a.s.width > a.w + 9 || a.s.height > 32 || R.some((b) => b !== a && Math.abs(b.s.top - a.s.top) < 20 && b.s.left < a.s.right - 1 && a.s.left < b.s.right - 1)).map((a) => a.id); });
        ok(!bad.length, `${name}: подписи науки не налезают друг на друга ${bad.join(', ')}`);
        await page.click('.tn[data-id="g5"]'); await page.waitForTimeout(350); await layoutOk(page, `${name} исследование`, w, h); await shot('s-tech');
        await page.keyboard.press('Escape'); await page.waitForTimeout(250);
      }
      if (v === 'work') { await page.click('[data-a="shopJobAsk"]:not([disabled])').catch(() => {}); await page.waitForTimeout(350); await layoutOk(page, `${name} обработка`, w, h); await shot('s-job'); await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
      await page.click('#abBack'); await page.waitForTimeout(100);
    }
    for (const t of ['know', 'brew', 'told', 'rx', 'eff']) { await page.evaluate((x) => { SUI.logT = x; ACT.shopLog(); }, t); await page.waitForTimeout(300); await layoutOk(page, `${name} журнал ${t}`, w, h); await shot('s-log-' + t); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    for (const [q, what] of [["ACT.shopIngInfo({ dataset: { id: 'ognecvet.gu', k: 'ognecvet.gu' } })", 'ингредиент'], ["ACT.shopPotInfo({ dataset: { i: 3 } })", 'зелье на полке'], ["ACT.shopMarket()", 'большой рынок']]) {
      await page.evaluate(q); await page.waitForTimeout(350); ok(await page.evaluate(() => !document.querySelector('#sheet').hidden), `${name}: окно «${what}» открылось`);
      await layoutOk(page, `${name} ${what}`, w, h); await shot('s-w-' + { 'ингредиент': 'ing', 'зелье на полке': 'pot', 'большой рынок': 'mk' }[what]); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    }
    // большие числа в верхней строке
    const big = await page.evaluate(() => { const k = [SHOP.day, SHOP.gold, SHOP.kn, SHOP.rep]; [SHOP.day, SHOP.gold, SHOP.kn, SHOP.rep] = [248, 128450, 1284, 100]; render(); return k; });
    await layoutOk(page, `${name} большие числа`, w, h); await shot('s-big');
    await page.evaluate((k) => { [SHOP.day, SHOP.gold, SHOP.kn, SHOP.rep] = k; render(); }, big);
    await page.evaluate(() => { SHOP.meet = MEETS.reduce((m, x, i) => (x.t.length > MEETS[m].t.length ? i : m), 0); render(); }); await page.waitForTimeout(700);
    await layoutOk(page, `${name} случай в пути`, w, h); await shot('s-meet');
    await page.click('[data-a="shopChA"]'); await page.waitForTimeout(500); await layoutOk(page, `${name} ответ`, w, h);
    await page.click('#over .ov-hint'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => SHOP.meet === null && !UI.over), `${name}: выбор сделан, окно закрылось`);
    await page.evaluate(() => { SHOP.case = CASES.reduce((m, x, i) => (x.t.length > CASES[m].t.length ? i : m), 0); render(); }); await page.waitForTimeout(700);
    await layoutOk(page, `${name} случай у прилавка`, w, h); await shot('s-case');
    await page.click('[data-a="shopChB"]'); await page.waitForTimeout(500); await page.click('#over .ov-hint'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => SHOP.case === null && !UI.over), `${name}: случай разобран`);
    // выбор зелья с полки: в дорогу, заказчику, мастерам
    for (const [v, a] of [['trips', 'shopTripAsk'], ['deals', 'shopDeliverAsk'], ['works', 'shopWorkAsk']]) {
      await page.evaluate((x) => { SUI.view = x; if (x === 'trips') SHOP.trips = []; render(); }, v); await page.waitForTimeout(150);
      if (!(await page.$(`[data-a="${a}"]:not([disabled])`))) { ok(false, `${name}: кнопка «${a}» есть`); continue; }
      await page.click(`[data-a="${a}"]:not([disabled])`); await page.waitForTimeout(350); await layoutOk(page, `${name} выбор зелья ${v}`, w, h); await shot('s-give-' + v); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    }
    await page.evaluate(() => { SUI.view = 'hub'; render(); });
    await page.evaluate(() => { shopOpen(SHOP); render(); window.scrollTo(0, 500); }); await page.waitForTimeout(200);
    await layoutOk(page, `${name} день, середина игры`, w, h); await shot('s-day');
    // подсказка прочитана: на невысоком экране, пока она висит, котёл нарочно не держится
    await page.evaluate(() => { TIPS_SEEN.s10 = 1; render(); window.scrollTo(0, 500); });
    if (h > 560) ok(await page.evaluate(() => { const q = document.querySelector('.cbar').getBoundingClientRect(); return q.top >= 50 && q.top < 200; }), `${name}: котёл остаётся на экране при прокрутке запасов`);
    // результат варки, ответ «не то», карточки исхода: самые длинные тексты
    await page.evaluate(() => { const o = shopCur(SHOP), s = SITS.slice().sort((a, b) => b.t.length - a.t.length)[0]; o.folk = null; o.who = CUSTOMERS.findIndex((c) => sitFits(s, c)); o.sit = s.id; o.core = o.txt = sayFor(s, s.t, CUSTOMERS[o.who].f); o.pat = 3; o.hint = failText(s, { k: 'wrong', e: 'sny' }, seedRnd(3), 0); o.news = ['son']; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(200);
    await layoutOk(page, `${name} длинный рассказ`, w, h); await shot('s-long');
    await page.evaluate(() => { SHOP.pot = ['mysh', 'loskut', 'sova', 'rosa']; for (const k of SHOP.pot) SHOP.inv[k] = 3; SHOP.por = 2; shopBrew(SHOP); render(); }); await page.waitForTimeout(200);
    await layoutOk(page, `${name} что получилось`, w, h); await shot('s-brew');
    await page.evaluate(() => { SHOP.brew = null; const s = SITS.slice().sort((a, b) => Math.max(...b.sol.map((x) => x.t.length)) - Math.max(...a.sol.map((x) => x.t.length)))[0], x = s.sol.slice().sort((a, b) => b.t.length - a.t.length)[0], o = shopCur(SHOP); o.sit = s.id; o.who = CUSTOMERS.findIndex((c) => sitFits(s, c)); o.txt = o.core = sayFor(s, s.t, 0); o.pat = 3; o.res = Object.fromEntries(x.e.map((e) => [e, 4])); o.due = SHOP.day; shopTurn(SHOP); render(); window.scrollTo(0, 0); }); await page.waitForTimeout(200);
    ok(await page.evaluate(() => SHOP.fin && SHOP.fin.k === 'ok') && await page.isVisible('[data-a="shopFinGo"]'), `${name}: карточка исхода`);
    await layoutOk(page, `${name} чем кончилось`, w, h); await shot('s-fin1'); await page.click('[data-a="shopFinGo"]'); await page.waitForTimeout(150);
    const fk = await page.evaluate(() => { const l = FOLK.flatMap((f) => f.steps.map((s, i) => [f.id, i, s.ask ? s.ask.t.length : 0])).sort((a, b) => b[2] - a[2])[0]; if (!l || !l[2] || !shopCur(SHOP)) return false; const f = FOLKS[l[0]], s = f.steps[l[1]], o = shopCur(SHOP); delete o.sit; o.folk = l[0]; o.step = l[1]; o.txt = o.core = s.t; o.pat = 3; o.res = Object.fromEntries(s.sol[0].e.map((e) => [e, 4])); o.due = SHOP.day; shopTurn(SHOP); render(); window.scrollTo(0, 0); return true; });
    if (fk) { await layoutOk(page, `${name} вопрос гостя`, w, h); await shot('s-ask'); await page.click('[data-a="shopAnsA"]'); await page.waitForTimeout(150); await layoutOk(page, `${name} ответ гостя`, w, h); await page.click('[data-a="shopFinGo"]'); await page.waitForTimeout(150); }
    await page.evaluate(() => { SHOP.tech.t5 = 'show'; while (SHOP.phase === 'day') SHOP.fin ? shopNext(SHOP) : shopSkip(SHOP); render(); window.scrollTo(0, 0); }); await page.waitForTimeout(150);
    await layoutOk(page, `${name} вечер`, w, h); await shot('s-evening');
    await page.evaluate(() => { SHOP.closed = 1; render(); }); await layoutOk(page, `${name} лавка закрыта`, w, h);
    await page.evaluate(() => { shopWorkDone('k9'); }); await page.waitForTimeout(600); await layoutOk(page, `${name} Великая работа`, w, h); await shot('s-fin');
    await page.evaluate(() => { closeOver(); shopStart(); });
    // Головоломки: список и уровень
    await page.click('[data-tab="puz"]'); await page.waitForTimeout(200);
    await layoutOk(page, `${name} головоломки`, w, h); await shot('7-puz');
    await page.click('.lv[data-l="1"]'); await page.waitForTimeout(250);
    await layoutOk(page, `${name} уровень`, w, h); await shot('8-level');
    // уровень со звёздами, много ходов, длинные названия; победа
    // все главы открыты: список, по уровню каждого вида — с занятым столом, порчей, кляксами, склянками и записями
    await page.evaluate(() => { for (let L = 1; L < 80; L++) if (L !== 60) PUZ.stars[L] = 1 + L % 3; delete PUZ.stars[79]; delete PUZ.stars[70]; PUZ.free = { 1: 3 }; PUZ.cur = null; puzBack(); }); await page.waitForTimeout(150);
    await layoutOk(page, `${name} все главы`, w, h); await page.screenshot({ path: path.join(WORK, `${name}-7b-puz-all.png`), fullPage: true });
    for (const L of [19, 30, 40, 49, 54, 59, 60, 69, 70, 79, 80]) {
      await page.evaluate((n) => { ACT.puzPlay({ dataset: { l: n } }); const C = PUZ.cur, l = puzLevel(n);
        if (l.kind === 'bot') { for (const [i, j] of [[0, 1], [2, 3], [1, 4]]) { ACT.botPick({ dataset: { i } }); ACT.botPick({ dataset: { i: j } }); } C.p.forEach((id, i) => { C.g[i + ':' + id] = 2; if (i) C.g[i - 1 + ':' + id] = C.g[i - 1 + ':' + id] || 1; }); }
        else { for (let k = 0; k < 3; k++) { const i = l.rules.findIndex((q) => puzCan(l, C.s, q)); if (i >= 0) ACT.puzRule({ dataset: { i } }); } C.moves = 24; }
        render(); window.scrollTo(0, 0); }, L); await page.waitForTimeout(520);
      if (await page.isVisible('#over')) await page.evaluate(() => closeOver());
      await layoutOk(page, `${name} уровень ${L}`, w, h); await page.screenshot({ path: path.join(WORK, `${name}-8b-level${L}.png`), fullPage: true });
    }
    await page.evaluate(() => { PUZ.cur = null; PUZ.view = 'list'; render(); }); await page.click('.lv[data-l="1"]'); await page.waitForTimeout(200);
    await puzPlayOut(page);
    await page.waitForTimeout(500); ok(await page.isVisible('#over'), `${name}: уровень пройден`); await layoutOk(page, `${name} победа`, w, h); await shot('8c-win');
    await page.click('[data-a="puzToList"]'); await page.waitForTimeout(200);
    // Слияние: поле целиком видно над нижним меню (кроме самых маленьких экранов)
    await page.click('[data-tab="merge"]'); await page.waitForTimeout(250);
    await layoutOk(page, `${name} слияние: выбор`, w, h); await shot('9-hub');
    await page.click('[data-a="mgEndGo"]'); await page.waitForTimeout(250);
    await layoutOk(page, `${name} слияние`, w, h); await shot('9-merge');
    const fit = await page.evaluate(() => document.querySelector('#mgBoard').getBoundingClientRect().bottom <= document.querySelector('.tabbar').getBoundingClientRect().top);
    if (h >= 700) ok(fit, `${name}: поле слияния целиком на экране`);
    await page.click('[data-a="mgChains"]'); await page.waitForTimeout(350); await layoutOk(page, `${name} цепочки`, w, h); await shot('9b-chains'); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.evaluate(() => { MG.g.score = 128450; mgOver(); }); await page.waitForTimeout(600); await layoutOk(page, `${name} партия окончена`, w, h); await shot('9c-over');
    await page.evaluate(() => { closeOver(); render(); }); await page.waitForTimeout(150);
    await questLook(page, name, w, h, shot);
    await homeLook(page, name, w, h, shot);
    await page.click('#abSet'); await page.waitForTimeout(350);
    await layoutOk(page, `${name} настройки`, w, h); await shot('10-settings');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    for (const t of ['disc', 'shop', 'puz', 'merge']) { await page.click(`[data-tab="${t}"]`); await page.waitForTimeout(120); ok(await page.isVisible('#abHome'), `${name}: значок дома (${t})`); await page.click('#abHelp'); await page.waitForTimeout(350); await layoutOk(page, `${name} правила ${t}`, w, h); await shot('11-help-' + t); await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
    ok(errs.length === 0, `${name}: без ошибок JS ${errs.join('; ')}`);
    await ctx.close();
  }

  // ---------- игра в каждом режиме и сохранение ----------
  if (on('play')) {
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
    // ничего не выдано раньше времени: пока вещества падают в котёл, нового ещё не видно, касания не мешают
    const nw = await page.evaluate(() => { const q = discOpen(DISC)[0]; return [q.a, q.b, DISC.found.length]; });
    await page.click(`[data-a="discPick"][data-id="${nw[0]}"]`); await page.waitForTimeout(500);
    await page.click(`[data-a="discPick"][data-id="${nw[1]}"]`);
    await page.waitForFunction((n) => DISC.found.length > n, nw[2]);
    ok(await page.evaluate((n) => DUI.busy && document.querySelectorAll('#dGrid .it').length === n && !UI.over, nw[2]), 'открытия: новое видно только после того, как вещества упали в котёл');
    await page.click('[data-id="fire"]'); ok(await page.evaluate(() => !DUI.sel.length), 'открытия: касание во время показа ничего не портит');
    await page.waitForSelector('#over:not([hidden])', { timeout: 3000 }); await page.waitForTimeout(250); await page.click('#over'); await page.waitForTimeout(100);
    // не вышло — вещество проговорилось (или оба молчат): слова на пергаменте, облачко на веществе; после перезагрузки всё на месте
    const kinds = {};
    for (let k = 0; k < 12 && Object.keys(kinds).length < 2; k++) {
      const p = await page.evaluate((kk) => { const w = (x) => discWants(DISC, x).length; for (const a of DISC.found) for (const b of DISC.found) if (!PAIR[pairKey(a, b)] && !discTried(DISC, a, b)) { const t = w(a) || w(b) ? 'say' : 'mute'; if (!kk.includes(t)) return [a, b, t]; } return null; }, Object.keys(kinds));
      if (!p) break;
      await page.click(`[data-a="discPick"][data-id="${p[0]}"]`); await page.waitForTimeout(p[0] === p[1] ? 420 : 60); await page.click(`[data-a="discPick"][data-id="${p[1]}"]`);
      await page.waitForSelector(p[2] === 'say' ? '.rid.tells .med' : '.rid.tells.mute', { timeout: 3000 }).then(() => { kinds[p[2]] = 1; }, () => ok(false, 'мечта: ждали ' + p[2]));
      if (p[2] === 'say') ok(await page.evaluate(() => { const q = DUI.say, t = document.querySelector('.rid.tells').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '); return t.includes(DREAM[q.k][q.id]) && !!document.querySelector('[data-a="discPick"][data-id="' + q.id + '"] .say') && !!(discSanitize(store.get('disc')).say[q.id] || []).includes(q.k); }), 'открытия: мечта видна, запомнена, на веществе облачко');
      await page.waitForTimeout(300);
      ok(await page.evaluate((q) => discTried(DISC, q[0], q[1]) && discTried(discSanitize(store.get('disc')), q[0], q[1]), p), 'открытия: проба запомнена и сохранена');
    }
    ok(kinds.say, 'открытия: вещество проговорилось — ' + Object.keys(kinds).join(', '));
    // вещества не прыгают под пальцем: полоса с мечтой, загадкой и подсказкой одной высоты
    {
      const back0 = await page.evaluate(() => JSON.stringify(DISC)), top = () => page.evaluate(() => Math.round(document.querySelector('#dGrid').getBoundingClientRect().top + scrollY));
      const said = await page.evaluate(() => { DISC.seenN = notesOpen(DISC.found.length); DISC.hints = 2; DISC.hint = null; DUI.say = null; DUI.sel = []; render(); return DISC.found.find((x) => discHeard(DISC, x).length); });
      const h0 = await top(); await page.click(`[data-a="discPick"][data-id="${said}"]`); await page.waitForTimeout(100);
      const h1 = await top(); await page.click('[data-a="discHint"]'); await page.waitForTimeout(120);
      const h2 = await top(), one = await page.evaluate(() => [DISC.hints, document.querySelectorAll('.it.hint').length, document.querySelector('.rid.tells').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' ').includes(DREAM[DISC.hint.k][DISC.hint.id]), DUI.sel.length]);
      const lost = await page.evaluate(() => { const el = document.createElement('p'), bad = []; for (const k in DREAM) for (const id in DREAM[k]) { el.textContent = DREAM[k][id]; typo(el); if (el.textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' ') !== DREAM[k][id]) bad.push(k); } return bad; });
      ok(!lost.length, 'открытия: мечты на экране не искажаются — ' + lost.slice(0, 3));
      await page.click('[data-a="discHint"]'); await page.waitForTimeout(120);
      const h3 = await top(), two = await page.evaluate(() => { const r = PAIR[DISC.hint.k], id = DISC.hint.id === r.a ? r.b : r.a, t = document.querySelector('.rid.tells').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '); return [DISC.hints, DISC.hint.lv, r.a === r.b || (t.includes(discEcho(DISC.hint)) && t.includes(catShort(SUB[id].cat)) && !t.includes(SUB[id].name)), !!document.querySelector('.rid-n')]; });
      await page.evaluate(() => { DISC.hints = 1; render(); }); await page.click('[data-a="discHint"]'); await page.waitForTimeout(120);
      const h4 = await top(), trio = await page.evaluate(() => { const t = document.querySelector('.rid.tells').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '), g = discPart(DISC.hint.k, DISC.hint.id); return DISC.hint.lv === 3 && t.includes('Одно из трёх') && t.includes(SUB[g].name) && discTrio(DISC, DISC.hint).every((x) => t.includes(SUB[x].name)); });
      ok(trio, 'открытия: третья ступень подсказки — одно из трёх');
      const h5 = await page.evaluate(() => { const l = SUBS.filter((s) => discHeard(DISC, s.id).length)[0].id; DUI.say = { id: l, k: discHeard(DISC, l)[0], warm: 1 }; DUI.hint = 0; render(); return document.querySelector('.rid.tells').textContent.includes('Тепло'); }), h6 = await top();
      ok(h5, 'открытия: «тепло» видно');
      const free = await page.evaluate(() => { DUI.say = { t: SILENCE[0] }; DISC.hints = 1; render(); document.querySelector('[data-a="discHint"]').click(); const a = [DISC.hints, DISC.hint.lv, !!document.querySelector('.rid.tells') && !DUI.say]; DISC.hints = 0; DISC.hint = null; DUI.hint = 0; render(); return a; });
      ok(JSON.stringify(free) === '[1,3,true]', 'открытия: заслонённая подсказка показывается ещё раз бесплатно — ' + JSON.stringify(free));
      ok(Math.max(h0, h1, h2, h3, h4, h6) - Math.min(h0, h1, h2, h3, h4, h6) <= 2, 'открытия: полоса одной высоты — ' + [h0, h1, h2, h3, h4, h6]);
      ok(JSON.stringify(one) === '[1,1,true,0]' && JSON.stringify(two) === '[0,2,true,true]', 'открытия: подсказка — мечта, потом безымянный отклик: ' + JSON.stringify([one, two]));
      await page.evaluate((k) => { DISC = JSON.parse(k); DUI.say = null; DUI.hint = 0; render(); window.scrollTo(0, 0); }, back0);
    }
    // загадка: разгадали — это видно, страница сменилась
    const rd = await page.evaluate(() => { const id = DISC.rid[0], q = discOpen(DISC).find((r) => r.out === id); return [q.a, q.b, id]; });
    const back = await page.evaluate(() => JSON.stringify(DISC));
    await page.click(`[data-a="discPick"][data-id="${rd[0]}"]`); await page.waitForTimeout(rd[0] === rd[1] ? 420 : 60); await page.click(`[data-a="discPick"][data-id="${rd[1]}"]`);
    await page.waitForSelector('#over:not([hidden])', { timeout: 3000 }); await page.waitForTimeout(250);
    ok(await page.evaluate((id) => !!document.querySelector('#over .ov-rid') && DISC.solved.includes(id) && !DISC.rid.includes(id) && DISC.rid.length === 3, rd[2]), 'дневник: загадка разгадана, на её месте новая');
    await page.click('#over'); await page.waitForTimeout(150);
    await page.evaluate((k) => { DISC = JSON.parse(k); saveDisc(); render(); }, back);
    // рисунки: у каждого посетителя и гостя — лицо, у каждого места — картина, у каждого режима — фон
    const art = await page.evaluate(async () => {
      const bad = [], load = (u, n) => new Promise((r) => { const i = new Image(); i.onload = () => { if (!i.naturalWidth) bad.push(n); r(); }; i.onerror = () => { bad.push(n); r(); }; i.src = u; });
      for (const c of [...CUSTOMERS.map((x) => x.name), ...FOLK.map((x) => x.id)]) if (!LOOKS[c] || !/<svg[^>]+fc/.test(faceSvg(c))) bad.push('лицо ' + c);
      const cls = [...PLACES.map((x) => landSkin(x.id)), ...[0, 1, 2, 3].map(bedSkin), ...[0, 1, 2, 3, 4, 5].map(chapSkin)];
      for (const h of ['morn', 'eve']) for (const r of [0, 3, 6, 11]) { const d = document.createElement('div'); d.innerHTML = shopScene(h, r); cls.push(d.querySelector('.street').classList[1], d.querySelector('i').className); }
      const e = document.createElement('i'); document.body.appendChild(e);
      for (const c of cls) { e.className = c; const m = /url\("?(data:[^"]+)"?\)/.exec(getComputedStyle(e).backgroundImage); if (m) await load(m[1], c); else bad.push(c); }
      e.remove();
      const was = UI.tab;
      for (const t of Object.keys(TABS)) { go(t); const m = /url\("?((?:data|blob):[^"]+)"?\)/.exec(getComputedStyle(document.getElementById('bg')).backgroundImage); if (m) await load(m[1], 'фон ' + t); else bad.push('фон ' + t); }
      go(was);
      return bad;
    });
    ok(!art.length, 'рисунки: лица, лавка, места, грядки, полки глав и фон на месте — ' + art.join(', '));
    await page.click('[data-id="fire"]'); await page.waitForTimeout(500); await page.click('[data-id="fire"]'); await page.waitForTimeout(1500);
    if (await page.isVisible('#over')) await page.click('#over');
    await page.click('[data-a="discHint"]'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => !!DISC.hint && !!document.querySelector('.it.hint')), 'подсказка подсвечивает вещество');
    // Лавка: два дня целиком — состав кладём руками, докупаем на рынке
    await page.click('[data-tab="shop"]');
    const buyFor = async (keys) => {
      const need = await page.evaluate((ks) => { return ks.filter((k) => !SHOP.inv[k]).map((k) => [k, ING[k].kind]); }, keys);
      if (!need.length) return;
      await page.click('#app [data-a="shopMarket"]'); await page.waitForTimeout(300);
      for (const [k, t] of need) { await page.click(`#sheet [data-a="shopMkT"][data-t="${t}"]`); await page.waitForTimeout(80); await page.click(`#sheet [data-a="shopBuyGo"][data-id="${k}"]:not([data-n])`, { timeout: 2000 }).catch(() => {}); }
      await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    };
    let cooked = false;
    for (let day = 0; day < 2; day++) {
      await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(150);
      for (let k = 0; k < 8; k++) {
        const st = await page.evaluate(planFor);
        if (st === null) break;
        if (!st.length) { await page.click('[data-a="shopSkipGo"]'); await page.waitForTimeout(150); continue; }
        await buyFor(st);
        // золота не хватило — такое бывает и у игрока
        if (!(await page.evaluate((ks) => ks.every((k) => SHOP.inv[k]), st))) { await page.click('[data-a="shopSkipGo"]'); await page.waitForTimeout(150); continue; }
        for (const id of st) await page.click(`[data-a="shopPut"][data-id="${id}"]`);
        const first = !cooked; cooked = true;
        if (first) ok(!(await page.$('.sees, .sees1')), 'лавка: до варки ничего не подсказано');
        await page.click('[data-a="shopBrewGo"]'); await page.waitForTimeout(700);
        if (first) ok(await page.isVisible('.sees') && /зелье/.test(await page.textContent('.res-top')) && !/\d/.test(await page.textContent('.sees')), 'лавка: после варки видно, что вышло, и без чисел');
        await page.click('[data-a="shopOfferGo"]'); await page.waitForTimeout(200);
        ok(await page.isVisible('.fin.ok, .fin.took'), 'лавка: подходящее зелье помогло или ушло до завтра');
        if (first) await page.screenshot({ path: path.join(WORK, 'shop-fin.png') });
        if (await page.isVisible('[data-a="shopAnsA"]')) await page.click('[data-a="shopAnsA"]');
        await page.click('[data-a="shopFinGo"]'); await page.waitForTimeout(150);
      }
      ok(await page.isVisible('[data-a="shopDayGo"]'), `лавка: вечер дня ${day + 1}`);
      if (day === 0) await page.screenshot({ path: path.join(WORK, 'shop-evening.png') });
      await page.click('[data-a="shopDayGo"]'); await page.waitForTimeout(150); await choose(page);
    }
    ok(await page.evaluate(() => SHOP.day) === 3 && await page.evaluate(() => SHOP.served) > 0, 'лавка: два дня, есть проданные зелья');
    // утром: сварить впрок, на полку, потом отдать с полки
    await page.click('.tile[data-v="lab"]'); await page.waitForTimeout(100);
    await page.evaluate(() => { for (const k of ['romashka', 'krapiva']) SHOP.inv[k] = (SHOP.inv[k] || 0) + 2; SHOP.kn = 60; SHOP.gold = 900; render(); });
    for (const id of ['romashka', 'krapiva']) await page.click(`[data-a="shopPut"][data-id="${id}"]`);
    ok(await page.evaluate(() => !document.querySelector('[data-a*="Auto"], [data-a*="Repeat"]')), 'лавка: кнопок «подобрать» и «повторить» нет');
    await page.click('[data-a="shopBrewGo"]'); await page.waitForTimeout(700); await page.click('[data-a="shopShelveGo"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => SHOP.shelf.length) === 1, 'лавка: сваренное впрок стоит на полке');
    await page.click('#abBack'); await page.waitForTimeout(100);
    // наука: первые исследования касаниями (среди них — развилок нет), рукопись
    await page.click('.tile[data-v="sci"]'); await page.waitForTimeout(100);
    for (const id of ['k1', 'm1', 'g1', 'p1']) {
      await page.click(`.tn[data-id="${id}"]`); await page.waitForTimeout(300);
      await page.click('[data-a="shopLearnGo"]'); await page.waitForTimeout(300);
      if (await page.isVisible('#over')) { await page.click('#over'); await page.waitForTimeout(150); }
    }
    ok(await page.evaluate(() => ['k1', 'm1', 'g1', 'p1'].every((t) => SHOP.tech[t])), 'наука: четыре исследования касаниями');
    await page.click('.tn[data-id="k9"]'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelector('[data-a="shopLearnGo"]').disabled), 'наука: Великую работу сразу не изучить');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    const kn0 = await page.evaluate(() => SHOP.kn); await page.click('[data-a="shopScrollGo"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => SHOP.kn) > kn0 && !(await page.$('[data-a="shopScrollGo"]')), 'наука: рукопись — раз в день');
    await page.click('#abBack'); await page.waitForTimeout(100);
    // мастерская, огород, поход
    await page.click('.tile[data-v="work"]'); await page.waitForTimeout(100);
    await page.click('[data-a="shopJobAsk"]'); await page.waitForTimeout(300); await page.click('[data-a="shopJobGo"]'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => SHOP.jobs.length) === 1, 'мастерская: работа оставлена до утра');
    await page.click('#abBack'); await page.click('.tile[data-v="garden"]'); await page.waitForTimeout(100);
    await page.click('[data-a="shopPlantAsk"]'); await page.waitForTimeout(300); await page.click('[data-a="shopPlantGo"]'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => SHOP.beds.filter(Boolean).length) === 1, 'огород: посажено');
    await page.click('#abBack'); await page.click('.tile[data-v="trips"]'); await page.waitForTimeout(100);
    await page.click('[data-a="shopTripGo"]'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => SHOP.trips.length) === 1, 'поход: подмастерье ушёл');
    await page.click('#abBack'); await page.waitForTimeout(100);
    // висячие слова: число со словом, тире не в начале строки, однобуквенные предлоги
    ok(await page.evaluate(() => { const d = document.createElement('div'); d.textContent = 'Сдано 3 шт. из 5 — к вам и с ним, зелье × 2'; typo(d); return d.textContent; }) === 'Сдано 3\u00a0шт. из\u00a05\u00a0— к\u00a0вам и\u00a0с\u00a0ним, зелье\u00a0×\u00a02', 'надписи: неразрывные пробелы');
    // отдать с полки: подходящее зелье уходит посетителю, неподходящее — нет
    await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(150);
    // на полке — «сонное»: сначала просьба, которой оно не поможет, потом та, которой поможет
    const setSit = (id) => page.evaluate((x) => { const o = shopCur(SHOP), s = SIT[x]; delete o.folk; delete o.due; o.who = CUSTOMERS.findIndex((c) => sitFits(s, c)); o.sit = x; o.core = o.txt = sayFor(s, s.t, CUSTOMERS[o.who].f); o.pat = 4; o.hint = ''; SHOP.fin = null; SHOP.shelf[0] = { v: { son: 4 }, k: 'mak+valeriana' }; render(); }, id);
    await page.evaluate(() => { delete SHOP.eff.son; }); await setSit('st_pyatno'); const fl = await page.evaluate(() => shopCur(SHOP).core);
    await fromShelf(page); await page.waitForTimeout(150);
    ok(await page.evaluate(() => SHOP.shelf.length) === 0 && await page.isVisible('.q.ans') && await page.evaluate(() => shopCur(SHOP).pat) === 3, 'полка: не подошло — рассказал, что вышло, и ждать готов меньше');
    ok(await page.isVisible('.named') && await page.evaluate(() => SHOP.eff.son === 2 && potionName(SHOP, { son: 4 }) === 'Сонное зелье'), 'зелье увидели в деле — теперь у него есть имя');
    ok((await page.textContent('.cust .q')).length > 20 && fl.length > 20, 'рассказ на месте');
    await page.screenshot({ path: path.join(WORK, 'shop-no.png') });
    await page.click('[data-a="shopAskGo"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => shopCur(SHOP).asked && shopCur(SHOP).pat === 2 && document.querySelector('[data-a="shopAskGo"]').textContent.includes('прямо')), 'расспросили — теперь можно спросить прямо');
    await page.click('[data-a="shopAskGo"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => shopCur(SHOP).asked === 2 && shopCur(SHOP).pat === 1 && document.querySelector('[data-a="shopAskGo"]').disabled && document.querySelector('.q.ans').textContent.replace(/\u00a0/g, ' ').includes('Если прямо')), 'прямой ответ — один раз');
    await setSit('st_son'); await fromShelf(page); await page.waitForTimeout(150);
    ok(await page.evaluate(() => SHOP.shelf.length === 0 && SHOP.fin.k === 'ok') && await page.isVisible('.fin.ok'), 'полка: подходящее помогло');
    await page.reload(); await page.waitForTimeout(400); ok(await page.isVisible('.fin.ok'), 'карточка исхода переживает перезагрузку');
    await page.click('[data-a="shopFinGo"]'); await page.waitForTimeout(150);
    // серьёзная беда: забрал зелье, назавтра вернулся с рассказом
    if (await page.isVisible('[data-a="shopAskGo"]')) {
      await setSit(await page.evaluate(() => SITS.find((s) => s.big && !s.need.length && s.sol.some((x) => x.e.join() !== 'son') && !s.sol.some((x) => x.e.join() === 'son')).id));
      await fromShelf(page); await page.waitForTimeout(150);
      ok(await page.isVisible('.fin.took') && await page.evaluate(() => SHOP.back.length === 1), 'беда: зелье забрали до завтра'); await page.screenshot({ path: path.join(WORK, 'shop-took.png') });
      await page.click('[data-a="shopFinGo"]'); await page.waitForTimeout(150);
    }
    for (let k = 0; k < 12 && await page.isVisible('[data-a="shopSkipGo"]'); k++) { await page.click('[data-a="shopSkipGo"]'); await page.waitForTimeout(100); }
    await page.click('[data-a="shopDayGo"]'); await page.waitForTimeout(200); await choose(page);
    ok(await page.evaluate(() => { const S = shopSanitize(JSON.parse(JSON.stringify(SHOP))); if (!S.back.length) return true; shopOpen(S); return !S.back.length && S.orders[0].due === S.day && /[а-я]/.test(S.orders[0].txt) && S.orders[0].fails === 1 && S.orders[0].pat === 3; }), 'беда: назавтра вернулся первым и рассказал, что вышло');
    ok(await page.evaluate(() => Object.keys(SHOP.inv).some((k) => k.includes('.g')) && SHOP.jobs.length === 0), 'мастерская: утром всё готово');
    const shopDay = await page.evaluate(() => SHOP.day);
    while (await page.isVisible('#over')) { const c = await page.$('[data-a="shopChA"]'); if (c) await c.click(); else await page.click('#over .ov-hint'); await page.waitForTimeout(150); }
    const shop2 = await page.evaluate(() => JSON.stringify({ d: SHOP.day, g: SHOP.gold, i: SHOP.inv, t: SHOP.tech, k: SHOP.kn, b: SHOP.beds }));
    // Головоломки: уровни 1–3 по кратчайшему пути — три звезды
    await page.click('[data-tab="puz"]');
    ok(await page.evaluate(() => [...document.querySelectorAll('.lv:not(.lock)')].map((x) => x.dataset.l).join()) === '1,2,3', 'головоломки: в начале открыты три уровня');
    for (let L = 1; L <= 3; L++) {
      await page.click(`.lv[data-l="${L}"]`); await page.waitForTimeout(200);
      await puzPlayOut(page);
      if (L === 1) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(WORK, 'puz-win.png') }); }
      await page.click('[data-a="puzToList"]'); await page.waitForTimeout(150);
    }
    ok(await page.evaluate(() => puzOpenL(6) && !puzOpenL(7) && !puzChOpen(2) && [1, 2, 3].every((L) => PUZ.stars[L] === 3)), 'головоломки: три уровня на три звезды, открыты ещё три');
    await page.click('.lv[data-l="4"]'); await page.waitForTimeout(150);
    // цель загадана; «Назвать прямо» — со второго касания, имя видно, три звезды уже не дадут; решённый уровень называет цель сразу
    const nm4 = await page.evaluate(() => PSUB[puzLevel(4).target].name), goal4 = () => page.evaluate(() => document.querySelector('#app .card').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '));
    ok(!(await goal4()).includes(nm4) && await page.isVisible('.ask .rid-t'), 'головоломки: цель — загадка, имени нет'); await page.click('[data-a="puzTell"]'); await page.waitForTimeout(60);
    ok(!(await goal4()).includes(nm4), 'первое касание только спрашивает'); await page.click('[data-a="puzTell"]'); await page.waitForTimeout(60); ok((await goal4()).includes(nm4) && await page.evaluate(() => PUZ.cur.told === 1), 'второе касание называет цель');
    const i4 = await page.evaluate(puzNext); await page.click(i4);
    await page.click('[data-a="puzWayGo"]'); await page.waitForTimeout(80); ok(/^(Да, отсюда|Отсюда уже)/.test(await page.textContent('#toast')), '«Ещё можно решить?» отвечает');
    await page.click('[data-a="puzUndo"]'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => PUZ.cur.moves === 0 && PUZ.cur.undos === 1), 'головоломки: отмена хода');
    await page.click('[data-a="puzRestart"]'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => PUZ.cur.undos === 0 && !PUZ.cur.hist.length), 'головоломки: «Заново» — новая попытка');
    // по уровню из каждой главы касаниями: тесный стол (с выливанием), склянки, порча, кляксы, всё сразу
    const puz0 = await page.evaluate(() => JSON.stringify(PUZ));
    for (const L of [11, 22, 31, 41, 51, 52]) {
      await page.evaluate((n) => { for (let k = 1; k < n; k++) PUZ.stars[k] = PUZ.stars[k] || 1; PUZ.cur = null; PUZ.view = 'list'; render(); }, L);
      await page.click(`.lv[data-l="${L}"]`); await page.waitForTimeout(150);
      if (L === 22) { // начатые склянки переживают перезагрузку, неверный ответ не засчитан
        await page.click('[data-a="botPick"][data-i="0"]'); await page.click('[data-a="botPick"][data-i="1"]'); await page.waitForTimeout(80);
        await page.click('.ble'); await page.waitForTimeout(300); ok((await page.textContent('#sheet')).includes('Опыт А') && (await page.$$('#sheet .logr')).length > 0, 'склянки: видно, что следует из опыта'); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
        const c0 = await page.evaluate(() => JSON.stringify([PUZ.cur.p, PUZ.cur.log])); await page.reload(); await page.waitForTimeout(400);
        ok(await page.evaluate(() => JSON.stringify([PUZ.cur.p, PUZ.cur.log]) + UI.tab) === c0 + 'puz', 'склянки: опыт и раскладка пережили перезагрузку');
        // спорит со своим же опытом — подсказано, ошибкой не считается; не спорит, но неверно — ошибка
        for (const own of [true, false]) {
          const wrong = await page.evaluate((own) => { const C = PUZ.cur, l = puzLevel(C.L), n = C.p.length; C.g = {}; render(); const q = botAll(l).map((x) => x.slice(0, n)).find((x) => x.join() !== C.p.join() && !!botClash(l, C.log, x) === own); return q && q.map((id, i) => i + ':' + id); }, own);
          ok(!!wrong, 'склянки: есть неверный ответ — ' + (own ? 'спорит с опытом' : 'не спорит'));
          for (const k of wrong) for (let t = 0; t < 2; t++) await page.click(`[data-a="botMark"][data-k="${k}"]`);
          await page.click('[data-a="botCheck"]'); await page.waitForTimeout(100);
          ok(await page.evaluate((own) => PUZ.cur && PUZ.cur.bad === (own ? 0 : 1) && !UI.over && document.querySelector('#toast').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' ').includes(own ? 'Спорит' : 'в склянках другое'), own), 'склянки: неверный ответ не засчитан — ' + own);
        }
        await page.click('[data-a="puzRestart"]'); await page.waitForTimeout(100);
      }
      await puzPlayOut(page); await page.waitForTimeout(150);
      ok(await page.evaluate((n) => PUZ.stars[n] === 3 && !PUZ.cur, L), `головоломки: уровень ${L} решён на три звезды — ` + await page.evaluate((n) => PUZ.stars[n], L));
      await page.click('[data-a="puzToList"]'); await page.waitForTimeout(100);
    }
    // свободная игра появляется, когда глава пройдена
    await page.evaluate(() => { PUZ.cur = null; PUZ.view = 'list'; render(); }); await page.click('[data-a="puzPlay"][data-l="1001"]'); await page.waitForTimeout(200); await puzPlayOut(page);
    ok(await page.evaluate(() => PUZ.free[1] === 1), 'головоломки: свободная игра'); await page.click('[data-a="puzNextGo"]'); await page.waitForTimeout(150); ok(await page.evaluate(() => PUZ.cur.L === 1002), 'головоломки: в свободной игре уровни без конца');
    await page.evaluate((k) => { PUZ = JSON.parse(k); savePuz(); render(); }, puz0);
    // сохранение версии 11: уровни теперь другие, звёзды начинаются заново, ошибок нет
    ok(await page.evaluate(() => { const q = puzSanitize({ max: 58, stars: { 1: 3, 57: 2 }, cur: { L: 58, inv: { glaz: 1 }, moves: 2, undos: 0, hist: [] }, view: 'level', fin: 0 }); return !Object.keys(q.stars).length && !q.cur && q.view === 'list'; }), 'головоломки: прежнее сохранение не мешает');
    // Слияние: 25 ходов
    await page.click('[data-tab="merge"]'); await questPlay(page); await page.click('[data-a="mgEndGo"]'); await page.waitForTimeout(150);
    for (let k = 0; k < 25; k++) {
      const p = await page.evaluate(() => { const G = MG.g; const x = G.next[0].c === 'x'; const c = []; G.cells.forEach((it, i) => { if (!!it === x) c.push(i); }); return c[Math.floor(Math.random() * c.length)]; });
      await page.click(`[data-a="mgTap"][data-p="${p}"]`);
      await page.waitForFunction(() => !MG.busy, null, { timeout: 3000 });
    }
    const mg1 = await page.evaluate(() => JSON.stringify(MG.g));
    ok(await page.evaluate(() => MG.g.n === 25), 'слияние: 25 ходов');
    // перезагрузка: всё на месте
    await page.reload(); await page.waitForTimeout(400);
    ok(await page.evaluate(() => DISC.found.length) === 17, 'после перезагрузки открытия на месте');
    ok(await page.evaluate(() => JSON.stringify({ d: SHOP.day, g: SHOP.gold, i: SHOP.inv, t: SHOP.tech, k: SHOP.kn, b: SHOP.beds })) === shop2, 'после перезагрузки лавка на месте');
    ok(await page.evaluate(() => Object.keys(PUZ.stars).length === 3 && PUZ.stars[3] === 3), 'после перезагрузки звёзды на месте');
    ok(await page.evaluate(() => JSON.stringify(MG.g)) === mg1, 'после перезагрузки поле слияния на месте');
    ok(await page.evaluate(() => UI.tab) === 'merge', 'после перезагрузки открыт тот же режим');
    // сброс режима — через подтверждение
    // тихий фон: звучит после касания, выключатель свой и запоминается, «Звук» не трогает
    ok(await page.evaluate(() => Ambient.on && !Ambient.timer), 'фон: до касания молчит');
    await page.click('#abSet'); await page.waitForTimeout(300); ok(await page.evaluate(() => !!Ambient.timer), 'фон: начался с касания');
    await page.click('[data-a="toggleAmb"]');
    ok(await page.evaluate(() => !Ambient.on && !Ambient.timer && Sound.on && store.get('amb', true) === false), 'фон: выключен отдельно от звука');
    await page.click('[data-a="toggleAmb"]'); ok(await page.evaluate(() => Ambient.on && !!Ambient.timer), 'фон: снова включён'); await page.click('[data-a="closeSheet"]'); await page.waitForTimeout(200);
    await page.click('#abSet'); await page.waitForTimeout(300);
    await page.click('[data-a="askReset"][data-m="disc"]').catch(() => {}); await page.waitForTimeout(300);
    const can = await page.$('[data-a="doReset"]');
    ok(!!can, 'сброс спрашивает подтверждение');
    if (can) { await can.click(); await page.waitForTimeout(200); }
    ok(await page.evaluate(() => DISC.found.length) === 4 && await page.evaluate(() => SHOP.day) === shopDay, 'сброс «Открытий» не трогает лавку');
    // вся игра заново — и вернуть, как было
    const all = () => page.evaluate(() => JSON.stringify([DISC.found.length, Object.keys(PUZ.stars).length, SHOP.day, Object.keys(HOME.got).length, MG.best.score, Object.keys(TIPS_SEEN).length]));
    await page.evaluate(() => { store.del('bak'); PUZ.stars = { 1: 3 }; savePuz(); SHOP.day = 9; saveShop(); MG.best.score = 700; saveMerge(); TIPS_SEEN = { d1: 1 }; store.set('tips', TIPS_SEEN); closeSheet(); }); const a0 = await all();
    await page.waitForTimeout(250); await page.click('#abSet'); await page.waitForTimeout(300); await page.click('[data-a="askReset"][data-m="all"]'); await page.waitForTimeout(300); await layoutOk(page, 'начать всё заново', 393, 852); await page.screenshot({ path: path.join(WORK, 'reset-all.png') });
    await page.click('[data-a="closeSheet"].btn'); await page.waitForTimeout(250); ok(await all() === a0, 'отмена ничего не меняет');
    await page.click('#abSet'); await page.waitForTimeout(300); await page.click('[data-a="askReset"][data-m="all"]'); await page.waitForTimeout(300); await page.click('[data-a="doReset"]'); await page.waitForTimeout(250);
    ok(await all() === '[4,0,1,0,0,0]' && await page.evaluate(() => UI.tab === 'disc' && homeLit(HOME) === 0), 'вся игра начата заново ' + await all());
    await page.reload(); await page.waitForTimeout(300); ok(await all() === '[4,0,1,0,0,0]', 'и после перезагрузки');
    await page.click('#abSet'); await page.waitForTimeout(300); await page.click('[data-a="copyBack"]'); await page.waitForTimeout(300); await Promise.all([page.waitForNavigation(), page.click('[data-a="copyGo"]')]); await page.waitForTimeout(500);
    ok(await all() === a0, 'прежняя игра вернулась из запаса ' + await all());
    await page.evaluate(() => { TIPS_SEEN = new Proxy({}, { get: () => 1 }); render(); });
    // «Ещё не открыто»: все неоткрытые вещества, без рецептов
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.click('[data-tab="disc"]'); await page.waitForTimeout(100); await page.click('[data-a="discLeft"]'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('#sheet .sil').length === SUBS.length - DISC.found.length && !document.querySelector('#sheet button.it') && !/[+=]/.test(document.querySelector('#sheet').textContent)), 'открытия: список неоткрытого полный и без рецептов');
    // сохранение прежней лавки (до версии 15): начинается новая, остальное на месте
    await page.evaluate(() => { localStorage.setItem('alc:shop', JSON.stringify({ v: 2, seed: 5, day: 12, gold: 300, rep: 40, kn: 3, tech: { k1: 1 }, inv: { romashka: 3 }, phase: 'morning', orders: [], shelf: [{ v: [1, 2, 3], k: 'med+med' }] })); });
    await page.reload(); await page.waitForTimeout(300);
    ok(await page.evaluate(() => SHOP.day === 1 && SHOP.v === 3 && SHOP.news.length === 1), 'прежняя лавка — открывается новая, с пояснением');
    await homePlay(page);
    ok(errs.length === 0, 'игра без ошибок JS ' + errs.join('; '));
    await ctx.close();
  }

  // ---------- одноразовые подсказки ----------
  if (on('tips')) {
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
    await page.click('[data-id="fire"]'); await page.click('[data-id="earth"]'); await page.waitForSelector('#over .ov-name'); await page.click('#over'); await page.waitForTimeout(900);
    ok(await tip() === 'd2', 'после первого смешивания — следующая подсказка');
    // обычное вещество показывается и уходит само; касание закрывает раньше
    await page.click('[data-id="fire"]'); await page.click('[data-id="air"]'); await page.waitForSelector('#over .ov-name', { timeout: 3000 });
    await page.waitForTimeout(1500); ok(await page.isVisible('#over .ov-name'), 'новое вещество: показ держится');
    ok(await page.waitForFunction(() => !UI.over, null, { timeout: 5000 }).then(() => true, () => false), 'новое вещество: показ уходит сам');
    await page.reload(); await page.waitForTimeout(300);
    ok(await tip() === 'd2', 'после перезагрузки: прочитанная не возвращается, непрочитанная на месте');
    await page.click('[data-a="tipOk"]');
    await page.click('[data-tab="shop"]'); await page.waitForTimeout(150);
    ok(await tip() === 's5', 'лавка утром — подсказка про утро');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-morning.png') });
    await page.click('[data-a="tipOk"]'); await page.waitForTimeout(150); ok(await tip() === 's14', 'лавка — подсказка про щепотку');
    // щепотка: карточка ингредиента, две пробы, заметки
    await page.evaluate(() => { TIPS_SEEN.s14 = 1; render(); }); await page.click('[data-v="stock"]'); await page.waitForTimeout(150);
    await page.click('.itm[data-id="ovca"]'); await page.waitForTimeout(300);
    ok(!(await page.$('#sheet .knl')), 'сначала об ингредиенте ничего не известно');
    await page.click('#sheet [data-a="shopTasteGo"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => { const t = document.querySelector('#sheet').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '); return t.includes('греет') && t.includes('и что-то ещё') && !t.includes('усыпляет') && document.querySelector('.itm[data-id="ovca"] .kn').textContent === 'греет' && shopSanitize(store.get('shop')).know.ovca === 1; }), 'проба: главное видно в карточке и на плитке, сохранено');
    await page.click('#sheet [data-a="shopTasteGo"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => document.querySelector('#sheet').textContent.includes('усыпляет') && !document.querySelector('#sheet [data-a="shopTasteGo"]') && !SHOP.inv.ovca && !document.querySelector('.itm[data-id="ovca"]')), 'вторая проба: известно всё, запас потрачен');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250); await page.click('[data-a="shopNotes"]'); await page.waitForTimeout(300);
    ok((await page.$$('#sheet .nkr')).length === 3 && await page.isVisible('#sheet .nk[data-id="ovca"]') && await page.isVisible('#sheet .nk[data-id="perec"]'), 'заметки: по действиям, и что ещё можно попробовать');
    await layoutOk(page, 'заметки', 393, 852); await page.keyboard.press('Escape'); await page.waitForTimeout(250); await page.click('#abBack'); await page.waitForTimeout(150);
    await page.click('[data-a="shopOpenDay"]'); await page.waitForTimeout(150);
    ok(await tip() === 's10', 'лавка днём — подсказка, как понять посетителя');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-guest.png') }); await page.click('[data-a="tipOk"]'); await page.waitForTimeout(150);
    ok(await tip() === '', 'у посетителя — одна подсказка, не две подряд');
    for (const id of ['romashka', 'perec']) await page.click(`[data-a="shopPut"][data-id="${id}"]`);
    await page.click('[data-a="shopBrewGo"]'); await page.waitForTimeout(700);
    // подсказка про варку — в самой карточке: кнопок не закрывает
    const free = () => page.evaluate(() => { const b = document.querySelector('.result .btns').getBoundingClientRect(), t = document.querySelector('.result .tip').getBoundingClientRect(); return t.top >= b.bottom - 1; });
    ok(await page.isVisible('.result .why'), 'после варки написано, почему так вышло'); ok(await tip() === 's7' && await free(), 'мутная водица — подсказка, как складывать');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-shop.png') });
    await page.click('[data-a="tipOk"]'); await page.click('[data-a="shopPourGo"]'); await page.waitForTimeout(200);
    for (const id of ['romashka', 'valeriana']) await page.click(`[data-a="shopPut"][data-id="${id}"]`);
    await page.click('[data-a="shopBrewGo"]'); await page.waitForTimeout(700);
    ok(await tip() === 's11' && await free(), 'сварили — подсказка, что делать дальше');
    await page.click('[data-a="tipOk"]'); await page.click('[data-a="shopShelveGo"]').catch(() => {}); await page.waitForTimeout(200);
    // просьба остаётся на виду, пока листают запасы
    const mini = () => page.evaluate(() => { const m = document.querySelector('.askbar').getBoundingClientRect(), e = document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2); return !!(e && e.closest('.askbar')); });
    ok(!(await mini()), 'посетитель на экране — полоски с просьбой не видно');
    await page.evaluate(() => { for (const x of INGS.slice(0, 40)) SHOP.inv[x.id] = 3; render(); window.scrollTo(0, 700); }); await page.waitForTimeout(150);
    ok(await mini() && await page.evaluate(() => document.querySelector('.askbar').textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' ') === shopCur(SHOP).core), 'листают запасы — просьба на виду, над котлом');
    await page.screenshot({ path: path.join(WORK, 'mini.png') });
    ok(await page.evaluate(() => { const s = document.querySelector('.askbar span:last-child'), b = document.querySelector('.askbar').getBoundingClientRect(), q = s.getBoundingClientRect(), c = document.querySelector('.cbar').getBoundingClientRect(); return q.top >= b.top - 1 && q.bottom <= b.bottom + 1 && b.bottom <= c.top + 1; }), 'просьба над котлом видна целиком');
    // запасы: разделы и поиск
    const seen = () => page.evaluate(() => [...document.querySelectorAll('#app .itm')].filter((b) => b.offsetParent).map((b) => b.dataset.id));
    ok((await seen()).length >= 40, 'запасы: сначала видно всё');
    await page.click('.kinds [data-k="m"]');
    ok(await seen().then((l) => l.length > 2 && l.length < 12) && await page.evaluate(() => [...document.querySelectorAll('#app .itm')].filter((b) => b.offsetParent).every((b) => ING[keyId(b.dataset.id)].kind === 'm')), 'запасы: раздел «Минералы»');
    await page.click('.kinds [data-k=""]'); await page.click('#stkQ'); await page.keyboard.type('Мед'); await page.waitForTimeout(100);
    ok(await seen().then((l) => l.join() === 'med') && await page.evaluate(() => document.activeElement.id === 'stkQ'), 'запасы: поиск («мед» находит «Мёд»), ввод не прерывается');
    await page.click('#app .itm[data-id="med"]'); await page.waitForTimeout(450);
    ok(await page.evaluate(() => SHOP.pot.join() === 'med' && document.querySelector('#stkQ').value === 'Мед'), 'запасы: найденное ложится в котёл, поиск остаётся');
    await page.click('[data-a="stkClear"]'); ok((await seen()).length >= 40, 'запасы: поиск очищен');
    await page.evaluate(() => { shopTake(SHOP, 0); render(); });
    await page.click('.askbar'); await page.waitForTimeout(700);
    ok(await page.evaluate(() => window.scrollY === 0), 'касание полоски возвращает к посетителю');
    await page.click('[data-a="shopShelf"]'); await page.waitForTimeout(350);
    ok((await page.$$('#sheet [data-a="shopFromShelf"]')).length === 1, 'телефон: полка открывается окном');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    await page.click('#app [data-a="shopMarket"]'); await page.waitForTimeout(450);
    ok(await page.$('#sheet .tip[data-tip="k1"]') && (await page.$$('#sheet .mk2')).length >= 5 && !(await page.$('#sheet .ib')), 'рынок: подсказка, что видно только название');
    await page.screenshot({ path: path.join(WORK, 'tip-market.png') });
    await page.click('#sheet [data-a="tipOk"]'); await page.waitForTimeout(150);
    ok(!(await page.$('#sheet .tip')) && await page.$('#sheet .mk2'), 'рынок: «Понятно» убирает подсказку, окно остаётся');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.click('[data-tab="puz"]'); await page.waitForTimeout(150);
    ok(await tip() === 'p1', 'головоломки — подсказка про звёзды');
    await page.click('.lv[data-l="1"]'); await page.waitForTimeout(150);
    ok(await tip().then((t) => t.includes('p7')), 'уровень — подсказка про загадку');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-puz.png') });
    await page.click('[data-tab="merge"]'); await page.waitForTimeout(150);
    await page.click('[data-a="mqStart"]'); await page.waitForTimeout(300); await page.click('#over'); await page.waitForTimeout(300);
    ok(await tip() === 'q4', 'поход — подсказка про просьбы печи'); await layoutOk(page, 'подсказка в походе', 393, 852); await page.waitForTimeout(300); await page.screenshot({ path: path.join(WORK, 'tip-quest.png') });
    await page.evaluate(() => mgHub()); await page.click('[data-a="mgEndGo"]'); await page.waitForTimeout(150);
    ok(['m1', 'm3', 'm4'].includes(await tip()), 'слияние — подсказка как ставить');
    await page.waitForTimeout(450); await page.screenshot({ path: path.join(WORK, 'tip-merge.png') });
    await layoutOk(page, 'подсказка в слиянии', 393, 852);
    await page.click('#abSet'); await page.waitForTimeout(300);
    await page.click('[data-a="tipsAgain"]'); await page.waitForTimeout(300);
    await page.click('[data-tab="disc"]'); await page.waitForTimeout(150);
    ok(await tip() === 'd1', '«Показать заново» в настройках возвращает подсказки');
    // копия прогресса: сохранить файл, играть дальше, загрузить — и вернуть, как было
    const nums = () => page.evaluate(() => [DISC.found.length, SHOP.day, Object.keys(TIPS_SEEN).length]), n0 = await nums();
    await page.click('#abSet'); await page.waitForTimeout(300);
    await layoutOk(page, 'настройки', 393, 852);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="copySave"]')]);
    const file = path.join(WORK, 'copy.json'); await dl.saveAs(file);
    ok(/^alchemist-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && JSON.parse(fs.readFileSync(file, 'utf8')).d.disc.found.length === n0[0], 'копия: файл со всем прогрессом');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const r = seedRnd(3); while (DISC.found.length < 20) discMix(DISC, r.pick(DISC.found), r.pick(DISC.found)); SHOP.day = 7; saveDisc(); saveShop(); render(); });
    const n1 = await nums(), load = async (what) => { await page.click('#abSet'); await page.waitForTimeout(300); const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-a="copyLoad"]')]); await ch.setFiles(what); await page.waitForTimeout(400); };
    await load({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
    ok(!(await page.isVisible('[data-a="copyGo"]')) && (await page.textContent('#toast')).includes('не копия'), 'копия: чужой файл не принимается');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await load(file);
    const cmp = (await page.textContent('.copyt')).replace(/\u00a0/g, ' ');
    ok(cmp.includes('день ' + n0[1]) && cmp.includes('день 7') && JSON.stringify(await nums()) === JSON.stringify(n1), 'копия: сначала видно, что изменится, и ничего ещё не заменено');
    await layoutOk(page, 'загрузить копию', 393, 852); await page.screenshot({ path: path.join(WORK, 'copy.png') });
    await Promise.all([page.waitForNavigation(), page.click('[data-a="copyGo"]')]); await page.waitForTimeout(500);
    ok(JSON.stringify(await nums()) === JSON.stringify(n0) && !/copy=/.test(page.url()) && (await page.textContent('#toast')).includes('Копия загружена'), 'копия: прогресс стал таким, как в файле');
    await page.click('#abSet'); await page.waitForTimeout(300); await page.click('[data-a="copyBack"]'); await page.waitForTimeout(300);
    await Promise.all([page.waitForNavigation(), page.click('[data-a="copyGo"]')]); await page.waitForTimeout(500);
    ok(JSON.stringify(await nums()) === JSON.stringify(n1), 'копия: можно вернуть, как было до загрузки ' + JSON.stringify([n0, n1, await nums()]));
    ok(errs.length === 0, 'подсказки без ошибок JS ' + errs.join('; '));
    await ctx.close();
  }

  // ---------- удобство: варка, вести из дома, возврат на место, подсказки, первый посетитель, фон, подложки ----------
  if (on('handy')) {
    const open = async (w, h, o) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...o }); await ctx.addInitScript(noSplash); await ctx.addInitScript(appleWidth);
      const page = await ctx.newPage(); page.setDefaultTimeout(4000); page.on('pageerror', (e) => ok(false, 'ошибка JS: ' + e));
      if (o && o.inset) await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
      await page.goto(url); await page.waitForTimeout(250);
      await page.evaluate(() => { HOME.intro = 1; HOME.lit = { lab: 0, shop: 0, cab: 0, cel: 0 }; HM.say = []; window.quiet = (id) => { TIPS_SEEN = new Proxy({}, { get: (_, k) => (k === id ? 0 : 1) }); }; quiet(); render(); });
      return page;
    };
    const day = (page) => page.evaluate(() => { go('shop'); SHOP = shopNew(77); shopMorning(SHOP); SHOP.case = null; for (const x of ['romashka', 'valeriana', 'lavanda']) SHOP.inv[x] = 5; shopOpen(SHOP); SUI.view = 'hub'; window.scrollTo(0, 0); render(); });
    const put = async (page) => { for (const id of ['romashka', 'valeriana']) await page.click(`[data-a="shopPut"][data-id="${id}"]`); await page.waitForTimeout(330); };

    // варка: анимация не дольше секунды, касание пропускает, итог тот же, что у движка, до конца ничего не видно
    {
      const page = await open(393, 852, { hasTouch: true });
      await day(page); await put(page);
      const want = await page.evaluate(() => { const S = JSON.parse(JSON.stringify(SHOP)); return JSON.stringify(shopBrew(S)); });
      const r = await page.evaluate(async () => {
        const tones = [], was = Sound.play; Sound.play = (n) => { tones.push([n, Math.round(performance.now() - t0)]); };
        const t0 = performance.now(); $('[data-a="shopBrewGo"]').click();
        const o = { boil: !!$('#sCauld.boil'), stm: $$('.stm').length, early: !!$('.result'), saved: !!store.get('shop', {}).brew, busy: window.appBusy(), text: $('.brew').textContent };
        while (!$('.result') && performance.now() - t0 < 3000) await new Promise((f) => requestAnimationFrame(f));
        o.shown = Math.round(performance.now() - t0);
        o.end = Math.round(o.shown + Math.max(0, ...$('.result').getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations === 1).map((a) => a.effect.getComputedTiming().endTime)));
        await new Promise((f) => setTimeout(f, 60)); Sound.play = was; o.tones = tones; o.got = JSON.stringify(SHOP.brew); return o;
      });
      ok(r.boil && r.stm > 0 && !r.early, 'варка: сначала котёл бурлит, склянки ещё нет');
      ok(r.saved && r.busy, 'варка: итог сохранён сразу, обновление в это время ждёт');
      ok(r.shown >= 400 && r.end <= 1000, `варка: склянка через ${r.shown} мс, всё на месте через ${r.end} мс (не дольше 1000)`);
      ok(r.got === want, 'варка: итог тот же, что считает движок');
      ok(r.tones.length === 2 && r.tones[0][0] === 'bubble' && r.tones[1][1] >= r.shown - 40, 'варка: звук итога — не раньше склянки ' + JSON.stringify(r.tones));
      // пропуск касанием: сразу, и ничего другого не нажимается
      await day(page); await put(page); await page.tap('[data-a="shopBrewGo"]'); await page.waitForTimeout(90);
      ok(!(await page.$('.result')), 'варка идёт');
      await page.tap('[data-tab="puz"]');
      ok(await page.evaluate(() => !!$('.result') && UI.tab === 'shop' && $('.result').getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations === 1 && a.playState === 'running').length === 0), 'касание во время варки сразу показывает итог и больше ничего не нажимает');
      await page.waitForTimeout(700); ok(await page.evaluate(() => $$('.result').length === 1 && SUI.boil === null), 'после пропуска второй раз не показывается');
      // котёл бурлит одинаково, что бы ни варилось
      const look = async (ids) => { await day(page); await page.evaluate((ids) => { for (const k of ids) { SHOP.inv[k] = 3; shopPut(SHOP, k); } render(); $('[data-a="shopBrewGo"]').click(); }, ids); const h = await page.evaluate(() => { if (!$('#sCauld')) return 'котла уже нет ' + Math.random(); const c = $('#sCauld').cloneNode(true); c.querySelectorAll('.slot').forEach((x) => { x.innerHTML = ''; x.removeAttribute('aria-label'); }); return c.outerHTML; }); await page.waitForTimeout(650); return h; };
      ok(await look(['romashka', 'valeriana']) === await look(['romashka', 'perec']), 'варка: удачное и мутное до конца не отличить');
      // звук выключен — ни одного тона
      await day(page); await put(page);
      ok(await page.evaluate(async () => { Sound.on = false; let n = 0; const was = Sound.tone; Sound.tone = () => { n++; }; $('[data-a="shopBrewGo"]').click(); await new Promise((f) => setTimeout(f, 700)); Sound.tone = was; Sound.on = true; return n; }) === 0, 'варка: звук выключен — тишина');
      await page.context().close();
      const calm = await open(393, 852, { reducedMotion: 'reduce' });
      await day(calm); await put(calm);
      ok(await calm.evaluate(() => { $('[data-a="shopBrewGo"]').click(); return !!$('.result') && !$('.stm') && !$('#fx').childElementCount; }), 'уменьшение движения: итог сразу, без пара и искр');
      ok(await calm.evaluate(() => { go('puz'); puzStart(1, true); render(); $('.rule:not([disabled])').click(); return !$('#fx').childElementCount && $$('#pInv .med').every((m) => m.style.opacity === ''); }), 'уменьшение движения: вещества не летают');
      await calm.context().close();
    }

    // «Открытия»: показ нового вещества → на полку с именем → подсказка; до показа имени нигде нет
    for (const calm of [false, true]) {
      const page = await open(393, 852, calm ? { reducedMotion: 'reduce' } : {}), what = calm ? ', уменьшение движения' : '';
      const r = await page.evaluate(async () => {
        DISC = discSanitize(null); DUI.sel = []; DUI.res = null; TIPS_SEEN = { d1: 1 }; go('disc'); render();
        const name = SUB[RECIPES.find((x) => [x.a, x.b].sort().join() === 'earth,fire').out].name, T = () => ($('#app').textContent + ' ' + $('#toast').textContent).includes(name), tip = () => !!$('#app .tip');
        const wait = async (f, ms) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < ms) await new Promise((k) => requestAnimationFrame(k)); return f(); };
        const o = { name, early: 0, tip0: 0, sheet: 0 };
        $('#dGrid [data-id="fire"]').click(); $('#dGrid [data-id="earth"]').click();
        await wait(() => { if (!UI.over) { if (T()) o.early++; if (tip()) o.tip0++; if (DUI.busy) { $('[data-a="discBook"]').click(); if (UI.sheet) { o.sheet++; closeSheet(); } } } return UI.over; }, 3000);
        o.shown = $('#over').textContent.includes(name); o.under = T() || tip();
        closeOver(); o.shelf = !!$('#dGrid .it[data-id="' + DUI.lastNew + '"]') && T(); o.tip1 = tip(); o.count = $('.prog b').textContent;
        o.tip2 = await wait(tip, 2000); o.vis = $$('#dGrid .med, #dGrid .nm').every((m) => m.style.opacity === ''); return o;
      });
      ok(r.shown && !r.early && !r.under, `новое вещество: до показа «${r.name}» нигде не видно${what} (раньше времени — кадров ${r.early})`);
      ok(!r.tip0 && r.shelf && r.count === '5' && r.tip2 && r.vis && (calm || !r.tip1), `новое вещество: после показа — на полке с именем, потом подсказка${what} ${JSON.stringify(r)}`);
      ok(!r.sheet, `новое вещество: перед показом касания ничего не открывают${what}`);
      await page.context().close();
    }

    // весть о свече не закрывает «назад» и название открытой страницы; возврат — на прежнее место
    {
      const page = await open(393, 852, { hasTouch: true });
      const cover = () => page.evaluate(() => { const t = $('#toast'), a = t.getBoundingClientRect(); return !t.hidden && [$('#abBack'), $('#abTitle')].some((e) => { const b = e.getBoundingClientRect(); return b.width && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }); });
      const news = async () => { await page.evaluate(() => { $('#toast').hidden = true; toast('В доме зажглась свеча →', 3600, true); }); };
      for (const [tab, sel, what] of [['shop', '[data-a="shopView"][data-v="stock"]', 'страница лавки'], ['puz', '.lv[data-l="1"]', 'уровень'], ['merge', '[data-a="mgEndGo"]', 'слияние']]) {
        await page.evaluate((t) => { go(t); if (t === 'shop') { SHOP = shopNew(); shopMorning(SHOP); SHOP.case = null; render(); } }, tab); await news(); await page.tap(sel); await page.waitForTimeout(120);
        ok(await page.isVisible('#abBack') && !(await cover()), `весть о свече не закрывает «назад» и название: ${what}`);
        await page.tap('#abBack'); await page.waitForTimeout(80);
      }
      await page.evaluate(() => { for (let i = 1; i <= 50; i++) PUZ.stars[i] = 2; for (const s of SUBS.slice(0, 120)) if (!DISC.found.includes(s.id)) DISC.found.push(s.id); go('puz'); $('.lv[data-l="45"]').scrollIntoView({ block: 'center' }); });
      const at = () => page.evaluate(() => Math.round(window.scrollY)), y = await at();
      await page.tap('.lv[data-l="45"]'); await page.waitForTimeout(100); ok(await at() === 0, 'уровень открывается сверху');
      await page.tap('#abBack'); await page.waitForTimeout(100); ok(y > 900 && Math.abs(await at() - y) < 3, `список уровней: после «назад» — на том же месте (${y} → ${await at()})`);
      await page.tap('[data-tab="disc"]'); await page.evaluate(() => window.scrollTo(0, 900)); await page.tap('[data-tab="merge"]'); await page.tap('[data-tab="disc"]'); await page.waitForTimeout(80);
      ok(await at() === 900, `«Открытия»: после другой вкладки — на том же месте (900 → ${await at()})`);
      await page.evaluate(() => { go('shop'); render(); }); await page.setViewportSize({ width: 393, height: 600 }); await page.evaluate(() => window.scrollTo(0, 60)); const s0 = await at(); await page.evaluate(() => $('[data-a="shopView"][data-v="sci"]').click()); await page.waitForTimeout(80); ok(await at() === 0, 'страница лавки открывается сверху');
      await page.tap('#abBack'); await page.waitForTimeout(80); ok(s0 > 0 && await at() === s0, `лавка: после «назад» — на том же месте (${s0} → ${await at()})`);
      // место переживает и обновление в фоне
      ok(await page.evaluate(() => { const s = window.appScreen.save(); return s.pos && Object.values(s.pos).includes(900); }), 'места на страницах сохраняются для обновления в фоне');
      await page.context().close();
    }

    // подсказки: невысокие и не закрывают того, о чём говорят. iPhone 15 — и просто экран, и с вырезом сверху и полоской снизу (игра со значка)
    for (const [w, h, inset, max] of [[393, 852, false, 112], [393, 852, true, 112], [834, 1194, false, 90]]) {
      const page = await open(w, h, { inset }), hs = [];
      const T = [['d1', 'disc', '.cab .it'], ['p1', 'puz', '.lvls'], ['p7', 1, '.rule'], ['p2', 2, '.rule'], ['p3', 17, '#pInv'], ['p5', 39, '#pInv'], ['p9', 68, '.ask + .ask'], ['p10', 72, '.rule'], ['p6', 48, '.under'], ['p4', 21, '.btls'], ['p8', 21, '.notes'], ['s5', 'morning', '.tile'], ['s10', 'day', '.itm'], ['l1', 'lab', '.itm'], ['m1', 'end', '#mgBoard'], ['q1', 'run', '#mgBoard'], ['q4', 'run', '.mqs']];
      for (const [id, where, sel] of T) {
        const r = await page.evaluate(([id, where, sel]) => {
          if (UI.over) closeOverSilently(); quiet(); go('disc'); quiet(id); window.scrollTo(0, 0);
          if (typeof where === 'number') { let L = where; if (id === 'p6') while (puzLevel(L).kind === 'bot' || !puzBlots(puzLevel(L)).length) L++; if (id === 'p4' || id === 'p8') while (puzLevel(L).kind !== 'bot') L++; puzStart(L, true); go('puz'); }
          else if (where === 'puz') { PUZ.view = 'list'; go('puz'); }
          else if (where === 'morning' || where === 'day' || where === 'lab') { SHOP = shopNew(77); shopMorning(SHOP); SHOP.case = null; if (where === 'day') shopOpen(SHOP); SUI.view = where === 'lab' ? 'lab' : 'hub'; go('shop'); }
          else if (where === 'end') { MG.g = mgNew(3); MG.g.next = [{ c: 0, t: 1 }].concat(MG.g.next.slice(1)); MG.view = 'end'; go('merge'); }
          else if (where === 'run') { MQ.g = mqNew(1, 3); MG.view = 'run'; go('merge'); }
          else render();
          const t = $('#app .tip:not(.inl)'), e = $('#app ' + sel), top = $('.appbar').getBoundingClientRect().bottom;
          if (!t || t.dataset.tip !== id || !e) return { id, miss: 1 };
          const a = t.getBoundingClientRect(), b = e.getBoundingClientRect(), q = $('.cust .q');
          return { id, h: Math.round(a.height), hid: Math.round(Math.max(b.bottom - a.top, top - b.top)), q: id === 's10' ? Math.round(top - q.getBoundingClientRect().top) : 0 };
        }, [id, where, sel]);
        if (r.miss) { ok(false, `подсказка ${id} не появилась (${w}×${h})`); continue; }
        hs.push(r.h);
        ok(r.h <= max, `подсказка ${id}, ${w}×${h}${inset ? ' с вырезом' : ''}: высота ${r.h} (не больше ${max})`);
        ok(r.hid <= 0 && r.q <= 0, `подсказка ${id}, ${w}×${h}${inset ? ' с вырезом' : ''}: то, о чём она, видно целиком (закрыто ${r.hid})`);
      }
      if (process.argv.includes('-v')) console.log('  высоты подсказок', w, hs.join(' '));
      // первый посетитель: первый ряд запасов виден сразу — и с подсказкой, и без неё
      if (w === 393) for (const tip of ['s10', '']) {
        const n = await page.evaluate((tip) => { quiet(tip); let min = 99; for (let i = 1; i <= 12; i++) { SHOP = shopNew(i * 31); shopMorning(SHOP); SHOP.case = null; shopOpen(SHOP); SUI.view = 'hub'; UI.tab = 'disc'; try { delete TIP_WAS.s10; } catch (e) { /* версия без прокрутки */ } try { POS = {}; } catch (e) { /* версия без возврата */ } go('shop'); const l = $$('#app .itm'), y0 = l[0].getBoundingClientRect().top, t = $('#app .tip:not(.inl)'), y = (t || $('.tabbar')).getBoundingClientRect().top; const row = l.filter((x) => Math.abs(x.getBoundingClientRect().top - y0) < 4); min = Math.min(min, row.filter((x) => x.getBoundingClientRect().bottom <= y).length);  window.scrollTo(0, 0); } return min; }, tip).catch((e) => String(e).slice(0, 90));
        ok(n >= 3, `первый посетитель, ${w}×${h}${inset ? ' с вырезом' : ''}${tip ? ', с подсказкой' : ''}: первый ряд запасов виден сразу (${n})`);
      }
      await page.context().close();
    }

    // фон «Слияния»: жар из печи ложится на пол, а не обрывается чертой; надписи поверх рисунков — на подложке
    {
      const page = await open(1440, 900);
      for (const [w, h] of [[393, 852], [834, 1194], [1440, 900], [2560, 1300]]) {
        const d = await page.evaluate(async ([w, h]) => { const im = new Image(); im.src = svgUri(bgSvg('merge', w, h).svg).replace(/^url\(["']?|["']?\)$/g, ''); await im.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h); const lum = (y) => { const p = g.getImageData(Math.round(w / 2) - 20, y, 40, 5).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; return s / (p.length / 4); }; const F = h - 118; return [lum(F - 8), lum(F + 26)].map(Math.round); }, [w, h]);
        ok(d[1] >= d[0] * 0.5, `фон «Слияния» ${w}×${h}: перед печью светло (в печи ${d[0]}, на полу ${d[1]})`);
      }
      const con = await page.evaluate(() => {
        const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number), L = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
        // худший случай — под надписью пламя свечи
        const worst = (el, bg) => { const b = rgb(getComputedStyle(bg).backgroundColor), a = b.length > 3 ? b[3] : b.length ? 1 : 0, u = [255, 210, 122].map((v, i) => v * (1 - a) + (b[i] || 0) * a), x = L(rgb(getComputedStyle(el).color)), y = L(u); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(1); };
        const o = {}; go('disc'); o['Открыто N'] = worst($('.prog .muted'), $('.prog')); MG.g = mgNew(3); MG.view = 'end'; go('merge'); o['Ход N'] = worst($('.mg-info'), $('.mg-info'));
        SHOP = shopNew(77); shopMorning(SHOP); SHOP.case = null; shopOpen(SHOP); const c = shopCur(SHOP); c.due = 1; c.core = 'Не сплю третью ночь.'; c.txt = 'Не помогло.'; go('shop'); o['пересказ просьбы'] = worst($('.asked'), $('.asked')); return o;
      });
      for (const k in con) ok(con[k] >= 4.5, `«${k}» читается и над пламенем свечи: контраст ${con[k]} (не меньше 4,5)`);
      await page.context().close();
    }
  }

  // ---------- все уровни варки: запасы и последнее правило видны вместе, на каждом шаге решения ----------
  if (on('levels')) await Promise.all([[393, 852, 0], [393, 852, 1], [320, 568, 0]].map(async ([w, h, inset]) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await ctx.addInitScript(noSplash); await ctx.addInitScript(appleWidth);
    const page = await ctx.newPage(); page.on('pageerror', (e) => ok(false, 'ошибка JS: ' + e));
    if (inset) await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
    await page.goto(url); await page.waitForTimeout(300);
    const r = await page.evaluate((src) => {
      const next = eval(src), stuck = []; TIPS_SEEN = new Proxy({}, { get: () => 1 }); PUZ.view = 'list'; go('puz');
      const bad = [], wide = []; let n = 0, steps = 0, tall = 0;
      for (let L = 1; L <= PUZ_LAST; L++) {
        const lvl = puzLevel(L); if (lvl.kind === 'bot') continue; n++; puzStart(L, true); const C = PUZ.cur;
        for (let k = 0; k < 30; k++) {
          render(); steps++; window.scrollTo(0, 1e6);
          const inv = $$('#app .inv').map((x) => x.getBoundingClientRect()), last = $$('#app .rule').pop().getBoundingClientRect(), top = $('.appbar').getBoundingClientRect().bottom, bot = $('.tabbar').getBoundingClientRect().top;
          tall = Math.max(tall, inv[inv.length - 1].bottom - inv[0].top);
          if (inv[0].top < top - 1 || inv[inv.length - 1].bottom > last.top + 1 || last.bottom > bot + 1) { if (!bad.includes(L)) bad.push(L); }
          if (document.documentElement.scrollWidth > innerWidth || $$('#app .iv').some((x) => x.scrollWidth > x.clientWidth + 3)) { if (!wide.includes(L)) wide.push(L); }
          if (puzWon(lvl, C.s)) break;
          const sel = next(); if (typeof sel !== 'string') { stuck.push(L); break; }
          if (/puzPour/.test(sel)) { C.s = puzDump(C.s, sel.match(/data-id="([^"]+)/)[1]); continue; }
          const q = lvl.rules[+sel.match(/data-i="(\d+)/)[1]], out = puzOut(q, C.perm), t = puzApply(lvl, C.s, q, out); delete t.lost; if (q.blot) C.know[q.k] = out; C.s = t; C.moves++;
        }
      }
      return { n, steps, bad, wide, stuck, tall: Math.round(tall) };
    }, '(' + puzNext + ')');
    const what = `${w}×${h}${inset ? ' с вырезом' : ''}`;
    if (process.argv.includes('-v')) console.log(`  ${what}: уровней ${r.n}, положений ${r.steps}, полоса запасов до ${r.tall} px`);
    ok(r.n === 69 && !r.stuck.length && r.steps > 400, `${what}: проверены все уровни варки (${r.n}, положений ${r.steps})`);
    ok(!r.bad.length, `${what}: запасы и последнее правило видны вместе (не так: ${r.bad.length}${r.bad.length ? ' — ' + r.bad.join(', ') : ''})`);
    ok(!r.wide.length, `${what}: названия помещаются, вбок не едет ${r.wide.join(', ')}`);
    await ctx.close();
  }));

  // ---------- обновление в фоне ----------
  if (on('upd')) {
    const V = (n) => '2026-01-0' + n + '·' + String(n).repeat(8);
    ok((SW.match(/^const BUILD = '([^']*)'/m) || [])[1] === SRC.match(/name="app-build" content="([^"]*)"/)[1], 'метка в index.html и sw.js одна и та же');
    const inSw = SW.match(/^const FILES = \[(.*?)\];$/ms)[1].match(/'[^']+'/g).map((x) => x.slice(1, -1));
    const need = [...new Set([...SRC.matchAll(/<link [^>]*href="([^"]+)"/g)].map((m) => m[1]).concat(JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8')).icons.map((x) => x.src.replace(/^\.\//, ''))))];
    ok(need.every((f) => inSw.includes(f)), 'все файлы сайта есть в списке FILES в sw.js');
    const vis = (page, s) => page.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { get: () => s, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, s);
    const build = (page) => page.evaluate(() => window.__upd.build);
    const got = (page, v) => page.waitForFunction((v) => window.__upd && window.__upd.found === v, v, { timeout: 9000 }).then(() => true, () => false);
    const now = (page, v) => page.waitForFunction((v) => window.__upd && window.__upd.build === v && SPLASH.done, v, { timeout: 9000 }).then(() => true, () => false);
    const saves = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage[k]])));
    const calm = (page) => page.waitForFunction(() => !window.appBusy(), null, { timeout: 6000 }).then(() => true, () => false);
    put(V(1));
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url + '?splash=0');
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 9000 });
    ok(await page.evaluate(() => window.__upd.on && !window.__upd.found && window.appUpdated === false), 'обычный запуск, та же сборка — ничего не происходит');
    await vis(page, 'hidden'); await vis(page, 'visible'); await page.waitForTimeout(300);
    ok(await build(page) === V(1), 'свернули без новой версии — ничего не изменилось');

    // играем: партия, начатый уровень, утро лавки
    await page.evaluate(() => { TIPS_SEEN = Object.fromEntries('d1 d2 d3 d5 d6 d7 s5 s6 s9 s10 s14 k1 l1 n1 w1 g1 t1 b1 u1 p1 p2 p3 p4 p5 p6 p7 p8 p9 p10 p11 m1 m2 m3 m4 q1 q2 q3 q4'.split(' ').map((k) => [k, 1])); store.set('tips', TIPS_SEEN); shopSave(); savePuz(); saveDisc(); saveHome(); });
    await page.click('[data-tab="merge"]'); await page.click('[data-a="mgEndGo"]'); await page.waitForTimeout(150);
    const p = await page.evaluate(() => MG.g.cells.findIndex((x) => !x));
    await page.click(`[data-a="mgTap"][data-p="${p}"]`);
    put(V(2));
    await page.evaluate(() => { window.__same = 1; window.__upd.check(); });
    ok(await got(page, V(2)), 'новая версия скачалась, пока играют');
    await page.waitForTimeout(800);
    ok(await page.evaluate(() => window.__same === 1) && await build(page) === V(1), 'на глазах не перезагрузилось');
    ok(await page.evaluate(() => !document.querySelector('#updbar') && document.querySelector('#toast').hidden && !/обновить|новая версия/i.test(document.body.innerText)), 'плашки и надписей об обновлении нет');
    // открыто окно — ждём
    await page.click('#abSet'); await page.waitForTimeout(250);
    await vis(page, 'hidden'); await vis(page, 'visible'); await page.waitForTimeout(400);
    ok(await page.evaluate(() => window.__same === 1), 'открыто окно — обновление ждёт');
    await page.click('[data-a="closeSheet"]'); await calm(page);
    await page.evaluate(() => saveDisc()); const was = await saves(page);
    await vis(page, 'hidden');
    ok(await now(page, V(2)), 'свернули — новая версия включилась');
    ok(await page.evaluate(() => window.appUpdated && !document.querySelector('#splash') && !/app-v/.test(location.href)), 'после обновления без заставки, адрес чистый');
    ok(await page.evaluate(() => UI.tab === 'merge' && MG.view === 'end') && await saves(page) === was, 'та же партия на экране, сохранения не изменились');

    // каждый экран возвращается таким же: свернули — обновилось — та же картинка
    const look = () => page.evaluate(() => [document.querySelector('#abTitle').textContent, document.querySelector('#app').innerHTML.replace(/ (in|ov-pop|humm|shake)(?=["\s])/g, ''), Math.round(scrollY)]);
    const SCREENS = [
      ['«Открытия»: выбранное вещество, раздел, прокрутка', () => { go('disc'); DUI.cat = 'el'; DUI.sel = ['fire']; render(); scrollTo(0, 60); }],
      ['«Открытия»: ответ после неудачной пары', () => { go('disc'); DUI.cat = 'all'; DUI.sel = []; for (const s of SUBS.slice(0, 14)) if (!DISC.found.includes(s.id)) DISC.found.push(s.id); saveDisc(); const F = DISC.found; let q; for (const a of F) for (const b of F) if (!q && MAKES && !Object.values(MAKES).flat().some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))) q = [a, b]; const r = discMix(DISC, q[0], q[1]); saveDisc(); discShow(r, q[0], q[1]); }],
      ['«Лавка»: котёл с ингредиентом', () => { go('shop'); shopGo('lab'); const k = Object.keys(SHOP.inv).find((x) => SHOP.inv[x] > 0); if (k) SHOP.pot = [k]; saveShop(); render(); }],
      ['«Лавка»: наука, прокрутка', () => { shopGo('sci'); scrollTo(0, 500); }],
      ['«Головоломки»: начатый уровень', () => { go('puz'); puzStart(1); render(); }],
      ['«Слияние»: поход, взят инструмент', () => { go('merge'); MQ.g = mqNew(1); MQ.g.ups.push('tongs'); mgGo('run'); MQ.ask = 1; render(); }],
      ['«Дом мастера»: комната', () => { HOME.intro = 1; saveHome(); go('home'); HM.room = 'cab'; render(); scrollTo(0, 80); }],
    ];
    let n = 2;
    for (const [name, set] of SCREENS) {
      await page.evaluate(set); await page.waitForTimeout(100);
      if (!ok(await calm(page), name + ': не занято')) { await page.evaluate(() => { if (UI.over) closeOverSilently(); DUI.sel = []; }); }
      put(V(++n)); await page.evaluate(() => { window.__upd.check(); });
      ok(await got(page, V(n)), name + ': новая версия скачалась');
      await page.evaluate(() => { document.querySelector('#toast').hidden = true; });
      await page.evaluate(() => saveDisc()); const a = await look(), s0 = await saves(page);
      // не успела, пока свёрнута, — включится при возвращении
      await vis(page, n % 2 ? 'hidden' : 'visible');
      ok(await now(page, V(n)), name + ': обновилось');
      await page.waitForTimeout(150);
      const b = await look();
      ok(a[0] === b[0] && a[1] === b[1], name + ': экран тот же' + (a[0] !== b[0] ? ` (${a[0]} → ${b[0]})` : a[1] !== b[1] ? (() => { let i = 0; while (a[1][i] === b[1][i]) i++; return ' — ' + a[1].slice(i - 60, i + 60) + ' → ' + b[1].slice(i - 60, i + 60); })() : ''));
      ok(Math.abs(a[2] - b[2]) < 3, `${name}: прокрутка та же (${a[2]} → ${b[2]})`);
      ok(await saves(page) === s0, name + ': сохранения не изменились');
    }
    // ход ещё доигрывается; решённый уровень, итог которого не показан; незнакомый экран
    ok(await page.evaluate(() => { MG.busy = true; const x = window.appBusy(); MG.busy = false; return x && !window.appBusy(); }), 'ход доигрывается — обновление ждёт');
    ok(await page.evaluate(() => { const L = 1, l = puzLevel(L), old = PUZ.cur; puzStart(L, true); PUZ.cur.s.inv[l.target] = l.goalN; const x = puzWon(l, PUZ.cur.s) ? window.appBusy() : 'не решён'; PUZ.cur = old; return x; }) === true, 'уровень решён, итог не показан — обновление ждёт');
    ok(await page.evaluate(() => { window.appScreen.restore({ tab: 'x', disc: { sel: ['нет'], cat: 'нет', res: { res: 'new', out: 'нет' } }, shop: { view: 'нет' }, quest: { arm: 'нет' }, home: { room: 'нет', from: 'нет' }, y: 1 }); const r = !!document.querySelector('#app').innerHTML; go('disc'); go('shop'); go('home'); return r; }), 'незнакомый экран не ломает игру');
    await page.goto(url); await page.waitForTimeout(200);
    ok(await page.evaluate(() => window.appUpdated === false && !!document.querySelector('#splash')), 'обычный запуск после обновления — снова с заставкой');
    // свернули на заставке — ждём
    put(V(n + 1)); await page.evaluate(() => { window.__same = 1; window.__upd.check(); }); await got(page, V(n + 1));
    await vis(page, 'hidden'); await vis(page, 'visible'); await page.waitForTimeout(400);
    ok(await page.evaluate(() => window.__same === 1), 'идёт заставка — обновление ждёт');
    // закрыли и открыли заново: новая версия сразу, с заставкой
    await page.close(); const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errs.push(e.message));
    await p2.goto(url);
    ok(await build(p2) === V(n + 1) && await p2.evaluate(() => window.appUpdated === false && !!document.querySelector('#splash')), 'открыли заново — новая версия');
    // выкладка не закончена: sw.js новый, страница прежняя
    await p2.goto(url + '?splash=0'); putSw(V(9) + 'x'); await p2.evaluate(() => window.__upd.check()); await p2.waitForTimeout(1200);
    ok(await p2.evaluate(() => !window.__upd.found), 'страница и sw.js разных версий — такая копия не принята');
    ok(errs.length === 0, 'ошибок нет: ' + errs.join(' | '));
    await ctx.close();
    put(SRC.match(/name="app-build" content="([^"]*)"/)[1]);
  }

  // ---------- заставка ----------
  if (on('splash')) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    const seen = [];
    for (let k = 0; k < 6; k++) { await page.goto(url); await page.waitForTimeout(150); seen.push(await page.evaluate(() => document.getElementById('spScene').dataset.scene)); }
    ok(seen.every((x, i) => !i || x !== seen[i - 1]), `при новом запуске — другая сцена (${seen.join(', ')})`);
    ok(errs.length === 0, 'заставка без ошибок JS ' + errs.join('; '));
    await ctx.close();
  }
  // все шесть сцен: последний кадр целиком на экране, надписи не задевают котёл, рецепт помещается на свитке (ширина букв — как на iPhone)
  const splashOk = async (page, w, h, name) => {
    const r = await page.evaluate(() => {
      const q = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width }; };
      const fs = (s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize);
      return { lbl: q('#spLbl'), rec: q('.sp-rec'), t: q('.sp-title'), sub: q('.sp-sub'), bar: q('.sp-bar'), tap: q('.sp-tap'), res: q('#spR .med'), caul: q('#spCaul .sp-ab'), subFs: fs('.sp-sub'), lblFs: fs('#spLbl'), nmFs: fs('.sp-nm span'), room: q('.sp-room') };
    });
    const inside = (b) => b.l >= -1 && b.r <= w + 1 && b.t >= -1 && b.b <= h + 1;
    for (const k of ['rec', 't', 'sub', 'bar', 'tap', 'res', 'caul']) ok(inside(r[k]), `${name}: на экране целиком — ${k}`);
    ok(r.lbl.l >= r.rec.l + 18 && r.lbl.r <= r.rec.r - 18, `${name}: рецепт помещается на свитке (${Math.round(r.lbl.w)} из ${Math.round(r.rec.w)} px)`);
    ok(r.rec.t >= r.caul.b - 1 || r.rec.l >= r.caul.r, `${name}: свиток не закрывает котёл`);
    ok(r.sub.t >= r.t.b - 3 && r.bar.t >= r.sub.b && r.t.t >= r.rec.b && r.tap.t >= r.bar.b + 4, `${name}: надписи не наезжают друг на друга`);
    ok(r.subFs >= 13 && r.lblFs >= 15 && r.nmFs >= 13, `${name}: надписи не мельче 13 px, рецепт — 15 (${r.lblFs})`);
    ok(r.caul.w >= Math.min(w, h) * 0.3 && r.res.w >= 74, `${name}: сцена крупная (котёл ${Math.round(r.caul.w)} px)`);
    ok(r.room.w >= w - 1 && r.room.b >= h - 1, `${name}: комната — на весь экран`);
  };
  for (const [w, h] of !on('splash') ? [] : QUICK ? [[393, 852], [1194, 834]] : [[393, 852], [834, 1194], [1194, 834], [744, 1133], [360, 640], [852, 393], [667, 375], [1440, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await ctx.addInitScript(appleWidth);
    const page = await ctx.newPage();
    for (let k = 1; k <= 6; k++) {
      await page.goto(url + '?scene=' + k); await page.waitForTimeout(100);
      await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await page.waitForTimeout(60); // широкий шрифт проверки подключается позже раскладки
      await splashOk(page, w, h, `заставка ${w}×${h} сцена ${k}`);
      if (k === 6) await page.screenshot({ path: path.join(WORK, `splash-${w}x${h}.png`) });
    }
    if (w === 834) { await page.setViewportSize({ width: h, height: w }); await page.waitForTimeout(200); await splashOk(page, h, w, 'заставка после поворота iPad'); }
    await ctx.close();
  }
  // ход сцены: время останавливается на нужной секунде; двигаются только transform и opacity
  if (on('splash')) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    const page = await ctx.newPage();
    for (let k = 1; k <= (QUICK ? 1 : 6); k++) {
      await page.goto(url + '?scene=' + k); await page.waitForTimeout(100);
      const props = await page.evaluate(() => { const s = new Set(); for (const a of document.getElementById('splash').getAnimations({ subtree: true })) if (!(a instanceof CSSTransition)) for (const f of a.effect.getKeyframes()) for (const p of Object.keys(f)) s.add(p); for (const p of ['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity']) s.delete(p); return [...s]; });
      ok(props.length === 0, `сцена ${k}: анимируются только transform и opacity ${props.join(', ')}`);
      // когда что видно, по шагам 0,02 с: [появилось, пропало]
      const T = await page.evaluate(() => {
        SPLASH.t0 = Date.now() + 6e4; SPLASH.done = true; // заставка сама не закроется
        const one = (q) => document.querySelector(q), all = (q) => [...document.querySelectorAll(q)];
        const A = one('#splash').getAnimations({ subtree: true });
        for (const x of A) x.pause();
        const op = (el) => { let o = 1; for (; el && el.id !== 'splash'; el = el.parentElement) o *= +getComputedStyle(el).opacity; return o; };
        const box = (el) => el.getBoundingClientRect(), clip = box(one('.sp-clip')).bottom; // ниже — под поверхностью варева
        const M = all('.sp-show .med'), N = all('.sp-nm'), W = all('#spLbl span'), L = all('.sp-liq'), S = all('#spTitle span'), R = one('#spR .med'), pp = one('.sp-rec .pp'), bar = one('.sp-bar'), fill = one('.sp-bar>i');
        const r = { bar: [] }, mark = (k, on, t) => { const x = r[k] = r[k] || []; if (on !== (x.length % 2 === 1)) x.push(+t.toFixed(2)); };
        for (let t = 0; t <= 10.001; t += 0.02) {
          for (const x of A) x.currentTime = t * 1000;
          if (Math.abs(t * 2 - Math.round(t * 2)) < 0.01) r.bar.push(+((box(fill).right - box(bar).left) / box(bar).width).toFixed(2));
          if (t > 7) continue;
          for (const i of [0, 1]) { const b = box(M[i]); mark('med' + i, op(M[i]) > 0.5 && b.top < clip, t); mark('hit' + i, (b.top + b.bottom) / 2 > clip, t); mark('name' + i, op(N[i]) > 0.5, t); }
          for (const i of [0, 1, 2]) { mark('word' + i, op(W[i]) > 0.5, t); mark('liq' + i, op(L[i]) > 0.5, t); }
          mark('res', box(R).top < clip - 4, t); mark('flash', op(one('.sp-flash')) > 0.5, t); mark('scroll', op(pp) > 0.5 && box(pp).width > 200, t);
          mark('title0', op(S[0]) > 0.5, t); mark('title1', op(S[S.length - 1]) > 0.5, t); mark('sub', op(one('.sp-sub')) > 0.5, t);
        }
        return r;
      });
      const near = (x, y, d, what) => ok(Math.abs(x - y) <= d, `сцена ${k}: ${what} — вместе (${x} и ${y} с)`);
      for (const i of [0, 1]) {
        near(T['name' + i][0], T['med' + i][0], 0.06, `вещество ${i + 1} и его подпись`);
        ok(T['name' + i][1] - T['name' + i][0] >= 1.2 && T['name' + i][1] < T['hit' + i][0], `сцена ${k}: подпись ${i + 1} успеваешь прочитать, у варева её уже нет (${T['name' + i].join('–')} с)`);
        near(T['word' + i][0], T['hit' + i][0], 0.15, `вещество ${i + 1} в вареве и слово на свитке`);
        near(T['liq' + i][0], T['hit' + i][0], 0.15, `вещество ${i + 1} в вареве и новый цвет`);
      }
      near(T.word2[0], T.res[0], 0.15, 'результат и его имя на свитке'); near(T.flash[0], T.res[0], 0.15, 'вспышка и результат');
      const order = [T.scroll[0], T.word0[0], T.word1[0], T.word2[0], T.title0[0], T.title1[0], T.sub[0]];
      ok(order.every((x, i) => !i || x > order[i - 1]) && T.sub[0] <= 5.5, `сцена ${k}: надписи идут по порядку, к «Коснитесь» всё на месте (${order.join(', ')} с)`);
      ok(T.bar.every((x, i) => Math.abs(x - Math.min(1, i / 2 / 9.8)) < 0.05), `сцена ${k}: полоса заполняется по ходу сцены (${T.bar.filter((x, i) => i % 4 === 0).join(', ')})`);
      if (k === 1) for (const t of [0.6, 1.8, 3, 4.3, 7]) { await page.evaluate((t) => { for (const x of document.getElementById('splash').getAnimations({ subtree: true })) x.currentTime = t * 1000; }, t); await page.screenshot({ path: path.join(WORK, `splash-t${t}.png`) }); }
    }
    await ctx.close();
  }
  // касание: не раньше 5-й секунды; без касания — сама через 10 секунд
  if (on('splash')) {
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
    ok(await page.evaluate(() => { const b = document.querySelector('.sp-bar').getBoundingClientRect(), i = document.querySelector('.sp-bar>i').getBoundingClientRect(), k = (i.right - b.left) / b.width; return k > 0.45 && k < 0.75 && getComputedStyle(document.querySelector('.sp-tap')).opacity > 0.5; }), '«Коснитесь» — под полосой, полоса при этом на середине');
    await page.screenshot({ path: path.join(WORK, 'splash-tap.png') });
    await page.mouse.click(196, 426);
    await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 3000 }).catch(() => {});
    const t2 = await page.evaluate(() => performance.now());
    ok(await page.evaluate(() => SPLASH.done && !document.getElementById('splash')), 'касание открывает игру');
    ok(t2 < 9500, `открылось раньше 10 секунд (${Math.round(t2)} мс)`);
    ok(await page.evaluate(() => !UI.over && DISC.mixes === 0 && document.querySelectorAll('.slot .med').length === 0), 'касание не нажало ничего в игре');
    // прежние успехи зажигают свечу в доме, но надпись ждёт, пока уйдёт заставка
    await page.evaluate(() => { while (DISC.found.length < 16) { const r = discOpen(DISC)[0]; discMix(DISC, r.a, r.b); } saveDisc(); HOME = homeNew(); saveHome(); });
    await page.goto(url + '?scene=2'); await page.waitForTimeout(1500); ok(await page.evaluate(() => HOME.lit.lab === 1 && $('#toast').hidden), 'свеча засчитана, под заставкой надписи нет');
    await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 16000 }).catch(() => {});
    const t3 = await page.evaluate(() => performance.now());
    ok(t3 >= 9990 && t3 < 12500, `без касания заставка уходит сама через 10 секунд (${Math.round(t3)} мс)`);
    ok(await page.evaluate(() => !$('#toast').hidden && $('#toast').textContent.includes('зажглась')), 'после заставки — надпись про дом');
    await ctx.close();
  }
  // полоса в живом времени: идёт вместе со сценой, без загрузки ждёт у девяти десятых
  if (on('splash')) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    const page = await ctx.newPage();
    const bar = () => page.evaluate(() => { const b = document.querySelector('.sp-bar').getBoundingClientRect(), i = document.querySelector('.sp-bar>i').getBoundingClientRect(); return [(i.right - b.left) / b.width, splashNow() / 9800, SPLASH.loaded]; });
    await page.goto(url + '?scene=3'); await page.waitForTimeout(600);
    const st = await page.evaluate(() => new Set(document.getElementById('splash').getAnimations({ subtree: true }).map((a) => Math.round(a.startTime))).size);
    ok(st === 1, `сцена, надписи и полоса начинаются в один миг (${st})`);
    ok(await page.evaluate(() => { const el = document.getElementById('splash'); el.classList.remove('go'); const n = el.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSTransition)).length, v = getComputedStyle(document.querySelector('.sp-rec')).visibility; return n === 0 && v === 'hidden'; }), 'пока сцены нет, надписи скрыты и ничего не начинается');
    await page.goto(url + '?scene=3'); await page.waitForTimeout(1500);
    const b1 = await bar();
    ok(b1[2] && b1[0] < 0.35 && Math.abs(b1[0] - b1[1]) < 0.05, `игра уже загрузилась, а полоса идёт по ходу сцены (${b1[0].toFixed(2)})`);
    await page.evaluate(() => { SPLASH.loaded = false; SPLASH.clock.currentTime = 8800; });
    await page.waitForTimeout(1900);
    const b2 = await bar();
    ok(b2[0] > 0.85 && b2[0] < 0.97 && await page.evaluate(() => !SPLASH.done), `игра не загрузилась — полоса ждёт, заставка не уходит (${b2[0].toFixed(2)})`);
    await page.evaluate(() => splashReady());
    await page.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 5000 }).catch(() => {});
    ok(await page.evaluate(() => SPLASH.done && !document.getElementById('splash')), 'загрузилась — полоса дошла до конца, заставка ушла');
    await ctx.close();
  }
  // «уменьшение движения»: сразу последний кадр, без анимаций
  if (on('splash')) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url + '?scene=4'); await page.waitForTimeout(300);
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && document.getElementById('splash').contains(a.effect && a.effect.target)).length);
    ok(n === 0, `уменьшение движения: на заставке нет анимаций (${n})`);
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('spR')).opacity === '1' && getComputedStyle(document.querySelector('.sp-title')).opacity === '1'), 'уменьшение движения: сразу готовый кадр');
    await page.screenshot({ path: path.join(WORK, 'splash-reduce.png') });
    const rb = await page.evaluate(async () => { const f = () => { const b = document.querySelector('.sp-bar').getBoundingClientRect(), i = document.querySelector('.sp-bar>i').getBoundingClientRect(); return (i.right - b.left) / b.width; }; const x = f(); await new Promise((r) => setTimeout(r, 1200)); return [x, f()]; });
    ok(rb[0] < 0.15 && rb[1] > rb[0] + 0.05 && rb[1] < 0.35, `уменьшение движения: полоса всё равно идёт по времени (${rb.map((x) => x.toFixed(2)).join(' → ')})`);
    await ctx.close();
  }

  // ---------- без интернета (service worker работает только на https или localhost) ----------
  if (on('offline')) {
    const inSwN = SW.match(/^const FILES = \[(.*?)\];$/ms)[1].match(/'[^']+'/g).length;
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await ctx.addInitScript(noSplash);
    const page = await ctx.newPage();
    const lurl = url.replace('127.0.0.1', 'localhost');
    await page.goto(lurl);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await page.waitForTimeout(500);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForTimeout(300);
    ok(await page.isVisible('[data-id="fire"]'), 'без интернета игра открывается');
    // копию на устройстве стёрли — при открытии с интернетом она докачивается сама
    for (const part of [false, true]) {
      await ctx.setOffline(false);
      await page.evaluate(async (part) => { for (const k of await caches.keys()) { if (!part) await caches.delete(k); else { const c = await caches.open(k); for (const r of (await c.keys()).filter((r) => /icon/.test(r.url))) await c.delete(r); } } }, part);
      await page.goto(lurl);
      const whole = await page.waitForFunction(async () => { let n = 0; for (const k of await caches.keys()) n = Math.max(n, (await (await caches.open(k)).keys()).length); return n; }, null, { timeout: 5000 }).then(async () => { await page.waitForTimeout(1200); return page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n = Math.max(n, (await (await caches.open(k)).keys()).length); return n; }); }, () => 0);
      ok(whole === inSwN, `${part ? 'часть копии' : 'вся копия'} стёрта — докачалась сама: ${whole} из ${inSwN}`);
      await ctx.setOffline(true); const up = await page.goto(lurl).then(() => page.waitForSelector('[data-id="fire"]', { timeout: 2000 })).then(() => true, () => false);
      ok(up, 'после этого игра снова открывается без интернета');
    }
    await ctx.close();
  }

  await browser.close();
  server.close();
  fs.rmSync(SITE, { recursive: true, force: true });
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
