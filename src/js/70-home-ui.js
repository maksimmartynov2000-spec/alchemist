// ===================== «Дом мастера»: экран =====================
// Открывается значком дома вверху; вкладки внизу у него нет. HM.room — открытая комната ('' — весь дом), HM.from — откуда пришли.
let HOME = null;
const HM = { room: '', from: 'disc', say: [], pg: 0, end: '' };
function saveHome() { store.set('home', HOME); }
const homeNow = () => ({ lab: DISC.found.length, cab: Object.keys(PUZ.stars).length, shop: SHOP ? techN(SHOP) : 0, cel: mqWins() ? 7 : Math.min(6, MQ.best.far), folk: SHOP ? Object.fromEntries(Object.keys(SHOP.folk).map((k) => [k, SHOP.folk[k].s])) : {} });
const homeRoomName = (id) => (id === 'hall' ? 'Прихожая' : id === 'attic' ? 'Чердак' : HOME_ROOM[id].name);
// после каждой отрисовки: не зажглась ли свеча. Надпись — когда на экране нет других окон
function homeCheck() {
  if (!HOME) return;
  const add = homeTick(HOME, homeNow());
  if (add.length) { saveHome(); add.forEach((r) => { if (!HM.say.includes(r)) HM.say.push(r); }); }
  const b = $('#abHome'), n = homeFresh(HOME) + (homeDoor(HOME) && !HOME.end ? 1 : 0);
  b.hidden = UI.tab === 'home' || !!UI.back;
  b.classList.toggle('new', n > 0);
  if (HM.say.length && !$('#splash') && !UI.over && !UI.sheet && $('#toast').hidden) {
    const s = HM.say.splice(0), c = s.filter((r) => r !== 'hall');
    if (UI.tab !== 'home') { toast(c.length && !HOME.intro ? 'В доме зажглась свеча. Загляните: значок дома вверху' : c.length ? 'В доме зажглась свеча: ' + c.map((r) => homeRoomName(r)).join(', ').toLowerCase() : 'Гость вспомнил, кто здесь жил', 3600); sfx('spark'); }
  }
}
function homeOpen() { if (UI.tab !== 'home') HM.from = UI.tab; HM.room = ''; sfx('tap'); go('home'); if (!HOME.intro) homeIntro(0); }
function homeIntro(i) {
  showOver('<div class="fin-pic ' + homeScene(['clock', 'two0', 'candle'][i]) + '" aria-hidden="true"></div>' + (i ? '' : '<div class="ov-kick">Дом мастера</div>') + '<div class="ov-d q">' + HOME_INTRO[i] + '</div><div class="btns fin-b"><button type="button" class="btn pri" data-a="homeIn" data-i="' + (i + 1) + '">' + (i < 2 ? 'Дальше' : 'Осмотреться') + '</button></div>', null, i ? '' : 'hum', true);
}
ACT.homeIn = (el) => { const i = +el.dataset.i; closeOverSilently(); if (i < HOME_INTRO.length) homeIntro(i); else { HOME.intro = 1; saveHome(); render(); } };

