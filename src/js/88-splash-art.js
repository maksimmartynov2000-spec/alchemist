// ===================== Заставка: рисунки =====================
// Мир сцены: 1 единица = u пикселей, начало координат — середина горла котла, x вправо, y вниз.
// Здесь только неподвижные рисунки (SVG без внутренних анимаций); двигает их 90-splash.js через transform и opacity.
const SP_STAR = 'M0-10Q1.2-1.2 10 0 1.2 1.2 0 10-1.2 1.2-10 0-1.2-1.2 0-10z';

// небо за окном: своё у каждой сцены
const SP_SKY = {
  ship: { g: ['#0b1636', '#24427a', '#6f8fbe'], moon: [38, -262, 17] },
  hrupka: { g: ['#14213f', '#3f6190', '#a8c3da'], moon: [-44, -268, 12], hills: '#dfeaf2', snow: 1 },
  pozol: { g: ['#2b1a3c', '#8f4238', '#f3ab58'], sun: [0, -190, 24] },
  greza: { g: ['#1a1036', '#55306f', '#c678ae'], moon: [44, -266, 15, 1], aurora: 1 },
  chasy: { g: ['#0b1c2a', '#235560', '#7fb8a6'], moon: [-46, -258, 14, 1], tower: 1 },
  magist: { g: ['#0f0a22', '#3a2150', '#b57b3c'], stars: 1 },
};

