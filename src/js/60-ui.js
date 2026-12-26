// ===================== Оболочка: вкладки, окна, всплывашки, настройки =====================
const UI = { tab: 'disc', sheet: null, over: null, back: null };
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const ACT = {}; // действия по data-a: ACT[имя](элемент, событие)
const TABS = {}; // вкладки: {title, render(), help}

function setTitle(t, back) {
  // весть из дома лежит на заголовке: открыли другую страницу — убираем, иначе закроет её название и «назад»
  const h = $('#abTitle'), el = $('#toast');
  if (h.textContent !== t && el.classList.contains('bar')) el.hidden = true;
  h.textContent = t;
  UI.back = back || null;
  $('#abBack').hidden = !back;
}
function render() {
  const t = TABS[UI.tab];
  $$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === UI.tab));
  t.render();
  Ambient.mix(UI.tab);
  bgUpdate();
  homeCheck();
  typo($('#app'));
  askFit();
  // длинная реплика — чуть мельче, чтобы полоса дневника не меняла высоту
  const rm = $('#app .rid-m');
  if (rm && rm.offsetHeight > parseFloat(getComputedStyle(rm).minHeight) + 1) rm.classList.add('tight');
  // место под подсказку внизу, чтобы она не закрывала конец страницы
  const tp = $('#app .tip:not(.inl)');
  document.documentElement.style.setProperty('--tip-h', tp ? tp.offsetHeight + 12 + 'px' : '0px');
  if (tp) tipShow(tp);
}
// ---------- место на странице ----------
// Ушли со страницы и вернулись — она там же, где была. Ключ — вкладка, страница в ней и (в «Лавке») день и посетитель.
let POS = {};
function posKey() {
  const t = UI.tab, S = SHOP;
  return t + ':' + (t === 'shop' ? SUI.view + (SUI.view === 'hub' && S ? S.day + S.phase + (S.phase === 'day' ? S.oi + (S.brew ? 'b' : '') + (S.fin ? 'f' : '') : '') : '')
    : t === 'puz' ? (PUZ.view === 'level' && PUZ.cur ? PUZ.cur.L : PUZ.view) : t === 'merge' ? MG.view : t === 'home' ? HM.room : '');
}
// перейти: change меняет состояние; back — вернуться на прежнее место, иначе страница открывается сверху
function nav(change, back) {
  POS[posKey()] = Math.round(window.scrollY);
  change();
  const y = back ? POS[posKey()] || 0 : 0;
  window.scrollTo(0, 0);
  render();
  if (y) window.scrollTo(0, y);
  clNav();
}
function go(tab) {
  if (!TABS[tab]) tab = 'disc';
  const same = UI.tab === tab, set = () => { UI.tab = tab; store.set('tab', tab); };
  if (same) { set(); render(); return; }
  $('#toast').hidden = true;
  nav(set, true);
}

// ---------- висячие слова ----------
// Число не отрывается от своего слова («4 шт.»), тире не начинает строку, однобуквенные «в», «к», «с» не остаются в конце строки.
function typo(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.data; if (t.length < 3 || !/[а-яё]/i.test(t)) continue;
    // «от 3», «день 33», «зелье × 2», «· 5» — тоже вместе
    const r = t.replace(/(\d) (?=[а-яё])/gi, '$1\u00a0').replace(/ ([—–·]) /g, '\u00a0$1 ').replace(/ × ?(?=\d)/g, '\u00a0×\u00a0').replace(/-(?=(то|нибудь|либо)(?![а-яё]))/gi, '-\u2060').replace(/(^|[ \u00a0(«])(от|до|на|из|за|ещё|день) (?=\d)/gi, '$1$2\u00a0')
      .replace(/([вксоуиая]) (?=\S)/gi, (m, c, i, str) => (!i || /[\s(«]/.test(str[i - 1]) ? c + '\u00a0' : m));
    if (r !== t) n.data = r;
  }
}

// ---------- всплывашка ----------
let toastT = 0;
function toast(msg, ms, bar) {
  const el = $('#toast');
  el.textContent = msg;
  typo(el);
  el.classList.toggle('up', !!UI.over); // поверх показа надпись — вверху: внизу там кнопки
  el.classList.toggle('bar', !!bar && !UI.over);
  el.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.hidden = true; }, ms || 2200);
}