// ---------- рисунок дома в разрезе (360 × 462); комната на своей странице — тот же рисунок крупно ----------
const HOUSE_R = { attic: [42, 34, 276, 86], lab: [24, 126, 153, 90], cab: [183, 126, 153, 90], shop: [24, 224, 176, 96], hall: [206, 224, 130, 96], cel: [24, 336, 312, 112] };
const HOUSE_C = { attic: [[128, 78], [152, 78], [212, 78], [236, 78]], lab: [[14, 33], [70, 33], [93, 33], [141, 62]], cab: [[66, 57], [118, 57], [134, 57], [143, 57]], shop: [[30, 59], [52, 59], [98, 59], [114, 59]], cel: [[84, 40], [102, 40], [212, 40], [230, 40]] };
const hCandle = (x, y, on) => (on ? '<circle cx="' + x + '" cy="' + (y - 14) + '" r="30" fill="url(#hG)"/>' : '') + '<path d="M' + (x - 3) + ' ' + y + 'v-10h6v10z" fill="' + (on ? '#f3e3bd' : '#8a7a64') + '"/>' + (on ? '<path d="M' + x + ' ' + (y - 19) + 'q3.6 5 0 8.500q-3.6-3.5 0-8.500z" fill="#ffd98a"/><path d="M' + x + ' ' + (y - 16) + 'q1.6 2.6 0 4.600q-1.6-2 0-4.600z" fill="#fff6dc"/>' : '');
const hFace = (id, x, y, s) => faceSvg(id).replace('<svg class="fc"', '<svg x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '"');
const hPlank = (w, h, c, d) => { let s = '<rect width="' + w + '" height="' + h + '" fill="' + c + '"/>'; for (let x = 13; x < w; x += 13) s += '<path d="M' + x + ' 0v' + h + '" stroke="' + d + '" stroke-width="1"/>'; return s + '<rect y="' + (h - 3) + '" width="' + w + '" height="3" fill="#22140c"/>'; };
const hWin = (x, y, w, h) => '<rect x="' + (x - 3) + '" y="' + (y - 3) + '" width="' + (w + 6) + '" height="' + (h + 6) + '" rx="2" fill="#5c3a22"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#hS)"/><circle cx="' + (x + w * 0.68) + '" cy="' + (y + h * 0.3) + '" r="3.5" fill="#f4ecd0"/><path d="M' + (x + w / 2) + ' ' + y + 'v' + h + 'M' + x + ' ' + (y + h / 2) + 'h' + w + '" stroke="#5c3a22" stroke-width="2"/>';
const hShelf = (x, y, w) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="3.6" rx="1" fill="url(#hW)"/><path d="M' + (x + 6) + ' ' + (y + 3) + 'v5M' + (x + w - 6) + ' ' + (y + 3) + 'v5" stroke="#4a2c18" stroke-width="2"/>';
// часы стоят на без четверти три; после развязки «Три часа ночи» и «С той стороны» идут
function hClock(x, y, r, on) {
  const a = (deg, l) => 'M' + x + ' ' + y + 'L' + (x + Math.sin(deg * Math.PI / 180) * l).toFixed(1) + ' ' + (y - Math.cos(deg * Math.PI / 180) * l).toFixed(1);
  let t = ''; for (let i = 0; i < 12; i++) { const c = Math.sin(i * Math.PI / 6), s = -Math.cos(i * Math.PI / 6); t += 'M' + (x + c * r * 0.78).toFixed(1) + ' ' + (y + s * r * 0.78).toFixed(1) + 'L' + (x + c * r * 0.9).toFixed(1) + ' ' + (y + s * r * 0.9).toFixed(1); }
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#f0e2bf" stroke="#b8803c" stroke-width="' + r * 0.16 + '"/><path d="' + t + '" stroke="#6a4a2a" stroke-width="' + r * 0.06 + '"/><path d="' + a(on ? 90 : 82, r * 0.5) + '" stroke="#2a1a10" stroke-width="' + r * 0.13 + '" stroke-linecap="round"/><path d="' + a(on ? 0 : 270, r * 0.74) + '" stroke="#2a1a10" stroke-width="' + r * 0.08 + '" stroke-linecap="round"/><circle cx="' + x + '" cy="' + y + '" r="' + r * 0.09 + '" fill="#8a3a24"/>';
}
const hFire = (x, y, s, o) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" opacity="' + (o || 1) + '"><path d="M-22 0c-4-18 8-24 9-40 9 8 10 16 10 21 5-12 14-20 13-38 15 12 20 28 18 42 4-4 5-9 4-14 7 10 6 21 1 29z" fill="#ff7a24"/><path d="M-9 0c-2-13 7-17 8-27 8 6 9 12 10 17 4-8 7-12 7-18 8 8 11 18 7 28z" fill="#ffc24a"/></g>';
const HOUSE_ART = {
  attic: (H) => '<path d="M0 86L138 0L276 86z" fill="#33241a"/><path d="M36 64L240 64M70 42h136" stroke="#241710" stroke-width="4"/><g stroke="#241710" stroke-width="1.2">' + [60, 90, 120, 156, 186, 216].map((x) => '<path d="M' + x + ' 86V' + (x < 138 ? 86 - x * 0.62 + 4 : 86 - (276 - x) * 0.62 + 4).toFixed(0) + '"/>').join('') + '</g>'
    + '<circle cx="138" cy="38" r="15" fill="#5c3a22"/><circle cx="138" cy="38" r="12" fill="url(#hS)"/><path d="M138 26v24M126 38h24" stroke="#5c3a22" stroke-width="2"/><circle cx="143" cy="34" r="3" fill="#f4ecd0"/>'
    + '<path d="M58 84v-13h54v13" fill="#6a4024"/><path d="M56 72q4-7 12-6h38q8 0 8 9H56z" fill="#a8453a"/><path d="M58 70q0-6 8-6t9 6-1 6H60z" fill="#efe4cc"/><path d="M54 86V64M114 86V70" stroke="#4a2c18" stroke-width="3"/>'
    + '<path d="M190 84V68q0-6 7-6h26q7 0 7 6v16z" fill="#7a4a28" stroke="#3a2214" stroke-width="1.5"/><path d="M190 71h40M210 68v7" stroke="#d9a75a" stroke-width="2"/>'
    + '<g fill="#eadcb8"><path d="M98 48l11-2 2 12-11 2zM164 45l11 2-2 12-11-2zM115 58l10 1-1 10-10-1zM179 56l10-1 1 9-10 1z"/></g><path d="M101 51l6-1M101.6 54l6-1M167 49l6 1M166.5 52l6 1M117 61l6 .6M182 59l5-.5" stroke="#6a4a2a" stroke-width="1"/><path d="M150 86v-12h28v12" stroke="#5a3620" stroke-width="3" fill="none"/><path d="M146 73h36" stroke="#8a5830" stroke-width="4"/><path d="M154 71l9-3 9 3z" fill="#e8d8b0"/>',
  lab: (H) => hPlank(153, 90, '#3b2a1f', '#2d1f16') + hWin(110, 13, 28, 34) + hShelf(6, 33, 96) + spPut('cone', 30, 33, '#7ad0ff', 0.42) + spPut('round', 48, 33, '#8ee08a', 0.42) + spPut('jar', 84, 33, '#ffb45a', 0.38) + spPut('tall', 56.5, 33, '#d08aff', 0.36)
    + hFire(48, 89, 0.5, H.lit.lab || H.end === 'b' ? 1 : 0.35) + '<g transform="translate(0 -12)"><path d="M26 58h46q4 27-13 27H39Q22 85 26 58z" fill="#b06a38"/><path d="M29 62q0 15 7 20" stroke="#f0b880" stroke-width="2.5" fill="none"/><ellipse cx="49" cy="58" rx="25" ry="5" fill="#e0a066"/><ellipse cx="49" cy="58" rx="21" ry="3.4" fill="#2f7a68"/></g><path d="M22 89l7-22M76 89l-7-22" stroke="#3a2a20" stroke-width="3"/>'
    + '<path d="M94 64h54v4H94z" fill="url(#hW)"/><path d="M98 68v20M144 68v20" stroke="#5a3620" stroke-width="3.5"/>' + spPut('mortar', 108, 64, '', 0.42) + spPut('pile', 126, 64, '', 0.36) + '<path d="M14 0v7M20 0v9M26 0v6" stroke="#7f9a56" stroke-width="3" stroke-linecap="round"/>' + (H.end === 'a' ? hFace('Лея', 71, 32, 40) : ''),
  cab: (H) => hPlank(153, 90, '#33302f', '#272423') + '<path d="M8 89V16h46v73z" fill="#6a4226" stroke="#3a2214" stroke-width="1.5"/><path d="M12 21h18v62H12zM32 21h18v62H32z" fill="#1c1512"/><path d="M12 41h18M32 41h18M12 62h18M32 62h18" stroke="#8a5830" stroke-width="2.5"/>'
    + [[17, 40], [25, 40], [38, 40], [45, 40], [18, 61], [40, 61], [25, 82], [37, 82], [45, 82]].map(([x, y], i) => spPut(i % 2 ? 'round' : 'jar', x, y, ['#7fa8b0', '#b09a7a', '#8fae8a'][i % 3], 0.24)).join('') + '<circle cx="31" cy="52" r="2.4" fill="#ffcf6a"/>'
    + '<path d="M74 12h40v28H74z" fill="#dcc794" stroke="#6a4a2a" stroke-width="2"/><path d="M79 34V22h10v12M89 28h12q0-9 6-9M100 34h9" stroke="#7a5a34" stroke-width="1.3" fill="none"/><path d="M104 23q3-4 5-1t-3 5v2" stroke="#a8453a" stroke-width="1.5" fill="none"/>'
    + '<path d="M60 57h88v5H60z" fill="url(#hW)"/><path d="M64 62h24v25H64zM122 62h22v25h-22z" fill="#5a3620"/><path d="M72 70h8M72 79h8M129 70h8M129 79h8" stroke="#d9a75a" stroke-width="2"/><path d="M90 56l14-3 4 4z" fill="#f0e4c4"/>' + spPut('pile', 82, 57, '', 0.34) + (H.end === 'a' || H.end === 'c' ? hFace('Северин', 88, 22, 36) + '<path d="M90 57h34v5H90z" fill="url(#hW)"/>' : '<path d="M104 89V72h-9M104 72h9V60" stroke="#8a5830" stroke-width="3" fill="none"/>'),
  shop: (H) => hPlank(176, 96, '#43301f', '#352517') + hShelf(8, 30, 112) + ['jar', 'round', 'jar', 'cone', 'jar', 'tall', 'jar'].map((k, i) => spPut(k, 18 + i * 15.5, 30, ['#ff9a5a', '#7ad0ff', '#f0c84a', '#b08aff', '#8ee08a', '#ff7a8a', '#c8a080'][i], 0.4)).join('')
    + '<path d="M134 95V28q0-5 5-5h24q5 0 5 5v67z" fill="#7a4a28" stroke="#3a2214" stroke-width="2"/><path d="M140 31h22v24h-22z" fill="url(#hS)"/><path d="M151 31v24M140 43h22" stroke="#4a2c18" stroke-width="1.6"/><circle cx="162" cy="66" r="2" fill="#ffcf6a"/><path d="M147 14h8v8h-8z" fill="#ffd78a"/>'
    + (H.end === 'c' ? hFace('Лея', 56, 25, 40) : '') + '<path d="M12 60h114v35H12z" fill="#7a4c2a"/><path d="M8 58h122v5H8z" fill="url(#hW)"/><path d="M20 68h28v20H20zM56 68h28v20H56zM92 68h28v20H92z" fill="#5f3a20" stroke="#8a5830"/>' + (H.end === 'c' ? '' : '<path d="M75 58V41M64 44h22M64 44l-4 7h8zM86 44l-4 7h8z" stroke="#e0b060" stroke-width="1.7" fill="none"/>'),
  hall: (H) => hPlank(130, 96, '#3a2c2c', '#2d2222') + '<path d="M128 14v82H62v-14h13V68h13V54h13V40h13V26h14z" fill="#6a4226"/><path d="M62 82h13V68h13V54h13V40h13V26h16" stroke="#c08a5c" stroke-width="2.5" fill="none"/><path d="M69 62V82M95 34v20M122 8v18M67 60L128 0" stroke="#4a2c18" stroke-width="2.5" fill="none"/>'
    + '<path d="M16 95V18q0-10 13-12 13 2 13 12v77z" fill="#7a4a28" stroke="#3a2214" stroke-width="1.5"/><path d="M21 46h16v36H21z" fill="#1a100a"/><path d="M29 46v24" stroke="#d9a75a" stroke-width="1.5"/><circle cx="29" cy="71" r="4.5" fill="#ffcf6a"/>' + hClock(29, 28, 10, H.end === 'a' || H.end === 'c') + '<path d="M50 34h9" stroke="#8a5830" stroke-width="3"/><path d="M54 35q-4 12-3 22h8q1-12-3-22z" fill="#7a3a34"/>',
  cel: (H) => { const b = H.end === 'b' ? 1 : 0.35 + H.lit.cel * 0.16; let st = '<rect width="312" height="112" fill="#1a1410"/>'; const R = seedRnd(6);
    for (let y = 0; y < 5; y++) for (let x = -1; x < 9; x++) st += '<rect x="' + (x * 39 + (y % 2 ? 18 : 0)) + '" y="' + y * 23 + '" width="36" height="20" rx="4" fill="' + ['#3a302a', '#322924', '#423630'][R.int(0, 2)] + '"/>';
    return st + '<path d="M0 34h16v16h16v16h16v16h16v30H0z" fill="#57493f"/><path d="M0 34h16v16h16v16h16v16h16v30" stroke="#8a7464" stroke-width="2.5" fill="none"/>'
      + '<circle cx="157" cy="84" r="' + (50 + 62 * b).toFixed(0) + '" fill="url(#hF)" opacity="' + b.toFixed(2) + '"/><path d="M112 112V62a45 45 0 0 1 90 0v50z" fill="#6a584c" stroke="#120c09" stroke-width="3"/><path d="M125 112V65a32 32 0 0 1 64 0v47z" fill="#1c0c06"/>' + hFire(157, 110, 0.5 + 0.55 * b, b) + (H.end ? '' : '<path d="M128 111V78h58v33" fill="none" stroke="#2a201a" stroke-width="3"/><path d="M142 78v33M157 78v33M172 78v33" stroke="#2a201a" stroke-width="3"/>') + '<path d="M106 112h102" stroke="#9a8474" stroke-width="5"/><path d="M151 20h12V0h-12z" fill="#5a4a40"/>'
      + hShelf(76, 40, 34) + hShelf(204, 40, 34) + '<path d="M226 58l-5 53M226 58l6-1" stroke="#c8c0b0" stroke-width="2.5" stroke-linecap="round"/><g fill="#8a5830" stroke="#3a2214" stroke-width="1.5"><circle cx="258" cy="104" r="7"/><circle cx="273" cy="104" r="7"/><circle cx="288" cy="104" r="7"/><circle cx="265.5" cy="92" r="7"/><circle cx="280.5" cy="92" r="7"/><circle cx="273" cy="80" r="7"/></g>'; },
};
const homeLevel = (H, r) => (r === 'hall' ? 1 + Math.ceil(Object.keys(H.mem).length * 3 / 8) : r === 'attic' ? homeAttic(H) : H.lit[r]);
function houseSkin(H, room) {
  const lv = Object.keys(HOUSE_R).map((r) => homeLevel(H, r)).join(''), [cx, cy, cw, ch] = room ? HOUSE_R[room] : [0, 0, 360, 462];
  return skin('house' + room + lv + H.end, () => {
    let s = '';
    if (!room) {
      const R = seedRnd(12); s += '<rect width="360" height="462" fill="url(#hN)"/>'; for (let i = 0; i < 46; i++) s += '<circle cx="' + R.int(4, 356) + '" cy="' + R.int(4, 190) + '" r="' + (0.5 + R() * 0.8).toFixed(1) + '" fill="#fff" opacity="' + (0.3 + R() * 0.6).toFixed(2) + '"/>';
      s += '<circle cx="46" cy="46" r="16" fill="#f4ecd0"/><circle cx="53" cy="41" r="14" fill="#1b2748"/><path d="M0 326V262l12-10 12 10v20h10V240l10-9 10 9v86zM360 326v-70l-12-12-12 12v14h-8v-32l-9-9-9 9v88z" fill="#101523"/>'
        + '<path d="M262 62V22h26v58z" fill="#6a4a3c" stroke="#2a1a12" stroke-width="2"/><path d="M258 22h34v-7h-34z" fill="#8a6250"/><path d="M275 12q-9-9 1-16t0-14" stroke="#cfd6e6" stroke-opacity=".35" stroke-width="7" stroke-linecap="round" fill="none"/>'
        + '<path d="M0 326h360v136H0z" fill="#1d1511"/><path d="M0 326h360" stroke="#3f5a34" stroke-width="5"/><path d="M18 120h324v336H18z" fill="#2a1a11"/><path d="M180 10L2 122h356z" fill="#4a2a1c" stroke="#7a4a30" stroke-width="3" stroke-linejoin="round"/>';
      let t = ''; for (let i = 1; i < 8; i++) t += 'M' + (180 - i * 22.5) + ' ' + (10 + i * 14) + 'h' + i * 45; s += '<path d="' + t + '" stroke="#36200f" stroke-width="1.5" opacity=".7"/>';
    }
    for (const r of room ? [room] : Object.keys(HOUSE_R)) {
      const [x, y, w, h] = HOUSE_R[r], l = homeLevel(H, r), dark = [0.74, 0.46, 0.28, 0.13, 0][Math.min(4, l)], cl = r === 'attic' ? 'M0 86L138 0L276 86z' : 'M0 0h' + w + 'v' + h + 'H0z';
      s += '<g transform="translate(' + x + ' ' + y + ')"><g clip-path="url(#c' + r + ')">' + HOUSE_ART[r](H) + '<path d="' + cl + '" fill="#060304" opacity="' + dark + '"/>' + (HOUSE_C[r] || []).map((c, i) => hCandle(c[0], c[1], i < l)).join('') + '</g><path d="' + cl + '" fill="none" stroke="#7a5030" stroke-width="3"/></g>';
    }
    return svgImg(cw, ch, '<defs>' + lg('hW', [[0, '#a06a3c'], [1, '#5a3620']]) + lg('hS', [[0, '#16244a'], [1, '#4a6a9a']]) + lg('hN', [[0, '#0d1530'], [0.7, '#2a3a62'], [1, '#4a4a66']]) + rg('hG', '#ffae52', 0.75) + rg('hF', '#ff7a24', 0.95)
      + Object.entries(HOUSE_R).map(([r, q]) => '<clipPath id="c' + r + '"><path d="' + (r === 'attic' ? 'M0 86L138 0L276 86z' : 'M0 0h' + q[2] + 'v' + q[3] + 'H0z') + '"/></clipPath>').join('') + '</defs><g transform="translate(' + -cx + ' ' + -cy + ')">' + s + '</g>', 'xMidYMid slice');
  });
}
// картинки рассказа (320 × 190)
const homeScene = (k) => skin('hs' + k, () => {
  const wall = (c) => '<rect width="320" height="190" fill="' + c + '"/>', stone = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r * 4.5 + '" fill="url(#hC)"/><path d="M' + (x - r) + ' ' + y + 'l' + r * 0.5 + ' -' + r + 'h' + r + 'l' + r * 0.5 + ' ' + r + 'l-' + r + ' ' + r * 1.1 + 'z" fill="#ff5a4a" stroke="#ffd0a0" stroke-width="1.5"/><path d="M' + (x - r) + ' ' + y + 'h' + r * 2 + 'M' + (x - r * 0.4) + ' ' + y + 'l' + r * 0.4 + ' ' + r * 1.1 + 'l' + r * 0.4 + ' -' + r * 1.1 + '" stroke="#ffd0a0" fill="none"/>';
  const cel = { lit: { cel: 4 }, end: 'a' }, S = {
    clock: () => wall('#1c1312') + '<circle cx="160" cy="92" r="150" fill="url(#hG)" opacity=".5"/><path d="M96 190V74q0-60 64-66 64 6 64 66v116z" fill="#7a4a28" stroke="#3a2214" stroke-width="4"/>' + hClock(160, 84, 50, 0) + '<path d="M118 150h84v40h-84z" fill="#1a100a"/><path d="M160 150v26" stroke="#d9a75a" stroke-width="4"/><circle cx="160" cy="184" r="14" fill="#ffcf6a"/>',
    candle: () => wall('#160f0d') + [70, 130, 190, 250].map((x, i) => '<g transform="translate(' + x + ' 168) scale(4)">' + hCandle(0, 0, i < 3) + '</g>').join('') + '<path d="M0 168h320v22H0z" fill="url(#hW)"/>' + '<g transform="translate(228 166) rotate(-14)"><circle r="9" cy="-9" fill="none" stroke="#ffcf6a" stroke-width="5"/></g>',
    door: () => wall('#120d0b') + '<path d="M70 190V84a90 90 0 0 1 180 0v106z" fill="#5a4a40"/><path d="M92 190V88a68 68 0 0 1 136 0v102z" fill="#ffcf8a"/><g transform="translate(96 78) scale(.41 1)"><g clip-path="url(#cd)">' + HOUSE_ART.cel({ lit: { cel: 4 }, end: '' }) + '</g></g><circle cx="160" cy="120" r="120" fill="url(#hG)" opacity=".6"/><path d="M228 190V88l34-20v122z" fill="#3a2a20" stroke="#1a100a" stroke-width="3"/>',
    two0: () => wall('#1a1412') + '<path d="M36 26h112v134H36zM172 26h112v134H172z" fill="#2a1d14" stroke="#b8803c" stroke-width="6"/><g opacity=".85">' + hFace('Северин', 42, 46, 100) + hFace('Лея', 178, 46, 100) + '</g><path d="M36 26h112v134H36zM172 26h112v134H172z" fill="#e8c890" opacity=".1"/>',
    two: () => wall('#1d120d') + '<circle cx="160" cy="100" r="150" fill="url(#hF)" opacity=".55"/>' + hFace('Северин', 10, 54, 138) + hFace('Лея', 194, 76, 116) + stone(166, 92, 13) + '<path d="M160 14q5 9 0 14-5-5 0-14z" fill="#f3e3bd"/><path d="M150 0h20v6h-20z" fill="#e9d7b2"/>',
    stone: () => wall('#170f0d') + stone(160, 92, 34) + '<path d="M160 58l-7 20 12 10-9 18 6 20" stroke="#2a0c08" stroke-width="3" fill="none"/><path d="M20 172h280v18H20z" fill="url(#hW)"/>',
    gem: () => wall('#170f0d') + stone(160, 92, 34) + '<path d="M20 172h280v18H20z" fill="url(#hW)"/>',
    back: () => wall('#241812') + '<circle cx="160" cy="70" r="170" fill="url(#hG)" opacity=".6"/>' + '<path d="M0 190v-40h320v40z" fill="url(#hW)"/>' + hFace('Северин', 30, 26, 126) + hFace('Лея', 178, 44, 108) + '<path d="M0 172h320v18H0z" fill="#5a3620"/>',
    fire: () => wall('#17100c') + '<g transform="translate(-4 -8) scale(1.040 1.77)">' + HOUSE_ART.cel(cel) + '</g>',
    far: () => { let s = wall('#0d0a0c'); [[150, '#33261f'], [118, '#4a3424'], [90, '#6a4826'], [66, '#94642c'], [46, '#c48a3a'], [30, '#f0bc5a'], [17, '#fff0c0']].forEach(([w, c]) => { s += '<path d="M' + (160 - w) + ' ' + (104 + w * 0.6) + 'V' + (104 - w * 0.2) + 'a' + w + ' ' + w * 0.7 + ' 0 0 1 ' + w * 2 + ' 0V' + (104 + w * 0.6) + 'z" fill="' + c + '" stroke="#120c09" stroke-width="2"/>'; }); return s + '<circle cx="160" cy="100" r="110" fill="url(#hG)"/>'; },
    note: () => wall('#241812') + '<path d="M0 120h320v70H0z" fill="url(#hW)"/><circle cx="60" cy="90" r="110" fill="url(#hG)"/><g transform="translate(56 132) scale(3)">' + hCandle(0, 0, 1) + '</g><path d="M110 62l116-10 12 92-118 12z" fill="#f0e2bf" stroke="#b89a60"/><path d="M126 82l84-7M128 98l70-6M131 114l84-7M133 130l46-4" stroke="#4a3420" stroke-width="4" stroke-linecap="round"/>',
  };
  return svgImg(320, 190, '<defs>' + lg('hW', [[0, '#a06a3c'], [1, '#5a3620']]) + lg('hS', [[0, '#16244a'], [1, '#4a6a9a']]) + rg('hG', '#ffae52', 0.75) + rg('hF', '#ff7a24', 0.95) + rg('hC', '#ff6a4a', 0.9) + '<clipPath id="cd"><path d="M0 112V46a155 46 0 0 1 312 0v66z"/></clipPath></defs>' + S[k](), 'xMidYMid slice');
});

// ---------- экран дома ----------
const flames = (n, of) => '<span class="flm" aria-label="свечей: ' + n + ' из ' + of + '">' + Array.from({ length: of }, (_, i) => '<i' + (i < n ? ' class="on"' : '') + '></i>').join('') + '</span>';
const REQ = {
  lab: (n) => '«Открытия»: ' + n + ' ' + plural(n, 'вещество', 'вещества', 'веществ') + ', сейчас ' + DISC.found.length,
  cab: (n) => '«Головоломки»: ' + n + ' ' + plural(n, 'уровень', 'уровня', 'уровней') + ', сейчас ' + homeNow().cab,
  shop: (n) => '«Лавка»: ' + n + ' ' + plural(n, 'исследование', 'исследования', 'исследований') + ', сейчас ' + homeNow().shop,
  cel: (n) => '«Слияние»: ' + (n === 1 ? 'пройти этап похода' : n === 4 ? 'пройти 4 этапа за один поход' : n === 6 ? 'дойти до печи' : 'победить в походе'),
};
const homeNext = (r) => (HOME.lit[r.id] < 4 ? 'Следующая свеча. ' + REQ[r.id](r.need[HOME.lit[r.id]]) : 'Все свечи горят');
TABS.home = { render() {
  const H = HOME, n = homeLit(H);
  if (HM.room) return homeRoomView();
  setTitle('Дом мастера', () => go(HM.from));
  const rooms = Object.keys(HOUSE_R).map((id) => { const [x, y, w, h] = HOUSE_R[id], f = homeFresh(H, id); return '<button type="button" class="hr hr-' + id + '" data-a="homeRoom" data-r="' + id + '" style="left:' + (x / 3.6).toFixed(2) + '%;top:' + (y / 4.62).toFixed(2) + '%;width:' + (w / 3.6).toFixed(2) + '%;height:' + (h / 4.62).toFixed(2) + '%"><span>' + homeRoomName(id) + (f ? '<i>' + f + '</i>' : '') + '</span></button>'; }).join('');
  const ready = homeDoor(H), E = HOME_ENDS[H.end], left = HOME_ROOMS.filter((r) => H.lit[r.id] < HOME_DOOR).length;
  $('#app').innerHTML = '<div class="home"><div class="house ' + houseSkin(H, '') + '">' + rooms + '</div><div>'
    + '<div class="card door' + (ready && !E ? ' now' : '') + '"><h3>' + (E ? E.name : ready ? 'Дверца печи дрогнула' : 'Дверца печи') + '</h3><p class="small' + (ready && !E ? '' : ' muted') + '">' + (E ? E.after + ' Развязок: ' + Object.keys(H.ends).length + ' из 3.' : ready ? 'Во всех комнатах светло. Часы в прихожей вот-вот тикнут.' : 'Заперта. Откроется, когда в каждой комнате загорится по три свечи.' + (left < 4 ? ' Осталось комнат: ' + left + '.' : '')) + '</p>'
    + (ready ? '<button type="button" class="btn ' + (E ? '' : 'pri ') + 'wide" data-a="homeDoorGo">' + (E ? 'Вернуться к дверце' : 'Спуститься к дверце') + '</button>' : '') + '</div>'
    + '<div class="card hl"><div class="row"><h3 class="grow">Свечи</h3><span class="small muted">' + n + ' из 16</span></div>' + HOME_ROOMS.map((r) => '<button type="button" class="hl-r" data-a="homeRoom" data-r="' + r.id + '"><span class="grow"><b>' + r.name + '</b><small>' + homeNext(r) + '</small></span>' + flames(H.lit[r.id], 4) + '</button>').join('') + '</div></div></div>';
} };
ACT.homeRoom = (el) => { HM.room = el.dataset.r; sfx('tap'); window.scrollTo(0, 0); render(); };
const homeItem = (k, m, name, sub, fresh) => '<button type="button" class="hit' + (fresh ? ' new' : '') + '" data-a="homeSee" data-k="' + k + '">' + m + '<span class="grow"><b>' + name + '</b><small>' + sub + '</small></span>' + (fresh ? '<i class="dot"></i>' : '') + '</button>';
const homeDark = (t) => '<div class="hit off"><span class="med sm cndl" style="--c:#6b5236"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 40V20h12v20zM24 20v-5"/><path d="M12 41h24"/></svg></span><span class="grow small muted">' + t + '</span></div>';
function homeRoomView() {
  const H = HOME, id = HM.room, R = HOME_ROOM[id];
  setTitle(homeRoomName(id), () => { HM.room = ''; window.scrollTo(0, 0); render(); });
  let list = '', note = '';
  if (R) {
    list = R.items.map((x, i) => { const k = homeKey(id, i); return i < H.lit[id] ? homeItem(k, med(x.g, x.c, 'sm'), x.name, H.got[k] ? 'осмотрено' : H.seen[k] ? 'подарок ждёт' : 'появилось недавно', !H.seen[k]) : homeDark(REQ[id](R.need[i])); }).join('');
    note = '<button type="button" class="btn wide" data-a="homeTo" data-t="' + R.tab + '">Открыть «' + { disc: 'Открытия', puz: 'Головоломки', shop: 'Лавку', merge: 'Слияние' }[R.tab] + '»</button>';
  } else if (id === 'attic') {
    list = HOME_ATTIC.map((x, i) => (i < homeAttic(H) ? homeItem('attic' + i, med('scroll', '#ffb0c0', 'sm'), 'Тетрадь Леи, лист ' + (i + 1), H.seen['attic' + i] ? 'прочитано' : 'ещё не читали', !H.seen['attic' + i]) : homeDark('Темно. Нужно ' + x[0] + ' ' + plural(x[0], 'свеча', 'свечи', 'свечей') + ' в доме, сейчас ' + homeLit(H)))).join('');
  } else {
    const m = Object.keys(HOME_MEM).filter((f) => H.mem[f]);
    list = homeItem('clock', med('hourglass', '#ffd78a', 'sm'), 'Часы', H.end === 'a' || H.end === 'c' ? 'идут' : 'без четверти три', false) + m.map((f) => homeItem('m_' + f, faceMed(f, FOLKS[f].c, 'sm'), FOLKS[f].name, FOLKS[f].who, !H.seen['m_' + f])).join('');
    note = '<p class="small muted">' + (m.length < 8 ? 'Здесь собираются те, кто помнит мастера. Помогите гостю «Лавки» дважды, и он разговорится. Пока вспомнили: ' + m.length + ' из 8.' : 'Вспомнили все восемь.') + '</p>';
  }
  $('#app').innerHTML = '<div class="hroom"><div class="hr-pic ' + houseSkin(H, id) + '" style="--ar:' + (HOUSE_R[id][2] / HOUSE_R[id][3]).toFixed(3) + '" aria-hidden="true"></div><div class="card"><div class="hits">' + list + '</div>' + note + '</div></div>';
}
ACT.homeTo = (el) => { HM.room = ''; sfx('tap'); go(el.dataset.t); };
const giftText = (g) => (g.to === 'disc' ? 'Подсказки в «Открытия»: ' + g.n : g.to === 'puz' ? 'Запасные склянки в «Головоломки»: ' + g.n : g.to === 'merge' ? 'Усиления в дорогу, для похода: ' + g.n : 'В «Лавку»: ' + Object.keys(g.i).map((k) => ING[k].name.toLowerCase() + ' ×' + g.i[k]).join(', '));
function giftGive(g) {
  if (g.to === 'disc') { DISC.hints += g.n; saveDisc(); }
  if (g.to === 'puz') { PUZ.aid = (PUZ.aid || 0) + g.n; savePuz(); }
  if (g.to === 'merge') { MQ.best.gift += g.n; saveQuest(); }
  if (g.to === 'shop') { for (const k in g.i) invAdd(SHOP, k, g.i[k]); saveShop(); }
}
ACT.homeSee = (el) => {
  const H = HOME, k = el.dataset.k, first = !H.seen[k];
  if (k === 'clock') { openSheet('Часы', '<div class="fin-pic ' + homeScene('clock') + '" aria-hidden="true"></div><p>' + (H.end === 'a' || H.end === 'c' ? 'Идут. Немного спешат: им есть что навёрстывать.' : 'Высокие, выше вас. Маятник висит чуть наискосок, как будто остановился на полпути. Стрелки показывают без четверти три.') + '</p>'); return; }
  H.seen[k] = 1; saveHome();
  let html;
  if (k.startsWith('attic')) html = '<div class="ov-kick">Тетрадь Леи, лист ' + (+k[5] + 1) + '</div><div class="lea">' + HOME_ATTIC[+k[5]][1] + '</div>';
  else if (k.startsWith('m_')) { const f = FOLKS[k.slice(2)]; html = '<div class="ov-pop">' + faceMed(f.id, f.c, 'xl') + '</div><div class="ov-kick">' + f.who + '</div><div class="ov-name">' + f.name + '</div><div class="ov-d q">' + HOME_MEM[f.id] + '</div>'; }
  else {
    const r = HOME_ROOM[k.slice(0, -1)], x = r.items[+k.slice(-1) - 1];
    html = '<div class="ov-glow ov-pop" style="--c:' + x.c + '">' + med(x.g, x.c, 'xl') + '</div><div class="ov-kick">' + r.name + '</div><div class="ov-name">' + x.name + '</div><div class="ov-d q">' + x.t + '</div>'
      + (H.got[k] ? '' : '<div class="ov-rec">' + (r.id === 'cel' ? 'Печь вернула и это. ' : 'Рядом лежит подарок. ') + giftText(x.get) + '</div>');
    if (!H.got[k]) { showOver(html + '<div class="btns fin-b"><button type="button" class="btn pri" data-a="homeTake" data-k="' + k + '">Взять</button></div>', () => render(), first ? 'new' : 'tap'); return; }
  }
  showOver(html + '<div class="ov-hint">Коснитесь, чтобы закрыть</div>', () => render(), first ? 'new' : 'tap');
};
ACT.homeTake = (el) => {
  const H = HOME, k = el.dataset.k, x = HOME_ROOM[k.slice(0, -1)].items[+k.slice(-1) - 1];
  if (H.got[k]) return;
  if (x.get.to === 'shop' && (!SHOP || SHOP.closed)) { toast('Лавка закрыта. Откройте новую — подарок подождёт', 3000); return; }
  H.got[k] = 1; giftGive(x.get); saveHome(); sfx('clink'); closeOver(); toast({ disc: 'Подсказки уже в «Открытиях»', puz: 'Склянки уже в «Головоломках»', merge: 'Усиление предложат в начале похода', shop: 'Ингредиенты уже в «Лавке»' }[x.get.to], 2600);
};

// ---------- дверца: рассказ, выбор, развязка ----------
ACT.homeDoorGo = () => { if (homeDoor(HOME)) { HM.end = ''; homeStory(0); } };
function homeStory(i) {
  const list = HM.end ? HOME_ENDS[HM.end].p : HOME_FINAL, [pic, text] = list[i], last = i === list.length - 1;
  showOver('<div class="fin-pic ' + homeScene(pic) + '" aria-hidden="true"></div><div class="ov-d q">' + text + '</div><div class="btns fin-b"><button type="button" class="btn pri" data-a="homePage" data-i="' + (i + 1) + '">' + (last && !HM.end ? 'Решать вам' : 'Дальше') + '</button></div>', null, !i ? (HM.end ? 'big' : 'hum') : 'tap', true);
}
ACT.homePage = (el) => {
  const i = +el.dataset.i, list = HM.end ? HOME_ENDS[HM.end].p : HOME_FINAL; closeOverSilently();
  if (i < list.length) return homeStory(i);
  if (HM.end) return homeFin();
  showOver('<div class="ov-kick">Без четверти три</div><div class="ov-name">Что вы сделаете?</div><div class="picks">' + HOME_CHOICE.map(([e, t, d]) => '<button type="button" class="pickb" data-a="homeEnd" data-e="' + e + '"><span class="grow"><b>' + t + '</b><small>' + d + '</small></span>' + (HOME.ends[e] ? '<span class="small muted">было</span>' : '') + '</button>').join('') + '</div>', null, '', true);
};
ACT.homeEnd = (el) => { HM.end = el.dataset.e; closeOverSilently(); homeStory(0); };
function homeFin() {
  const H = HOME, e = HM.end, E = HOME_ENDS[e], gift = !H.got.end && SHOP && !SHOP.closed;
  H.ends[e] = 1; H.end = e; if (gift) { H.got.end = 1; HOME_END_GIFT.forEach(giftGive); } saveHome(); HM.end = '';
  render();
  showOver('<div class="ov-glow ov-pop" style="--c:' + E.c + '">' + med(E.g, E.c, 'xl') + '</div><div class="ov-kick">Развязка</div><div class="ov-name">' + E.name + '</div><div class="ov-d q">' + E.after + '</div>'
    + (gift ? '<div class="ov-rec">Дом благодарит вас: в каждом режиме ждёт подарок.</div>' : '') + '<div class="ov-d">' + (Object.keys(H.ends).length < 3 ? 'К дверце можно вернуться и решить иначе.' : 'Вы видели все три развязки.') + '</div><div class="ov-hint">Коснитесь, чтобы закрыть</div>', () => render(), 'final');
}
