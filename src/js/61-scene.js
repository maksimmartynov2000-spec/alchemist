// ===================== Вид игры: фон, материалы, картинки, искры =====================
// Большие картинки — готовые SVG-изображения (data:-адреса), каждая записывается один раз в общий <style>
// и дальше ставится классом sk-<имя>: экран перерисовывается часто, а картинка остаётся в памяти.
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SKINS = {};
let skinEl = null;
const svgUri = (s) => 'url("data:image/svg+xml,' + s.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E') + '")';
const svgImg = (w, h, html, par) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"' + (par ? ' preserveAspectRatio="' + par + '"' : '') + '>' + html + '</svg>';
// запомнить картинку под именем; make() рисует её только в первый раз
function skin(name, make) {
  if (!SKINS[name]) {
    if (!skinEl) { skinEl = document.createElement('style'); document.head.appendChild(skinEl); }
    skinEl.appendChild(document.createTextNode('.sk-' + name + '{background-image:' + svgUri(make()) + '}'));
    SKINS[name] = 1;
  }
  return 'sk-' + name;
}
const lg = (id, stops, x2, y2) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x2 || 0) + '" y2="' + (y2 === undefined ? 1 : y2) + '">' + stops.map((s) => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] === undefined ? '' : ' stop-opacity="' + s[2] + '"') + '/>').join('') + '</linearGradient>';
const rg = (id, c, o, r) => '<radialGradient id="' + id + '"' + (r ? ' r="' + r + '"' : '') + '><stop offset="0" stop-color="' + c + '" stop-opacity="' + o + '"/><stop offset=".5" stop-color="' + c + '" stop-opacity="' + o * 0.35 + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>';

// ---------- материалы: волокна дерева, камень, пергамент (бесшовные плитки) ----------
function matGrain() {
  const R = seedRnd(5); let s = '';
  for (let i = 0; i < 26; i++) {
    const y = 4 + i * 7.6 + R() * 4, a = (R() - 0.5) * 7, b = (R() - 0.5) * 7, light = R() < 0.3;
    s += '<path d="M0 ' + y.toFixed(1) + 'C60 ' + (y + a).toFixed(1) + ' 110 ' + (y + b).toFixed(1) + ' 160 ' + y.toFixed(1) + 'S260 ' + (y - b).toFixed(1) + ' 320 ' + y.toFixed(1) + '" stroke="' + (light ? '#ffdcae' : '#000') + '" stroke-opacity="' + (light ? 0.045 : 0.1 + R() * 0.16).toFixed(3) + '" stroke-width="' + (0.6 + R() * 1.5).toFixed(1) + '" fill="none"/>';
  }
  for (const [x, y] of [[92, 58], [236, 141]]) for (let k = 1; k < 4; k++) s += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + k * 6 + '" ry="' + k * 2.4 + '" stroke="#000" stroke-opacity="' + (0.22 - k * 0.04) + '" fill="none"/>';
  return svgImg(320, 200, s);
}
const matStone = () => svgImg(240, 108, '<defs>' + spStones() + '</defs><rect width="240" height="108" fill="url(#spW)"/>');
function matParch() {
  const R = seedRnd(9); let s = '<rect width="260" height="180" fill="#e6d3a8"/>';
  for (let i = 0; i < 30; i++) s += '<ellipse cx="' + (R() * 260).toFixed(0) + '" cy="' + (R() * 180).toFixed(0) + '" rx="' + (12 + R() * 34).toFixed(0) + '" ry="' + (8 + R() * 20).toFixed(0) + '" fill="' + (R() < 0.5 ? '#c9ab72' : '#fff3d2') + '" opacity=".13"/>';
  for (let i = 0; i < 40; i++) { const x = R() * 250, y = R() * 176; s += '<path d="M' + x.toFixed(0) + ' ' + y.toFixed(0) + 'l' + (4 + R() * 8).toFixed(1) + ' ' + ((R() - 0.5) * 3).toFixed(1) + '" stroke="#8a6a3a" stroke-opacity=".18" stroke-width=".8"/>'; }
  return svgImg(260, 180, s);
}