// ---------- одноразовые подсказки ----------
// Показываются по одной, когда игрок впервые доходит до места; «Понятно» — больше не показывать (alc:tips).
// В настройках — «Показать подсказки заново».
let TIPS_SEEN = {};
const TIP_ANIM = {};
// О чём подсказка: это место должно быть видно над ней. Первый раз страница сама прокручивается ровно настолько, чтобы оно открылось.
const TIP_AT = { d1: '.cab .it', d5: '.lab', d6: '.rid', p1: '.lvls', p2: '.rule', p3: '#pInv', p5: '#pInv', p6: '.under', p7: '.rule', p8: '.notes', p9: '.ask:nth-of-type(3)', p10: '.rule', p4: '.btls',
  s10: '.itm', l1: '.itm', w1: '.stock', g1: '.beds', m1: '#mgBoard', q1: '#mgBoard', q2: '#mgBoard', q4: '.mqs' };
const TIP_KEEP = { s10: '.cust .q' }; // а это при прокрутке не должно уехать под верхнюю доску
const TIP_WAS = {};
function tipShow(tp) {
  const id = tp.dataset.tip, el = TIP_AT[id] && $('#app ' + TIP_AT[id]);
  if (!el || TIP_WAS[id]) return;
  TIP_WAS[id] = 1;
  const r = el.getBoundingClientRect(), top = $('.appbar').offsetHeight + 8, k = TIP_KEEP[id] && $('#app ' + TIP_KEEP[id]);
  const d = Math.min(r.bottom - tp.offsetTop + 8, (k || el).getBoundingClientRect().top - top);
  if (d > 0) window.scrollBy(0, Math.ceil(d));
}
function tipHtml(id, text, inl) {
  if (TIPS_SEEN[id]) return '';
  const fresh = !TIP_ANIM[id]; TIP_ANIM[id] = 1; // появляется плавно только в первый раз, при перерисовке экрана — без мигания
  return '<div class="tip' + (inl ? ' inl' : '') + (fresh ? ' in' : '') + '" data-tip="' + id + '"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>'
    + '<div class="tip-t">' + text + '</div><button type="button" class="btn sm tip-ok" data-a="tipOk" data-t="' + id + '">Понятно</button></div>';
}
ACT.tipOk = (el) => {
  TIPS_SEEN[el.dataset.t] = 1; store.set('tips', TIPS_SEEN); sfx('tap');
  // подсказка внутри окна снизу — просто убрать её, окно не перерисовывать
  if (el.closest('#sheet')) el.closest('.tip').remove(); else render();
};
ACT.tipsAgain = () => { TIPS_SEEN = {}; clTipsReset(); store.set('tips', TIPS_SEEN); closeSheet(); window.scrollTo(0, 0); render(); toast('Подсказки покажутся снова'); };

// ---------- окно снизу ----------
function openSheet(title, html, cls) {
  if (!UI.sheet) $('#toast').hidden = true; // прежняя надпись не закрывает новое окно
  const sh = $('#sheet');
  sh.className = 'sheet' + (cls ? ' ' + cls : '');
  sh.innerHTML = '<div class="sh-grip"></div><div class="sh-head"><h2>' + esc(title) + '</h2><button type="button" class="sh-x" data-a="closeSheet" aria-label="Закрыть">✕</button></div>' + html;
  typo(sh);
  sh.hidden = false;
  $('#veil').hidden = false;
  sh.scrollTop = 0;
  UI.sheet = title;
}
function closeSheet() {
  $('#sheet').hidden = true;
  $('#veil').hidden = true;
  UI.sheet = null;
}
ACT.closeSheet = closeSheet;

