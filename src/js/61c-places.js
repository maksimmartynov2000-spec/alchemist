// ===================== Вид игры: улица и лавка, места походов, грядки, полки глав =====================
// Все картинки — в поле 360×120 (улица — 360×132), края плитки улицы сходятся: на планшете она повторяется.
const skyG = (id, a, b, c) => lg(id, [[0, a], [0.6, b], [1, c]]);
const starsSvg = (R, n, h) => Array.from({ length: n }, () => '<circle cx="' + (R() * 360).toFixed(0) + '" cy="' + (R() * h).toFixed(0) + '" r="' + (0.5 + R() * 0.8).toFixed(1) + '" fill="#fff" opacity="' + (0.4 + R() * 0.6).toFixed(2) + '"/>').join('');
const ridge = (pts, c, h) => '<path d="M0 ' + pts[0][1] + pts.slice(1).map((p) => 'L' + p[0] + ' ' + p[1]).join('') + 'V' + (h || 120) + 'H0z" fill="' + c + '"/>';
let glowN = 0;
const glowAt = (x, y, r, c, o) => { const id = 'gl' + ++glowN; return '<radialGradient id="' + id + '"><stop offset="0" stop-color="' + c + '" stop-opacity="' + Math.min(0.95, o * 4) + '"/><stop offset=".45" stop-color="' + c + '" stop-opacity="' + o * 1.6 + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient><circle cx="' + x + '" cy="' + y + '" r="' + r * 1.25 + '" fill="url(#' + id + ')"/>'; };

// ---------- улица у лавки: утро и вечер ----------
function townSvg(ph) {
  const R = seedRnd(12), eve = ph === 'eve', w = 360, far = eve ? '#1c2140' : '#a0647a', near = eve ? '#12142a' : '#6a3f4c', lit = eve ? '#ffd27a' : '#ffe6b8';
  const row = (y, c, n, h0, op) => { let s = '', x = 0; const st = w / n; for (let i = 0; i < n; i++) { const h = h0 * (0.7 + R() * 0.6), t = R(); s += '<path d="M' + x.toFixed(1) + ' ' + y + 'v' + (-h).toFixed(1) + (t < 0.6 ? 'l' + st / 2 + '-' + (10 + R() * 8).toFixed(1) + ' ' + st / 2 + ' ' + (10 + R() * 8).toFixed(1) : 'h' + st) + 'V' + y + 'z" fill="' + c + '"/>'; for (let k = 0; k < 2; k++) if (R() < (eve ? 0.75 : 0.35)) s += '<rect x="' + (x + st * (0.25 + k * 0.35)).toFixed(1) + '" y="' + (y - h * 0.6).toFixed(1) + '" width="4" height="6" fill="' + lit + '" opacity="' + op + '"/>'; x += st; } return s; };
  let cob = '';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) cob += '<ellipse cx="' + (i * 20 + (r % 2 ? 10 : 0)) + '" cy="' + (117 + r * 6) + '" rx="8.500" ry="2.500" fill="' + (eve ? '#2a2636' : '#6e5a5a') + '" opacity="' + (0.55 + R() * 0.3).toFixed(2) + '"/>';
  return svgImg(360, 132, '<defs>' + (eve ? skyG('k', '#0b1230', '#2a2a5c', '#6a4470') : skyG('k', '#4a4a86', '#d8788a', '#ffd49a')) + '</defs><rect width="360" height="132" fill="url(#k)"/>' + (eve ? starsSvg(R, 26, 60) : '<g fill="#fff0dc" opacity=".45"><path d="M30 28q18-10 36 0t34 0v4H30zM240 20q16-9 32 0t30 0v4h-62z"/></g>')
    + row(100, far, 12, 30, 0.55) + row(112, near, 9, 26, 0.9) + '<rect y="111" width="360" height="21" fill="' + (eve ? '#191726' : '#4c3a3c') + '"/>' + cob);
}
// сама лавка: растёт вместе со ступенью — лоток, домик, дом с мастерской, башня-академия
function shopSvg(ph, tier) {
  const eve = ph === 'eve', win = eve ? '#ffcf72' : '#cfe2e6', frame = '#3a2416', wall = '#d8c19a', wallS = '#b89a70', beam = '#5a3820', roof = '#8a3f34', roofS = '#6a2c26';
  const W = (x, y, w, h) => (eve ? glowAt(x + w / 2, y + h / 2, w * 1.3, '#ffb84a', 0.12) : '') + '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.500" fill="' + win + '" stroke="' + frame + '" stroke-width="2"/><path d="M' + (x + w / 2) + ' ' + y + 'v' + h + 'M' + x + ' ' + (y + h / 2) + 'h' + w + '" stroke="' + frame + '" stroke-width="1.200"/>';
  const bots = (x, y, l) => l.map(([k, dx, c, s]) => spPut(k, x + dx, y, c, s || 0.3)).join('');
  const lamp = (x, y) => (eve ? glowAt(x, y + 5, 20, '#ffb84a', 0.16) : '') + '<path d="M' + x + ' ' + (y - 6) + 'v4" stroke="#2a1a10" stroke-width="1.500"/><path d="M' + (x - 3.500) + ' ' + (y - 2) + 'h7l-1 10h-5z" fill="' + (eve ? '#ffd98a' : '#e8d8b0') + '" stroke="#2a1a10"/>';
  const sign = (x, y) => '<path d="M' + x + ' ' + y + 'h16M' + (x + 4) + ' ' + y + 'v4M' + (x + 13) + ' ' + y + 'v4" stroke="#2a1a10" stroke-width="1.600"/><circle cx="' + (x + 8.500) + '" cy="' + (y + 12) + '" r="8.500" fill="#5a3820" stroke="#e0a660" stroke-width="1.300"/>' + spPut('cone', x + 8.500, y + 17.500, '#7fe0b0', 0.23);
  const awn = (x, y, w, h, a, b) => { let s = ''; const n = Math.round(w / 9); for (let i = 0; i < n; i++) { const q = w / n, X = x + i * q; s += '<path d="M' + X.toFixed(1) + ' ' + y + 'h' + q.toFixed(2) + 'v' + h + 'a' + (q / 2).toFixed(2) + ' 4 0 0 1-' + q.toFixed(2) + ' 0z" fill="' + (i % 2 ? a : b) + '"/>'; } return s + '<path d="M' + x + ' ' + (y + 1) + 'h' + w + '" stroke="#fff" stroke-opacity=".3"/>'; };
  const door = (x, y, c) => '<path d="M' + x + ' ' + y + 'v-20a8 8 0 0 1 16 0v20z" fill="' + (c || '#4a6a5a') + '" stroke="' + frame + '" stroke-width="2"/><circle cx="' + (x + 12) + '" cy="' + (y - 10) + '" r="1.300" fill="#ffd98a"/>';
  const smoke = (x, y, c) => '<g fill="' + c + '"><circle cx="' + x + '" cy="' + y + '" r="4" opacity=".55"/><circle cx="' + (x + 5) + '" cy="' + (y - 8) + '" r="6" opacity=".4"/><circle cx="' + (x + 1) + '" cy="' + (y - 19) + '" r="7" opacity=".25"/></g>';
  const sun = eve ? '<circle cx="70" cy="26" r="26" fill="#dfe8ff" opacity=".08"/><circle cx="70" cy="26" r="17" fill="#dfe8ff" opacity=".12"/><path d="M74 14a12.500 12.500 0 1 0 8.500 20.500A11 11 0 0 1 74 14z" fill="#fdf6e0"/>' : glowAt(300, 58, 44, '#fff0b0', 0.16) + '<circle cx="300" cy="58" r="14" fill="#fff4cc"/>';
  let s = sun;
  if (tier === 0) {
    s += '<ellipse cx="180" cy="114" rx="70" ry="5" fill="#000" opacity=".35"/><path d="M128 112V46M232 112V46" stroke="#5a3820" stroke-width="4.500"/><path d="M124 44l12-17h88l12 17z" fill="#7a3a30"/>' + awn(122, 42, 116, 11, '#f0e0bc', '#b8483c')
      + '<rect x="126" y="82" width="108" height="30" rx="2" fill="#6e4526"/><path d="M126 92h108M126 102h108M153 82v30M180 82v30M207 82v30" stroke="#3f2413" stroke-width="1.200"/><rect x="121" y="78" width="118" height="6" rx="1.500" fill="#a8693c"/><path d="M122 79h116" stroke="#ffd9a6" stroke-opacity=".6"/>'
      + bots(140, 78, [['round', 0, '#ff8a5a', 0.4], ['cone', 20, '#7fd0ff', 0.4], ['tall', 38, '#8ee08a', 0.4], ['jar', 56, '#ffcf6a', 0.4], ['round', 78, '#d08aff', 0.4]]) + lamp(137, 58) + lamp(223, 58);
  } else if (tier === 1) {
    s += '<ellipse cx="180" cy="114" rx="78" ry="5" fill="#000" opacity=".35"/><rect x="118" y="56" width="124" height="57" fill="' + wall + '"/><path d="M190 56h52v57h-52z" fill="' + wallS + '" opacity=".45"/><path d="M118 56v57M242 56v57M118 112h124M118 58h124M160 58v54M206 58v54" stroke="' + beam + '" stroke-width="4"/><path d="M106 59l24-37h100l24 37z" fill="' + roof + '"/><path d="M106 59l24-37h100l24 37z" fill="none" stroke="' + roofS + '" stroke-width="2.500"/><path d="M118 47h124M125 36h110" stroke="' + roofS + '" stroke-width="1.600" stroke-dasharray="7 2"/><path d="M212 24V9h13v15" fill="#7a5a4a" stroke="#4a342a"/>' + smoke(219, 3, '#b0f0c8')
      + W(126, 72, 28, 24) + bots(133, 95, [['round', 0, '#ff8a5a'], ['cone', 13, '#7fd0ff']]) + door(175, 111) + W(212, 72, 24, 24) + bots(220, 95, [['tall', 0, '#8ee08a'], ['jar', 9, '#ffcf6a']]) + awn(121, 64, 38, 6, '#f0e0bc', '#b8483c') + sign(96, 66) + lamp(199, 78);
  } else if (tier === 2) {
    s += '<ellipse cx="180" cy="114" rx="100" ry="5" fill="#000" opacity=".35"/><rect x="104" y="66" width="152" height="47" fill="#8a7462"/><path d="M104 78h152M104 90h152M104 102h152M124 66v12M160 66v12M196 66v12M232 66v12M114 78v12M142 78v12M214 78v12M246 78v12" stroke="#6a5646" stroke-width="1.200"/><rect x="98" y="36" width="164" height="32" fill="' + wall + '"/><path d="M190 36h72v32h-72z" fill="' + wallS + '" opacity=".45"/><path d="M98 37h164M98 67h164M99 37v30M261 37v30M140 37v30M220 37v30M99 66l20-28M261 66l-20-28" stroke="' + beam + '" stroke-width="3.400"/><path d="M88 39L112 10h60l8-9 8 9h60l24 29z" fill="' + roof + '" stroke="' + roofS + '" stroke-width="2.500"/><path d="M97 29h166M105 19h150" stroke="' + roofS + '" stroke-width="1.600" stroke-dasharray="7 2"/><circle cx="180" cy="22" r="7" fill="' + win + '" stroke="' + frame + '" stroke-width="2"/><path d="M125 14V0h12v11" fill="#7a5a4a" stroke="#4a342a"/>' + smoke(131, -2, '#c8a0ff')
      + W(108, 44, 24, 17) + W(148, 44, 24, 17) + W(188, 44, 24, 17) + W(228, 44, 24, 17) + W(112, 80, 44, 24) + bots(121, 103, [['round', 0, '#ff8a5a', 0.32], ['cone', 14, '#7fd0ff', 0.32], ['tall', 26, '#8ee08a', 0.3]]) + door(172, 111, '#7a3a50') + W(204, 80, 44, 24) + bots(213, 103, [['gems', 0, '#d08aff', 0.3], ['jar', 14, '#ffcf6a', 0.32], ['round', 27, '#ff7a9a', 0.32]]) + awn(108, 73, 52, 7, '#f0e0bc', '#3f7a6a') + awn(200, 73, 52, 7, '#f0e0bc', '#3f7a6a') + sign(76, 72) + lamp(166, 84) + lamp(194, 84);
  } else {
    s += '<ellipse cx="180" cy="114" rx="128" ry="5" fill="#000" opacity=".35"/>'
      + [[70, 62, 50, 1], [240, 62, 50, 1]].map(([x, y, w]) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="51" fill="#9a8a80"/><path d="M' + (x - 5) + ' ' + (y + 1) + 'l' + (w / 2 + 5) + '-24 ' + (w / 2 + 5) + ' 24z" fill="#3a5a7a" stroke="#26405a" stroke-width="2"/><path d="M' + (x + w / 2) + ' ' + (y - 24) + 'v-11" stroke="#d8b060" stroke-width="1.600"/><path d="M' + (x + w / 2) + ' ' + (y - 35) + 'l12 4-12 4z" fill="#e0b04a"/>').join('')
      + '<rect x="118" y="46" width="124" height="67" fill="#b0a094"/><path d="M190 46h52v67h-52z" fill="#8a7a70" opacity=".5"/><path d="M118 60h124M118 74h124M118 88h124M118 101h124" stroke="#7a6a60" stroke-width="1"/><path d="M112 48h136v-6H112z" fill="#5a4a44"/><rect x="154" y="12" width="52" height="32" fill="#c0b0a2"/><path d="M180 12h26v32h-26z" fill="#8a7a70" opacity=".5"/><path d="M148 14a32 27 0 0 1 64 0z" fill="#c08a3a" stroke="#7a5220" stroke-width="2"/><path d="M164 13q2-16 16-24M196 13q-2-16-16-24" stroke="#7a5220" stroke-width="1.300" fill="none"/><path d="' + SP_STAR + '" transform="translate(180 -17) scale(.6)" fill="#fff0b0"/>'
      + '<circle cx="180" cy="29" r="9" fill="' + win + '" stroke="' + frame + '" stroke-width="2"/><path d="M180 23v6l4 3" stroke="' + frame + '" stroke-width="1.500" fill="none"/>'
      + W(82, 72, 26, 18) + W(252, 72, 26, 18) + W(126, 54, 20, 16) + W(170, 54, 20, 16) + W(214, 54, 20, 16) + W(125, 80, 32, 24) + bots(133, 103, [['round', 0, '#ff8a5a', 0.32], ['cone', 15, '#7fd0ff', 0.32]]) + W(203, 80, 32, 24) + bots(211, 103, [['gems', 0, '#d08aff', 0.3], ['tall', 14, '#8ee08a', 0.32]]) + door(172, 111, '#7a3a50') + sign(60, 88) + lamp(164, 86) + lamp(196, 86) + smoke(100, 24, '#a0e8ff') + smoke(268, 26, '#ffb0d8');
  }
  // верх рисунка — до −24: у башни шпиль
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -24 360 156" width="360" height="156">' + s + '</svg>';
}
const shopTier = (rk) => (rk < 2 ? 0 : rk < 5 ? 1 : rk < 9 ? 2 : 3);
const shopScene = (ph, rk) => '<div class="street ' + skin('town-' + ph, () => townSvg(ph)) + '" aria-hidden="true"><i class="' + skin('shop-' + ph + shopTier(rk), () => shopSvg(ph, shopTier(rk))) + '"></i></div>';
// прилавок за спиной посетителя
function counterSvg() {
  const R = seedRnd(77), K = ['jar', 'round', 'cone', 'tall', 'books', 'jar', 'gems', 'pile'], C = ['#7ad0ff', '#8ee08a', '#ffb45a', '#d08aff', '#ff7a8a', '#6ae0c8'];
  let s = ''; for (const y of [54, 112]) { s += spShelf(-10, 370, y); for (let x = 22, i = 0; x < 350; x += 45, i++) s += spPut(K[Math.floor(R() * K.length)], x, y, C[Math.floor(R() * C.length)], 0.78); }
  return svgImg(360, 120, '<defs>' + lg('spWood', [[0, '#8a5830'], [1, '#3f2413']]) + lg('w', [[0, '#2c1c12'], [1, '#3a2618']]) + rg('g', '#ffb45a', 0.4) + '</defs><rect width="360" height="120" fill="url(#w)"/>' + s + '<ellipse cx="180" cy="40" rx="180" ry="100" fill="url(#g)"/><rect width="360" height="120" fill="#120b07" opacity=".38"/>');
}

// ---------- места походов ----------
const pine = (x, y, h, c) => '<path d="M' + x + ' ' + (y - h) + 'l' + h * 0.2 + ' ' + h * 0.34 + 'h-' + h * 0.08 + 'l' + h * 0.17 + ' ' + h * 0.3 + 'h-' + h * 0.09 + 'l' + h * 0.17 + ' ' + h * 0.3 + 'h-' + h * 0.74 + 'l' + h * 0.17 + '-' + h * 0.3 + 'h-' + h * 0.09 + 'l' + h * 0.17 + '-' + h * 0.3 + 'h-' + h * 0.08 + 'z" fill="' + c + '"/>';
const LAND = {
  les() {
    const R = seedRnd(4); let a = '', b = '', c = '';
    for (let i = 0; i < 17; i++) a += pine(i * 23 - 4, 86 + R() * 5, 34 + R() * 16, '#5f9a78');
    for (let i = 0; i < 12; i++) if (i !== 6) b += pine(i * 32 + R() * 8, 104, 50 + R() * 18, '#2f6350');
    for (const [x, h] of [[8, 88], [44, 72], [318, 78], [352, 92]]) c += pine(x, 124, h, '#16352c');
    return skyG('k', '#16323c', '#4f8f78', '#e6ecae') + '@' + glowAt(204, 62, 60, '#fff6c0', 0.16) + '<circle cx="204" cy="62" r="13" fill="#fffbe0"/>' + a + b + '<path d="M0 100q90-10 180-3t180-3v26H0z" fill="#274f3a"/><path d="M196 97q-22 9 2 14t-30 12h52q14-8-2-13t-10-13z" fill="#b8a878" opacity=".75"/>' + c
      + '<g><path d="M106 118v-7h5v7z" fill="#f0e4cc"/><path d="M100 112a8.500 7 0 0 1 17 0z" fill="#d8402f"/><circle cx="105" cy="109" r="1.200" fill="#fff"/><circle cx="110" cy="107.500" r="1.300" fill="#fff"/><path d="M121 119v-5h4v5z" fill="#f0e4cc"/><path d="M117.500 115a5.500 4.500 0 0 1 11 0z" fill="#d8402f"/></g>';
  },
  boloto() {
    const tree = (x, h, k) => '<path d="M' + x + ' 104V' + (104 - h) + 'M' + x + ' ' + (104 - h * 0.45) + 'q' + 14 * k + '-6 ' + 20 * k + '-20M' + x + ' ' + (104 - h * 0.65) + 'q' + -10 * k + '-5 ' + -15 * k + '-16M' + (x + 12 * k) + ' ' + (104 - h * 0.45 - 9) + 'l' + 11 * k + ' 1" stroke="#1c231a" stroke-width="4.500" stroke-linecap="round" fill="none"/>';
    const cat = (x, y) => '<path d="M' + x + ' ' + y + 'q-2-14 1-26" stroke="#5a7038" stroke-width="1.800" fill="none"/><rect x="' + (x - 1.200) + '" y="' + (y - 34) + '" width="4.500" height="11" rx="2.200" fill="#6a4226"/>';
    return skyG('k', '#1b2a2a', '#57705a', '#c3c27a') + '@' + ridge([[0, 72], [60, 66], [130, 74], [210, 64], [300, 72], [360, 68]], '#48604a') + '<path d="M0 84h360v36H0z" fill="#3a5244"/><path d="M0 92h360v28H0z" fill="#26392f"/><g fill="#d8e0b0" opacity=".17"><ellipse cx="80" cy="82" rx="100" ry="5"/><ellipse cx="270" cy="88" rx="120" ry="5"/><ellipse cx="180" cy="74" rx="90" ry="4"/></g>' + tree(56, 70, 1) + tree(310, 82, -1) + tree(262, 46, 1)
      + [[150, 70], [204, 84], [116, 88]].map(([x, y]) => glowAt(x, y, 17, '#b8ffb0', 0.2) + '<circle cx="' + x + '" cy="' + y + '" r="3" fill="#f2ffe0"/><ellipse cx="' + x + '" cy="' + (y + 22) + '" rx="9" ry="1.500" fill="#b8ffb0" opacity=".45"/>').join('') + [18, 26, 92, 100, 338, 346, 330].map((x, i) => cat(x, 120 - (i % 2) * 5)).join('') + '<g fill="#5f8a4a"><ellipse cx="178" cy="112" rx="14" ry="3"/><ellipse cx="226" cy="106" rx="10" ry="2.200"/></g>';
  },
  gory() {
    return skyG('k', '#23345e', '#7a96cc', '#ffd9b8') + '@' + glowAt(96, 50, 40, '#fff0d8', 0.16) + '<circle cx="96" cy="50" r="10" fill="#fff6e4"/>' + ridge([[0, 80], [40, 52], [70, 70], [120, 40], [160, 72], [230, 44], [280, 76], [330, 50], [360, 74]], '#93a6cc') + '<path d="M96 120l78-104 30 38 14-14 68 80z" fill="#5a6a92"/><path d="M174 16l30 38 14-14 68 80h-70l-20-46z" fill="#3f4c74"/><path d="M174 16l-26 35 11 5 8-7 9 10 9-8 12 7 7-4zM218 40l-9 9 6 7 7-6 9 6z" fill="#f4f8ff"/><path d="M174 16l30 38-7 4-12-7-6 5z" fill="#c8d6ee"/>'
      + '<path d="M0 96l40-26 34 24 26-16 44 30h216v12H0z" fill="#34405f"/><path d="M240 120l58-42 24 18 14-8 24 14v18z" fill="#2a3450"/><path d="M298 78l-17 12 8 4 8-5 9 6 8-4z" fill="#dfe8f6"/><path d="M52 32q7-6 12 0 5-6 12 0-7-1.500-12 3.500Q59 30.500 52 32z" fill="#1f2a44"/>' + pine(20, 120, 26, '#1c2a3a') + pine(38, 122, 20, '#1c2a3a') + pine(344, 122, 28, '#182434');
  },
  more() {
    const wv = (y, c, o) => { let d = 'M-20 ' + y; for (let i = 0; i < 20; i++) d += 'q10-5 20 0'; return '<path d="' + d + 'V120H-20z" fill="' + c + '" opacity="' + (o || 1) + '"/>'; };
    return skyG('k', '#1d4a76', '#5fb0cc', '#ffe6b4') + '@' + glowAt(250, 60, 46, '#fff2c8', 0.2) + '<circle cx="250" cy="60" r="14" fill="#fffbe8"/><g fill="#fff" opacity=".5"><path d="M30 26q16-9 30 0t32 0v4H30zM150 18q12-7 24 0t24 0v3h-48z"/></g><rect y="66" width="360" height="54" fill="#2f86a8"/><g fill="#fff4cc" opacity=".55"><rect x="236" y="70" width="28" height="2"/><rect x="230" y="76" width="40" height="2"/><rect x="240" y="82" width="22" height="2"/></g>'
      + '<g transform="translate(120 74)"><path d="M-17 0h34l-6 8h-22z" fill="#6a3f24"/><path d="M0-34V0" stroke="#4a2c18" stroke-width="2"/><path d="M2-32q18 10 14 28H2zM-2-26q-13 8-11 22h11z" fill="#fff4e0"/></g>' + wv(84, '#277596') + wv(94, '#1f6484') + '<path d="M0 108q70-12 150-5t210-7v24H0z" fill="#e2c78e"/><path d="M0 106q70-12 150-5t210-7" stroke="#fff" stroke-opacity=".8" stroke-width="2.500" fill="none"/><g transform="translate(66 113)"><path d="M0 0q-12-3-11-10 5-2 11 1 6-3 11-1 1 7-11 10z" fill="#ff9a86"/><path d="M0 0v-9M0 0l-6-9M0 0l6-9" stroke="#c85a48" stroke-width="1"/></g><path d="M306 114c-6-10 2-14 0-24M306 104c5-3 4-8 9-10M306 108c-5-2-6-6-10-7" stroke="#ff6a6a" stroke-width="3" stroke-linecap="round" fill="none"/>';
  },
  ruiny() {
    const col = (x, h, br) => '<rect x="' + (x - 7) + '" y="' + (104 - h) + '" width="14" height="' + h + '" fill="#8f7f88"/><path d="M' + (x + 1) + ' ' + (104 - h) + 'h6v' + h + 'h-6z" fill="#5f5262"/><path d="M' + (x - 3) + ' ' + (106 - h) + 'v' + (h - 4) + '" stroke="#b8a8ae" stroke-width="1.200"/>' + (br ? '<path d="M' + (x - 7) + ' ' + (104 - h) + 'l4-6 4 5 3-4 3 5z" fill="#8f7f88"/>' : '<rect x="' + (x - 10) + '" y="' + (99 - h) + '" width="20" height="6" fill="#a08f97"/>') + '<rect x="' + (x - 10) + '" y="101" width="20" height="5" fill="#a08f97"/>';
    return skyG('k', '#1a1638', '#5f3f74', '#f0a888') + '@' + starsSvg(seedRnd(6), 22, 44) + glowAt(290, 34, 32, '#fff0dc', 0.14) + '<circle cx="290" cy="34" r="12" fill="#fff4e0"/>' + ridge([[0, 86], [70, 74], [150, 84], [240, 72], [360, 86]], '#4f3a66') + '<path d="M136 104V60a28 28 0 0 1 56 0v44h-11V61a17 17 0 0 0-34 0v43z" fill="#7a6a78"/><path d="M164 32a28 28 0 0 1 28 28v44h-11V61a17 17 0 0 0-17-18z" fill="#574a60"/><path d="M147 104V61a17 17 0 0 1 34 0v43z" fill="#ffcf8a" opacity=".22"/>' + col(60, 62) + col(96, 40, 1) + col(232, 70) + col(262, 30, 1) + '<path d="M52 37h188" stroke="#000" stroke-opacity="0"/><path d="M0 104q90-6 180 0t180-2v18H0z" fill="#2f2440"/><g fill="#4a7a4a"><path d="M233 36q8 10 3 22t5 20q-10-6-8-20t-4-20z"/><path d="M58 44q-8 12-2 22t-4 16q-6-10 0-20t-2-16z"/></g><g fill="#6a5a6a"><path d="M116 108l10-8 12 3 4 7zM282 110l8-7 11 3 3 6z"/></g>';
  },
  vulkan() {
    return skyG('k', '#1c0d1a', '#74232a', '#ff9a4a') + '@' + '<g fill="#3a1a22"><ellipse cx="176" cy="18" rx="34" ry="13" opacity=".9"/><ellipse cx="206" cy="8" rx="44" ry="14" opacity=".8"/><ellipse cx="150" cy="4" rx="36" ry="12" opacity=".7"/></g>' + glowAt(180, 38, 44, '#ffb04a', 0.25) + '<path d="M60 112l88-72q8 6 16 1t16 2 16-3l100 72z" fill="#3d1f24"/><path d="M196 40l100 72h-90l-24-40z" fill="#26131a"/><path d="M148 40q8 6 16 1t16 2 16-3q-4-6-24-6t-24 6z" fill="#ffd27a"/><path d="M166 41q-2 18-14 30t-6 24-18 20M182 43q2 14 12 24t2 22 22 24" stroke="#ff7a24" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M166 41q-2 18-14 30t-6 24M182 43q2 14 12 24t2 22" stroke="#ffd98a" stroke-width="2" stroke-linecap="round" fill="none"/>'
      + '<path d="M180 36q-4-14 2-24M168 36q-10-8-12-18M194 36q8-8 10-16" stroke="#ffc04a" stroke-width="2.600" stroke-linecap="round" fill="none"/><g fill="#ffd27a"><circle cx="134" cy="22" r="1.800"/><circle cx="226" cy="26" r="1.800"/><circle cx="212" cy="12" r="1.300"/><circle cx="148" cy="10" r="1.400"/><circle cx="246" cy="44" r="1.300"/><circle cx="110" cy="40" r="1.300"/></g><path d="M0 104l40-14 50 16 60-6 70 8 70-10 70 8v14H0z" fill="#1a0d12"/><path d="M96 114q60-8 170 0" stroke="#ff7a24" stroke-width="3" opacity=".7" fill="none"/>';
  },
};
const landSkin = (id) => skin('land-' + id, () => { const [d, s] = LAND[id]().split('@'); return svgImg(360, 120, '<defs>' + d + '</defs><rect width="360" height="120" fill="url(#k)"/>' + s, 'xMidYMid slice'); });

const landMed = (p, cls) => '<span class="med face ' + cls + '" style="--c:' + p.c + '"><i class="lm ' + landSkin(p.id) + '"></i></span>';

// ---------- грядка: ящик с землёй; st 0 — пусто, 1–2 — ростки, 3 — созрело ----------
function bedSvg(st) {
  const R = seedRnd(st + 2), leaf = (x, y, a, l, c) => '<ellipse transform="translate(' + x + ' ' + y + ') rotate(' + a + ')" cx="' + l / 2 + '" rx="' + l / 2 + '" ry="' + l * 0.24 + '" fill="' + c + '"/>';
  let p = '';
  if (st === 1) for (const x of [30, 60, 90]) p += '<path d="M' + x + ' 58v-9" stroke="#7fc05a" stroke-width="2.200"/>' + leaf(x, 50, -35, 11, '#9ade72') + leaf(x, 50, -145, 11, '#7fc05a');
  if (st === 2) for (const x of [28, 60, 92]) p += '<path d="M' + x + ' 58q-2-12 0-24" stroke="#5f9a42" stroke-width="2.600" fill="none"/>' + [[52, -25, 15], [52, -155, 15], [43, -40, 14], [43, -140, 14], [36, -70, 12], [36, -110, 12]].map(([y, a, l], i) => leaf(x, y, a, l, i % 2 ? '#5f9a42' : '#8fd066')).join('');
  if (st === 3) for (const x of [24, 60, 96]) for (let i = 0; i < 9; i++) p += leaf(x, 56, -15 - i * 19, 22 + R() * 8, i % 2 ? '#4f8a3a' : '#7fc458');
  let dirt = ''; for (let i = 0; i < 26; i++) dirt += '<ellipse cx="' + (12 + R() * 96).toFixed(0) + '" cy="' + (57 + R() * 9).toFixed(0) + '" rx="' + (1.500 + R() * 2.500).toFixed(1) + '" ry="1.300" fill="' + (R() < 0.5 ? '#2a180d' : '#7a5232') + '"/>';
  return svgImg(120, 92, '<defs>' + lg('w', [[0, '#9a6538'], [1, '#4a2c18']]) + '</defs><ellipse cx="60" cy="88" rx="56" ry="4" fill="#000" opacity=".4"/><ellipse cx="60" cy="61" rx="53" ry="9" fill="#4a2f1c"/><path d="M8 60q13-6 26 0t26 0 26 0 26 0" stroke="#6a4528" stroke-width="3" fill="none"/>' + dirt + p + '<path d="M4 62h112v24H4z" fill="url(#w)"/><path d="M4 74h112M42 62v24M80 62v24" stroke="#2f1a0d" stroke-width="1.600"/><path d="M4 63h112" stroke="#ffcf96" stroke-opacity=".5" stroke-width="1.500"/><g fill="#d9a066"><circle cx="9" cy="68" r="1.300"/><circle cx="9" cy="80" r="1.300"/><circle cx="111" cy="68" r="1.300"/><circle cx="111" cy="80" r="1.300"/></g>');
}
const bedSkin = (st) => skin('bed' + st, () => bedSvg(st));

// ---------- полка главы «Головоломок»: от простых банок ученика до сокровищ магистра ----------
const CHAP_ITEMS = [['jar', 'pile', 'candle', 'mortar', 'jar', 'books', 'jar'], ['cone', 'jar', 'candle', 'books', 'round', 'mortar', 'tall'], ['tall', 'jar', 'jar', 'candle', 'round', 'jar', 'tall'], ['round', 'gems', 'cone', 'candle', 'books', 'round', 'hour'], ['gems', 'hour', 'round', 'candle', 'books', 'gems', 'cone'], ['gems', 'round', 'candle', 'gems', 'candle', 'round', 'gems']];
const CHAP_C = ['#e0a05a', '#7ad0a0', '#7ab8ff', '#c08aff', '#ff8ab0', '#ffd27a'];
const chapSkin = (c) => skin('chap' + c, () => {
  let s = spShelf(-10, 370, 58);
  CHAP_ITEMS[c].forEach((k, i) => { const x = 28 + i * 51; s += (k === 'candle' ? '<circle cx="' + x + '" cy="24" r="42" fill="url(#g)"/>' : '') + spPut(k, x, 58, i % 2 ? CHAP_C[c] : CHAP_C[(c + i) % 6], 0.86) + (k === 'candle' ? '<ellipse cx="' + x + '" cy="26" rx="3" ry="6.500" fill="#ffd98a"/>' : ''); });
  return svgImg(360, 70, '<defs>' + lg('spWood', [[0, '#8a5830'], [1, '#3f2413']]) + rg('g', '#ffae52', 0.7) + lg('w', [[0, '#1d130d'], [1, '#332115']]) + '</defs><rect width="360" height="70" fill="url(#w)"/>' + s, 'xMidYMid slice');
});