// ---------- фон режима: рисуется под размер экрана, приглушён, чтобы надписи читались ----------
function bgSvg(mode, W, H) {
  const R = seedRnd({ disc: 3, shop: 21, puz: 8, merge: 14 }[mode] || 3);
  const cols = ['#7ad0ff', '#8ee08a', '#ffb45a', '#d08aff', '#ff7a8a', '#6ae0c8', '#ffe07a'];
  const KIN = { disc: ['round', 'cone', 'jar', 'tall', 'books', 'round', 'gems', 'hour', 'mortar'], shop: ['jar', 'jar', 'tall', 'round', 'pile', 'jar', 'mortar'], puz: ['books', 'books', 'pile', 'books', 'hour', 'books', 'gems'], merge: ['mortar', 'jar', 'gems', 'cone', 'tall'] }[mode];
  const row = (y, x0, x1, s) => { let t = spShelf(x0, x1, y); for (let x = x0 + 26; x < x1 - 14; x += (KIN[0] === 'books' ? 50 : 46) + R() * 16) t += spPut(KIN[Math.floor(R() * KIN.length)], x, y, cols[Math.floor(R() * cols.length)], s); return t; };
  const cx = W / 2, candles = [];
  const candle = (x, y) => { candles.push([x, y]); return spPut('candle', x, y); };
  let s = '';
  const F = H - 118; // «пол»: ниже — нижнее меню
  if (mode === 'disc') {
    for (let y = F - 20, k = 0; y > 120; y -= 132, k++) s += row(y, -20, W + 20, 0.95) + (k % 2 ? candle(W * 0.8, y) : candle(W * 0.17, y));
    s += spHerb(W * 0.24, 70, '#7f9a56', 7) + spHerb(W * 0.78, 64, '#a58ab8', 7);
  } else if (mode === 'shop') {
    const wx = Math.max(-40, cx - 120), wy = H * 0.42;
    s += '<g transform="translate(' + (wx + 120) + ' ' + (wy + 210) + ')"><rect x="-118" y="-212" width="236" height="222" rx="10" fill="#2c1d13"/><svg x="-106" y="-200" width="212" height="198" viewBox="-100 -320 200 216" preserveAspectRatio="xMidYMid slice">' + spView(SP_SKY.hrupka) + '</svg><path d="M-106-134h212M-106-68h212M-36-200v198M36-200v198" stroke="#3a2718" stroke-width="6"/><rect x="-130" y="4" width="260" height="13" rx="3" fill="url(#spWood)"/></g>';
    s += row(wy - 30, -20, W + 20, 0.95) + (W > 640 ? row(F - 30, -20, cx - 170, 0.95) + row(F - 30, cx + 170, W + 20, 0.95) + row(F - 170, -20, cx - 170, 0.95) + row(F - 170, cx + 170, W + 20, 0.95) : '');
    s += '<rect x="-10" y="' + F + '" width="' + (W + 20) + '" height="160" fill="url(#spWood)"/><path d="M0 ' + (F + 1) + 'H' + W + '" stroke="#ecb070" stroke-opacity=".5" stroke-width="2"/>' + candle(W * 0.12, F) + spPut('pile', W * 0.86, F);
  } else if (mode === 'puz') {
    for (let y = F - 10, k = 0; y > 100; y -= 118, k++) s += row(y, -20, W + 20, 1.08) + (k % 2 ? candle(W * 0.1, y) : candle(W * 0.88, y));
  } else {
    // горн: каменная арка с жаром
    const w = Math.min(W * 0.86, 460) / 2, y0 = F + 14, top = y0 - w * 1.25;
    s += '<path d="M' + (cx - w - 26) + ' ' + y0 + 'V' + top + 'a' + (w + 26) + ' ' + (w + 26) + ' 0 0 1 ' + (2 * w + 52) + ' 0V' + y0 + 'z" fill="#3a2f28" stroke="#120c09" stroke-width="4"/><path d="M' + (cx - w) + ' ' + y0 + 'V' + top + 'a' + w + ' ' + w + ' 0 0 1 ' + 2 * w + ' 0V' + y0 + 'z" fill="#120806"/><ellipse cx="' + cx + '" cy="' + y0 + '" rx="' + w * 1.2 + '" ry="' + w * 1.1 + '" fill="url(#bgF)"/>';
    let v = ''; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; v += 'M' + (cx + Math.cos(a) * w).toFixed(0) + ' ' + (top - Math.sin(a) * w).toFixed(0) + 'L' + (cx + Math.cos(a) * (w + 26)).toFixed(0) + ' ' + (top - Math.sin(a) * (w + 26)).toFixed(0); }
    s += '<path d="' + v + '" stroke="#120c09" stroke-width="3"/>' + (W > 640 ? row(F - 150, -20, cx - w - 60, 0.95) + row(F - 150, cx + w + 60, W + 20, 0.95) : '') + '';
    // пол из каменных плит уходит к зрителю; перед печью — ступень, и жар ложится на неё и на плиты
    let fl = ''; for (let y = F + 4, d = 13; y < H + 60; y += d, d *= 1.45) fl += 'M-10 ' + y.toFixed(1) + 'H' + (W + 10);
    for (let x = -14; x <= 14; x++) fl += 'M' + (cx + x * 62).toFixed(0) + ' ' + (F + 4) + 'L' + (cx + x * 190).toFixed(0) + ' ' + (F + 184);
    s += '<rect x="-10" y="' + (F + 4) + '" width="' + (W + 20) + '" height="' + (H - F + 60) + '" fill="url(#bgP)"/><path d="' + fl + '" stroke="#0c0705" stroke-opacity=".8" stroke-width="2.4"/><path d="M-10 ' + (F + 4) + 'H' + (W + 10) + '" stroke="#ffb070" stroke-opacity=".16" stroke-width="1.6"/>'
      + '<path d="M' + (cx - w - 34) + ' ' + (F + 2) + 'h' + (2 * w + 68) + 'l22 20H' + (cx - w - 56) + 'z" fill="#584538"/><path d="M' + (cx - w - 56) + ' ' + (F + 22) + 'h' + (2 * w + 112) + 'v13H' + (cx - w - 56) + 'z" fill="#30231b"/><ellipse cx="' + cx + '" cy="' + (F + 10) + '" rx="' + w * 1.5 + '" ry="96" fill="url(#bgF)" opacity=".8"/>' + candle(W * 0.08, F + 12) + candle(W * 0.93, F + 12);
  }
  const glow = candles.map((c) => '<circle cx="' + c[0].toFixed(0) + '" cy="' + (c[1] - 34).toFixed(0) + '" r="120" fill="url(#bgG)"/><ellipse cx="' + c[0].toFixed(0) + '" cy="' + (c[1] - 38).toFixed(0) + '" rx="3.6" ry="8" fill="#ffd27a"/>').join('');
  return { candles, svg: svgImg(W, H, '<defs>' + spStones() + lg('spWood', [[0, '#8a5830'], [1, '#3f2413']]) + rg('bgG', '#ffae52', 0.5) + rg('bgF', '#ff7a24', 0.75) + lg('bgP', [[0, '#4a3628'], [1, '#1c120c']]) + lg('bgV', [[0, '#0d0907', 0.55], [0.25, '#0d0907', 0.62], [0.7, '#0d0907', 0.56], [1, '#0d0907', 0.45]]) + '</defs>'
    + '<rect width="' + W + '" height="' + H + '" fill="url(#spW)"/>' + s + '<rect width="' + W + '" height="' + H + '" fill="url(#bgV)"/>' + glow) };
}
const BG = { key: '' };
function bgUpdate() {
  const el = $('#bg'), W = Math.max(320, innerWidth), H = Math.max(320, innerHeight), key = UI.tab + W + 'x' + H;
  if (!el || BG.key === key) return;
  BG.key = key;
  const b = bgSvg(UI.tab === 'home' ? 'puz' : UI.tab, W, H), R = seedRnd(W);
  let mo = '';
  if (!RM()) for (let i = 0; i < 9; i++) mo += '<i class="mote" style="left:' + (R() * 100).toFixed(1) + '%;top:' + (18 + R() * 72).toFixed(1) + '%;animation-duration:' + (9 + R() * 8).toFixed(1) + 's;animation-delay:-' + (R() * 16).toFixed(1) + 's"></i>';
  el.innerHTML = b.candles.map((c, i) => '<i class="cnd" style="left:' + c[0].toFixed(0) + 'px;top:' + (c[1] - 38).toFixed(0) + 'px;animation-delay:-' + i * 0.7 + 's"></i>').join('') + mo;
  el.style.backgroundImage = svgUri(b.svg);
}
let bgT = 0;
window.addEventListener('resize', () => { clearTimeout(bgT); bgT = setTimeout(() => { bgUpdate(); cabFill(); }, 120); });