// ---------- предметы на полках: низ в точке (0, 0), вверх — минус ----------
const SP_GL = 'fill="#cfe4ea" fill-opacity=".09" stroke="#dcebf0" stroke-opacity=".42" stroke-width="1.3"';
const spGlow = (c, y, r) => '<circle cy="' + y + '" r="' + r + '" fill="' + c + '" opacity=".07"/><circle cy="' + y + '" r="' + r * 0.72 + '" fill="' + c + '" opacity=".09"/>';
const SP_ITEM = {
  round: (c) => spGlow(c, -19, 36) + '<path d="M-18.6-23a19 19 0 1 0 37.2 0z" fill="' + c + '" opacity=".8"/><ellipse cy="-23" rx="18.4" ry="3" fill="#fff" opacity=".28"/><path d="M-5-52v14.5a19 19 0 1 0 10 0V-52z" ' + SP_GL + '/><path d="M-6-57h12l-1.5 9h-9z" fill="#9a6a42"/><path d="M-12-28q1-7 7-9" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" fill="none"/>',
  cone: (c) => spGlow(c, -12, 30) + '<path d="M-12.5-16-19-4q-1.5 4 4 4h30q5.5 0 4-4L12.5-16z" fill="' + c + '" opacity=".8"/><ellipse cy="-16" rx="12.5" ry="2.3" fill="#fff" opacity=".28"/><path d="M-5-46v16L-19-4q-1.5 4 4 4h30q5.5 0 4-4L5-30v-16zM-7-46H7" ' + SP_GL + '/><path d="M-6-27-13-12" stroke="#fff" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>',
  tall: (c) => spGlow(c, -20, 30) + '<path d="M-9 0v-34H9V0z" fill="' + c + '" opacity=".74"/><path d="M-9 0v-40q0-7 5-9v-9h8v9q5 2 5 9V0z" ' + SP_GL + '/><path d="M-5-64H5l-1 8h-8z" fill="#9a6a42"/><path d="M-5.5-6v-28" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/><path d="M-9-24H9v12H-9z" fill="#e6d2a4" opacity=".85"/>',
  jar: (c) => '<path d="M-14-26h28V-4q0 4-4 4h-20q-4 0-4-4z" fill="' + c + '" opacity=".7"/><rect x="-15" y="-36" width="30" height="36" rx="6" ' + SP_GL + '/><rect x="-13" y="-43" width="26" height="8" rx="2.5" fill="#a8693c"/><path d="M-13-41h26" stroke="#ffd9a0" stroke-opacity=".5"/><rect x="-9" y="-22" width="18" height="12" rx="1.5" fill="#e6d2a4" opacity=".88"/><path d="M-5.5-17.5h11M-5.5-14h7" stroke="#6a4a2a" stroke-width="1.2"/>',
  books: () => [['#6e2f2a', 42, 9], ['#2f4a45', 48, 8], ['#7a5a2a', 38, 11], ['#3a3560', 45, 8], ['#5a2f4a', 40, 9]].map((b, i, a) => { const x = -23 + a.slice(0, i).reduce((s, q) => s + q[2] + 0.4, 0); return '<rect x="' + x + '" y="-' + b[1] + '" width="' + b[2] + '" height="' + b[1] + '" rx="1.2" fill="' + b[0] + '"/><path d="M' + (x + 1.2) + '-' + (b[1] - 6) + 'h' + (b[2] - 2.4) + 'M' + (x + 1.2) + '-8h' + (b[2] - 2.4) + '" stroke="#e2b864" stroke-opacity=".7" stroke-width="1.5"/><path d="M' + (x + 0.8) + '-' + (b[1] - 1) + 'V-1" stroke="#fff" stroke-opacity=".13"/>'; }).join(''),
  pile: () => '<rect x="-24" y="-10" width="48" height="10" rx="2" fill="#5a2a26"/><rect x="-20" y="-19" width="43" height="9" rx="2" fill="#2c4742"/><rect x="-23" y="-27" width="40" height="8" rx="2" fill="#6a4c24"/><path d="M-22-5h9M-18-14.5h8M-21-23h8" stroke="#e2b864" stroke-opacity=".75" stroke-width="1.5"/><path d="M14-8h9M13-17h9M8-25h8" stroke="#eadfc4" stroke-opacity=".55" stroke-width="3"/>',
  candle: () => '<path d="M-12 0q0-5 12-5t12 5z" fill="#8a5a34"/><path d="M-5.5-4v-24q5.5-3 11 0v24z" fill="#e9d7b2"/><path d="M5.5-26v10q-2.5 2-3-2v-9z" fill="#fff3d6"/><path d="M-5.5-4v-24l3 -1v25z" fill="#b89a70" opacity=".6"/><path d="M0-29v-4" stroke="#3a2a1e" stroke-width="1.5"/>',
  hour: (c) => '<path d="M-13 0h26v-4h-26zM-13-46h26v-4h-26z" fill="#a8693c"/><path d="M-9-4q0-13 7-19 2-2 0-4-7-6-7-19H9q0 13-7 19-2 2 0 4 7 6 7 19z" ' + SP_GL + '/><path d="M-8-4q1-9 8-10 7 1 8 10zM-5.5-36h11q-1.5 6-5.5 10-4-4-5.5-10z" fill="' + c + '" opacity=".9"/><path d="M0-26v12" stroke="' + c + '" stroke-width="1.2"/><path d="M-12-4v-42M12-4v-42" stroke="#8a5430" stroke-width="2"/>',
  gems: (c) => spGlow(c, -18, 34) + '<path d="M-14 0-20-18-13-27-6-17-7 0z" fill="' + c + '" opacity=".55"/><path d="M-7 0-8-33 1-46 9-32 7 0z" fill="' + c + '" opacity=".8"/><path d="M8 0 10-20 17-27 21-16 15 0z" fill="' + c + '" opacity=".6"/><path d="M1-46 0-30-7 0M0-30l9-2M-13-27l-1 10M17-27l-2 10" stroke="#fff" stroke-opacity=".5" fill="none"/>',
  mortar: () => '<path d="M-19-22h38q-2 14-11 17v5H-8v-5q-9-3-11-17z" fill="#6c655e"/><ellipse cy="-22" rx="19" ry="4" fill="#3c3732"/><path d="M4-22 18-44" stroke="#9b8f82" stroke-width="5" stroke-linecap="round"/><path d="M-15-16q2 7 7 9" stroke="#fff" stroke-opacity=".22" stroke-width="2" fill="none" stroke-linecap="round"/>',
};
const spPut = (k, x, y, c, s) => '<g transform="translate(' + x + ' ' + y + ')' + (s ? ' scale(' + s + ')' : '') + '">' + SP_ITEM[k](c) + '</g>';

