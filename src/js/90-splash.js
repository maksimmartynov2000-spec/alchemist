// ===================== Заставка =====================
// При каждом запуске: котёл, два вещества влетают в него, вспышка — и поднимается результат. 10 секунд и до конца загрузки.
// Шесть сцен — вещества «Головоломок», чтобы не подсказывать рецепты «Открытий»; случайная, но не та же, что в прошлый раз (alc:splash).
// ?scene=1…6 — нужная сцена (для проверок). После загрузки и не раньше 5-й секунды — «Коснитесь, чтобы начать».
const SPLASH_MS = 10000, SPLASH_TAP_MS = 5000;
const SPLASH_SCENES = [['iskr', 'rosin', 'ship'], ['iney', 'pesch', 'hrupka'], ['surik', 'olifa', 'pozol'], ['drema', 'blag', 'greza'], ['pruzh', 'morok', 'chasy'], ['edin', 'serdce', 'magist']];
const SPLASH = { t0: (window.performance && performance.timeOrigin) ? Date.now() - performance.now() : Date.now(), loaded: false, done: false, scene: 0 };

function splashPick() {
  const forced = +(new URLSearchParams(location.search).get('scene') || 0);
  if (forced >= 1 && forced <= SPLASH_SCENES.length) return forced - 1;
  const last = store.get('splash', -1);
  let i = Math.floor(Math.random() * (SPLASH_SCENES.length - 1));
  if (last >= 0 && i >= last) i++;
  store.set('splash', i);
  return i;
}
const CAULDRON_SVG = (liq) => '<svg viewBox="0 0 200 150" aria-hidden="true"><defs><radialGradient id="spLiq" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="' + liq + '" stop-opacity=".95"/><stop offset="1" stop-color="' + liq + '" stop-opacity=".35"/></radialGradient>'
  + '<linearGradient id="spBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3a30"/><stop offset="1" stop-color="#1d1410"/></linearGradient></defs>'
  + '<path d="M70 150c4-10 8-14 14-14M130 150c-4-10-8-14-14-14" stroke="#ff9a3c" stroke-width="6" stroke-linecap="round" fill="none" opacity=".85"/>'
  + '<path d="M84 150c2-14 10-20 16-30 6 10 14 16 16 30z" fill="#ff8a3a" opacity=".8"/>'
  + '<path d="M22 46h156c0 50-30 82-78 82S22 96 22 46z" fill="url(#spBody)" stroke="#8a6a4a" stroke-width="2.5"/>'
  + '<ellipse cx="100" cy="46" rx="80" ry="15" fill="#2a1d15" stroke="#c08a5a" stroke-width="3"/>'
  + '<ellipse cx="100" cy="48" rx="70" ry="10" fill="url(#spLiq)"/>'
  + '<path d="M36 70c10 30 30 44 64 46" stroke="rgba(255,220,170,.18)" stroke-width="4" fill="none" stroke-linecap="round"/>'
  + '<path d="M40 124l-8 18M160 124l8 18" stroke="#5a4636" stroke-width="7" stroke-linecap="round"/></svg>';