// ---------- зелье: настоящая склянка с варевом; форма и цвет — по главному действию, ленточка — по второму ----------
const BOTTLE = ['cone', 'round', 'tall'];
function bottleSvg(v, c) {
  const o = actOf(v), kind = o.length ? BOTTLE[EFF[o[0]].i % 3] : 'jar', c2 = o.length > 1 ? EFF[o[1]].c : '';
  const ny = { cone: -42, round: -46, tall: -50 }[kind];
  return '<svg class="btl" viewBox="-32 -66 64 68" aria-hidden="true">' + SP_ITEM[kind](c)
    + (c2 ? '<path d="M-7 ' + ny + 'h14" stroke="' + c2 + '" stroke-width="4.4" stroke-linecap="round"/><path d="M6 ' + ny + 'q5 3 3 10" stroke="' + c2 + '" stroke-width="2.6" stroke-linecap="round" fill="none"/>' : '')
    + (o.length ? '<g fill="#fff" fill-opacity=".55"><circle cx="-3" cy="-9" r="1.5"/><circle cx="4" cy="-14" r="1.1"/><circle cx="1" cy="-5" r=".9"/></g>' : '') + '</svg>';
}
const potionMed = (v, cls) => '<span class="med btm' + (cls ? ' ' + cls : '') + '" style="--c:' + potionColor(v) + '">' + bottleSvg(v, potionColor(v)) + '</span>';

