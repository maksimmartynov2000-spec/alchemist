// Рисует значки приложения из одного SVG: icon-512.png, icon-192.png, apple-touch-icon.png
// и icon-maskable-512.png (рисунок в «безопасной зоне» — Android обрезает такой значок кругом).
// Запуск: node tools/icons.js   (нужен Playwright). Значки лежат в репозитории; перерисовывать — только если меняется рисунок.
// Рисунок: тёмный фон лаборатории, медный котёл на огне, над ним светящаяся капля зелья.
const { chromium } = require('playwright');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const svg = (scale) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#3a2618"/><stop offset="1" stop-color="#120e0c"/></radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7dffb0" stop-opacity=".55"/><stop offset="1" stop-color="#7dffb0" stop-opacity="0"/></radialGradient>
    <linearGradient id="pot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a20"/><stop offset="1" stop-color="#1a120d"/></linearGradient>
    <linearGradient id="liq" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3fd98a"/><stop offset="1" stop-color="#a6ffcf"/></linearGradient>
    <linearGradient id="drop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8ffe0"/><stop offset="1" stop-color="#35c97c"/></linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${scale * 0.88}) translate(-256 -284)">
    <circle cx="256" cy="200" r="150" fill="url(#glow)"/>
    <path d="M256 96c-34 44-52 74-52 100a52 52 0 0 0 104 0c0-26-18-56-52-100z" fill="url(#drop)"/>
    <path d="M232 186c0 16 10 28 24 30" stroke="#f2fff8" stroke-width="9" stroke-linecap="round" fill="none" opacity=".8"/>
    <path d="M206 504Q196 474 218 452Q220 470 234 476Q232 452 256 428Q280 452 278 476Q292 470 294 452Q316 474 306 504Z" fill="#ff7a2e"/>
    <path d="M232 504Q226 484 240 470Q244 482 250 484Q250 466 256 456Q266 470 266 484Q272 480 274 470Q286 486 280 504Z" fill="#ffc65a"/>
    <path d="M148 286h216l-14 92a76 76 0 0 1-75 64h-38a76 76 0 0 1-75-64z" fill="url(#pot)" stroke="#d6904a" stroke-width="14" stroke-linejoin="round"/>
    <ellipse cx="256" cy="286" rx="122" ry="26" fill="url(#liq)" stroke="#d6904a" stroke-width="14"/>
    <path d="M178 344c4 30 22 52 46 62" stroke="#f0b878" stroke-width="9" stroke-linecap="round" fill="none" opacity=".55"/>
    <path d="M188 440l-18 34M324 440l18 34" stroke="#8a5a32" stroke-width="16" stroke-linecap="round"/>
  </g>
</svg>`;

(async () => {
  const browser = await chromium.launch();
  for (const [name, size, scale] of [['icon-512.png', 512, 1], ['icon-192.png', 192, 1], ['apple-touch-icon.png', 180, 1], ['icon-maskable-512.png', 512, 0.78]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(scale)}`);
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(ROOT, name), clip: { x: 0, y: 0, width: size, height: size } });
    await page.close();
    console.log('  ✓ ' + name);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