// ---------- большое окно поверх (открытие, победа, финал) ----------
let overCb = null;
function showOver(html, onClose, sound, lock) {
  const el = $('#over');
  el.innerHTML = '<div class="ov-in">' + html + '</div>';
  typo(el);
  el.hidden = false;
  overFx(el);
  UI.over = true; $('#toast').classList.add('up');
  UI.overLock = !!lock; // выбор: закрывается только кнопкой
  el.classList.toggle('lock', !!lock);
  el.scrollTop = 0;
  overCb = onClose || null;
  if (sound) sfx(sound);
}
// обычное открытие закрывается само: столько касаний подряд ни к чему
function overAuto(ms) { const el = $('#over').firstChild; setTimeout(() => { if (UI.over && $('#over').firstChild === el) closeOver(); }, ms); }
function closeOver() {
  const el = $('#over');
  if (el.hidden) return;
  el.hidden = true;
  el.innerHTML = '';
  UI.over = false;
  const cb = overCb; overCb = null;
  if (cb) cb();
}

// ---------- полёт значка (с места на место) ----------
function flyMed(fromEl, toEl, html, ms) {
  if (!fromEl || !toEl || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const a = fromEl.getBoundingClientRect ? fromEl.getBoundingClientRect() : fromEl, b = toEl.getBoundingClientRect();
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:' + (a.left + a.width / 2) + 'px;top:' + (a.top + a.height / 2) + 'px;transform:translate(-50%,-50%)';
  d.innerHTML = html;
  $('#fx').appendChild(d);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const an = d.animate([
    { transform: 'translate(-50%,-50%) scale(1)' },
    { transform: 'translate(calc(-50% + ' + dx / 2 + 'px), calc(-50% + ' + (dy / 2 - 40) + 'px)) scale(1.1)', offset: 0.5 },
    { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.8)' },
  ], { duration: ms || 380, easing: 'cubic-bezier(.4,0,.3,1)' });
  return an.finished.then(() => d.remove(), () => d.remove());
}

// ---------- правила режимов и настройки ----------
const HELP = {
  disc: ['Открытия', '<p>Смешивайте два вещества — если такой рецепт есть, откроется новое. Начало — четыре стихии: Огонь, Вода, Земля, Воздух.</p><p>Коснитесь вещества — оно ляжет в котёл. Второе касание — смешать. Можно смешать вещество с самим собой: коснитесь его дважды.</p><h3>Если не вышло</h3><p>Одно из двух веществ проговорится, чего ему не хватает: «Мутный я и сыпучий. Расплавил бы меня кто…» Имён оно не назовёт — о ком это, догадайтесь сами. «Тепло!» — второе вещество было из нужного раздела, но не то самое. После трёх неудач с веществом раздел, где искать, виден всегда. Если оба молчат, пары для них сейчас нет, вернитесь к ним позже.</p><p>Облачко остаётся на веществе, пока его желание не сбудется. Коснитесь вещества — оно повторит, а то, что с ним уже пробовали, побледнеет.</p><p>Потускневшие вещества уже ничего нового не дадут — все рецепты с ними найдены. Долгое касание — описание, рецепты и что уже пробовали.</p><h3>Дневник мастера</h3><p>На пергаменте — загадка о веществе, которое уже можно получить. У мастера свои прозвища для веществ, к ним привыкаешь. За каждые три разгаданные — подсказка. Ещё в дневнике появляются записи: что делал мастер и куда он пропал.</p><h3>Подсказки</h3><p>Первая: вещество говорит, о чём мечтает. Вторая: отзывается тот, кто нужен, и видно, из какого он раздела. Третья: три вещества, одно из них верное. Четвёртая — уже о другом рецепте. Новая подсказка — за каждые пять открытий.</p><h3>Цель</h3><p>Великое делание: получить Философский камень. После этого можно открывать всё остальное.</p>'],
  shop: ['Лавка', '<p>К вам приходят люди и рассказывают, что у них случилось. Подумайте, что помогло бы, и сварите это из того, что подходит <b>по смыслу</b>: ромашка и лаванда успокаивают, перец и крапива бодрят. Готовых ответов нет.</p><h3>Как работают ингредиенты</h3><p>Каждый делает что-то одно <b>сильно</b> и обычно ещё что-то <b>слегка</b>. Что именно, узнайте на вкус: коснитесь ингредиента в «Кладовой» (или задержите на нём палец у котла) и попробуйте щепотку. Первая проба покажет главное, вторая — остальное. Проб три в день, каждая стоит одну штуку. Узнанное видно под названием и собрано в «Заметках» журнала.</p><h3>Котёл</h3><p>Зелье выходит, когда двое об одном и том же: «сильно» и «сильно» или «сильно» и «слегка». Двух «слегка» мало. Если каждый о своём, выйдет мутная водица. После варки написано, почему вышло именно так. Сон и бодрость, жар и холод гасят друг друга. Некоторые двое вместе дают больше, чем порознь, — такие особые пары надо найти.</p><p>Одинаковое в один котёл не кладут. Что вышло, видно <b>только после варки</b> и только со стороны: «Муха над склянкой уснула». Имя у зелья появится, когда вы увидите его в деле.</p><h3>Посетители</h3><p>Верных ответов обычно два-три, и кончается всё по-разному. Не подошло — вам расскажут, что вышло, и можно пробовать ещё. С пустяком ждут у прилавка, с серьёзной бедой забирают зелье и возвращаются завтра.</p><p>«Расспросить» стоит одной попытки: вам передадут совет знакомых. «Спросить прямо» — ещё одной: скажут, что должно делать зелье. Город маленький, все знакомы: о ваших решениях потом говорят, а иногда и приходят с последствиями.</p><h3>Журнал</h3><p>Помнит всё, что вы варили и что при этом увидели, что умеют ваши зелья и кому что помогло. Коснитесь ингредиента в кладовой (или задержите палец на нём у котла) — что вы с ним уже варили.</p><h3>День</h3><p>Утром — рынок, котёл, наука и всё, что вы успели построить. Потом посетители по одному. Вечером — аренда. Слишком большой долг — и лавку закроют.</p><p>С первого раза — чаевые и лишнее знание. Репутация открывает ингредиенты и приводит людей.</p><h3>Наука</h3><p>54 исследования в шести ветвях, ветви переплетаются. Платят знаниями и золотом. На развилках выбирают один путь из двух — навсегда. Знания дают посетители, новые зелья, особые пары, заказы, походы и рукописи.</p><h3>Цель</h3><p>В конце каждой ветви — Великая работа. Их шесть, и каждая делает лавку знаменитее. Закончить можно любую, можно все. Дальше лавка работает сколько хотите.</p>'],
  puz: ['Головоломки', '<p>Вещества и рецепты здесь свои — запасы старого мастера. В «Открытиях» их нет, подсмотреть там нечего.</p><p>Что сварить, загадано на пергаменте. Ответ — среди того, что выходит по правилам. Совсем не понять — «Назвать прямо», но тогда не больше двух звёзд.</p><p>Правило «А + Б → В» тратит по одному А и Б; «→ 2 В» даёт сразу два. Часть правил — ловушки. Не уверены, что путь ещё есть, — «Ещё можно решить?» под правилами: скажет «да» или сколько ходов отменить. Звёзд это не стоит.</p><h3>Шесть глав</h3><p><b>Расчёт.</b> Всё на виду, но запасов в обрез.</p><p><b>Тесный стол.</b> Всё сваренное занимает склянку, а их две-четыре. Запасы на полке места не занимают. Лишнее можно вылить: коснитесь склянки дважды.</p><p><b>Без этикеток.</b> Известно, какие вещества есть, но не где какое. У одной-двух видны приметы: догадайтесь, о чём они. Остальное узнаете опытами: смешивайте попарно и отмечайте в таблице. Коснитесь записи опыта — увидите, что из него следует. Опыты не бесконечны.</p><p><b>Скоропортящееся.</b> Число у часов — сколько смешиваний вещество проживёт. Каждое смешивание старит всё, что стоит на столе.</p><p><b>Кляксы.</b> Чем кончаются некоторые правила, узнаете, только смешав. Есть порядок, при котором цель выходит наверняка.</p><p><b>Всё сразу.</b> Последний уровень — Великий магистерий.</p><h3>Звёзды</h3><p>★★★ — самым коротким путём и без отмен. ★★ — на одно смешивание длиннее или до трёх отмен. В склянках без этикеток: ★★★ — опытов не больше нужного, и ответ верен с первой проверки. «Заново» — новая попытка с чистого листа: сначала разберитесь, потом пройдите чисто. Кляксы и склянки при этом перемешиваются.</p><p>Решили шесть уровней главы — открылась следующая. Решили все десять — в главе появляется свободная игра.</p>'],
  merge: ['Слияние', '<p>Из котла выходит элемент — коснитесь свободной клетки, чтобы поставить его. Три одинаковых элемента, которые касаются сторонами, сливаются в элемент ступенью выше — на той клетке, куда вы поставили последний. Новый элемент может слиться дальше.</p><p><b>Ртуть</b> превращается в то, что даст слияние повыше. <b>Тигель</b> сжигает любой элемент на поле.</p><h3>Поход к печи</h3><p>Семь этапов, у каждого запас ходов. Печь называет стихию, а какой это элемент — загадкой. Коснитесь просьбы: там всё, из чего выбирать. Спросить прямо можно, но это стоит двух ходов. Не успели или заполнили поле — поход окончен. После этапа выберите одно из трёх усилений, оно ваше до конца похода. Половина оставшихся ходов, но не больше пяти, переходит дальше.</p><p>В походе стихии влияют на соседей. Слияние <b>кормит</b> следующую стихию по кругу: Воздух — Огонь, Огонь — Землю, Земля — Воду, Вода — Воздух. Накормленный сосед вырастает на ступень. Стихию напротив слияние <b>гасит</b>: Огонь и Вода, Земля и Воздух.</p><p>Сажа пропадает от слияния рядом. Завалы остаются. Печь на последнем этапе глотает то, что просит, если собрать это рядом с ней.</p><p>Победили — открывается следующий жар печи, всего их пять.</p><h3>На рекорд</h3><p>Поле без конца. Сначала две стихии, потом три и четыре, соседей они не трогают. Три высших элемента одной стихии дают Квинтэссенцию — ' + fmt(MG_QUINT) + ' очков, и клетки свободны. Поле заполнилось — партия окончена.</p>'],
  home: ['Дом мастера', '<p>Тридцать лет назад отсюда пропали алхимик Северин и его ученица Лея. Что случилось, расскажут вещи.</p><p>В каждой комнате четыре свечи. Они зажигаются сами, когда у вас что-то выходит: в «Открытиях» — новые вещества, в «Головоломках» — решённые уровни, в «Лавке» — исследования, в «Слиянии» — этапы похода. Рядом со свечой появляется вещь и подарок для другого режима.</p><p>На чердаке — тетрадь Леи, в прихожей — те, кто помнит мастера.</p><h3>Подарки</h3><p>Подсказки для «Открытий» и ингредиенты для «Лавки» приходят сразу. <b>Запасная склянка</b> в «Головоломках» даёт ещё один опыт со склянками без этикеток или вычёркивает одну отмену. <b>Усиление в дорогу</b> предложат в начале похода.</p><h3>Дверца печи</h3><p>Откроется, когда в каждой комнате загорится по три свечи.</p>'],
};
function openHelp() {
  const h = HELP[UI.tab];
  openSheet(h[0] + ': как играть', '<div class="rulestxt">' + h[1] + '</div>');
}
function openSettings() {
  const sw = (id, on, label, sub) => '<div class="set-row"><div class="grow"><div>' + label + '</div>' + (sub ? '<div class="small muted">' + sub + '</div>' : '') + '</div><button type="button" class="sw' + (on ? ' on' : '') + '" data-a="' + id + '" aria-pressed="' + on + '" aria-label="' + label + '"></button></div>';
  const reset = (id, label) => '<div class="set-row"><div class="grow">' + label + '</div><button type="button" class="btn sm danger" data-a="askReset" data-m="' + id + '">Сбросить</button></div>';
  openSheet('Настройки',
    sw('toggleSound', Sound.on, 'Звук', 'Бульканье, звон склянок, монеты. На iPhone — если не включён режим «Без звука».')
    + sw('toggleAmb', Ambient.on, 'Тихий фон', 'Огонь в печи, бульканье, ночь за окном. Без музыки.')
    + '<div class="set-row"><div class="grow"><div>Подсказки</div><div class="small muted">Короткие пояснения при первом знакомстве с режимами</div></div><button type="button" class="btn sm" data-a="tipsAgain">Показать заново</button></div>'
    + '<div class="cl" id="clBox"></div>' + clAskRow() + copyRowsHtml() + '<div class="h-sec">Начать заново</div>'
    + '<button type="button" class="btn wide danger" style="margin-bottom:6px" data-a="askReset" data-m="all">Всю игру заново</button>'
    + reset('disc', 'Открытия') + reset('shop', 'Лавка') + reset('puz', 'Головоломки') + reset('merge', 'Слияние (рекорды останутся)') + reset('home', 'Дом мастера (подарки второй раз не придут)')
    + '<p class="small muted" style="margin-top:16px">' + (cloud.on() ? 'Прогресс хранится на этом устройстве и в облаке.' : 'Всё хранится только на этом устройстве.') + ' Версия\u00a0' + esc(APP_VERSION()) + '.</p>');
  clBoxOn(openSettings);
}
// номер версии для людей — целое число, каждый PR поднимает его на 1 (src/page.html)
const APP_VERSION = () => ((document.querySelector('meta[name="app-version"]') || {}).content || '');
const BUILD_LABEL = () => ((document.querySelector('meta[name="app-build"]') || {}).content || 'dev');
ACT.toggleSound = (el) => {
  Sound.on = !Sound.on;
  store.set('sound', Sound.on);
  el.classList.toggle('on', Sound.on);
  el.setAttribute('aria-pressed', Sound.on);
  if (Sound.on) sfx('clink');
};
ACT.toggleAmb = (el) => {
  Ambient.on = !Ambient.on;
  store.set('amb', Ambient.on);
  el.classList.toggle('on', Ambient.on);
  el.setAttribute('aria-pressed', Ambient.on);
  if (Ambient.on) Ambient.start(); else Ambient.stop();
  sfx('tap');
};
const RESET_NAME = { all: 'Всю игру', disc: 'Открытия', shop: 'Лавку', puz: 'Головоломки', merge: 'Слияние', home: 'Дом мастера' };
ACT.askReset = (el) => {
  const m = el.dataset.m, all = m === 'all';
  openSheet((all ? 'Начать всю игру' : 'Начать ' + RESET_NAME[m]) + ' заново?', '<p>' + (all ? 'Все режимы, рекорды и дом мастера начнутся с нуля, подсказки новичку покажутся снова. Звук' + (cloud.on() ? ' и личный код' : '') + ' не изменится.' : 'Этот режим начнётся с нуля, остальные не изменятся.')
    + (cloud.on() ? ' Так станет на всех ваших устройствах с этим личным кодом.' : '') + '</p><p class="small muted">То, что есть сейчас, останется в запасе: вернуть можно в настройках.</p>'
    + '<div class="btns"><button type="button" class="btn" data-a="closeSheet">Отмена</button><button type="button" class="btn danger" data-a="doReset" data-m="' + m + '">Начать заново</button></div>');
};
ACT.doReset = (el) => {
  const m = el.dataset.m, all = m === 'all', is = (k) => all || m === k;
  if (!copyKeep()) { toast('Не хватает места в памяти браузера', 3000); return; }
  clRestart(all ? CL_ERA : { disc: ['d'], puz: ['z'], home: ['h'] }[m] || []);
  const got = HOME.got;
  // всё сразу меняется в памяти и только потом записывается: иначе дом успел бы увидеть прежние успехи
  if (is('disc')) CL_WIPE.d();
  if (is('puz')) CL_WIPE.z();
  if (is('home')) CL_WIPE.h();
  if (all) CL_WIPE.b();
  if (is('shop')) shopStart();
  if (is('merge')) { MG.g = null; MQ.g = null; MQ.arm = MQ.from = null; MG.view = 'hub'; saveMerge(); saveQuest(); }
  if (is('disc')) saveDisc();
  if (is('puz')) savePuz();
  if (m === 'home') { homeTick(HOME, homeNow()); HOME.got = got; }
  if (is('home')) saveHome();
  if (all) { TIPS_SEEN = {}; clTipsReset(); store.set('tips', TIPS_SEEN); }
  closeSheet();
  if (cloud.on()) cloud.save();
  toast(all ? 'Игра начата заново' : 'Готово: ' + RESET_NAME[m] + ' — заново');
  go(all ? 'disc' : m);
};

// ---------- события ----------
function bindUI() {
  document.addEventListener('pointerdown', () => { Sound.unlock(); }, { capture: true, passive: true });
  // фон включается касанием: раньше Safari звук не пустит; палец отпущен — вот это касание
  document.addEventListener('pointerup', () => { if (Ambient.on && !Ambient.timer) Ambient.start(); }, { passive: true });
  // варка доигрывается: любое касание показывает итог сразу и больше ничего не нажимает
  document.addEventListener('click', (e) => { if (SUI.boil) { e.stopPropagation(); e.preventDefault(); brewEnd(true); } else if (DUI.busy) { e.stopPropagation(); e.preventDefault(); } }, true); // busy: котёл вспыхнул, вот-вот откроется показ нового вещества
  document.addEventListener('visibilitychange', () => { if (document.hidden && SUI.boil) brewEnd(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) Ambient.stop(); else if (Ambient.bus) Ambient.start(); });
  $('#tabbar').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) { sfx('tap'); go(b.dataset.tab); } });
  $('#veil').addEventListener('click', closeSheet);
  $('#over').addEventListener('click', (e) => { if (!e.target.closest('[data-a]') && !UI.overLock) closeOver(); });
  $('#abHelp').addEventListener('click', openHelp);
  $('#abSet').addEventListener('click', openSettings);
  $('#abHome').addEventListener('click', homeOpen);
  $('#abBack').addEventListener('click', () => { if (UI.back) UI.back(); });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (LP.fired && Date.now() - LP.fired < 600) { LP.fired = 0; return; } // после долгого касания обычное не срабатывает
    const f = ACT[el.dataset.a];
    if (f) f(el, e);
  });
  // долгое касание (data-lp): описание вещества и т. п.
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-lp]');
    if (!el) return;
    clearTimeout(LP.t);
    LP.x = e.clientX; LP.y = e.clientY;
    LP.t = setTimeout(() => { LP.fired = Date.now(); const f = ACT[el.dataset.lp]; if (f) f(el); }, 520);
  });
  const cancel = (e) => { if (e.type !== 'pointermove' || Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 10) clearTimeout(LP.t); };
  ['pointerup', 'pointercancel', 'pointermove'].forEach((t) => document.addEventListener(t, cancel, { passive: true }));
  document.addEventListener('input', (e) => { if (e.target.id === 'stkQ') { SUI.sq = e.target.value; stockFilter(); } });
  window.addEventListener('resize', askFit);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-lp]')) e.preventDefault(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (UI.over) { if (!UI.overLock) closeOver(); } else if (UI.sheet) closeSheet(); }
  });
}
const LP = { t: 0, fired: 0, x: 0, y: 0 };
