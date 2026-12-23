// ===================== Запуск, самообновление, офлайн =====================
// ---------- самообновление ----------
// В начале index.html лежит метка сборки <meta name="app-build">, её ставит tools/stamp.py.
// При открытии, при возврате в приложение и раз в 10 минут скачиваем начало свежего index.html и сравниваем метки.
// Новая сборка: игрок ничем не занят — перезагружаемся сразу; занят (см. isBusy) — плашка «Обновить».
const BUILD = BUILD_LABEL();
const UPD_ON = !!BUILD && BUILD !== 'dev' && /^https?:$/.test(location.protocol);
const UPD_KEY = APP.key + 'upd';
let updNew = null, updAt = 0, updBusy = false, updGoing = false;

// «Занят»: открыто окно, идёт показ или игрок касался экрана последние 90 секунд (всё сохранено, но перезагрузка посреди хода мешает)
window.appBusy = () => !!UI.sheet || !!UI.over || MG.busy || Date.now() - UI.touchedAt < 90000;
function isBusy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return true;
  try { return !!window.appBusy(); } catch (e) { return false; }
}
const updGet = () => { try { return JSON.parse(sessionStorage.getItem(UPD_KEY) || 'null'); } catch (e) { return null; } };
const updPut = (v) => { try { if (v) sessionStorage.setItem(UPD_KEY, JSON.stringify(v)); else sessionStorage.removeItem(UPD_KEY); } catch (e) { /* нет хранилища */ } };

async function updCheck(force) {
  if (!UPD_ON || updBusy || updGoing || (!force && Date.now() - updAt < 60000) || navigator.onLine === false) return null;
  updBusy = true; updAt = Date.now();
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 9000);
  let found = null;
  try {
    const r = await fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-4095' }, signal: ctl ? ctl.signal : undefined });
    let txt = '';
    if (r.body && r.body.getReader && typeof TextDecoder === 'function') {
      const rd = r.body.getReader(), dec = new TextDecoder();
      while (txt.length < 16384) {
        const x = await rd.read();
        if (x.done) break;
        txt += dec.decode(x.value, { stream: true });
        if (/name="app-build" content="[^"]*"/.test(txt)) break;
      }
      try { rd.cancel(); } catch (e) { /* уже закрыт */ }
    } else txt = (await r.text()).slice(0, 16384);
    const m = (r.ok || r.status === 206) && txt.match(/name="app-build" content="([^"]+)"/);
    if (m && m[1] !== BUILD && m[1] !== 'dev') { found = updNew = m[1]; updTick(); }
  } catch (e) { /* нет связи — проверим в следующий раз */ }
  clearTimeout(tm); updBusy = false;
  return found;
}
function updTick() {
  if (!updNew || updGoing) return;
  if (!SPLASH.done) { SPLASH.after = updTick; return; }
  const tried = updGet();
  const looping = tried && tried.to === updNew && tried.n >= 2 && Date.now() - tried.at < 600000;
  if (isBusy() || looping) updBar(true); else updGo();
}
function updGo() {
  if (!updNew || updGoing) return;
  updGoing = true;
  const tried = updGet();
  updPut({ to: updNew, at: Date.now(), n: tried && tried.to === updNew ? (tried.n || 0) + 1 : 1 });
  toast('Обновляю игру…', 2000);
  setTimeout(() => location.replace(location.pathname + '?v=' + encodeURIComponent(updNew) + location.hash), 600);
}
function updBar(on) {
  let el = document.getElementById('updbar');
  if (!on) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div');
  el.id = 'updbar';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span><b>Вышла новая версия</b><small>Прогресс сохранится</small></span>'
    + '<button type="button" class="btn pri" data-upd="go">Обновить</button>'
    + '<button type="button" class="x" data-upd="x" aria-label="Позже">✕</button>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-upd]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.upd === 'go') updGo(); else { el.remove(); updNew = null; }
  });
  document.body.appendChild(el);
}
window.__upd = { get on() { return UPD_ON; }, get found() { return updNew; }, get build() { return BUILD; }, check: () => updCheck(true) };

// ---------- загрузка состояния ----------
function loadAll() {
  DISC = discSanitize(store.get('disc', null));
  const s = store.get('shop', null);
  SHOP = s ? shopSanitize(s) : null;
  if (!SHOP) {
    SHOP = shopNew(); shopMorning(SHOP);
    // до версии 15 лавка была другой — её сохранение не переносится (решение владельца от 23.12.2026)
    if (s) SHOP.news.push({ g: 'cauldron', c: '#ff8a3a', t: 'Лавка стала другой и открывается заново: больше нет Жара, Холода и чисел — есть люди, их истории и ваш здравый смысл. Дом мастера и остальные комнаты остались как были.' });
  }
  SHOP_BEST = Object.assign({ days: 0, earned: 0, runs: 0, fin: 0 }, store.get('shopBest2', {}));
  PUZ = puzSanitize(store.get('puz', null));
  MG.g = mgSanitize(store.get('merge', null));
  MG.best = Object.assign({ score: 0, top: 0, quint: 0, games: 0 }, store.get('mgBest', {}));
  questLoad();
  HOME = homeSanitize(store.get('home', null));
  Sound.on = store.get('sound', true) !== false;
  Ambient.on = store.get('amb', true) !== false;
  const t = store.get('tips', {});
  TIPS_SEEN = t && typeof t === 'object' ? t : {};
  if (s && s.v !== 3) for (const k of ['s7', 's10', 's11', 'k1', 'l1', 'w1', 'b2', 'u2']) delete TIPS_SEEN[k]; // подсказки прежней лавки говорили о другом
  UI.tab = TABS[store.get('tab', 'disc')] ? store.get('tab', 'disc') : 'disc';
}

function boot() {
  const params = new URLSearchParams(location.search);
  // после самообновления (?v=) и в проверках (window.__noSplash, ?splash=0) заставки нет
  const noSplash = window.__noSplash || params.get('splash') === '0' || params.has('v') || params.has('copy');
  if (noSplash) { const el = $('#splash'); if (el) el.remove(); SPLASH.done = true; }
  loadAll();
  skinInit();
  if (!noSplash) { splashRun(); splashBind(); splashTick(); }
  bindUI();
  render();
  // загрузка закончена, когда отрисован первый экран и готовы шрифты
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 4000))]).then(() => requestAnimationFrame(() => splashReady()));
  if (params.has('v')) {
    updPut(null);
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(() => toast('Игра обновлена'), 300);
  }
  if (params.has('copy')) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => toast('Копия загружена'), 300); }
  if (UPD_ON) {
    setTimeout(() => updCheck(true), 1500);
    setInterval(() => { if (document.visibilityState === 'visible') updCheck(); }, 600000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(true); });
    window.addEventListener('focus', () => updCheck());
    setInterval(() => { if (updNew && !updGoing && !isBusy()) updTick(); }, 5000);
  }
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* без офлайна */ }); });
  }
}
if (typeof document !== 'undefined' && document.getElementById('app')) boot();
