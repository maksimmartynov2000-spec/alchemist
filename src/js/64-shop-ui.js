// ===================== «Лавка»: утро, посетители, вечер =====================
// Экраны: hub — утро с плитками; остальные страницы лавки (котёл, наука, мастерская, огород, походы, заказы, гости, великие работы) — в 65-shop-places.js.
let SHOP = null;
let SHOP_BEST = { days: 0, earned: 0, runs: 0, fin: 0 };
const SUI = { view: 'hub', m: null, mk: 'h', logF: null, logT: 'brew', fresh: false, boil: null };
function saveShop() { store.set('shop', SHOP); store.set('shopBest2', SHOP_BEST); }
function shopStart() { SHOP = shopNew(); shopMorning(SHOP); SUI.view = 'hub'; saveShop(); }

// ---------- мелочи для всех экранов лавки ----------
const ingMed = (k, cls) => {
  const x = ING[keyId(k)];
  return '<span class="med' + (cls ? ' ' + cls : '') + '" style="--c:' + x.c + '"><svg class="ga" viewBox="0 0 48 48" aria-hidden="true">' + ING_ART[x.id] + '</svg></span>';
};
const coinHtml = () => med('coin', '#ffcc33', 'xs');
const knHtml = () => med('book', '#a8c8ff', 'xs');
const knN = (n) => n + ' ' + plural(n, 'знание', 'знания', 'знаний');
const daysN = (n) => n + ' ' + plural(n, 'день', 'дня', 'дней');
const btn = (a, label, o) => { o = o || {}; return '<button type="button" class="btn ' + (o.cls || 'sm') + '" data-a="' + a + '"' + (o.d ? Object.keys(o.d).map((k) => ' data-' + k + '="' + esc(o.d[k]) + '"').join('') : '') + (o.off ? ' disabled' : '') + '>' + label + '</button>'; };
// что видели в склянке, когда варили такое в последний раз
const seenText = (S, k) => { const e = S.log.find((x) => x.k === k); return e ? e.s.join(' ') : ''; };
function statBar(S) {
  return '<div class="stat"><span class="pill">День <b>' + S.day + '</b></span>'
    + '<span class="pill">' + coinHtml() + '<b>' + fmt(S.gold) + '</b></span>'
    + '<span class="pill">' + knHtml() + '<b>' + fmt(S.kn) + '</b></span>'
    + '<span class="pill">Репутация <b>' + S.rep + '</b></span></div>';
}
// ---------- страница ----------
TABS.shop = {
  render() {
    const S = SHOP;
    if (S.closed) SUI.view = 'hub';
    const V = SUI.view !== 'hub' && S.phase === 'morning' ? SHOP_VIEWS[SUI.view] : null;
    if (V) { setTitle(V.title, shopBack); $('#app').innerHTML = V.html(S); if (V.after) V.after(S); return; }
    SUI.view = 'hub';
    setTitle('Лавка алхимика');
    $('#app').innerHTML = statBar(S) + (S.closed ? shopClosedHtml(S) : S.phase === 'morning' ? shopMorningHtml(S) : S.phase === 'day' ? shopDayHtml(S) : shopEveningHtml(S)) + shopTips(S);
    shopPending(S);
  },
};
function shopBack() { nav(() => { SUI.view = 'hub'; }, true); }
function shopGo(view) { sfx('tap'); nav(() => { SUI.view = view; }); }
ACT.shopView = (el) => shopGo(el.dataset.v);

// одноразовые подсказки лавки — по одной, в тот момент, когда игрок впервые дошёл до места
function shopTips(S) {
  if (S.closed) return '';
  if (S.phase === 'morning') {
    return tipHtml('s5', 'Утром можно закупиться, сварить впрок и изучить новое. Готовы — «Открыть лавку», придут посетители.')
      || tipHtml('s14', 'Не знаете, на что годится ингредиент? В «Кладовой» попробуйте щепотку. Три пробы в день, узнанное останется в заметках.')
      || (S.day > 1 && TECHS.some((t) => !techWhy(S, t)) ? tipHtml('s6', 'Знаний хватает на первое исследование — загляните в «Науку». Она открывает котлы побольше, огород, походы.') : '');
  }
  if (S.phase === 'day') {
    const o = shopCur(S);
    if (S.fin) return S.fin.k === 'ok' ? tipHtml('s12', 'Помогло! У одной беды обычно два-три верных ответа, и кончается всё по-разному. Зелье, которое видели в деле, получает имя.') : S.fin.k === 'took' ? tipHtml('s13', 'С серьёзной бедой не ждут у прилавка: зелье забирают домой, а завтра приходят рассказать, что вышло. Не помогло — попробуете ещё.') : '';
    if (S.brew) return ''; // s7 и s11 — в самой карточке, чтобы не закрывать кнопки
    return tipHtml('s10', 'Что помогло бы человеку? Положите в котёл два ингредиента про это. Не спится — что клонит в сон?');
  }
  return tipHtml('s9', 'Вечером — аренда. Она растёт со временем и вместе с лавкой. Долг больше ' + shopDebt(S) + ' золотых — лавку закроют.');
}