function splashRun() {
  const box = $('#spScene');
  if (!box || box.childNodes.length) return;
  const i = splashPick();
  SPLASH.scene = i;
  const [a, b, r] = SPLASH_SCENES[i];
  const cr = PSUB[r].c;
  box.dataset.scene = r;
  box.innerHTML = '<div class="sp-lbl" id="spLbl">' + esc(PSUB[a].name) + ' + ' + esc(PSUB[b].name) + ' = <b>' + esc(PSUB[r].name) + '</b></div>'
    + '<div class="sp-flash" id="spFlash" style="--fc:' + cr + '"></div>'
    + '<div class="sp-cauldron" id="spCaul">' + CAULDRON_SVG(cr) + '</div>'
    + [0, 1, 2, 3, 4, 5].map((k) => '<i class="sp-bub" style="left:' + (36 + k * 5.5) + '%;--bc:' + cr + '"></i>').join('')
    + '<div class="sp-a" id="spA">' + medP(a) + '</div><div class="sp-b" id="spB">' + medP(b) + '</div><div class="sp-r" id="spR" style="--c:' + cr + '"><div class="ov-glow" style="--c:' + cr + ';margin:0">' + medP(r) + '</div></div>';
  const W = box.clientWidth, H = box.clientHeight;
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const mouth = { x: 0, y: H * 0.5 - H * 0.04 - (W * 0.58 * 150 / 200) * 0.72 }; // центр горла котла относительно середины сцены
  const top = { x: 0, y: -H * 0.12 };
  const T = (x, y, s) => 'translate(calc(-50% + ' + x.toFixed(1) + 'px), calc(-50% + ' + y.toFixed(1) + 'px)) scale(' + s + ')';
  const set = (el, tr, op) => { el.style.transform = tr; el.style.opacity = op; };
  const A = $('#spA'), B = $('#spB'), R = $('#spR'), L = $('#spLbl'), C = $('#spCaul'), F = $('#spFlash');
  // конечный кадр (он же — кадр при «уменьшении движения»)
  set(A, T(mouth.x, mouth.y, 0.3), 0); set(B, T(mouth.x, mouth.y, 0.3), 0); set(R, T(top.x, top.y, 1), 1);
  L.style.opacity = 1;
  if (reduce) return;
  const ms = 1000;
  const an = (el, kf, start, dur, easing) => el.animate(kf, { delay: start * ms, duration: dur * ms, easing: easing || 'ease', fill: 'both' });
  an(C, [{ opacity: 0, transform: 'translateX(-50%) translateY(20px)' }, { opacity: 1, transform: 'translateX(-50%) translateY(0)' }], 0.2, 0.8);
  const fly = (el, sx, start) => an(el, [
    { transform: T(sx * W * 0.38, -H * 0.36, 1), opacity: 0 },
    { transform: T(sx * W * 0.36, -H * 0.3, 1), opacity: 1, offset: 0.15 },
    { transform: T(sx * W * 0.16, mouth.y - H * 0.32, 1.05), opacity: 1, offset: 0.6 },
    { transform: T(mouth.x, mouth.y, 0.35), opacity: 0 },
  ], start, 1.3, 'cubic-bezier(.45,0,.55,1)');
  fly(A, -1, 0.9);
  fly(B, 1, 2.2);
  $$('.sp-bub', box).forEach((el, k) => an(el, [
    { opacity: 0, transform: 'translateY(0) scale(.6)' }, { opacity: 0.9, transform: 'translateY(-20px) scale(1)', offset: 0.3 }, { opacity: 0, transform: 'translateY(-70px) scale(1.2)' },
  ], 0.8 + k * 0.37, 1.4, 'ease-out'));
  an(F, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.35 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }], 3.55, 1.1, 'ease-out');
  an(R, [{ transform: T(mouth.x, mouth.y, 0.2), opacity: 0 }, { transform: T(mouth.x, mouth.y - 20, 0.6), opacity: 1, offset: 0.3 }, { transform: T(top.x, top.y, 1), opacity: 1 }], 3.8, 1.4, 'cubic-bezier(.2,.9,.3,1)');
  an(L, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], 5.0, 0.8);
}
function splashReady() {
  if (SPLASH.loaded) return;
  SPLASH.loaded = true;
  const el = $('#splash');
  if (el) el.classList.add('loaded');
  splashTick();
}
function splashTick() {
  if (SPLASH.done) return;
  const el = $('#splash');
  if (!el) { SPLASH.done = true; return; }
  const t = Date.now() - SPLASH.t0;
  if (SPLASH.loaded && t >= SPLASH_MS) { splashHide(); return; }
  if (SPLASH.loaded && t >= SPLASH_TAP_MS) el.classList.add('tap');
  setTimeout(splashTick, SPLASH.loaded ? Math.min(250, Math.max(30, (t < SPLASH_TAP_MS ? SPLASH_TAP_MS : SPLASH_MS) - t)) : 250);
}
function splashHide() {
  if (SPLASH.done) return;
  SPLASH.done = true;
  const el = $('#splash');
  if (!el) return;
  el.classList.add('done');
  setTimeout(() => el.remove(), 800);
  if (SPLASH.after) { const f = SPLASH.after; SPLASH.after = null; f(); }
}
function splashBind() {
  const el = $('#splash');
  if (!el) return;
  el.addEventListener('click', () => { if (el.classList.contains('tap')) { Sound.unlock(); splashHide(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && el.classList.contains('tap')) splashHide(); });
}