// камни стены: узор 240×108, три ряда
function spStones() {
  const R = seedRnd(7); let s = '';
  [[0, 62, 121, 178], [31, 84, 150, 206], [12, 74, 130, 190]].forEach((xs, r) => xs.forEach((x, i) => {
    const w = (xs[i + 1] || xs[0] + 240) - x - 3, l = 12 + R() * 5, y = r * 36 + 1.5;
    const fill = 'hsl(' + Math.round(22 + R() * 8) + ' 17% ' + l.toFixed(1) + '%)';
    const one = (X) => '<rect x="' + X + '" y="' + y + '" width="' + w + '" height="33" rx="7" fill="' + fill + '"/><path d="M' + (X + 7) + ' ' + (y + 1) + 'h' + (w - 14) + '" stroke="#ffdcae" stroke-opacity=".07" stroke-width="1.5"/>';
    s += one(x) + (x + w > 240 ? one(x - 240) : '');
  }));
  return '<pattern id="spW" width="240" height="108" patternUnits="userSpaceOnUse"><rect width="240" height="108" fill="#0f0a08"/>' + s + '</pattern>';
}
const spShelf = (x0, x1, y) => '<rect x="' + x0 + '" y="' + (y + 9) + '" width="' + (x1 - x0) + '" height="13" fill="#000" opacity=".3"/><rect x="' + x0 + '" y="' + y + '" width="' + (x1 - x0) + '" height="10" rx="1.5" fill="url(#spWood)"/><path d="M' + x0 + ' ' + (y + 0.8) + 'H' + x1 + '" stroke="#e0a468" stroke-opacity=".55" stroke-width="1.4"/>';
const spHerb = (x, y, c, n) => { let s = '<path d="M' + x + ' ' + (y - 34) + 'V' + y + '" stroke="#a88a5c" stroke-width="1.3"/>'; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 1.15, L = 40 + (i % 3) * 7, X = x + Math.sin(a) * L, Y = y + Math.cos(a) * L; s += '<path d="M' + x + ' ' + y + 'Q' + (x + Math.sin(a) * L * 0.3) + ' ' + (y + L * 0.5) + ' ' + X.toFixed(1) + ' ' + Y.toFixed(1) + '" stroke="' + c + '" stroke-width="1.6" fill="none"/>'; for (let k = 2; k < 6; k++) { const t = k / 5.2; s += '<ellipse transform="translate(' + (x + Math.sin(a) * L * t).toFixed(1) + ' ' + (y + Math.cos(a) * L * t).toFixed(1) + ') rotate(' + (-a * 57 + (k % 2 ? 38 : -38)).toFixed(0) + ')" rx="2.3" ry="5.5" fill="' + c + '"/>'; } } return s + '<rect x="' + (x - 5) + '" y="' + (y - 3) + '" width="10" height="7" rx="2" fill="#b08a54"/>'; };

// вид из окна
function spView(S) {
  const [a, b, c] = S.g, R = seedRnd(31);
  let s = '<linearGradient id="spSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset=".6" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient><rect x="-100" y="-330" width="200" height="240" fill="url(#spSky)"/>';
  for (let i = 0; i < (S.sun ? 14 : 38); i++) s += '<circle cx="' + (R() * 190 - 95).toFixed(1) + '" cy="' + (-322 + R() * 150).toFixed(1) + '" r="' + (0.5 + R() * 0.9).toFixed(2) + '" fill="#fff" opacity="' + (0.35 + R() * 0.6).toFixed(2) + '"/>';
  if (S.aurora) s += '<path d="M-100-190q40-60 84-34t116-52v34q-60 46-112 28t-88 44z" fill="#8affd8" opacity=".17"/><path d="M-100-160q50-50 96-28t104-40v26q-60 36-108 22t-92 38z" fill="#ff9ae0" opacity=".2"/>';
  if (S.stars) { const P = [[-72, -236], [-44, -276], [-6, -262], [30, -290], [62, -254], [80, -214]]; s += '<path d="M' + P.map((p) => p.join(' ')).join('L') + '" stroke="#ffe2a8" stroke-opacity=".55" stroke-width="1" fill="none"/>' + P.map((p) => '<path d="' + SP_STAR + '" transform="translate(' + p.join(' ') + ') scale(.62)" fill="#fff2cf"/>').join(''); }
  if (S.sun) s += '<circle cx="0" cy="' + S.sun[1] + '" r="78" fill="#ffd080" opacity=".12"/><circle cx="0" cy="' + S.sun[1] + '" r="50" fill="#ffd890" opacity=".22"/><circle cx="0" cy="' + S.sun[1] + '" r="' + S.sun[2] + '" fill="#fff0c0"/><path d="M-100-186q40-12 78-2t60-4 62 4v7q-40 8-74 1t-60 3-66-2zM-60-222q26-8 50 0t54-2v5q-30 7-52 2t-52 1z" fill="#ffb27a" opacity=".45"/>';
  if (S.moon) { const [x, y, r, cr] = S.moon; s += '<circle cx="' + x + '" cy="' + y + '" r="' + r * 3.1 + '" fill="#dfeaff" opacity=".08"/><circle cx="' + x + '" cy="' + y + '" r="' + r * 1.9 + '" fill="#dfeaff" opacity=".13"/>' + (cr ? '<path d="M' + (x + r * 0.35) + ' ' + (y - r) + 'a' + r + ' ' + r + ' 0 1 0 ' + r * 0.6 + ' ' + r * 1.55 + 'a' + r * 0.86 + ' ' + r * 0.86 + ' 0 0 1-' + r * 0.6 + '-' + r * 1.55 + 'z" fill="#fdf6e0"/>' : '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fbf6e6"/><circle cx="' + (x - r * 0.3) + '" cy="' + (y - r * 0.2) + '" r="' + r * 0.22 + '" fill="#d9d3c4" opacity=".7"/><circle cx="' + (x + r * 0.3) + '" cy="' + (y + r * 0.35) + '" r="' + r * 0.16 + '" fill="#d9d3c4" opacity=".7"/>'); }
  const far = S.hills || '#1a1a34', near = S.hills ? '#6f8dad' : '#100e20';
  s += '<path d="M-100-140-66-168-40-146-8-176 24-148 56-170 100-138v50h-200z" fill="' + far + '" opacity="' + (S.hills ? 0.75 : 0.55) + '"/>';
  if (S.tower) s += '<path d="M44-92v-92l14-26 14 26v92z" fill="#0c1520"/><circle cx="58" cy="-168" r="9" fill="#ffe2a0"/><path d="M58-174v6l4 3" stroke="#3a2a14" stroke-width="1.6" fill="none"/>';
  s += '<path d="M-100-112q24-14 46-6l2-14 9-9 9 9v14q22-8 40 0l3-20 11-11 11 11 2 16q26-6 67 2v30h-200z" fill="' + near + '"/>';
  for (const p of [[-45, -126], [-39, -126], [12, -128], [20, -128], [16, -118], [70, -104], [-76, -104]]) s += '<rect x="' + p[0] + '" y="' + p[1] + '" width="3" height="4.5" fill="#ffd27a" opacity=".9"/>';
  return s;
}

