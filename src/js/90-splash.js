// ===================== Заставка =====================
// При каждом запуске: ночная лаборатория, разгорается огонь, два вещества по очереди падают в котёл, вспышка — и поднимается результат.
// 10 секунд и до конца загрузки. Рисунки — 88-splash-art.js, движение — классы sp-* в style.css (только transform и opacity).
// Шесть сцен — вещества «Головоломок», чтобы не подсказывать рецепты «Открытий»; случайная, но не та же, что в прошлый раз (alc:splash).
// ?scene=1…6 — нужная сцена (для проверок). После загрузки и не раньше 5-й секунды — «Коснитесь, чтобы начать».
const SPLASH_MS = 10000, SPLASH_TAP_MS = 5000;
const SPLASH_SCENES = [['iskr', 'rosin', 'ship'], ['iney', 'pesch', 'hrupka'], ['surik', 'olifa', 'pozol'], ['drema', 'blag', 'greza'], ['pruzh', 'morok', 'chasy'], ['edin', 'serdce', 'magist']];
const SPLASH = { t0: Date.now(), clock: null, loaded: false, done: false, scene: 0 };
// Одни часы на всё: сцена, надписи, полоса загрузки, «Коснитесь» и закрытие. Часы — анимация самой полосы, она начинается в один миг со сценой;
// при «уменьшении движения» анимаций нет — тогда просто время от начала сцены.
const splashNow = () => { const c = SPLASH.clock && SPLASH.clock.currentTime; return c === null || c === undefined ? Date.now() - SPLASH.t0 : +c; };

function splashPick() {
  const forced = +(new URLSearchParams(location.search).get('scene') || 0);
  if (forced >= 1 && forced <= SPLASH_SCENES.length) return forced - 1;
  const last = store.get('splash', -1);
  let i = Math.floor(Math.random() * (SPLASH_SCENES.length - 1));
  if (last >= 0 && i >= last) i++;
  store.set('splash', i);
  return i;
}
// Время по сцене, секунды: первое вещество коснулось варева, второе, вспышка, название игры. Всё остальное — здесь и в style.css
// (--ta, --tb, --tr, --tt) — считается от них: слово на свитке появляется в тот же миг, что и его событие в котле.
const SP_A = 2.2, SP_B = 3.2, SP_R = 3.9, SP_T = 4.6;

// раскладка: u — пикселей в единице мира, (ox, oy) — где на экране горло котла. Пересчитывается при повороте экрана.
function splashLayout() {
  const el = $('#splash'), sc = $('#spScene'), tx = $('#spTxt');
  if (!el || !sc.dataset.scene) return;
  const W = el.clientWidth, H = el.clientHeight, side = W > H && H <= 500;
  // рецепт на свитке: длинный — мельче, но не меньше 15 px; не влез и так — в две строки
  const lbl = $('#spLbl'), rec = lbl.parentNode, room = tx.clientWidth - 24 - 56;
  const fit = () => { lbl.style.fontSize = ''; const fs = parseFloat(getComputedStyle(lbl).fontSize), k = Math.min(1, room / lbl.offsetWidth); if (k < 1) lbl.style.fontSize = Math.floor(fs * k * 10) / 10 + 'px'; return fs * k; };
  rec.classList.remove('two');
  if (fit() < 15) { rec.classList.add('two'); fit(); }
  let u, ox, oy;
  if (side) { u = H / 560; ox = W * 0.26; oy = H - 206 * u; }
  else { const top = tx.offsetTop; u = Math.min(W / 384, top / 588); ox = W / 2; oy = top - 222 * u; }
  sc.style.setProperty('--ox', ox.toFixed(1) + 'px'); sc.style.setProperty('--oy', oy.toFixed(1) + 'px'); sc.style.setProperty('--em', (u * 10).toFixed(3) + 'px');
  const vb = [-ox / u, -oy / u, W / u, H / u], old = $('.sp-room', sc);
  const box = document.createElement('div'); box.innerHTML = spRoom(sc.dataset.scene, vb);
  if (old) old.replaceWith(box.firstChild); else sc.prepend(box.firstChild);
}