// ---------- котёл с огнём (сцена смешивания) ----------
const caulBack = () => skin('caulb', () => spCaulBack().replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="280" height="240"'));
const caulFront = () => skin('caulf', () => spCaulFront().replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="280" height="240"'));
const caulLogs = () => skin('caull', () => spLogs().replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="60"'));
const caulFlame = (i) => skin('flame' + i, () => spFlame(i, i).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="100"'));
function caulHtml(c) {
  return '<div class="ck" aria-hidden="true" style="--q:' + (c || '#4f9a90') + '"><i class="ck-g"></i><i class="ck-b ' + caulBack() + '"></i><i class="ck-l"></i>'
    + '<i class="ck-o" style="left:36%;animation-delay:-.4s"></i><i class="ck-o" style="left:52%;animation-delay:-1.3s"></i><i class="ck-o" style="left:64%;animation-delay:-2.1s"></i>'
    + [[24, 0], [40, 1], [55, 2], [69, 3]].map(([x, i]) => '<i class="ck-f ' + caulFlame(i % 3) + '" style="left:' + x + '%;animation-delay:-' + (i * 0.23).toFixed(2) + 's"></i>').join('')
    + '<i class="ck-w ' + caulFront() + '"></i><i class="ck-e"></i><i class="ck-d ' + caulLogs() + '"></i></div>';
}
// котёл лавки, вид сверху: широкое медное горло, ингредиенты лежат в вареве (цвет ни о чём не говорит — что выйдет, видно после варки)
function potWide(w, h) {
  return svgImg(w, h, '<defs>' + lg('r', [[0, '#5a3119'], [0.2, '#d98d53'], [0.34, '#ffd9a6'], [0.55, '#b56c3c'], [0.86, '#6a3a1e'], [1, '#3c2010']], 1, 0) + lg('b', [[0, '#25130a'], [0.13, '#6d3d20'], [0.28, '#b87343'], [0.36, '#dd9e67'], [0.44, '#b8743f'], [0.6, '#7a441f'], [0.82, '#44240f'], [1, '#1b0e07']], 1, 0)
    + lg('s', [[0, '#140904', 0], [1, '#140904', 0.8]]) + '<radialGradient id="q" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#2f5a55"/><stop offset=".7" stop-color="#1a3331"/><stop offset="1" stop-color="#0e1a19"/></radialGradient></defs>'
    + '<path d="' + sq(w / 2, h * 0.46, w / 2 - 12, h * 0.52, 0.62) + '" fill="url(#b)"/><path d="' + sq(w / 2, h * 0.46, w / 2 - 12, h * 0.52, 0.62) + '" fill="url(#s)"/>'
    + Array.from({ length: 9 }, (_, i) => { const x = w * (0.14 + i * 0.09), y = h * (0.9 - 0.055 * Math.abs(i - 4) ** 1.35 * 0.45); return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6" fill="#e0a06a"/><circle cx="' + (x - 0.8).toFixed(1) + '" cy="' + (y - 0.8).toFixed(1) + '" r=".9" fill="#fff0d6"/>'; }).join('')
    + '<path d="' + sq(w / 2, h * 0.41, w / 2 - 2, h * 0.4, 0.6) + '" fill="url(#r)"/><path d="' + sq(w / 2, h * 0.415, w / 2 - 9, h * 0.345, 0.6) + '" fill="#1d0f08"/><path d="' + sq(w / 2, h * 0.43, w / 2 - 12, h * 0.315, 0.6) + '" fill="url(#q)"/><path d="' + sq(w / 2, h * 0.41, w / 2 - 2.8, h * 0.392, 0.6) + '" fill="none" stroke="#ffe3bd" stroke-opacity=".45" stroke-width="1.2"/>');
}
// «квадратный» овал: k < 1 — углы полнее, чем у эллипса
function sq(cx, cy, a, b, k) {
  let d = '';
  for (let i = 0; i < 64; i++) { const t = i * Math.PI / 32, c = Math.cos(t), s = Math.sin(t); d += (i ? 'L' : 'M') + (cx + Math.sign(c) * Math.abs(c) ** k * a).toFixed(1) + ' ' + (cy + Math.sign(s) * Math.abs(s) ** k * b).toFixed(1); }
  return d + 'z';
}

// ---------- искры и круги: слой #fx, анимируются только transform и opacity ----------
const SPARKS_MAX = 60;
function burst(at, c, n, r) {
  if (RM() || !at) return;
  const b = at.getBoundingClientRect ? at.getBoundingClientRect() : at, x = b.left + b.width / 2, y = b.top + b.height / 2, box = $('#fx');
  if (box.childElementCount > SPARKS_MAX) return;
  for (let i = 0; i < n; i++) {
    const a = (i + Math.random() * 0.7) * 2 * Math.PI / n, d = r * (0.55 + Math.random() * 0.6), s = 5 + Math.random() * 8, e = document.createElement('i');
    e.className = 'spk'; e.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + s + 'px;height:' + s + 'px;--c:' + (i % 3 ? c : '#fff0c0');
    box.appendChild(e);
    e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d * 0.8).toFixed(1) + 'px),calc(-50% + ' + (Math.sin(a) * d * 0.8 - 14).toFixed(1) + 'px)) scale(1.1)', opacity: 1, offset: 0.55 }, { transform: 'translate(calc(-50% + ' + (Math.cos(a) * d).toFixed(1) + 'px),calc(-50% + ' + (Math.sin(a) * d + 12).toFixed(1) + 'px)) scale(0)', opacity: 0 }], { duration: 520 + Math.random() * 360, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }).finished.then(() => e.remove(), () => e.remove());
  }
}
function wave(at, c, r) {
  if (RM() || !at) return;
  const b = at.getBoundingClientRect ? at.getBoundingClientRect() : at, e = document.createElement('i');
  e.className = 'wav'; e.style.cssText = 'left:' + (b.left + b.width / 2) + 'px;top:' + (b.top + b.height / 2) + 'px;width:' + 2 * r + 'px;height:' + 2 * r + 'px;--c:' + c;
  $('#fx').appendChild(e);
  e.animate([{ transform: 'translate(-50%,-50%) scale(.15)', opacity: 0.95 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' }).finished.then(() => e.remove(), () => e.remove());
}
// клуб дыма: пара не смешалась
function puff(at) {
  if (RM() || !at) return;
  const b = at.getBoundingClientRect(), box = $('#fx');
  for (let i = 0; i < 6; i++) {
    const e = document.createElement('i'), s = 20 + Math.random() * 18, dx = (Math.random() - 0.5) * 70;
    e.className = 'puf'; e.style.cssText = 'left:' + (b.left + b.width / 2 + dx * 0.4) + 'px;top:' + (b.top + b.height * 0.35) + 'px;width:' + s + 'px;height:' + s + 'px';
    box.appendChild(e);
    e.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(calc(-50% + ' + dx * 0.4 + 'px),calc(-50% - 22px)) scale(1)', opacity: 0.75, offset: 0.35 }, { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% - 66px)) scale(1.7)', opacity: 0 }], { duration: 800 + i * 60, easing: 'ease-out', fill: 'both' }).finished.then(() => e.remove(), () => e.remove());
  }
}
// «+50» всплывает над клеткой
function floatText(at, t) {
  if (RM() || !at) return;
  const b = at.getBoundingClientRect ? at.getBoundingClientRect() : at, e = document.createElement('b');
  e.className = 'flt'; e.textContent = t; e.style.cssText = 'left:' + (b.left + b.width / 2) + 'px;top:' + b.top + 'px';
  $('#fx').appendChild(e);
  e.animate([{ transform: 'translate(-50%,0) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1.1)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-22px) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-40px) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out', fill: 'both' }).finished.then(() => e.remove(), () => e.remove());
}

// ---------- показ на весь экран: лучи, магический круг и искры за веществом ----------
function overFx(el) {
  const g = el.querySelector('.ov-glow');
  if (!g) return;
  const c = getComputedStyle(g).getPropertyValue('--c').trim() || '#ffd78a', R = seedRnd(11);
  let sp = '';
  for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7 + R() * 0.3, d = 84 + R() * 66; sp += '<i class="ov-s" style="--x:' + (Math.cos(a) * d).toFixed(0) + 'px;--y:' + (Math.sin(a) * d).toFixed(0) + 'px;animation-delay:' + (0.15 + R() * 0.25).toFixed(2) + 's"></i>'; }
  const fx = document.createElement('div');
  fx.className = 'ov-fx'; fx.setAttribute('aria-hidden', 'true');
  fx.innerHTML = '<i class="ov-r"></i><div class="ov-c">' + spCircle(c) + '</div>' + sp;
  g.prepend(fx);
}

// материалы — один раз, при запуске
function skinInit() {
  const st = document.createElement('style');
  st.textContent = ':root{--grain:' + svgUri(matGrain()) + ';--stone:' + svgUri(matStone()) + ';--parch:' + svgUri(matParch()) + '}';
  document.head.appendChild(st);
}