// комната целиком; vb — видимая часть мира [x, y, ширина, высота]
function spRoom(scene, vb) {
  const [X, Y, W, H] = vb, X2 = X + W, S = SP_SKY[scene] || SP_SKY.ship, R = seedRnd(19);
  const cols = ['#7ad0ff', '#8ee08a', '#ffb45a', '#d08aff', '#ff7a8a', '#6ae0c8', '#ffe07a'];
  let far = '';
  // дальние полки (видны на планшете и компьютере)
  for (const sd of [-1, 1]) for (const y of [-335, -215, -95]) {
    for (let x = 222, i = 0; x < 900; x += 44 + R() * 16, i++) {
      if (x * sd < X - 40 || x * sd > X2 + 40) { R(); R(); continue; }
      const kinds = ['round', 'books', 'cone', 'jar', 'tall', 'pile', 'gems', 'books', 'hour', 'mortar'];
      far += spPut(kinds[Math.floor(R() * kinds.length)], sd * x, y, cols[Math.floor(R() * cols.length)], 0.92);
    }
  }
  const arch = 'M-95-95v-130a95 95 0 0 1 190 0v130z';
  let vous = '';
  for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; vous += 'M' + (Math.cos(a) * 97).toFixed(1) + ' ' + (-225 - Math.sin(a) * 97).toFixed(1) + 'L' + (Math.cos(a) * 119).toFixed(1) + ' ' + (-225 - Math.sin(a) * 119).toFixed(1); }
  for (let y = -190; y < -100; y += 34) vous += 'M97 ' + y + 'h22M-97 ' + y + 'h-22';
  let lead = '';
  for (let i = -8; i <= 12; i++) lead += 'M' + (i * 28 - 100) + '-330l160 250M' + (i * 28 + 40) + '-330l-160 250';
  let planks = '';
  for (let i = -16; i <= 16; i++) planks += 'M' + i * 46 + ' 190L' + i * 120 + ' 520';
  return '<svg class="sp-room" viewBox="' + vb.map((v) => v.toFixed(2)).join(' ') + '" preserveAspectRatio="none" aria-hidden="true"><defs>' + spStones()
    + '<linearGradient id="spWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5830"/><stop offset="1" stop-color="#3f2413"/></linearGradient>'
    + '<linearGradient id="spBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c110a"/><stop offset=".8" stop-color="#4a2d19"/><stop offset="1" stop-color="#24150c"/></linearGradient>'
    + '<linearGradient id="spFloor" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="330"><stop offset="0" stop-color="#3c2616"/><stop offset="1" stop-color="#120b07"/></linearGradient>'
    + '<radialGradient id="spWarm" gradientUnits="userSpaceOnUse" cx="0" cy="150" r="430"><stop offset="0" stop-color="#ff9a44" stop-opacity=".42"/><stop offset=".45" stop-color="#e07a30" stop-opacity=".14"/><stop offset="1" stop-color="#e07a30" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="spCool" gradientUnits="userSpaceOnUse" cx="0" cy="-210" r="260"><stop offset="0" stop-color="' + S.g[2] + '" stop-opacity=".34"/><stop offset="1" stop-color="' + S.g[2] + '" stop-opacity="0"/></radialGradient>'
    + '<linearGradient id="spRay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + S.g[2] + '" stop-opacity=".05"/><stop offset="1" stop-color="' + S.g[2] + '" stop-opacity="0"/></linearGradient>'
    + '<clipPath id="spWin"><path d="' + arch + '"/></clipPath></defs>'
    // стена, потолочная балка
    + '<rect x="' + X + '" y="' + Y + '" width="' + W + '" height="' + H + '" fill="url(#spW)"/><rect x="' + X + '" y="' + Y + '" width="' + W + '" height="' + H + '" fill="url(#spCool)"/>'
    + '<rect x="' + X + '" y="-1400" width="' + W + '" height="1006" fill="#0b0705"/><rect x="' + X + '" y="-394" width="' + W + '" height="26" fill="url(#spBeam)"/><path d="M' + X + '-369H' + X2 + '" stroke="#c98a50" stroke-opacity=".3"/><rect x="' + X + '" y="-368" width="' + W + '" height="16" fill="#000" opacity=".3"/>'
    // окно
    + '<path d="M-108-88v-137a108 108 0 0 1 216 0v137z" fill="#3b2d24" stroke="#120c09" stroke-width="3"/><path d="' + vous + '" stroke="#150e0a" stroke-width="2.2"/><path d="M-118-100v-125a118 118 0 0 1 236 0" stroke="#ffdcae" stroke-opacity=".12" stroke-width="1.5" fill="none"/>'
    + '<g clip-path="url(#spWin)">' + spView(S) + '<path d="' + lead + '" stroke="#0d0a10" stroke-opacity=".5" stroke-width="1.5"/></g><path d="' + arch + '" fill="none" stroke="#1a110c" stroke-width="7"/><path d="M-91-96v-129a91 91 0 0 1 182 0v129" fill="none" stroke="#c98a50" stroke-opacity=".4" stroke-width="1.3"/>'
    + '<rect x="-128" y="-97" width="256" height="13" rx="2" fill="url(#spWood)"/><path d="M-127-96h254" stroke="#ecb070" stroke-opacity=".6" stroke-width="1.4"/><rect x="-122" y="-84" width="244" height="9" fill="#000" opacity=".35"/>'
    + '<g fill="url(#spRay)">' + [90, 82, 74, 66, 58, 50, 42, 34].map((x) => '<path d="M-' + x + '-84H' + x + 'L' + x * 2.1 + ' 190H-' + x * 2.1 + 'z"/>').join('') + '</g>'
    // полки
    + spShelf(-920, -132, -335) + spShelf(132, 920, -335) + spShelf(-920, -132, -215) + spShelf(132, 920, -215) + spShelf(-920, -140, -95) + spShelf(140, 920, -95)
    + far + spPut('round', -164, -215, '#8ee08a') + spPut('tall', -201, -215, '#ffb45a') + spPut('cone', 158, -215, '#d08aff') + spPut('jar', 196, -215, '#6ae0c8')
    + spPut('pile', -170, -95) + spPut('candle', -174, -122) + spPut('hour', 162, -95, '#ffcf6a') + spPut('gems', 200, -95, '#7ad0ff')
    + spHerb(-152, -334, '#7f9a56', 7) + spHerb(156, -330, '#a58ab8', 7) + spHerb(-262, -338, '#a08a4c', 6) + spHerb(300, -336, '#7f9a56', 7)
    // пол, очаг, утварь у стен
    + '<rect x="' + X + '" y="190" width="' + W + '" height="900" fill="url(#spFloor)"/><path d="' + planks + '" stroke="#0b0604" stroke-opacity=".55" stroke-width="2"/><rect x="' + X + '" y="180" width="' + W + '" height="11" fill="#150d08"/>'
    + '<g transform="translate(-184 200)"><path d="M-36 0v-62h72V0" fill="#3a2314"/><path d="M-42-62h84v-10h-84z" fill="url(#spWood)"/><path d="M-41-71h82" stroke="#ecb070" stroke-opacity=".5" stroke-width="1.3"/><path d="M-26-54h52v24h-52z" fill="#2a180d" stroke="#5a3820"/><circle cy="-42" r="2.6" fill="#d09a5a"/>' + '<g transform="translate(-10 -72)">' + SP_ITEM.mortar() + '</g></g>'
    + '<g transform="translate(186 204)"><path d="M-30 0q-9-39 0-78h60q9 39 0 78z" fill="#4e2f1a"/><path d="M-17 0q-5-39 0-78M0 0v-78M17 0q5-39 0-78" stroke="#22130a" stroke-width="1.6" fill="none"/><path d="M-35-20h70M-35-58h70" stroke="#8a7a6a" stroke-width="5"/><path d="M-34-21.5h68M-34-59.5h68" stroke="#d8c6ae" stroke-opacity=".35"/><ellipse cy="-78" rx="30" ry="6.5" fill="#6e4526"/><g transform="translate(-4 -79)">' + SP_ITEM.candle() + '</g></g>'
    + '<rect x="' + X + '" y="' + Y + '" width="' + W + '" height="' + H + '" fill="url(#spWarm)"/>'
    + '</svg>';
}