function splashRun() {
  const box = $('#spScene');
  if (!box || box.dataset.scene) return;
  const i = splashPick(), R = seedRnd(5 + i);
  SPLASH.scene = i;
  const [a, b, r] = SPLASH_SCENES[i], ca = PSUB[a].c, cb = PSUB[b].c, cr = PSUB[r].c;
  box.dataset.scene = r;
  const n1 = (x) => +x.toFixed(2);
  // деталь сцены: середина (x, y) и размер — в единицах мира, d — начало анимации, t — её длина
  const P = (cls, x, y, w, h, html, st) => '<div class="' + cls + '" style="left:' + n1((x - w / 2) / 10) + 'em;top:' + n1((y - h / 2) / 10) + 'em;width:' + n1(w / 10) + 'em;height:' + n1(h / 10) + 'em;' + (st || '') + '">' + (html || '') + '</div>';
  const many = (n, f) => Array.from({ length: n }, (_, k) => f(k)).join('');
  const caul = (html, cls) => P('sp-ab' + (cls ? ' ' + cls : ''), 0, 80, 280, 240, html);
  const at = (d, t) => 'animation-delay:' + n1(d) + 's;' + (t ? 'animation-duration:' + n1(t) + 's;' : '');
  // вещество: висит сбоку с подписью, потом по дуге падает в котёл; за ним — искры того же пути
  const item = (id, c, sx, show, hit) => {
    const go = hit - 0.91, v = '--dx:' + sx * 13.2 + 'em;--dy:-15em;';
    return many(6, (k) => '<div class="sp-fx" style="' + v + at(go + 0.05 + k * 0.045) + '"><div class="sp-fy" style="' + v + at(go + 0.05 + k * 0.045) + '">' + P('sp-tr', (R() - 0.5) * 22, (R() - 0.5) * 22, 15 - k * 1.7, 15 - k * 1.7, spSpark(c), at(go + k * 0.045)) + '</div></div>')
      + '<div class="sp-fx" style="' + v + at(go) + '"><div class="sp-fy" style="' + v + at(go) + '"><div class="sp-show" style="' + at(show) + '">'
      + P('sp-hal', 0, 0, 150, 150, '', '--c:' + c) + '<div class="sp-it">' + medP(id) + '</div>'
      + P('sp-nm', 0, 51, 130, 22, '<span>' + esc(PSUB[id].name) + '</span>', at(hit - 0.34)) + '</div></div></div>'; // подпись летит вместе с веществом и гаснет у самого варева
  };
  // всплеск: капли по дугам и круги на поверхности
  const splash = (t, c, n, pow) => many(n, (k) => { const q = (k + 0.5) / n * 2 - 1, x = q * (3.5 + 6.5 * pow) + (R() - 0.5) * 2, y = -(5 + (1 - q * q) * 9 * pow + R() * 3), s = 5 + R() * 6; return '<div class="sp-dx" style="--x:' + n1(x) + 'em;' + at(t + R() * 0.06, 0.8 + pow * 0.12) + '">' + P('sp-dy', q * 14, 0, s, s * 1.25, '', '--c:' + c + ';--y:' + n1(y) + 'em;' + at(t + R() * 0.03, 0.8 + pow * 0.12)) + '</div>'; })
    + P('sp-ring', 0, 5, 190, 28, '', '--c:' + c + ';' + at(t)) + P('sp-ring', 0, 5, 190, 28, '', '--c:' + c + ';' + at(t + 0.18)) + P('sp-puff', 0, -10, 150, 110, '', '--c:' + c + ';' + at(t));
  const snow = SP_SKY[r].snow ? '<div class="sp-win">' + many(16, (k) => '<i style="left:' + n1(R() * 19) + 'em;--w:' + n1(0.25 + R() * 0.3) + 'em;' + at(-R() * 7, 5 + R() * 4) + '"></i>') + '</div>' : '';
  const stars = SP_SKY[r].sun ? '' : [[-70, -240], [-22, -292], [66, -226], [12, -306]].map((s, k) => P('sp-tw', s[0], s[1], 9, 9, spSpark('#fff'), at(k * 0.7, 2.6 + k * 0.3))).join('');

  box.innerHTML = '<div class="sp-st">' + stars + snow + '</div><div class="sp-cur"></div>'
    + '<div class="sp-st">' + P('sp-fg', 0, 150, 560, 420) + P('sp-cg', -174, -153, 90, 90) + P('sp-fl sp-cn', -174, -158, 10, 17, spFlame('c1', 0)) + P('sp-cg', 182, 92, 100, 100) + P('sp-fl sp-cn', 182, 87, 10, 17, spFlame('c2', 2), 'animation-delay:-.4s') + '</div>'
    + '<div class="sp-rl" style="--c:' + cr + '"></div>'
    + '<div class="sp-st">'
    + P('sp-col', 0, -205, 300, 430, spColumn(cr)) + P('sp-rays', 0, -205, 380, 380, '', '--c:' + cr) + P('sp-circ', 0, -205, 218, 218, '<div class="sp-rot">' + spCircle('#ffd78a') + '</div>')
    // очаг и задние языки
    + [[-46, 74, 0], [-18, 92, 0.3], [14, 86, 0.15], [44, 76, 0.45]].map((f, k) => P('sp-fl', f[0], 192 - f[1] / 2, f[1] * 0.62, f[1], spFlame('b' + k, k), at(-f[2] * 2, 0.62 + f[2] * 0.5))).join('')
    + '<div class="sp-sh">' + caul(spCaulBack()) + [['l1', ca, SP_A - 0.05], ['l2', cb, SP_B - 0.05], ['l3', cr, SP_R - 0.05]].map((l, k) => P('sp-liq l' + (k + 1), 0, 5, 200, 40, spLiquid(l[1], 'spL' + k), at(l[2]))).join('')
    + '<div class="sp-sw"><div>' + spSwirl() + '</div></div>' + many(9, (k) => P('sp-bub', (R() - 0.5) * 150, 3 + (R() - 0.5) * 10, 9 + R() * 9, 7 + R() * 6, '', '--c:' + (k % 2 ? cr : cb) + ';' + at(1 + k * 0.21, 1.1 + R() * 0.7))) + '</div>'
    // всё, что падает в котёл и поднимается из него: ниже поверхности не видно
    + '<div class="sp-clip"><div class="sp-org">' + item(a, ca, -1, 0.4, SP_A) + item(b, cb, 1, 0.75, SP_B) + '<div class="sp-r" id="spR" style="--c:' + cr + '"><div class="sp-hov">' + P('sp-hal', 0, 0, 230, 230, '', '--c:' + cr) + '<div class="sp-it big">' + medP(r) + '</div></div></div></div></div>'
    + splash(SP_A - 0.03, ca, 9, 0.75) + splash(SP_B - 0.03, cb, 11, 1) + splash(SP_R, cr, 15, 1.5)
    + P('sp-flash', 0, -20, 460, 460, '', '--c:' + cr)
    + '<div class="sp-sh" id="spCaul">' + caul(spCaulFront()) + caul(spFireLit(), 'sp-lit') + caul(spRunesLit(cr), 'sp-rune') + '</div>'
    // дрова и передние языки
    + P('sp-ab', 0, 180, 260, 60, spLogs()) + [[-66, 40, 0.2], [-44, 56, 0.5], [-17, 66, 0.05], [10, 52, 0.7], [34, 68, 0.35], [60, 46, 0.6]].map((f, k) => P('sp-fl', f[0], 193 - f[1] / 2, f[1] * 0.62, f[1], spFlame('f' + k, k + 1), at(-f[2] * 2, 0.55 + f[2] * 0.5))).join('') + P('sp-lit', 0, 189, 200, 40, spBed())
    + many(12, (k) => '<div class="sp-em" style="left:' + n1((R() - 0.5) * 15) + 'em;--x:' + n1((k % 2 ? 1 : -1) * (6 + R() * 9)) + 'em;--y:' + n1(-(16 + R() * 20)) + 'em;' + at(0.4 + k * 0.27, 2.4 + R() * 1.4) + '"></div>')
    // пар: сначала белый, после вспышки — цвета результата
    + many(6, (k) => P('sp-stm', (R() - 0.5) * 100, -20, 84, 84, '', '--x:' + n1((R() - 0.5) * 8) + 'em;--c:#d8d0c8;' + at(0.8 + k * 0.6, 3.6))) + many(4, (k) => P('sp-stm', (R() - 0.5) * 110, -20, 96, 96, '', '--x:' + n1((R() - 0.5) * 12) + 'em;--c:' + cr + ';' + at(SP_R + 0.2 + k * 0.8, 3.4)))
    // искры вспышки и звёздочки вокруг результата
    + many(18, (k) => { const q = k / 18 * 2 * Math.PI + R() * 0.3, L = 15 + R() * 10; return P('sp-bst', 0, -190, 13, 13, spSpark(k % 3 ? cr : '#ffe2a0'), '--x:' + n1(Math.cos(q) * L) + 'em;--y:' + n1(Math.sin(q) * L) + 'em;' + at(SP_R + 0.75 + R() * 0.12, 1.1 + R() * 0.5)); })
    + many(7, (k) => { const q = (k / 7 + 0.07) * 2 * Math.PI, L = 88 + (k % 3) * 14; return P('sp-tw late', Math.cos(q) * L, -205 + Math.sin(q) * L, 11 + (k % 3) * 4, 11 + (k % 3) * 4, spSpark(k % 2 ? cr : '#ffe2a0'), at(SP_R + 1.4 + k * 0.23, 1.9 + (k % 3) * 0.3)); })
    + '</div><div class="sp-vig"></div>';

  $('#spLbl').innerHTML = [[SP_A - 0.05, esc(PSUB[a].name)], [SP_B - 0.05, '+ ' + esc(PSUB[b].name)], [SP_R, '= <b>' + esc(PSUB[r].name) + '</b>']].map((w) => '<span style="' + at(w[0]) + '">' + w[1] + '</span>').join(' ');
  $('#spTitle').innerHTML = [...'Алхимик'].map((ch, k) => '<span style="' + at(SP_T + k * 0.06) + '">' + ch + '</span>').join('');
  // с классом go всё начинается разом: и нарисованное здесь, и то, что уже было на странице (свиток, название, полоса)
  const el = $('#splash'), bar = $('.sp-bar>i', el);
  for (const [k, t] of [['--ta', SP_A], ['--tb', SP_B], ['--tr', SP_R], ['--tt', SP_T]]) el.style.setProperty(k, t + 's');
  SPLASH.t0 = Date.now();
  el.classList.add('go');
  splashLayout();
  SPLASH.clock = bar.getAnimations ? bar.getAnimations()[0] || null : null;
  window.addEventListener('resize', splashLayout);
}
function splashReady() {
  if (SPLASH.loaded) return;
  SPLASH.loaded = true;
  const el = $('#splash');
  if (SPLASH.clock && SPLASH.clock.playState === 'paused') SPLASH.clock.play();
  if (el) el.classList.add('loaded');
  splashTick();
}
function splashTick() {
  if (SPLASH.done) return;
  const el = $('#splash');
  if (!el) { SPLASH.done = true; return; }
  const t = splashNow(), late = Date.now() - SPLASH.t0 > 3 * SPLASH_MS; // late — страховка, если анимации на устройстве почему-то не идут
  if (SPLASH.loaded && (t >= SPLASH_MS - 1 || late)) { splashHide(); return; }
  // полоса идёт вместе со сценой и заполняется к её концу; игра ещё не загрузилась — полоса ждёт у девяти десятых
  if (SPLASH.clock) { if (!SPLASH.loaded && t >= SPLASH_MS * 0.9) SPLASH.clock.pause(); }
  else $('.sp-bar>i', el).style.transform = 'translateX(' + (Math.min(SPLASH.loaded ? 1 : 0.9, t / SPLASH_MS / 0.98) * 100 - 100).toFixed(1) + '%)';
  if (SPLASH.loaded && t >= SPLASH_TAP_MS) el.classList.add('tap');
  setTimeout(splashTick, Math.min(250, Math.max(30, (t < SPLASH_TAP_MS ? SPLASH_TAP_MS : SPLASH_MS) - t)));
}
function splashHide() {
  if (SPLASH.done) return;
  SPLASH.done = true;
  const el = $('#splash');
  if (!el) return;
  el.classList.add('done');
  window.removeEventListener('resize', splashLayout);
  setTimeout(() => { el.remove(); homeCheck(); }, 800);
  if (SPLASH.after) { const f = SPLASH.after; SPLASH.after = null; f(); }
}
function splashBind() {
  const el = $('#splash');
  if (!el) return;
  el.addEventListener('click', () => { if (el.classList.contains('tap')) { Sound.unlock(); splashHide(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && el.classList.contains('tap')) splashHide(); });
}
