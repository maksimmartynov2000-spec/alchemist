// ===================== Запуск, обновление в фоне, офлайн =====================
// ---------- обновление в фоне ----------
// Новую версию скачивает sw.js, пока играют: ничего не показываем и не перезагружаем под пальцами.
// Скачалась — включается, когда игру свернули; не успела — когда в неё вернулись и ещё не тронули;
// или сама, при следующем запуске. Экран и прокрутка возвращаются на место. Устройство — как в pages-template.
const BUILD = BUILD_LABEL();
const UPD_ON = !!BUILD && BUILD !== 'dev' && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
const UPD_PRE = 'app:' + new URL('./', location.href).pathname + ':'; // адрес github.io общий: ключи — по адресу игры
const sess = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(UPD_PRE + k) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(UPD_PRE + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { sessionStorage.removeItem(UPD_PRE + k); } catch (e) { /* нет хранилища */ } },
};
let updNew = '';   // метка скачанной версии, которая ждёт включения
let updReg = null;

// Обновляться сейчас нельзя: заставка, открытое окно или показ, вещества ещё летят, котёл бурлит, ход доигрывается, итог уровня не показан
window.appBusy = () => {
  if (!SPLASH.done || UI.sheet || UI.over || SUI.boil || MG.busy || DUI.busy || DUI.land || DUI.sel.length > 1 || $('#fx').childElementCount) return true;
  const C = PUZ.cur;
  return !!(C && C.s && puzWon(puzLevel(C.L), C.s));
};
// Свой экран: открытая страница, комната, раздел, выбранное вещество. Остальное и так хранится в store.
// restore получает данные прежней версии — незнакомое пропускает.
window.appScreen = {
  save: () => (saveDisc(), { // загадки дневника выбираются при запуске: записать, чтобы остались те же
    tab: UI.tab, pos: POS,
    disc: { sel: DUI.sel, cat: DUI.cat, rk: DUI.rk, res: DUI.res, say: DUI.say, sk: DUI.sk, hint: DUI.hint, lastNew: DUI.lastNew },
    shop: { view: SUI.view, m: SUI.m, mk: SUI.mk, logT: SUI.logT, logF: SUI.logF, sk: SUI.sk, sq: SUI.sq },
    puz: { arm: PZ.arm, tell: PZ.tell },
    quest: { arm: MQ.arm, from: MQ.from, ask: MQ.ask },
    home: { room: HM.room, from: HM.from, say: HM.say },
  }),
  restore: (s) => {
    if (!s || typeof s !== 'object') return;
    const was = [DUI, SUI, PZ, MQ, HM].map((o) => [o, Object.assign({}, o)]);
    const put = (o, v) => { if (v && typeof v === 'object') for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = v[k]; };
    try {
      if (TABS[s.tab]) UI.tab = s.tab;
      if (s.pos && typeof s.pos === 'object') POS = s.pos;
      put(DUI, s.disc); put(SUI, s.shop); put(PZ, s.puz); put(MQ, s.quest); put(HM, s.home);
      if (!DUI.sel.every((id) => DISC.found.includes(id))) DUI.sel = [];
      if (DUI.res && DUI.res.out && !SUB[DUI.res.out]) DUI.res = null;
      if (!SHOP_VIEWS[SUI.view]) SUI.view = 'hub';
      if (MQ.arm && !MQ_UPS.some((u) => u.id === MQ.arm)) MQ.arm = MQ.from = null;
      if (HM.room && HM.room !== 'hall' && HM.room !== 'attic' && !HOME_ROOM[HM.room]) HM.room = '';
      if (!TABS[HM.from]) HM.from = 'disc';
      render();
    } catch (e) { // прежний экран не подошёл новой версии — откроется обычный
      was.forEach(([o, v]) => { for (const k of Object.keys(o)) if (!(k in v)) delete o[k]; Object.assign(o, v); });
      render();
    }
  },
};

function isBusy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return true;
  try { return !!window.appBusy(); } catch (e) { return true; } // не поняли, занято ли, — не мешаем
}