// ---------- котёл ----------
const SP_CB = [-140, -40, 280, 240]; // поле рисунков котла в мире
const spSvg = (b, html, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="' + b.join(' ') + '" aria-hidden="true">' + html + '</svg>';
const spCaulBack = () => spSvg(SP_CB, '<defs><linearGradient id="spRim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3119"/><stop offset=".22" stop-color="#e0955a"/><stop offset=".36" stop-color="#ffd9a6"/><stop offset=".55" stop-color="#b56c3c"/><stop offset=".85" stop-color="#6a3a1e"/><stop offset="1" stop-color="#3c2010"/></linearGradient><linearGradient id="spIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0e08"/><stop offset="1" stop-color="#52301a"/></linearGradient></defs>'
  + '<ellipse rx="113" ry="23" fill="url(#spRim)"/><ellipse cy="1" rx="102" ry="17.5" fill="url(#spIn)"/><ellipse cy="5" rx="97" ry="14" fill="#1c3a3a"/><ellipse cy="3" rx="60" ry="6" fill="#6fa8a0" opacity=".25"/>');
const spLiquid = (c, id) => spSvg([-100, -20, 200, 40], '<defs><radialGradient id="' + id + '" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".22" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity=".72"/></radialGradient></defs><ellipse cy="0" rx="97" ry="14" fill="url(#' + id + ')"/><path d="M-84-4q30-9 84-9t84 9" stroke="#fff" stroke-opacity=".35" stroke-width="1.3" fill="none"/>');
// огонь, вода, воздух, земля — знаки стихий на боку котла
const SP_RUNES = '<path d="M-73 104-62 85-51 104zM-31 91-20 110-9 91zM9 110 20 91 31 110zM13.5 103h13M51 85 62 104 73 85zM55.5 92h13"/>';
const spCaulFront = () => spSvg(SP_CB, '<defs><linearGradient id="spBd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#25130a"/><stop offset=".13" stop-color="#6d3d20"/><stop offset=".27" stop-color="#b87343"/><stop offset=".35" stop-color="#dd9e67"/><stop offset=".42" stop-color="#bd7845"/><stop offset=".56" stop-color="#83491f"/><stop offset=".78" stop-color="#4a2814"/><stop offset="1" stop-color="#1b0e07"/></linearGradient><linearGradient id="spSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140904" stop-opacity=".55"/><stop offset=".2" stop-color="#140904" stop-opacity="0"/><stop offset="1" stop-color="#140904" stop-opacity=".82"/></linearGradient></defs>'
  // ножки
  + '<path d="M-80 112q-16 36-14 72h13q0-34 17-60zM80 112q16 36 14 72H81q0-34-17-60z" fill="#2a160b" stroke="#6b3d20" stroke-width="1.5"/>'
  // кольца-ручки
  + '<circle cx="-122" cy="48" r="13" fill="none" stroke="#6a3a1e" stroke-width="6"/><circle cx="-122" cy="47" r="13" fill="none" stroke="#e0a06a" stroke-width="1.6" stroke-opacity=".8"/><circle cx="122" cy="48" r="13" fill="none" stroke="#4a2814" stroke-width="6"/><circle cx="122" cy="47" r="13" fill="none" stroke="#a8683c" stroke-width="1.6" stroke-opacity=".8"/>'
  // тело
  + '<path d="M-107 4a107 22 0 0 0 214 0C131 44 126 96 78 128q-26 14-78 14t-78-14C-126 96-131 44-107 4z" fill="url(#spBd)"/><path d="M-107 4a107 22 0 0 0 214 0C131 44 126 96 78 128q-26 14-78 14t-78-14C-126 96-131 44-107 4z" fill="url(#spSh)"/>'
  // пояс с заклёпками
  + '<clipPath id="spBc"><path d="M-107 4a107 22 0 0 0 214 0C131 44 126 96 78 128q-26 14-78 14t-78-14C-126 96-131 44-107 4z"/></clipPath><g clip-path="url(#spBc)"><path d="M-121 46q60 30 121 30t121-30" stroke="#3a1f10" stroke-width="11" fill="none"/><path d="M-121 42q60 30 121 30t121-30" stroke="#e8a870" stroke-opacity=".55" stroke-width="1.4" fill="none"/><path d="M-120 51q60 30 120 30t120-30" stroke="#0e0704" stroke-opacity=".5" stroke-width="1.6" fill="none"/></g>'
  + [-104, -78, -48, -16, 16, 48, 78, 104].map((x) => '<circle cx="' + x + '" cy="' + (76 - 30 * (x / 121) * (x / 121) * 0.98).toFixed(1) + '" r="3.1" fill="#d99a62"/><circle cx="' + (x - 1) + '" cy="' + (75 - 30 * (x / 121) * (x / 121) * 0.98).toFixed(1) + '" r="1.1" fill="#fff0d6"/>').join('')
  // знаки четырёх стихий
  + '<g fill="none" stroke="#170b05" stroke-width="3.4" stroke-linejoin="round">' + SP_RUNES + '</g><g fill="none" stroke="#f0b47c" stroke-opacity=".35" stroke-width="1" stroke-linejoin="round" transform="translate(0 1.5)">' + SP_RUNES + '</g>'
  // блик и губа
  + '<path d="M-86 26q-14 34 8 68" stroke="#fff0d8" stroke-opacity=".13" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M-90 32q-9 26 4 50" stroke="#fff6e4" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" fill="none"/>'
  + '<path d="M-113 0a113 23 0 0 0 226 0v7a113 23 0 0 1-226 0z" fill="#5b3118"/><path d="M-113 0a113 23 0 0 0 226 0h-11a102 17.5 0 0 1-204 0z" fill="url(#spRim)"/><path d="M-113 2a113 23 0 0 0 226 0" stroke="#ffe3bd" stroke-opacity=".5" stroke-width="1.2" fill="none"/>');
const spRunesLit = (c) => spSvg(SP_CB, '<g fill="none" stroke-linejoin="round"><g stroke="' + c + '" stroke-opacity=".28" stroke-width="9">' + SP_RUNES + '</g><g stroke="' + c + '" stroke-width="3">' + SP_RUNES + '</g><g stroke="#fff" stroke-opacity=".75" stroke-width="1">' + SP_RUNES + '</g></g>');
const spFireLit = () => spSvg(SP_CB, '<defs><radialGradient id="spFl" cx=".5" cy="1.05" r=".62"><stop offset="0" stop-color="#ffc060" stop-opacity=".95"/><stop offset=".45" stop-color="#ff7a24" stop-opacity=".45"/><stop offset="1" stop-color="#ff7a24" stop-opacity="0"/></radialGradient></defs><path d="M-119 60C-116 94-104 110-78 128q26 14 78 14t78-14c26-18 38-34 41-68z" fill="url(#spFl)"/>');

// ---------- огонь ----------
const SP_FLAMES = ['M31 1c3 23 25 38 25 67 0 20-12 31-26 31S4 88 4 68c0-18 12-23 15-41 4 7 6 10 7 15C32 30 32 14 31 1z', 'M22 3c11 15 7 27 17 36 4-5 5-10 4-17 10 13 14 29 13 45-1 20-11 32-26 32S4 88 4 70c0-19 12-26 16-40 2-9 3-18 2-27z'];
// k — неповторимый номер языка; край — оранжевый и прозрачный, сердцевина светится без чёткой границы
const spFlame = (k, sh) => { const d = SP_FLAMES[sh % 2]; return spSvg([0, 0, 60, 100], '<defs><linearGradient id="spF' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3f12" stop-opacity=".1"/><stop offset=".32" stop-color="#ff5a18" stop-opacity=".8"/><stop offset=".72" stop-color="#ff8f2a" stop-opacity=".95"/><stop offset="1" stop-color="#ffb94a" stop-opacity=".55"/></linearGradient><radialGradient id="spG' + k + '" cx=".5" cy=".78" r=".5" gradientTransform="translate(.18 0) scale(.64 1)"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffe184" stop-opacity=".95"/><stop offset=".65" stop-color="#ffb43c" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a24" stop-opacity="0"/></radialGradient></defs>'
  + '<g' + (sh > 1 ? ' transform="matrix(-1 0 0 1 60 0)"' : '') + '><path d="' + d + '" fill="url(#spF' + k + ')"/><path d="' + d + '" fill="url(#spG' + k + ')"/></g>'); };
const spBed = () => spSvg([-100, -20, 200, 40], '<defs><radialGradient id="spBe"><stop offset="0" stop-color="#fff0b0" stop-opacity=".95"/><stop offset=".45" stop-color="#ffab3c" stop-opacity=".75"/><stop offset="1" stop-color="#ff6a1c" stop-opacity="0"/></radialGradient></defs><ellipse rx="98" ry="17" fill="url(#spBe)"/>');
const spLogs = () => spSvg([-130, 150, 260, 60], '<ellipse cy="190" rx="124" ry="15" fill="#0c0704" opacity=".8"/>'
  + '<g transform="rotate(-9 0 182)"><rect x="-84" y="174" width="168" height="16" rx="8" fill="#4a2a17"/><path d="M-76 178H76M-60 184H50" stroke="#1d0f07" stroke-width="1.6"/><ellipse cx="-80" cy="182" rx="6" ry="8" fill="#c98a56"/><ellipse cx="-80" cy="182" rx="3" ry="4.5" fill="none" stroke="#7a4a28"/></g>'
  + '<g transform="rotate(10 0 184)"><rect x="-80" y="176" width="164" height="15" rx="7.5" fill="#5c3620"/><path d="M-66 180H70M-40 186H74" stroke="#23130a" stroke-width="1.6"/><ellipse cx="80" cy="183.5" rx="6" ry="7.5" fill="#d59a64"/><ellipse cx="80" cy="183.5" rx="3" ry="4" fill="none" stroke="#7a4a28"/></g>'
  + '<path d="M-40 184q20-6 40-2t42-2" stroke="#ff9a3c" stroke-width="4" stroke-linecap="round" fill="none" opacity=".9"/>'
  + [[-112, 196, 17, 11], [-82, 201, 18, 11], [-46, 204, 20, 11], [-7, 205, 20, 11], [32, 205, 19, 11], [69, 202, 18, 11], [101, 197, 17, 11]].map((s, i) => '<ellipse cx="' + s[0] + '" cy="' + s[1] + '" rx="' + s[2] + '" ry="' + s[3] + '" fill="' + ['#4a3f38', '#574a41', '#413731'][i % 3] + '"/><path d="M' + (s[0] - s[2] * 0.6) + ' ' + (s[1] - s[3] * 0.62) + 'q' + s[2] * 0.6 + '-5 ' + s[2] * 1.2 + ' 0" stroke="#ffb066" stroke-opacity=".75" stroke-width="1.8" fill="none" stroke-linecap="round"/>').join(''));

// ---------- магия ----------
const spColumn = (c) => spSvg([-150, -420, 300, 430], '<defs><linearGradient id="spCo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + c + '" stop-opacity=".15"/><stop offset=".5" stop-color="' + c + '" stop-opacity=".055"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs><g fill="url(#spCo)">' + [[97, 150], [93, 139], [88, 128], [82, 116], [75, 104], [67, 91], [58, 78], [48, 64], [37, 49], [25, 33], [13, 17]].map((p) => '<path d="M-' + p[0] + ' 4L-' + p[1] + '-420H' + p[1] + 'L' + p[0] + ' 4a' + p[0] + ' ' + p[0] * 0.14 + ' 0 0 1-' + p[0] * 2 + ' 0z"/>').join('') + '</g>');
function spCircle(c) {
  let t = '';
  for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, r = i % 4 ? 90 : 86; t += 'M' + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1) + 'L' + (Math.cos(a) * 94).toFixed(1) + ' ' + (Math.sin(a) * 94).toFixed(1); }
  const poly = (n, r, k, o) => { let s = 'M'; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + o + i * k * 2 * Math.PI / n; s += (i ? 'L' : '') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } return s; };
  return spSvg([-100, -100, 200, 200], '<g fill="none" stroke="' + c + '"><circle r="97" stroke-width="1.2" opacity=".9"/><circle r="82" stroke-width=".9" opacity=".7"/><path d="' + t + '" stroke-width="1.1" opacity=".8"/><path d="' + poly(3, 82, 1, 0) + poly(3, 82, 1, Math.PI / 3) + '" stroke-width="1" opacity=".55"/></g>'
    + [0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3 - Math.PI / 2; return '<circle cx="' + (Math.cos(a) * 82).toFixed(1) + '" cy="' + (Math.sin(a) * 82).toFixed(1) + '" r="4" fill="#1a110c" stroke="' + c + '" stroke-width="1.2"/><circle cx="' + (Math.cos(a) * 82).toFixed(1) + '" cy="' + (Math.sin(a) * 82).toFixed(1) + '" r="1.6" fill="#fff4d6"/>'; }).join(''));
}
const spSwirl = () => { let s = ''; for (let k = 0; k < 3; k++) { let d = ''; for (let i = 0; i <= 26; i++) { const r = 12 + i * 3.1, a = k * 2.094 + i * 0.2; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } s += '<path d="' + d + '" stroke-width="' + (9 - k * 2) + '"/>'; } return spSvg([-100, -100, 200, 200], '<g fill="none" stroke="#fff" stroke-opacity=".5" stroke-linecap="round">' + s + '</g>'); };
const spSpark = (c) => spSvg([-10, -10, 20, 20], '<path d="' + SP_STAR + '" fill="' + c + '"/><path d="' + SP_STAR + '" transform="scale(.5)" fill="#fff"/>');