// ---------- утро ----------
function shopTiles(S) {
  const can = TECHS.filter((t) => !techWhy(S, t)).length;
  const ripe = S.beds.filter((b) => b && !b.left).length, bare = S.beds.filter((b) => !b).length;
  const met = FOLK.filter((f) => S.folk[f.id] && S.folk[f.id].s).length;
  const T = [
    ['shopMarket', '', 'Рынок', 'coin', '#ffcc33', '', shopAvail(S).length + ' ' + plural(shopAvail(S).length, 'товар', 'товара', 'товаров')],
    ['shopView', 'lab', 'Котёл', 'cauldron', '#ff8a3a', '', S.shelf.length ? 'на полке ' + S.shelf.length : 'сварить впрок'],
    ['shopView', 'sci', 'Наука', 'book', '#a8c8ff', can || '', techN(S) + ' из ' + TECHS.length],
    ['shopLog', '', 'Журнал', 'scroll', '#d8c4a4', '', 'варок ' + S.log.length],
    ['shopView', 'stock', 'Кладовая', 'bag', '#c8e08a', '', tasteLeft(S) && invKeys(S).some((k) => S.know[keyId(k)] !== 2) ? plural(tasteLeft(S), 'осталась ', 'остались ', 'осталось ') + tasteLeft(S) + ' ' + plural(tasteLeft(S), 'проба', 'пробы', 'проб') : 'запасов ' + sum(Object.values(S.inv))],
    ['shopView', 'folk', 'Гости', 'person', '#ff8ac8', '', met ? 'знакомых ' + met : 'пока никого'],
  ];
  if (has(S, 'm1')) T.push(['shopView', 'work', 'Мастерская', 'bowl', '#d8c4a4', '', 'занято ' + S.jobs.length + ' из ' + jobMax(S)]);
  if (has(S, 'g1')) T.push(['shopView', 'garden', 'Огород', 'sprout', '#7ad35a', ripe || '', ripe ? 'пора собирать' : bare ? 'пусто: ' + bare : 'всё растёт']);
  if (has(S, 'p1')) T.push(['shopView', 'trips', 'Походы', 'forest', '#5ab4e6', '', S.trips.length ? 'в пути: ' + S.trips.length : 'все дома']);
  if (has(S, 't3') || has(S, 'l5')) T.push(['shopView', 'deals', 'Заказы', 'paper', '#ffd78a', '', S.deals.length ? 'взято ' + S.deals.length : 'новых ' + S.offers.length]);
  if (Object.keys(S.work).length) T.push(['shopView', 'works', 'Великие работы', 'star', '#ffe27a', '', worksDone(S) + ' из ' + WORKS.length]);
  return '<div class="tiles" style="--n:' + (T.length > 6 ? Math.ceil(T.length / 2) : T.length) + '">' + T.map(([a, v, name, g, c, badge, sub]) => '<button type="button" class="tile" style="--c:' + c + '" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '>' + med(g, c, 'md') + '<b>' + name + '</b><small>' + sub + '</small>' + (badge ? '<i class="bdg">' + badge + '</i>' : '') + '</button>').join('') + '</div>';
}
function shopMorningHtml(S) {
  const ev = S.ev ? EVT[S.ev] : null, n = shopVisitors(S);
  const nx = INGS.filter((x) => x.kind !== 'r' && x.kind !== 'w' && x.rep > S.rep).sort((a, b) => a.rep - b.rep)[0];
  const tm = folkDone(S, 'foma') ? eventFor(S, S.day + 1) : null;
  const line = (g, c, t) => '<div class="nw">' + med(g, c, 'xs') + '<span>' + esc(t) + '</span></div>';
  const soon = S.deals.filter((o) => o.due - S.day <= 1);
  return '<div class="card scene">' + shopScene('morn', shopRank(S)) + '<div class="row" style="flex-wrap:wrap;row-gap:0"><h2 class="nowrap" style="flex:1 0 auto;font-size:24px;color:var(--gold2)">Утро · день ' + S.day + '</h2><span class="small muted" style="text-align:right">' + RANKS[shopRank(S)][1] + '</span></div>'
    + '<p class="muted" style="margin:6px 0 0">Сегодня придут ' + n + ' ' + plural(n, 'посетитель', 'посетителя', 'посетителей') + '. Аренда вечером — ' + goldN(shopRent(S)) + '.</p>'
    + (ev || S.news.length || soon.length || folkDone(S, 'foma') ? '<div class="news">'
      + (ev ? '<div class="nw evn">' + med(ev.g, '#ffd78a', 'sm') + '<span><b>' + ev.name + '.</b> ' + ev.d + (S.today.tax ? ' Ушло ' + S.today.tax + '.' : '') + (S.trader ? ' Сегодня это ' + ING[S.trader].name + '.' : '') + '</span></div>' : '')
      + S.news.map((x) => line(x.g, x.c, x.t)).join('')
      + soon.map((o) => line('hourglass', '#ff7d6c', LET[o.let].from + ' ждёт заказ ' + (o.due === S.day ? 'сегодня' : 'завтра') + ': сдано ' + o.got + ' из ' + o.n + '.')).join('')
      + (folkDone(S, 'foma') ? line('star', '#fff0a0', 'Фома о завтрашнем дне: ' + (tm ? EVT[tm].name.toLowerCase() : 'обычный день') + '.') : '') + '</div>' : '')
    + (S.talk.length ? '<div class="talk"><b>В городе говорят</b>' + S.talk.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div>' : '')
    + '</div>' + shopTiles(S)
    + btn('shopOpenDay', 'Открыть лавку', { cls: 'pri big wide openbar' })
    + (S.back.length ? '<p class="small muted" style="margin:12px 4px 0">Сегодня вернутся вчерашние: ' + S.back.map((o) => custName(o)).join(', ') + '.</p>' : '')
    + (nx ? '<p class="small muted" style="margin:12px 4px 0">С репутацией ' + nx.rep + ' на рынке появится новое.</p>' : '');
}
// запасы по разделам и с поиском: когда ингредиентов много (меньше STOCK_MIN — просто плитки).
// Раздел и слово помнит SUI (sk, sq); плитки только прячутся, поэтому клавиатура при поиске не закрывается
const STOCK_MIN = 13;
const STOCK_KINDS = [['h', 'Травы'], ['m', 'Минералы'], ['a', 'Звери'], ['s', 'Диковины'], ['r', 'Редкости'], ['w', 'Походы']];
const stockNorm = (t) => t.toLowerCase().replace(/ё/g, 'е').trim();
const stockFits = (k) => (!SUI.sk || ING[keyId(k)].kind === SUI.sk) && (!SUI.sq || stockNorm(keyName(k) + ' ' + (keyM(k) ? keyTags(k) : '')).includes(stockNorm(SUI.sq)));
function stockWrap(ids, tile) {
  const many = ids.length >= STOCK_MIN;
  if (!many || !ids.some((k) => ING[keyId(k)].kind === SUI.sk)) SUI.sk = '';
  if (!many) SUI.sq = '';
  const n = (id) => ids.filter((k) => ING[keyId(k)].kind === id).length, any = ids.some(stockFits);
  return '<div class="stockw' + (many ? ' many' : '') + '">' + (many ? '<div class="find"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg><input id="stkQ" type="text" inputmode="search" enterkeyhint="done" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="24" placeholder="Найти по названию" aria-label="Найти в запасах" value="' + esc(SUI.sq || '') + '">'
    + '<button type="button" class="find-x" data-a="stkClear" aria-label="Очистить"' + (SUI.sq ? '' : ' hidden') + '>✕</button></div>'
    + '<div class="chips kinds"><button type="button" class="chip' + (SUI.sk ? '' : ' on') + '" data-a="stkKind" data-k="">Всё</button>' + STOCK_KINDS.filter(([k]) => n(k)).map(([k, t]) => '<button type="button" class="chip' + (SUI.sk === k ? ' on' : '') + '" data-a="stkKind" data-k="' + k + '">' + t + '<small>' + n(k) + '</small></button>').join('') + '</div>' : '')
    + '<div class="stock">' + ids.map((k) => tile(k, stockFits(k) ? '' : ' hidden')).join('') + '</div><p class="muted stk-no"' + (any ? ' hidden' : '') + '>В запасах такого нет.</p></div>';
}
function stockFilter() {
  for (const w of $$('.stockw')) {
    let any = false;
    for (const b of w.querySelectorAll('.itm')) { const on = stockFits(b.dataset.id); b.hidden = !on; any = any || on; }
    w.querySelector('.stk-no').hidden = any;
    for (const c of w.querySelectorAll('.kinds .chip')) c.classList.toggle('on', c.dataset.k === (SUI.sk || ''));
    const x = w.querySelector('.find-x'); if (x) x.hidden = !SUI.sq;
  }
}
ACT.stkKind = (el) => { SUI.sk = el.dataset.k; sfx('tap'); stockFilter(); };
ACT.stkClear = () => { SUI.sq = ''; const q = $('#stkQ'); if (q) q.value = ''; sfx('tap'); stockFilter(); };
// просьба над котлом видна целиком: полоска растёт под текст (самые длинные рассказы гостей — чуть мельче)
function askFit() {
  const b = $('#app .askbar'), root = document.documentElement;
  if (!b) return;
  b.classList.remove('dense');
  root.style.setProperty('--ask-h', '66px');
  const s = b.querySelector('span:last-child'), need = () => s.scrollHeight + 14;
  if (need() > 66) b.classList.add('dense');
  root.style.setProperty('--ask-h', Math.max(46, need()) + 'px');
}
// что игрок узнал об ингредиенте: словами под названием. Главное — ярко, «слегка» — бледнее
const HOW = ['', 'слегка', 'сильно', 'очень сильно', 'очень сильно'];
function knowTag(S, k) {
  const w = ingKnow(S, k);
  return w ? '<span class="kn">' + w.l.map(([e, n]) => '<span' + (n < 2 ? ' class="lo"' : '') + '>' + DOES[e] + '</span>').join(' ') + '</span>' : '';
}
// запасы ингредиентов плитками: в котёл (active) или посмотреть. Видно только название и рисунок; долгое касание — что вы о нём знаете
function shopShelfHtml(S, active) {
  const ids = invKeys(S);
  if (!ids.length) return '<p class="muted">Запасов нет — загляните на рынок.</p>';
  const full = S.pot.length >= shopSlots(S);
  return stockWrap(ids, (k, hid) => {
    const inPot = active && S.pot.includes(k), left = S.inv[k] - (inPot ? S.por : 0), off = active && (full || potHas(S, k) || potLeft(S, k) <= 0);
    return '<button type="button" class="itm' + (inPot ? ' in' : '') + '" data-a="' + (active ? 'shopPut' : 'shopIngInfo') + '" data-id="' + k + '"' + (active ? ' data-lp="shopIngInfo"' : '') + (off ? ' disabled' : '') + hid + '>'
      + ingMed(k) + '<span class="nm">' + esc(keyName(k)) + '</span>' + (keyM(k) ? '<span class="tg">' + keyTags(k) + '</span>' : '') + knowTag(S, k) + '<i class="cnt" aria-label="запас">' + left + '</i></button>';
  });
}

// ---------- котёл (и утром, и при посетителе) ----------
function shopCauldHtml(S) {
  if (S.brew) return shopResultHtml(S);
  const slots = shopSlots(S);
  let c = '';
  for (let i = 0; i < slots; i++) {
    const k = S.pot[i];
    c += '<button type="button" class="slot" data-a="shopTake" data-i="' + i + '" aria-label="' + (k ? 'Вынуть: ' + esc(keyName(k)) : 'Пусто') + '">' + (k ? ingMed(k) : '') + '</button>';
  }
  c = '<i class="bub"></i><i class="bub"></i><i class="bub"></i>' + c;
  const e = S.pot.length >= 2 ? logFind(S, S.pot) : null;
  const por = shopPorMax(S) > 1 ? '<div class="stepper"><span class="muted small">Порций</span>' + btn('shopPorGo', '−', { cls: 'sm sq', d: { n: S.por - 1 }, off: S.por <= 1 }) + '<b>' + S.por + '</b>' + btn('shopPorGo', '+', { cls: 'sm sq', d: { n: S.por + 1 }, off: !S.pot.length || S.por >= shopPorCan(S) }) + '</div>' : '';
  // пока мест мало и порция одна, на телефоне кнопка стоит рядом с котлом: запасы видны сразу
  const side = slots <= 3 && !por;
  return (side ? '<div class="potside">' : '') + '<div class="cauld' + (slots > 4 ? ' many' : '') + ' ' + skin('pot', () => potWide(340, 116)) + '" id="sCauld">' + c + '</div>'
    + '<div class="potion">' + (e ? '<span class="small muted">По журналу: </span>' + actName(S, e.a) + '<div class="small sees1">' + esc(e.s.join(' ')) + '</div>'
      : '<span class="small muted">' + (S.pot.length >= 2 ? 'Такого вы ещё не варили' : slots === 2 ? 'Положите в котёл 2 ингредиента' : 'Положите в котёл от 2 до ' + slots + ' ингредиентов') + '</span>') + '</div><div class="brewrow">' + por
    + btn('shopBrewGo', 'Сварить', { cls: 'pri big', off: S.pot.length < 2 }) + '</div>' + (side ? '</div>' : '');
}
// что получилось: только то, что видно со стороны
function shopResultHtml(S) {
  const b = S.brew, o = shopCur(S), rev = SUI.fresh, free = shelfFree(S), dud = !actOf(b.v).length, why = brewWhy(S, b);
  const rx = b.rx.map((k) => '<div class="rx' + (b.fresh.includes(k) ? ' new' : '') + '">' + med('spark', '#ffd84a', 'xs') + '<span><b>' + REACT[k].name + '</b> — ' + ING[REACT[k].a].name + ' и ' + ING[REACT[k].b].name + (b.fresh.includes(k) ? '. Новая пара: вместе они сильнее!' : '') + '</span></div>').join('');
  return '<div class="result' + (rev ? ' rev' : '') + '"><div class="res-top"><span class="' + (rev ? 'ov-pop' : '') + '">' + potionMed(b.v, 'lg') + '</span><div class="grow"><div class="potion" style="text-align:left">' + potionName(S, b.v) + (b.n > 1 ? ' × ' + b.n : '') + '</div>'
    + (potionMore(S, b.v) ? '<div class="small muted">и делает что-то ещё</div>' : '') + '</div></div>'
    + '<div class="sees' + (dud ? ' dud' : '') + '">' + b.see.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div>' + (why ? '<div class="why">' + why + '</div>' : '')
    + '<div class="later">' + rx + (b.kn ? '<div class="small" style="color:#a8c8ff;font-weight:600">+' + knN(b.kn) + (b.news.length ? ' · такого вы ещё не варили' : '') + '</div>' : '') + '</div>'
    + '<div class="btns">' + (o ? btn('shopOfferGo', 'Предложить', { cls: 'pri big first' }) : '')
    + btn('shopShelveGo', free ? 'На полку' + (free < b.n ? ' (' + free + ' из ' + b.n + ')' : '') : 'Полка полна', { cls: o ? 'big' : 'pri big', off: !free })
    + btn('shopPourGo', 'Вылить', { cls: 'big' }) + '</div>'
    + (dud ? tipHtml('s7', 'Зелье выходит, когда двое об одном и том же. Не знаете, кто о чём, — попробуйте щепотку в «Кладовой» или задержите палец на ингредиенте.', true)
      : tipHtml('s11', 'Что получилось, поймите по приметам. Похоже на то, что поможет, — предложите. Не угадали — вам расскажут, что вышло.', true)) + '</div>';
}
// полка с готовыми зельями: одинаковые — вместе
function shelfGroups(S) {
  const g = {};
  S.shelf.forEach((p, i) => { const k = p.k + JSON.stringify(p.v); (g[k] = g[k] || { v: p.v, k: p.k, i, n: 0 }).n++; });
  return Object.values(g);
}
const potHtml = (S, p, act, data, extra) => '<button type="button" class="pot" data-a="' + act + '" data-i="' + p.i + '"' + (data || '') + '>' + potionMed(p.v, 'sm') + '<span class="grow"><b>' + potionName(S, p.v) + (p.n > 1 ? ' × ' + p.n : '') + '</b><span class="small sees1">' + esc(seenText(S, p.k)) + '</span></span>' + (extra || '') + '</button>';
function potionsHtml(S, act, data) {
  const g = shelfGroups(S);
  if (!g.length) return '<p class="muted small" style="margin:4px 0 0">Пока пусто. Здесь готовое зелье ждёт своего часа.</p>';
  return '<div class="pots">' + g.map((p) => potHtml(S, p, act, data)).join('') + '</div>';
}

// ---------- посетитель ----------
const giveText = (g) => Object.keys(g).map((id) => ING[id].name + ' × ' + g[id]).join(', ');
// узнали зелье в деле — теперь у него есть имя
const newsHtml = (l) => (l && l.length ? '<div class="named">' + med('eye', '#a8c8ff', 'xs') + '<span>Теперь понятно, что это: <b>' + l.map((e) => EFF[e].name.toLowerCase()).join(', ') + ' зелье</b></span></div>' : '');
function shopDayHtml(S) {
  const o = shopCur(S), F = o.folk ? FOLKS[o.folk] : null, C = F || CUSTOMERS[o.who], s = sitOf(o), fin = S.fin;
  const st = F ? o.step : 0, back = !!o.due, big = s.big;
  const wait = big ? (o.pat >= BIG_TRY ? 'заберёт зелье, а расскажет завтра' : o.pat > 1 ? 'попробует ещё ' + o.pat + ' ' + plural(o.pat, 'раз', 'раза', 'раз') : 'последняя попытка') : o.pat > 1 ? 'ещё ' + o.pat + ' ' + plural(o.pat, 'попытка', 'попытки', 'попыток') : 'последняя попытка';
  const pat = '<span class="pat" aria-label="Терпение">' + '<i></i>'.repeat(Math.max(0, o.pat)) + '</span><span class="small muted">' + wait + '</span>';
  const pay = 'Заплатит ' + goldN(o.pay) + (o.give ? ' и ' + giveText(o.give) : o.mood === 'bet' && !o.fails && !o.asked ? ', с первого раза — ' + 2 * o.pay : '');
  const head = '<div class="card' + (F ? ' guest' : '') + ' visit ' + skin('counter', counterSvg) + '"><div class="cust">' + faceMed(F ? o.folk : C.name, C.c, 'lg', fin ? (fin.k === 'gone' ? 'sad' : fin.k === 'ok' ? 'joy' : '') : o.fails ? 'sad' : '')
    + '<div class="grow"><div class="chead"><div class="row"><span class="who grow">' + C.name + (F ? '<span class="small muted" style="font-weight:500">, ' + F.who + '</span>' : '') + '</span><span class="small muted nowrap">' + (S.oi + 1) + ' из ' + S.orders.length + '</span></div>'
    + (F ? '<div class="small" style="color:#ff8ac8">Встреча ' + (st + 1) + ' из ' + F.steps.length + '</div>' : '') + (back ? '<div class="small" style="color:#ffcf9a">' + saySex('Снова у вас: был{|а} вчера', custSex(o)) + '</div>' : '')
    + (fin ? '' : '<div class="payl"><span class="pay">' + pay + '</span><span class="pw">' + pat + '</span></div>') + '</div>';
  if (fin) return shopFinHtml(S, o, F, C, head);
  return '<div class="shop2"><div>' + head
    + '<div class="q">«' + esc(o.txt) + '»</div>' + (back && o.core !== o.txt ? '<div class="small asked">Просьба была такая: «' + esc(o.core) + '»</div>' : '') + (o.hint ? '<div class="q ans' + (SUI.said ? ' in' : '') + '">«' + esc(o.hint) + '»</div>' : '') + '</div></div>'
    + newsHtml(o.news)
    // к посетителю — у посетителя, к запасам — у запасов
    + (S.brew ? '' : '<div class="btns two">' + btn('shopAskGo', o.asked ? 'Спросить прямо' : 'Расспросить', { off: o.asked === 2 || o.pat <= 1 }) + btn('shopSkipGo', 'Отказать', { cls: 'ghost' }) + '</div>') + '</div>'
    // пока выбирают ингредиенты, просьба остаётся на виду: полоска выезжает из-за котла, когда посетитель уехал вверх
    + (S.brew ? '' : '<button type="button" class="askbar" data-a="shopTop" aria-label="К посетителю">' + faceMed(F ? o.folk : C.name, C.c, 'sm') + '<span>' + esc(o.core) + '</span></button>')
    + (S.brew ? '' : '<div class="card brew cbar">' + shopCauldHtml(S) + '</div>')
    + (S.brew || !S.shelf.length ? '' : '<div class="card shelfc"><div class="row" style="margin-bottom:6px"><b class="grow">Полка</b><span class="small muted">коснитесь, чтобы предложить</span></div>' + potionsHtml(S, 'shopFromShelf') + '</div>')
    + '</div><div>' + (S.brew ? '<div class="card brew">' + shopCauldHtml(S) + '</div>' : '<div class="h-sec stk-h"><span class="grow">Запасы</span>' + (S.shelf.length ? btn('shopShelf', 'Полка<small>' + S.shelf.length + '</small>', { cls: 'sm toshelf' }) : '') + btn('shopLog', 'Журнал', { cls: 'sm' }) + btn('shopMarket', 'Рынок', { cls: 'sm' }) + '</div>' + shopShelfHtml(S, true)) + '</div></div>';
}
// чем кончилось: слова посетителя, плата и что вы узнали
function shopFinHtml(S, o, F, C, head) {
  const f = S.fin, last = S.oi + 1 >= S.orders.length, q = S.ask ? F.steps[S.ask.s].ask : null;
  const got = f.k !== 'ok' ? (f.dRep ? ['репутация −' + -f.dRep] : []) : ['+' + goldN(f.pay) + (f.tip ? ', из них чаевые ' + f.tip : '')].concat(f.give ? [giveText(f.give)] : [], ['+' + knN(f.kn)], f.dRep ? ['репутация +' + f.dRep] : [], f.got || []);
  const kick = f.k === 'gone' ? 'Не помогло' : f.k === 'took' ? 'До завтра' : f.bet ? 'Спор выигран!' : f.clean ? 'С первого раза!' : 'Помогло!';
  return '<div class="fin ' + f.k + '">' + head + '<div class="fkick">' + kick + '</div>' + (f.t ? '<div class="q">«' + esc(f.t) + '»</div>' : '') + (f.side ? '<div class="q">«' + esc(f.side) + '»</div>' : '')
    + (f.bye && !f.side ? '<div class="q bye">«' + esc(f.bye) + '»</div>' : '') + (f.back ? '<div class="small asked">Просьба была такая: «' + esc(o.core) + '»</div>' : '') + '</div></div>' + newsHtml(f.seen) + gotHtml(got)
    + (f.lost ? '<p class="small muted" style="margin:8px 0 0">На полке не хватило места: пропало порций — ' + f.lost + '.</p>' : '')
    + (q ? '<div class="fask"><div class="q">' + esc(q.t) + '</div><div class="ov-btns">' + btn('shopAnsA', esc(q.a[0]), { cls: 'big' }) + btn('shopAnsB', esc(q.b[0]), { cls: 'big' }) + '</div></div>'
      : (f.ans ? '<div class="fask"><p class="say2">' + esc(f.ans.t) + '</p>' + gotHtml(f.ans.got) + '</div>' : '')
        + (f.end ? '<div class="fend">' + med('star', '#ffe27a', 'sm') + '<span><b>История закончена.</b> ' + F.perk + '</span></div>' : '')
        + btn('shopFinGo', last ? 'Закрыть лавку на вечер' : 'Следующий посетитель', { cls: 'pri big wide mt' })) + '</div></div>';
}

// ---------- вечер и закрытие ----------
function shopEveningHtml(S) {
  const t = S.today, dRep = S.rep - t.rep0, net = t.inc - t.spent - t.sci - t.rent - t.tax;
  const show = forkIs(S, 't5', 'show') && S.shelf.length && t.sold < SHOW_N;
  const row = (l, v, c) => '<span>' + l + '</span><span class="v"' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</span>';
  return '<div class="card scene">' + shopScene('eve', shopRank(S)) + '<h2 style="font-size:24px;color:var(--gold2)">Вечер · день ' + S.day + '</h2>'
    + '<p class="muted" style="margin:6px 0 14px">Довольны: ' + t.ok + (t.took ? ', расскажут завтра: ' + t.took : '') + (t.bad ? ', ушли ни с чем: ' + t.bad : '') + (t.skip ? ', отказали: ' + t.skip : '') + '.</p>'
    + '<div class="sum">' + row('Выручка', '+' + fmt(t.inc), 'var(--ok)') + row('Закупки и дорога', t.spent ? '−' + fmt(t.spent) : '0') + (t.sci ? row('Наука', '−' + fmt(t.sci)) : '') + (t.tax ? row('Подать', '−' + fmt(t.tax)) : '') + row('Аренда', '−' + fmt(t.rent))
    + '<span class="tot">Итог дня</span><span class="v tot" style="color:' + (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (net >= 0 ? '+' : '−') + fmt(Math.abs(net)) + '</span>'
    + row('Репутация', (dRep >= 0 ? '+' : '−') + Math.abs(dRep)) + row('Знания', '+' + t.kn, '#a8c8ff') + '</div>'
    + (S.gold < 0 ? '<p style="color:var(--bad);font-weight:600">Вы в долгу: ' + goldN(-S.gold) + '. Если долг станет больше ' + shopDebt(S) + ', лавку закроют.</p>' : '')
    + (show ? '<div class="h-sec" style="margin:18px 0 6px">Витрина: прохожие купят ещё ' + (SHOW_N - t.sold) + '</div><p class="small muted" style="margin:0 0 6px">Коснитесь зелья, чтобы продать.</p>'
      + '<div class="pots">' + shelfGroups(S).map((p) => potHtml(S, p, 'shopShowSell', '', '<span class="pay">+' + potionPrice(S, p.v) + '</span>')).join('') + '</div>' : '')
    + btn('shopDayGo', 'Следующий день', { cls: 'pri big wide mt' }) + '</div>';
}
function shopClosedHtml(S) {
  return '<div class="card scene" style="text-align:center">' + shopScene('eve', shopRank(S)) + '<h2 style="font-size:26px;color:var(--bad)">Лавку закрыли за долги</h2>'
    + '<p class="muted">Гильдия алхимиков забрала ключи. Лавка проработала ' + daysN(S.day) + ', заработала ' + goldN(S.earned) + ' и дошла до ступени «' + RANKS[shopRank(S)][1] + '».</p>'
    + '<p class="small muted">Лучший результат: ' + daysN(SHOP_BEST.days) + ', ' + goldN(SHOP_BEST.earned) + '.</p>'
    + btn('shopRestart', 'Открыть новую лавку', { cls: 'pri big wide' }) + '</div>';
}

// ---------- действия ----------
function shopBest() {
  SHOP_BEST.days = Math.max(SHOP_BEST.days, SHOP.day);
  SHOP_BEST.earned = Math.max(SHOP_BEST.earned, SHOP.earned);
  SHOP_BEST.fin = Math.max(SHOP_BEST.fin, worksDone(SHOP));
}
const shopSave = () => { shopBest(); saveShop(); };
ACT.shopOpenDay = () => { shopOpen(SHOP); SUI.view = 'hub'; shopSave(); sfx('clink'); window.scrollTo(0, 0); render(); };
ACT.shopPut = (el) => {
  const k = el.dataset.id;
  if (!shopPut(SHOP, k)) { if (potHas(SHOP, k)) toast('Это уже в котле'); return; }
  sfx('drop');
  const from = el.querySelector('.med').getBoundingClientRect();
  saveShop(); render();
  const slot = $$('#sCauld .slot')[SHOP.pot.length - 1], m = slot && slot.querySelector('.med');
  if (m) m.style.opacity = '0';
  flyMed(from, slot, ingMed(k), 300).then(() => { if (m) m.style.opacity = ''; });
};
ACT.shopTake = (el) => { if (SHOP.pot[+el.dataset.i]) { shopTake(SHOP, +el.dataset.i); SHOP.por = Math.min(SHOP.por, shopPorCan(SHOP)); sfx('tap'); saveShop(); render(); } };
ACT.shopPorGo = (el) => { shopPor(SHOP, +el.dataset.n); sfx('tap'); saveShop(); render(); };
ACT.shopBrewGo = () => {
  const b = shopBrew(SHOP);
  if (!b) return;
  shopSave(); sfx('bubble');
  // итог уже записан; на экране ингредиенты тонут, котёл бурлит и парит — одинаково для любого варева
  const pot = $('#sCauld');
  if (RM() || !pot) { SUI.boil = { b, t: 0 }; brewEnd(true); return; }
  pot.classList.add('boil');
  pot.insertAdjacentHTML('beforeend', '<i class="stm"></i>'.repeat(5));
  SUI.boil = { b, t: setTimeout(brewEnd, BOIL_MS) };
};
const BOIL_MS = 580; // вместе с появлением карточки — меньше секунды
// skip — касание: сразу последний кадр
function brewEnd(skip) {
  const { b, t } = SUI.boil || {};
  if (!b) return;
  clearTimeout(t); SUI.boil = null;
  SUI.fresh = !skip; render(); SUI.fresh = false;
  const c = $('.result');
  if (c) { c.scrollIntoView({ block: 'nearest' }); const m = $('.res-top .med', c); burst(m, potionColor(b.v), 14, 70); wave(m, potionColor(b.v), 80); }
  sfx(b.fresh.length ? 'new' : 'clink');
}
ACT.shopShelveGo = () => { const r = shopShelve(SHOP); if (!r) return; shopSave(); sfx('clink'); render(); if (SUI.view !== 'lab') toast('На полке: ' + SHOP.shelf.length + ' из ' + shelfCap(SHOP)); };
ACT.shopPourGo = () => { const r = shopPour(SHOP); if (!r) return; shopSave(); sfx('drop'); toast(r.back ? 'Вылито. Вернулось ингредиентов: ' + r.back : 'Вылито'); render(); };
// предложили: помогло, забрал до завтра, не помогло
function shopOffered(r) {
  if (!r) return;
  shopSave();
  window.scrollTo(0, 0);
  SUI.said = true; render(); SUI.said = false;
  sfx(r.k === 'ok' ? (r.end ? 'win' : 'coin') : r.k === 'took' ? 'clink' : 'fail');
  if (r.k === 'ok') { const m = $('.visit .med'); burst(m, C_JOY, 12, 74); }
}
const C_JOY = '#ffd78a';
ACT.shopOfferGo = () => shopOffered(shopOffer(SHOP));
ACT.shopFromShelf = (el) => { const i = +el.dataset.i; closeSheet(); shopOffered(shopOffer(SHOP, i)); };
// телефон: полка — окном, чтобы запасы были сразу под котлом
ACT.shopShelf = () => { sfx('tap'); openSheet('Полка', '<p class="small muted" style="margin:0 0 4px">Коснитесь зелья, чтобы предложить его посетителю.</p>' + potionsHtml(SHOP, 'shopFromShelf')); };
ACT.shopTop = () => { sfx('tap'); window.scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' }); };
ACT.shopFinGo = () => { if (!shopNext(SHOP)) return; shopSave(); sfx('tap'); window.scrollTo(0, 0); render(); };
const shopAnsGo = (z) => { const r = shopAnswer(SHOP, z); if (!r) return; shopSave(); sfx('coin'); render(); };
ACT.shopAnsA = () => shopAnsGo(false);
ACT.shopAnsB = () => shopAnsGo(true);
ACT.shopAskGo = () => {
  const r = shopAskMore(SHOP);
  if (!r.ok) { toast(r.why); sfx('fail'); return; }
  shopSave(); sfx('tap'); window.scrollTo(0, 0);
  SUI.said = true; render(); SUI.said = false;
};
ACT.shopSkipGo = () => { const r = shopSkip(SHOP); if (!r) return; shopSave(); sfx('tap'); toast(r.dRep ? 'Посетитель ушёл. Репутация −' + -r.dRep : 'Посетитель ушёл без обид'); window.scrollTo(0, 0); render(); };
ACT.shopShowSell = (el) => { const r = shopSellShelf(SHOP, +el.dataset.i); if (!r) return; shopSave(); sfx('coin'); toast('Продано: +' + goldN(r.p)); render(); };
ACT.shopDayGo = () => { shopNextDay(SHOP); SUI.view = 'hub'; shopSave(); sfx('clink'); window.scrollTo(0, 0); render(); };
ACT.shopRestart = () => { SHOP_BEST.runs++; shopStart(); render(); };

// ---------- истории гостей, встречи в походах, великие работы ----------
const gotHtml = (got) => (got.length ? '<div class="gots">' + got.map((g) => '<span class="pill">' + esc(g) + '</span>').join('') + '</div>' : '');
// выбор, который ждёт ответа: переживает перезагрузку
function shopPending(S) {
  if (UI.over || UI.tab !== 'shop' || S.closed) return;
  if (S.case !== null && S.meet === null && S.phase === 'morning') {
    const m = CASES[S.case], C = m.who ? CUSTOMERS.find((x) => x.name === m.who) : m;
    shopChoice(m.who ? faceMed(m.who, C.c, 'xl') : med(m.g, m.c, 'xl'), C.c, 'Случай у прилавка', m.t, m.a[0], m.b[0], (z) => shopCase(S, z));
  } else if (S.meet !== null && S.phase === 'morning') {
    const m = MEETS[S.meet], p = PLACE[m.p];
    shopChoice(landMed(p, 'xl'), p.c, 'Случай в пути: ' + p.name.toLowerCase(), m.t, m.a[0], m.b[0], (z) => shopMeet(S, z));
  } else if (S.fresh) {
    const id = S.fresh; S.fresh = null; saveShop(); shopWorkDone(id);
  }
}
function shopChoice(pic, c, title, text, a, b, fn) {
  const show = (z) => {
    const r = fn(z);
    shopSave(); closeOver();
    showOver('<div class="ov-glow" style="--c:' + c + '">' + pic + '</div><div class="ov-d q">' + esc(r.t) + '</div>' + gotHtml(r.got) + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>', render, 'coin');
  };
  ACT.shopChA = () => show(false);
  ACT.shopChB = () => show(true);
  showOver('<div class="ov-glow ov-pop" style="--c:' + c + '">' + pic + '</div><div class="ov-kick">' + esc(title) + '</div><div class="ov-d q">' + esc(text) + '</div><div class="ov-btns">' + btn('shopChA', esc(a), { cls: 'big' }) + btn('shopChB', esc(b), { cls: 'big' }) + '</div>', null, 'clink', true);
}
function shopWorkDone(id) {
  const w = WORK[id], n = worksDone(SHOP), all = n === WORKS.length;
  shopSave();
  showOver('<div class="ov-kick">Великая работа ' + n + ' из ' + WORKS.length + '</div><div class="ov-glow ov-pop" style="--c:' + w.c + '">' + med(w.g, w.c, 'xl') + '</div><div class="ov-name">' + w.title + '</div><div class="ov-d q">' + w.fin + '</div>'
    + '<div class="ov-d muted">' + (all ? 'Все шесть Великих работ закончены. Больше гильдии учить вас нечему — теперь учится она. Лавка открыта, сколько захотите.' : 'Теперь каждый посетитель платит больше.') + '</div><div class="ov-hint">Коснитесь, чтобы продолжить</div>', render, 'final');
}

// ---------- рынок и окно ингредиента ----------
ACT.shopIngInfo = (el) => {
  const k = el.dataset.id, x = ING[keyId(k)];
  const src = x.kind === 'w' ? 'Находят в походах: ' + PLACES.filter((p) => p.loot.some((l) => l[0] === x.id)).map((p) => p.name.toLowerCase()).join(', ') + '.' : 'Обычная цена — ' + goldN(x.price) + '.';
  const S = SHOP, rx = REACTS.filter((r) => S.rx[r.k] && (r.a === x.id || r.b === x.id)), l = S.log.filter((e) => e.k.split('+').includes(k));
  openSheet(x.name, '<div class="row" style="margin-bottom:14px">' + ingMed(k, 'lg') + '<div class="grow"><p class="muted" style="margin:0">' + (keyM(k) ? 'Обработка: ' + keyTags(k) + '.<br>' : '') + 'Запас: ' + invN(S, k) + '. ' + src + '</p></div></div>'
    + knowHtml(S, k)
    + '<div class="h-sec">Что вы с ним варили</div>' + (l.length ? l.slice(0, 30).map((e) => logRow(S, e, k)).join('') : '<p class="muted">Пока ничего.</p>')
    + (rx.length ? '<div class="h-sec">Особые пары</div>' + rx.map(rxRow).join('') : ''));
};
// заметки об одном ингредиенте и проба
function knowHtml(S, k) {
  const w = ingKnow(S, k), why = tasteWhy(S, k), all = S.know[keyId(k)] === 2, said = SUI.taste && SUI.taste.k === k ? SUI.taste.r : null;
  return '<div class="h-sec first">Что вы о нём знаете</div>'
    + (said ? '<div class="page-p fresh">' + said.e.map((e) => esc(TASTE[e])).join(' ') + '</div>' : '')
    + (w ? '<div class="knl">' + w.l.map(([e, n]) => '<div class="' + (n < 2 ? 'lo' : '') + '"><b>' + DOES[e] + '</b><span>' + HOW[n] + '</span></div>').join('') + (w.more ? '<div class="lo"><b>и что-то ещё</b><span>?</span></div>' : '') + '</div>'
      + '<p class="small muted" style="margin:8px 0 0">Зелье выходит, если об одном и том же двое: «сильно» и «сильно» или «сильно» и «слегка». Двух «слегка» мало.</p>' : '<p class="muted" style="margin:0">Пока только название. Попробуйте щепотку — поймёте, что он делает.</p>')
    + (all ? '' : btn('shopTasteGo', why || (w ? 'Распробовать получше' : 'Попробовать щепотку') + '<small>−1 шт. · проб сегодня: ' + tasteLeft(S) + '</small>', { cls: 'wide taste', d: { id: k }, off: !!why }));
}
ACT.shopTasteGo = (el) => {
  const k = el.dataset.id, r = shopTaste(SHOP, k);
  if (!r.ok) { toast(r.why); sfx('fail'); return; }
  shopSave(); sfx('known'); render();
  SUI.taste = { k, r }; ACT.shopIngInfo(el); SUI.taste = null;
};
// все заметки: по действиям, чтобы подобрать пару об одном и том же
function notesHtml(S) {
  const by = {}, un = [...new Set(invKeys(S).map(keyId))].filter((id) => S.know[id] !== 2);
  for (const x of INGS) { const w = ingKnow(S, x.id); if (w) for (const [e, n] of w.l) (by[e] = by[e] || []).push([x.id, n]); }
  const pill = (id, lo) => '<button type="button" class="nk' + (lo ? ' lo' : '') + '" data-a="shopIngInfo" data-id="' + id + '">' + ingMed(id, 'xs') + '<span>' + esc(ING[id].name) + (lo ? '<small>слегка</small>' : '') + '</span></button>';
  const l = EFFS.filter((x) => by[x.id]);
  return '<p class="small muted" style="margin:0 0 8px">Что вы узнали, пробуя по щепотке. Для зелья нужны двое из одной строки, и хотя бы один — не «слегка».</p>'
    + (l.length ? l.map((x) => '<div class="nkr"><b>' + DOES[x.id] + '</b><div>' + by[x.id].sort((a, b) => b[1] - a[1]).map(([id, n]) => pill(id, n < 2)).join('') + '</div></div>').join('') : '<p class="muted">Пока пусто.</p>')
    + (un.length ? '<div class="h-sec">Можно попробовать <span class="small muted" style="font-family:var(--f-body)">проб сегодня: ' + tasteLeft(S) + '</span></div><div class="nkr"><div>' + un.map((id) => pill(id)).join('') + '</div></div>' : '');
}
const MK_KINDS = [['h', 'Травы'], ['m', 'Минералы'], ['a', 'Звери'], ['s', 'Диковины'], ['r', 'Редкости']];
const MK_NEW = { h: 'Новые травы', m: 'Новые минералы', a: 'Новое у звероловов', s: 'Новые диковины', r: 'Новые редкости' };
function marketHtml() {
  const S = SHOP, K = SUI.mk;
  const chips = '<div class="chips tight">' + MK_KINDS.map(([k, t]) => '<button type="button" class="chip' + (K === k ? ' on' : INGS.some((x) => x.kind === k && ingOpen(S, x)) ? '' : ' none') + '" data-a="shopMkT" data-t="' + k + '">' + t + '</button>').join('') + '</div>';
  const all = INGS.filter((x) => x.kind === K), list = all.filter((x) => ingOpen(S, x)).sort((a, b) => a.price - b.price || a.i - b.i), next = all.filter((x) => !ingOpen(S, x)).sort((a, b) => a.rep - b.rep)[0];
  return '<div class="stick mkh"><div class="stat"><span class="pill">' + coinHtml() + '<b>' + fmt(S.gold) + '</b></span></div>' + chips + '</div>'
    + tipHtml('k1', 'На что годится товар, поймёте по смыслу, по опыту и попробовав щепотку. Цены меняются каждый день: «дороже на 20%» — по сравнению с обычной.', true)
    + '<div class="mkl">' + list.map((x) => {
      const p = ingPrice(S, x), d = Math.round(100 * (p / Math.max(1, Math.round(x.price * ingCut(S, x))) - 1));
      return '<div class="mk2">' + ingMed(x.id, 'sm') + '<span class="ingn"><span class="nm">' + esc(x.name) + '</span><span class="pr">' + coinHtml() + '<b>' + p + '</b><span class="cnt' + (S.inv[x.id] ? '' : ' no') + '">запас: ' + invN(S, x.id) + '</span></span>'
        + (d ? '<span class="small" style="color:' + (d < 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (d > 0 ? 'дороже' : 'дешевле') + ' на ' + Math.abs(d) + '%</span>' : '') + knowTag(S, x.id) + '</span>'
        + btn('shopBuyGo', 'Купить', { d: { id: x.id }, off: S.gold < p }) + btn('shopBuyGo', '3 шт. · ' + 3 * p, { d: { id: x.id, n: 3 }, off: S.gold < 3 * p }) + '</div>';
    }).join('') + '</div>'
    + (K === 'r' && !has(S, 't6') ? '<p class="small muted">Редкости продаёт контрабандист. Как с ним познакомиться, подскажет «Наука».</p>'
      : next ? '<p class="small muted">' + MK_NEW[K] + ' — с репутацией ' + next.rep + '.</p>' : '');
}
ACT.shopMarket = () => { openSheet('Рынок', marketHtml(), 'tall'); };
ACT.shopMkT = (el) => { SUI.mk = el.dataset.t; sfx('tap'); ACT.shopMarket(); };
ACT.shopBuyGo = (el) => {
  const r = shopBuy(SHOP, el.dataset.id, +(el.dataset.n || 1));
  if (!r.ok) { toast(r.why); sfx('fail'); return; }
  sfx('coin'); saveShop();
  const sh = $('#sheet'), top = sh.scrollTop;
  ACT.shopMarket(); sh.scrollTop = top;
  render();
};

// ---------- журнал: только то, что игрок сварил сам ----------
const rxKnown = (S) => Object.keys(S.rx).length;
const rxRow = (r) => '<div class="bk-row">' + ingMed(r.a, 'sm') + ingMed(r.b, 'sm') + '<div class="grow"><div class="nm">' + r.name + '</div><div class="rc">' + ING[r.a].name + ' + ' + ING[r.b].name + (SHOP.rx[r.k] === 2 ? ' · по слухам' : '') + '</div></div></div>';
const keyFull = (k) => keyName(k) + (keyM(k) ? ' (' + keyTags(k) + ')' : '');
// строка варки: название, из чего и что было видно
function logRow(S, e, skip) {
  const v = Object.fromEntries(e.a.map((x, i) => [x, 9 - i]));
  return '<div class="logr">' + potionMed(v, 'sm') + '<div class="grow"><b>' + actName(S, e.a) + '</b><div class="small from">' + e.k.split('+').filter((k) => k !== skip).map((k) => (skip ? '+ ' : '') + keyFull(k)).join(skip ? ' ' : ' + ') + '</div><div class="small muted">' + esc(e.s.join(' ')) + '</div></div></div>';
}
function logHtml() {
  const S = SHOP, T = SUI.logT, kn = EFFS.filter((x) => S.eff[x.id]);
  const tab = (id, label) => '<button type="button" class="chip' + (T === id ? ' on' : '') + '" data-a="shopLogT" data-t="' + id + '">' + label + '</button>';
  let h = '<div class="chips tight logc">' + tab('know', 'Заметки') + tab('brew', 'Варки<small>' + S.log.length + '</small>') + tab('eff', 'Действия<small>' + kn.length + '</small>') + tab('told', 'Люди<small>' + S.told.length + '</small>') + tab('rx', 'Пары<small>' + rxKnown(S) + '</small>') + '</div>';
  if (T === 'know') return h + notesHtml(S);
  if (T === 'told') {
    return h + (S.told.length ? S.told.map((x) => { const C = FOLKS[x.w] || CUSTOMERS.find((c) => c.name === x.w), nm = C ? C.name : x.w;
      return '<div class="logr">' + (C ? faceMed(x.w, C.c, 'sm') : med('paper', '#ffd78a', 'sm')) + '<div class="grow"><b>' + esc(nm) + '</b><div class="small told">«' + esc(x.t) + '»</div><div class="small helped">' + actName(S, x.e) + '</div><div class="small muted">«' + esc(x.r) + '»</div></div></div>'; }).join('')
      : '<p class="muted">Здесь останутся люди, которым вы помогли: что говорили, какое зелье подошло и чем всё кончилось.</p>');
  }
  if (T === 'rx') {
    const l = REACTS.filter((r) => S.rx[r.k]);
    return h + '<p class="small muted" style="margin:0 0 6px">Особые пары — ' + rxKnown(S) + ' из ' + REACTS.length + '. Эти двое в одном котле дают больше, чем порознь. Найти пару можно, только сварив (или из слухов).</p>' + (l.length ? l.map(rxRow).join('') : '<p class="muted">Пока ни одной.</p>');
  }
  if (T === 'eff') {
    return h + '<p class="small muted" style="margin:0 0 8px">Что умеют ваши зелья: ' + kn.length + ' из ' + EFFS.length + '. Имя появляется, когда зелье показало себя в деле. Коснитесь — чем вы такое варили.</p>' + (kn.length ? '<div class="effs">' + kn.map((x) => { const n = S.log.filter((e) => e.a.includes(x.id)).length;
      return '<button type="button" class="pot" data-a="shopLogF" data-f="' + x.id + '">' + potionMed({ [x.id]: 9 }, 'sm') + '<span class="grow"><b>' + actName(S, [x.id]) + '</b><span class="small muted">' + (S.eff[x.id] === 2 ? 'варок ' + n : 'в деле не видели') + '</span></span></button>'; }).join('') + '</div>' : '<p class="muted">Пока ничего: сварите первое зелье.</p>');
  }
  const F = SUI.logF, l = F ? S.log.filter((e) => e.a.includes(F)) : S.log;
  if (F) h += '<div class="chips tight">' + '<button type="button" class="chip on" data-a="shopLogF">' + actName(S, [F]) + ' ✕</button></div>';
  if (!l.length) return h + '<p class="muted">Здесь появится всё, что вы сварите.</p>';
  return h + l.map((e) => logRow(S, e)).join('');
}
ACT.shopLog = () => { openSheet('Журнал', logHtml(), 'tall'); };
ACT.shopNotes = () => { SUI.logT = 'know'; sfx('tap'); ACT.shopLog(); };
ACT.shopLogT = (el) => { SUI.logT = el.dataset.t; SUI.logF = null; sfx('tap'); ACT.shopLog(); };
ACT.shopLogF = (el) => { SUI.logF = el.dataset.f || null; SUI.logT = 'brew'; sfx('tap'); ACT.shopLog(); };