// какая версия лежит на устройстве — отвечает sw.js
function updAsk() {
  const c = navigator.serviceWorker.controller;
  if (!c) return;
  const ch = new MessageChannel();
  ch.port1.onmessage = (e) => {
    updNew = typeof e.data === 'string' && e.data !== BUILD ? e.data : '';
    if (document.visibilityState !== 'visible') updGo();
  };
  c.postMessage('build', [ch.port2]);
}

// Есть ли на сайте версия новее: браузер сверяет короткий sw.js, остальное скачивается, только если она есть.
// Ответ: true — есть, false — нет, null — проверить не вышло.
async function updCheck() {
  if (!UPD_ON || navigator.onLine === false) return null;
  try {
    if (updReg) await updReg.update();
    else { updReg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); updAsk(); }
    return !!(updNew || (updReg.active && (updReg.installing || updReg.waiting)));
  } catch (e) { return null; }
}

// адрес без служебной метки; остальные параметры (?class=7) остаются
const query = () => location.search.slice(1).split('&').filter((p) => p && !/^(app-v=|v=\d{4}-\d\d-\d\d(·|%C2%B7))/i.test(p));

function updGo() {
  if (!updNew || isBusy()) return false;
  const was = sess.get('upd');
  if (was && was.to === updNew && Date.now() - was.at < 600000) return false; // только что пробовали, а версия прежняя: по кругу не ходим
  let screen;
  try { screen = window.appScreen.save(); } catch (e) { return false; } // экран не запомнить — включится при следующем запуске
  if (!sess.set('back', { screen, y: Math.round(window.scrollY), at: Date.now() }) || !sess.set('upd', { to: updNew, at: Date.now() })) return false;
  location.replace(location.pathname + '?' + query().concat('app-v=' + encodeURIComponent(updNew)).join('&') + location.hash);
  return true;
}

// открылись после обновления — возвращаем экран и прокрутку
async function updBack() {
  const back = sess.get('back');
  sess.del('back');
  const q = query().join('&');
  if (location.search.slice(1) !== q) { try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* не страшно */ } }
  if (!window.appUpdated || !back || Date.now() - back.at > 86400000) return;
  try {
    const wait = back.screen == null ? null : window.appScreen.restore(back.screen);
    if (wait && wait.then) await wait; // экран рисуется не сразу — прокрутим, когда будет готов
  } catch (e) { /* не вышло — откроется первый экран */ }
  window.scrollTo({ top: back.y || 0, behavior: 'instant' });
}
function updStart() {
  updBack();
  if (UPD_ON) {
    navigator.serviceWorker.addEventListener('controllerchange', updAsk);
    updCheck();
    // со значка приложение часто не открывается заново, а продолжается с прошлого раза — само за новой версией не сходит
    document.addEventListener('visibilitychange', () => { if (!updGo() && document.visibilityState === 'visible') updCheck(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted && !updGo()) updCheck(); });
    window.addEventListener('online', updCheck);
    setInterval(() => { if (document.visibilityState === 'visible') updCheck(); }, 600000);
  }
}
window.__upd = { get build() { return BUILD; }, get on() { return UPD_ON; }, get found() { return updNew; }, check: updCheck, busy: isBusy }; // для проверок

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
  // после обновления (appUpdated) и в проверках (window.__noSplash, ?splash=0) заставки нет
  const noSplash = window.__noSplash || params.get('splash') === '0' || window.appUpdated || params.has('copy');
  if (noSplash) { const el = $('#splash'); if (el) el.remove(); SPLASH.done = true; }
  loadAll();
  skinInit();
  if (!noSplash) { splashRun(); splashBind(); splashTick(); }
  bindUI();
  render();
  // загрузка закончена, когда отрисован первый экран и готовы шрифты
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 4000))]).then(() => requestAnimationFrame(() => splashReady()));
  if (params.has('copy')) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => toast('Копия загружена'), 300); }
  updStart();
  clStart();
}
if (typeof document !== 'undefined' && document.getElementById('app')) boot();
