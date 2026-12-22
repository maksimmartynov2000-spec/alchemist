// ===================== «Лавка»: утро, посетители, вечер =====================
// Экраны: hub — утро с плитками; остальные страницы лавки (котёл, наука, мастерская, огород, походы, заказы, гости, великие работы) — в 65-shop-places.js.
let SHOP = null;
let SHOP_BEST = { days: 0, earned: 0, runs: 0, fin: 0 };
const SUI = { view: 'hub', m: null, f: null, logF: null, logT: 'brew', fresh: false };
function saveShop() { store.set('shop', SHOP); store.set('shopBest2', SHOP_BEST); }
function shopStart() { SHOP = shopNew(); shopMorning(SHOP); SUI.view = 'hub'; saveShop(); }

// ---------- мелочи для всех экранов лавки ----------
const ingMed = (k, cls) => { const x = ING[keyId(k)]; return med(x.g, x.c, cls); };
const coinHtml = () => med('coin', '#ffcc33', 'xs');
const knHtml = () => med('book', '#a8c8ff', 'xs');
const knN = (n) => n + ' ' + plural(n, 'знание', 'знания', 'знаний');
const daysN = (n) => n + ' ' + plural(n, 'день', 'дня', 'дней');
const btn = (a, label, o) => { o = o || {}; return '<button type="button" class="btn ' + (o.cls || 'sm') + '" data-a="' + a + '"' + (o.d ? Object.keys(o.d).map((k) => ' data-' + k + '="' + esc(o.d[k]) + '"').join('') : '') + (o.off ? ' disabled' : '') + '>' + label + '</button>'; };
// свойства ингредиента — три маленькие полоски: по 5 делений в каждую сторону, одно деление — 1
function ingBars(v) {
  return '<span class="ib">' + [0, 1, 2].map((a) => {
    const x = v[a], n = Math.abs(x);
    let cells = '';
    for (let i = -ING_CAP; i < ING_CAP; i++) {
      const on = x < 0 ? i < 0 && i >= -n : i >= 0 && i < n;
      cells += '<i' + (on ? ' style="background:' + axColor(a, Math.sign(x)) + '"' : '') + '></i>';
    }
    return '<span class="ibl' + (x < 0 ? ' on' : '') + '" style="color:' + AXES[a].nc + '">' + AXES[a].n + '</span><span class="ibt">' + cells + '</span>'
      + '<span class="ibr' + (x > 0 ? ' on' : '') + '" style="color:' + AXES[a].pc + '">' + AXES[a].p + '</span>';
  }).join('') + '</span>';
}
// «Жизнь 4 · Свет 1»
function vecText(v) {
  const p = [0, 1, 2].filter((a) => v[a]).sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]));
  return p.length ? p.map((a) => '<b style="color:' + axColor(a, Math.sign(v[a])) + '">' + axName(a, Math.sign(v[a])) + ' ' + Math.abs(v[a]) + '</b>').join(' · ') : 'никаких свойств';
}
function statBar(S) {
  return '<div class="stat"><span class="pill">День <b>' + S.day + '</b></span>'
    + '<span class="pill">' + coinHtml() + '<b>' + fmt(S.gold) + '</b></span>'
    + '<span class="pill">' + knHtml() + '<b>' + fmt(S.kn) + '</b></span>'
    + '<span class="pill">Репутация <b>' + S.rep + '</b></span></div>';
}
// шкала одного свойства зелья; M — край шкалы. Отметок «сколько нужно» нет: это игрок понимает из рассказа
function gaugeHtml(a, val, M) {
  const pct = (x) => 50 + (clamp(x, -M, M) / M) * 50;
  const left = Math.min(pct(0), pct(val)), w = Math.abs(pct(val) - pct(0));
  return '<div class="gauge"><span class="l" style="color:' + AXES[a].nc + '">' + AXES[a].n + (val < 0 ? ' <span class="gval">' + -val + '</span>' : '') + '</span><div class="gtrack"><i class="gfill" style="left:' + left + '%;width:' + w + '%;background:' + (val ? axColor(a, Math.sign(val)) : 'transparent') + ';transform-origin:' + (val < 0 ? 'right' : 'left') + '"></i></div>'
    + '<span style="color:' + AXES[a].pc + '">' + AXES[a].p + (val > 0 ? ' <span class="gval">' + val + '</span>' : '') + '</span></div>';
}
function gaugesHtml(v, rev) {
  const top = Math.max(...v.map(Math.abs));
  const M = [8, 12, 16, 20, 26].find((x) => x >= top) || 32;
  return '<div class="gauges' + (rev ? ' rev' : '') + '">' + [0, 1, 2].map((a) => gaugeHtml(a, v[a], M)).join('') + '</div>';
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
function shopBack() { SUI.view = 'hub'; window.scrollTo(0, 0); render(); }
function shopGo(view) { SUI.view = view; window.scrollTo(0, 0); sfx('tap'); render(); }
ACT.shopView = (el) => shopGo(el.dataset.v);

// одноразовые подсказки лавки — по одной, в тот момент, когда игрок впервые дошёл до места
function shopTips(S) {
  if (S.closed) return '';
  if (S.phase === 'morning') {
    return tipHtml('s5', 'Утро — ваше время: закупиться, сварить впрок, изучить новое. Готовы — «Открыть лавку», придут посетители.')
      || (TECHS.some((t) => !techWhy(S, t)) ? tipHtml('s6', 'Знаний хватает на первое исследование: загляните в «Науку». Она открывает котлы побольше, огород, походы и многое другое.') : '');
  }
  if (S.phase === 'day') {
    if (S.brew) return tipHtml('s11', 'Вот что вышло. Похоже на то, что просили, — предложите. Не угадали — посетитель скажет, что не так, но ждать будет меньше. Не нужно ему — поставьте на полку, пригодится другому.');
    return tipHtml('s10', 'Поймите из рассказа, что поможет: согреть — Жар, остудить — Холод, вылечить — Жизнь, отравить — Смерть, осветить — Свет, спрятать или усыпить — Тьма. Чем серьёзнее беда, тем сильнее нужно зелье.') || tipHtml('s7', 'Складывайте свойства в уме: Жизнь 2 и Жизнь 1 — это 3, а Жар и Холод гасят друг друга. Что вышло, видно только после варки. Некоторые пары ещё и реагируют — это надо открывать самим.');
  }
  return tipHtml('s9', 'Вечером — аренда. Она растёт со временем и вместе с лавкой. Долг больше ' + shopDebt(S) + ' золотых — лавку закроют.');
}

// ---------- утро ----------
function shopTiles(S) {
  const can = TECHS.filter((t) => !techWhy(S, t)).length;
  const ripe = S.beds.filter((b) => b && !b.left).length, bare = S.beds.filter((b) => !b).length;
  const met = FOLK.filter((f) => S.folk[f.id] && S.folk[f.id].s).length;
  const T = [
    ['shopMarket', '', 'Рынок', 'coin', '#ffcc33', '', shopAvail(S).length + ' товаров'],
    ['shopView', 'lab', 'Котёл', 'cauldron', '#ff8a3a', '', S.shelf.length ? 'на полке ' + S.shelf.length : 'сварить впрок'],
    ['shopView', 'sci', 'Наука', 'book', '#a8c8ff', can || '', techN(S) + ' из ' + TECHS.length],
    ['shopLog', '', 'Журнал', 'scroll', '#d8c4a4', '', 'реакции ' + rxKnown(S) + ' / ' + REACTS.length],
    ['shopView', 'stock', 'Кладовая', 'bag', '#c8e08a', '', 'запасов ' + sum(Object.values(S.inv))],
    ['shopView', 'folk', 'Гости', 'person', '#ff8ac8', '', met ? 'знакомых ' + met : 'пока никого'],
  ];
  if (has(S, 'm1')) T.push(['shopView', 'work', 'Мастерская', 'bowl', '#d8c4a4', '', 'занято ' + S.jobs.length + ' из ' + jobMax(S)]);
  if (has(S, 'g1')) T.push(['shopView', 'garden', 'Огород', 'sprout', '#7ad35a', ripe || '', ripe ? 'пора собирать' : bare ? 'пусто: ' + bare : 'всё растёт']);
  if (has(S, 'p1')) T.push(['shopView', 'trips', 'Походы', 'forest', '#5ab4e6', '', S.trips.length ? 'в пути: ' + S.trips.length : 'все дома']);
  if (has(S, 't3') || has(S, 'l5')) T.push(['shopView', 'deals', 'Заказы', 'paper', '#ffd78a', '', S.deals.length ? 'взято ' + S.deals.length : 'новых ' + S.offers.length]);
  if (Object.keys(S.work).length) T.push(['shopView', 'works', 'Великие работы', 'star', '#ffe27a', '', worksDone(S) + ' из ' + WORKS.length]);
  return '<div class="tiles">' + T.map(([a, v, name, g, c, badge, sub]) => '<button type="button" class="tile" style="--c:' + c + '" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '>' + med(g, c, 'md') + '<b>' + name + '</b><small>' + sub + '</small>' + (badge ? '<i class="bdg">' + badge + '</i>' : '') + '</button>').join('') + '</div>';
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
      + soon.map((o) => line('hourglass', '#ff7d6c', o.from + ' ждёт заказ ' + (o.due === S.day ? 'сегодня' : 'завтра') + ': сдано ' + o.got + ' из ' + o.n + '.')).join('')
      + (folkDone(S, 'foma') ? line('star', '#fff0a0', 'Фома о завтрашнем дне: ' + (tm ? EVT[tm].name.toLowerCase() : 'обычный день') + '.') : '') + '</div>' : '')
    + '</div>' + shopTiles(S)
    + btn('shopOpenDay', 'Открыть лавку', { cls: 'pri big wide openbar' })
    + (nx ? '<p class="small muted" style="margin:12px 4px 0">С репутацией ' + nx.rep + ' на рынке появится: ' + esc(nx.name) + '.</p>' : '');
}
// запасы ингредиентов: в котёл (active) или просто посмотреть. Когда запасов много — фильтр по свойству, сильные сверху
function axChips(act, on) {
  return '<div class="chips tight">' + Object.keys(AX_CODE).map((c) => '<button type="button" class="chip' + (on === c ? ' on' : '') + '" data-a="' + act + '" data-f="' + c + '" style="color:' + axColor(...AX_CODE[c]) + '">' + axName(...AX_CODE[c]) + '</button>').join('') + '</div>';
}
function shopShelfHtml(S, active) {
  let ids = invKeys(S);
  if (!ids.length) return '<p class="muted">Запасов нет — загляните на рынок.</p>';
  const full = S.pot.length >= shopSlots(S), many = ids.length > 9;
  if (many && SUI.f) { const [a, d] = AX_CODE[SUI.f]; ids = ids.filter((k) => ingVec(k)[a] * d > 0).sort((x, y) => (ingVec(y)[a] - ingVec(x)[a]) * d); }
  return (many ? axChips('shopStockF', SUI.f) : '') + (ids.length ? '' : '<p class="muted">Такого в запасах нет.</p>') + '<div class="shelf">' + ids.map((k) => {
    const left = active ? S.inv[k] - S.pot.filter((s) => s === k).length * S.por : S.inv[k];
    return '<button type="button" class="ing" ' + (active ? 'data-a="shopPut" data-id="' + k + '"' + (potLeft(S, k) <= 0 || full ? ' disabled' : '') : 'data-a="shopIngInfo" data-id="' + k + '"') + '>'
      + ingMed(k, 'sm') + '<span class="ingn"><span class="nm">' + esc(keyName(k)) + '</span>' + (keyM(k) ? '<span class="tg">' + keyTags(k) + '</span>' : '') + '<span class="cnt">запас: ' + left + '</span></span>' + ingBars(ingVec(k)) + '</button>';
  }).join('') + '</div>';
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
  const v = e ? brewCalc(S, S.pot).v : null;
  const por = shopPorMax(S) > 1 ? '<div class="stepper"><span class="muted small">Порций</span>' + btn('shopPorGo', '−', { cls: 'sm sq', d: { n: S.por - 1 }, off: S.por <= 1 }) + '<b>' + S.por + '</b>' + btn('shopPorGo', '+', { cls: 'sm sq', d: { n: S.por + 1 }, off: !S.pot.length || S.por >= shopPorCan(S) }) + '</div>' : '';
  return '<div class="cauld' + (slots > 4 ? ' many' : '') + ' ' + skin('pot', () => potWide(340, 116)) + '" id="sCauld">' + c + '</div>'
    + '<div class="potion">' + (v ? '<span class="small muted">По журналу: </span>' + potionName(v) + '<div class="small">' + vecText(v) + '</div>'
      : '<span class="small muted">' + (S.pot.length >= 2 ? 'Такого вы ещё не варили' : slots === 2 ? 'Положите в котёл 2 ингредиента' : 'Положите в котёл от 2 до ' + slots + ' ингредиентов') + '</span>') + '</div><div class="brewrow">' + por
    + btn('shopBrewGo', 'Сварить', { cls: 'pri big', off: S.pot.length < 2 }) + '</div>';
}
// что получилось
function shopResultHtml(S) {
  const b = S.brew, o = shopCur(S), rev = SUI.fresh, free = shelfFree(S);
  const rx = b.rx.map((k) => '<div class="rx' + (b.fresh.includes(k) ? ' new' : '') + '">' + med('spark', '#ffd84a', 'xs') + '<span><b>' + REACT[k].name + '</b> — ' + ING[REACT[k].a].name + ' и ' + ING[REACT[k].b].name + ': ' + rxText(REACT[k]) + (b.fresh.includes(k) ? '. Новая реакция!' : '') + '</span></div>').join('');
  const n = b.n > 1 ? ' × ' + b.n : '', main = o && (!b.shown || o.near);
  return '<div class="result' + (rev ? ' rev' : '') + '"><div class="res-top"><span class="' + (rev ? 'ov-pop' : '') + '">' + potionMed(b.v, 'lg') + '</span><div class="grow"><div class="potion" style="text-align:left">' + potionName(b.v) + n + '</div>'
    + '<div class="small">' + vecText(b.v) + '</div></div></div>' + gaugesHtml(b.v, rev)
    + '<div class="later">' + rx + (b.kn ? '<div class="small" style="color:#a8c8ff;font-weight:600">+' + knN(b.kn) + (b.kind ? ' · новый вид зелья' : '') + '</div>' : '') + '</div>'
    + '<div class="btns">' + (main ? btn(o.near ? 'shopLowGo' : 'shopOfferGo', o.near ? 'Отдать за ' + o.near.pay : 'Предложить', { cls: 'pri big first' }) : '')
    + btn('shopShelveGo', free ? 'На полку' + (free < b.n ? ' (' + free + ' из ' + b.n + ')' : '') : 'Полка полна', { cls: main ? 'big' : 'pri big', off: !free })
    + btn('shopPourGo', 'Вылить', { cls: 'big' }) + '</div></div>';
}
// полка с готовыми зельями: одинаковые — вместе
function shelfGroups(S) {
  const g = {};
  S.shelf.forEach((p, i) => { const k = p.v.join(); (g[k] = g[k] || { v: p.v, i, n: 0 }).n++; });
  return Object.values(g);
}
function potionsHtml(S, act, data) {
  const g = shelfGroups(S);
  if (!g.length) return '<p class="muted small" style="margin:4px 0 0">Полка пуста. Мест: ' + shelfCap(S) + '.</p>';
  return '<div class="pots">' + g.map((p) => '<button type="button" class="pot" data-a="' + act + '" data-i="' + p.i + '"' + (data || '') + '>' + potionMed(p.v, 'sm') + '<span class="grow"><b>' + potionName(p.v) + (p.n > 1 ? ' × ' + p.n : '') + '</b><span class="small">' + vecText(p.v) + '</span></span></button>').join('') + '</div>';
}

// ---------- посетитель ----------
const giveText = (g) => Object.keys(g).map((id) => ING[id].name + ' × ' + g[id]).join(', ');
function shopDayHtml(S) {
  const o = shopCur(S), F = o.folk ? FOLKS[o.folk] : null, C = F || CUSTOMERS[o.who];
  const st = F ? (S.folk[o.folk] || { s: 0 }).s : 0, wait = o.near && !S.brew, last = o.pat <= 0;
  const pat = '<span class="pat" aria-label="Терпение">' + '<i></i>'.repeat(Math.max(0, o.pat)) + '</span><span class="small muted">' + (o.pat > 1 ? 'подождёт ещё ' + o.pat + ' ' + plural(o.pat, 'варку', 'варки', 'варок') : o.pat === 1 ? 'последняя попытка' : 'терпение кончилось') + '</span>';
  const pay = 'Заплатит ' + goldN(o.pay) + (o.give ? ' и ' + giveText(o.give) : o.mood === 'bet' && !o.fails && !o.asked && (o.tried || 0) <= (S.brew ? 1 : 0) ? ', с первого раза — ' + 2 * o.pay : '');
  return '<div class="shop2"><div><div class="card' + (F ? ' guest' : '') + ' visit ' + skin('counter', counterSvg) + '"><div class="cust">' + faceMed(F ? o.folk : C.name, C.c, 'lg', o.fails ? 'sad' : '')
    + '<div class="grow"><div class="row"><span class="who grow">' + C.name + (F ? '<span class="small muted" style="font-weight:500">, ' + F.who + '</span>' : '') + '</span><span class="small muted nowrap">' + (S.oi + 1) + ' из ' + S.orders.length + '</span></div>'
    + (F ? '<div class="small" style="color:#ff8ac8">Встреча ' + (st + 1) + ' из ' + F.steps.length + '</div>' : '')
    + '<div class="q">«' + esc(o.txt) + '»</div>' + (o.hint ? '<div class="q ans' + (SUI.said ? ' in' : '') + '">«' + esc(o.hint) + '»</div>' : '') + '</div></div>'
    + '<div class="row wrap" style="margin-top:12px"><span class="pay">' + pay + '</span><span class="row grow" style="justify-content:flex-end;gap:8px">' + pat + '</span></div>'
    + (wait ? '<div class="btns" style="margin-top:12px">' + btn('shopLowGo', 'Отдать за ' + o.near.pay, { cls: 'pri' }) + btn('shopKeepGo', 'Не отдавать') + '</div>' : '') + '</div>'
    + (wait && last ? '' : '<div class="card brew' + (S.brew ? '' : ' cbar') + '">' + shopCauldHtml(S) + '</div>'
      + (S.brew ? '' : '<div class="btns four" style="margin-top:12px">' + btn('shopMarket', 'Рынок') + btn('shopLog', 'Журнал') + btn('shopAskGo', 'Расспросить', { off: !!o.asked || o.pat <= 1 }) + btn('shopSkipGo', 'Отказать', { cls: 'ghost' }) + '</div>')
      + (S.brew || wait || !S.shelf.length ? '' : '<div class="card"><div class="row" style="margin-bottom:6px"><b class="grow">Полка</b><span class="small muted">коснитесь, чтобы предложить</span></div>' + potionsHtml(S, 'shopFromShelf') + '</div>'))
    + '</div><div>' + (S.brew || (wait && last) ? '' : '<div class="h-sec" style="margin-top:14px">Запасы</div>' + shopShelfHtml(S, true)) + '</div></div>';
}

// ---------- вечер и закрытие ----------
function shopEveningHtml(S) {
  const t = S.today, dRep = S.rep - t.rep0, net = t.inc - t.spent - t.sci - t.rent - t.tax;
  const show = forkIs(S, 't5', 'show') && S.shelf.length && t.sold < SHOW_N;
  const row = (l, v, c) => '<span>' + l + '</span><span class="v"' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</span>';
  return '<div class="card scene">' + shopScene('eve', shopRank(S)) + '<h2 style="font-size:24px;color:var(--gold2)">Вечер · день ' + S.day + '</h2>'
    + '<p class="muted" style="margin:6px 0 14px">Довольны: ' + t.ok + (t.bad ? ', ушли ни с чем: ' + t.bad : '') + (t.skip ? ', отказали: ' + t.skip : '') + '.</p>'
    + '<div class="sum">' + row('Выручка', '+' + fmt(t.inc), 'var(--ok)') + row('Закупки и дорога', t.spent ? '−' + fmt(t.spent) : '0') + (t.sci ? row('Наука', '−' + fmt(t.sci)) : '') + (t.tax ? row('Подать', '−' + fmt(t.tax)) : '') + row('Аренда', '−' + fmt(t.rent))
    + '<span class="tot">Итог дня</span><span class="v tot" style="color:' + (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (net >= 0 ? '+' : '−') + fmt(Math.abs(net)) + '</span>'
    + row('Репутация', (dRep >= 0 ? '+' : '−') + Math.abs(dRep)) + row('Знания', '+' + t.kn, '#a8c8ff') + '</div>'
    + (S.gold < 0 ? '<p style="color:var(--bad);font-weight:600">Вы в долгу: ' + goldN(-S.gold) + '. Если долг станет больше ' + shopDebt(S) + ', лавку закроют.</p>' : '')
    + (show ? '<div class="h-sec" style="margin:18px 0 6px">Витрина: прохожие купят ещё ' + (SHOW_N - t.sold) + '</div><p class="small muted" style="margin:0 0 6px">Коснитесь зелья, чтобы продать.</p>'
      + '<div class="pots">' + shelfGroups(S).map((p) => '<button type="button" class="pot" data-a="shopShowSell" data-i="' + p.i + '">' + potionMed(p.v, 'sm') + '<span class="grow"><b>' + potionName(p.v) + (p.n > 1 ? ' × ' + p.n : '') + '</b><span class="small">' + vecText(p.v) + '</span></span><span class="pay">+' + potionPrice(S, p.v) + '</span></button>').join('') + '</div>' : '')
    + btn('shopNext', 'Следующий день', { cls: 'pri big wide mt' }) + '</div>';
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
ACT.shopStockF = (el) => { SUI.f = SUI.f === el.dataset.f ? null : el.dataset.f; sfx('tap'); render(); };
ACT.shopOpenDay = () => { shopOpen(SHOP); SUI.view = 'hub'; shopSave(); sfx('clink'); window.scrollTo(0, 0); render(); };
ACT.shopPut = (el) => {
  const k = el.dataset.id;
  if (!shopPut(SHOP, k)) return;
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
  SUI.fresh = true; render(); SUI.fresh = false;
  const c = $('.result');
  if (c) { c.scrollIntoView({ block: 'nearest' }); const m = $('.res-top .med', c); burst(m, potionColor(b.v), 14, 70); wave(m, potionColor(b.v), 80); }
  setTimeout(() => { if (SHOP.brew === b) sfx(b.fresh.length ? 'new' : 'clink'); }, 900);
};
// посетитель ушёл, не дождавшись
const SHOP_LEAVE = ['Сколько можно ждать!', 'Пойду к конкуренту.', 'Ладно, само пройдёт.', 'Зайду, когда научитесь.', 'Мне бы зелье, а не лекцию.', 'Всё, время вышло.'];
function shopGone(r) {
  if (!r) return false;
  sfx('fail');
  toast((r.o.folk ? FOLKS[r.o.folk].name + ' ещё зайдёт.' : CUSTOMERS[r.o.who].name + ': «' + SHOP_LEAVE[(SHOP.day + SHOP.oi) % SHOP_LEAVE.length] + '»') + ' Репутация ' + (r.dRep < 0 ? '−' + -r.dRep : '0'), 3000);
  window.scrollTo(0, 0);
  return true;
}
ACT.shopShelveGo = () => { const r = shopShelve(SHOP); if (!r) return; shopSave(); if (!shopGone(r.left)) { sfx('clink'); toast('На полке: ' + SHOP.shelf.length + ' из ' + shelfCap(SHOP)); } render(); };
ACT.shopPourGo = () => { const r = shopPour(SHOP); if (!r) return; shopSave(); if (!shopGone(r.left)) { sfx('drop'); toast(r.back ? 'Вылито. Вернулось ингредиентов: ' + r.back : 'Вылито'); } render(); };
// посетитель доволен: лицо, слова и плата — плашкой внизу
function shopGiven(r) {
  shopSave();
  window.scrollTo(0, 0);
  if (r.folk) { shopStory(r); return; }
  sfx('coin');
  const C = CUSTOMERS[r.who];
  render();
  toast('', r.bye ? 3600 : 2600);
  const el = $('#toast');
  el.innerHTML = '<span class="bye">' + faceMed(C.name, C.c, 'sm') + '<span class="grow">' + (r.bye ? '<span class="say">«' + esc(r.bye) + '»</span>' : '') + '<span>+' + goldN(r.pay) + (r.tip ? ', из них чаевые ' + r.tip : '') + (r.give ? ', ' + giveText(r.give) : '') + (r.kn ? ', +' + knN(r.kn) : '') + (r.bet ? '. Спор выигран!' : r.first ? ' — с первого раза!' : '') + '</span></span></span>';
  typo(el);
}
// предложили: взял, торгуется или говорит, что не так
function shopOffered(r) {
  if (!r) return;
  if (r.ok) { shopGiven(r); return; }
  shopSave();
  if (shopGone(r.left)) { render(); return; }
  sfx('fail');
  window.scrollTo(0, 0);
  SUI.said = true; render(); SUI.said = false;
}
ACT.shopOfferGo = () => shopOffered(shopOffer(SHOP));
ACT.shopFromShelf = (el) => shopOffered(shopOffer(SHOP, +el.dataset.i));
ACT.shopLowGo = () => { const r = shopLow(SHOP); if (r && r.ok) shopGiven(r); };
ACT.shopKeepGo = () => { const r = shopKeep(SHOP); if (!r) return; shopSave(); if (!shopGone(r.left)) sfx('tap'); render(); };
ACT.shopAskGo = () => {
  const r = shopAskMore(SHOP);
  if (!r.ok) { toast(r.why); sfx('fail'); return; }
  shopSave(); sfx('tap'); window.scrollTo(0, 0);
  SUI.said = true; render(); SUI.said = false;
};
ACT.shopSkipGo = () => { const r = shopSkip(SHOP); if (!r) return; shopSave(); sfx('tap'); toast(r.dRep ? 'Посетитель ушёл. Репутация −' + -r.dRep : 'Посетитель ушёл без обид'); window.scrollTo(0, 0); render(); };
ACT.shopShowSell = (el) => { const r = shopSellShelf(SHOP, +el.dataset.i); if (!r) return; shopSave(); sfx('coin'); toast('Продано: +' + goldN(r.p)); render(); };
ACT.shopNext = () => { shopNextDay(SHOP); SUI.view = 'hub'; shopSave(); sfx('clink'); window.scrollTo(0, 0); render(); };
ACT.shopRestart = () => { SHOP_BEST.runs++; shopStart(); render(); };

// ---------- истории гостей, встречи в походах, великие работы ----------
const gotHtml = (got) => (got.length ? '<div class="gots">' + got.map((g) => '<span class="pill">' + esc(g) + '</span>').join('') + '</div>' : '');
function shopStory(r) {
  const F = FOLKS[r.folk];
  render();
  showOver('<div class="ov-glow ov-pop" style="--c:' + F.c + '">' + faceMed(r.folk, F.c, 'xl') + '</div><div class="ov-name" style="font-size:28px">' + F.name + '</div><div class="ov-d q">«' + esc(r.ans) + '»</div>'
    + gotHtml(['+' + goldN(r.pay)].concat(r.got)) + (r.fin ? '<div class="ov-kick" style="margin-top:10px">История закончена</div><div class="ov-d">' + F.perk + '</div>' : '')
    + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>', render, r.fin ? 'win' : 'coin');
}
// выбор, который ждёт ответа: переживает перезагрузку
function shopPending(S) {
  if (UI.over || UI.tab !== 'shop' || S.closed) return;
  if (S.ask) {
    const F = FOLKS[S.ask.f], q = F.steps[S.ask.s].ask;
    shopChoice(faceMed(S.ask.f, F.c, 'xl'), F.c, F.name, q.t, q.a[0], q.b[0], (z) => shopAnswer(S, z));
  } else if (S.case !== null && S.meet === null && S.phase === 'morning') {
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
  const rx = REACTS.filter((r) => SHOP.rx[r.k] && (r.a === x.id || r.b === x.id));
  openSheet(x.name, '<div class="row" style="margin-bottom:14px">' + ingMed(k, 'lg') + '<div class="grow"><p class="muted" style="margin:0">' + (keyM(k) ? 'Обработка: ' + keyTags(k) + '.<br>' : '') + 'Запас: ' + invN(SHOP, k) + '. ' + src + '</p></div></div>'
    + '<div class="bigbars">' + ingBars(ingVec(k)) + '</div>'
    + (rx.length ? '<div class="h-sec">Известные реакции</div>' + rx.map(rxRow).join('') : ''));
};
const MK_KINDS = [['h', 'Травы'], ['m', 'Минералы'], ['a', 'От животных'], ['r', 'Редкости']];
function marketHtml() {
  const S = SHOP;
  const rows = MK_KINDS.map(([kind, title]) => {
    const list = INGS.filter((x) => x.kind === kind && (kind !== 'r' || has(S, 't6') || ingOpen(S, x)));
    if (!list.length) return '';
    return '<div class="h-sec" style="margin:14px 0 0">' + title + '</div>' + list.map((x) => {
      if (!ingOpen(S, x)) return '<div class="mk2 lock">' + ingMed(x.id, 'sm') + '<span class="ingn"><span class="nm">' + esc(x.name) + '</span><span class="small muted">с репутацией ' + x.rep + '</span></span>' + ingBars(x.v) + '</div>';
      const p = ingPrice(S, x), d = Math.round(100 * (p / x.price - 1));
      return '<div class="mk2">' + ingMed(x.id, 'sm') + '<span class="ingn"><span class="nm">' + esc(x.name) + '</span><span class="cnt' + (S.inv[x.id] ? '' : ' no') + '">запас: ' + invN(S, x.id) + '</span></span>' + ingBars(x.v)
        + '<div class="mkb"><span class="pr">' + coinHtml() + '<b>' + p + '</b>' + (d ? '<span class="small" style="color:' + (d < 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (d > 0 ? 'дороже' : 'дешевле') + ' на ' + Math.abs(d) + '%</span>' : '') + '</span>'
        + btn('shopBuyGo', 'Купить', { d: { id: x.id }, off: S.gold < p }) + btn('shopBuyGo', '3 шт. · ' + 3 * p, { d: { id: x.id, n: 3 }, off: S.gold < 3 * p }) + '</div></div>';
    }).join('');
  }).join('');
  return tipHtml('k1', 'Полоски — свойства ингредиента, одно деление — 1. Цены меняются каждый день: «дороже на 20%» — чем обычно.', true)
    + '<div class="stat stick"><span class="pill">' + coinHtml() + '<b>' + fmt(S.gold) + '</b></span></div>' + rows
    + (has(S, 't6') ? '' : '<p class="small muted">Редкости продаёт контрабандист. Как с ним познакомиться, подскажет «Наука».</p>');
}
ACT.shopMarket = () => { openSheet('Рынок', marketHtml()); };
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
const rxRow = (r) => '<div class="bk-row">' + ingMed(r.a, 'sm') + ingMed(r.b, 'sm') + '<div class="grow"><div class="nm">' + r.name + '</div><div class="rc">' + ING[r.a].name + ' + ' + ING[r.b].name + ' → ' + rxText(r) + (SHOP.rx[r.k] === 2 ? ' · по слухам' : '') + '</div></div></div>';
function logHtml() {
  const S = SHOP, T = SUI.logT;
  const tab = (id, label) => '<button type="button" class="chip' + (T === id ? ' on' : '') + '" data-a="shopLogT" data-t="' + id + '">' + label + '</button>';
  let h = '<div class="chips">' + tab('brew', 'Варки<small>' + S.log.length + '</small>') + tab('told', 'Кому что помогло<small>' + S.told.length + '</small>') + tab('rx', 'Реакции<small>' + rxKnown(S) + ' из ' + REACTS.length + '</small>') + tab('kind', 'Виды зелий<small>' + Object.keys(S.kinds).length + ' из ' + KINDS_N + '</small>') + '</div>';
  if (T === 'told') {
    return h + (S.told.length ? S.told.map((x) => { const F = FOLKS[x.w], C = F || CUSTOMERS.find((c) => c.name === x.w);
      return '<div class="logr">' + faceMed(x.w, C.c, 'sm') + '<div class="grow"><b>' + (F ? F.name : C.name) + '</b><div class="small told">«' + esc(x.t) + '»</div><div class="small">' + vecText(x.v) + '</div></div></div>'; }).join('')
      : '<p class="muted">Здесь останутся люди, которым вы угодили: что говорили и какое зелье подошло. По ним легче понять, какая сила нужна при какой беде.</p>');
  }
  if (T === 'rx') {
    const l = REACTS.filter((r) => S.rx[r.k]);
    return h + '<p class="small muted" style="margin:0 0 6px">Некоторые пары в одном котле добавляют что-то своё. Узнать, что именно, можно, только сварив (или из слухов).</p>' + (l.length ? l.map(rxRow).join('') : '<p class="muted">Пока ни одной.</p>');
  }
  if (T === 'kind') return h + '<div class="gots" style="justify-content:flex-start">' + (Object.keys(S.kinds).sort().map((k) => '<span class="pill">' + k.replace(' зелье', '') + '</span>').join('') || '<p class="muted">Пока ни одного.</p>') + '</div>';
  const F = SUI.logF;
  let l = S.log.map((e) => ({ e, keys: e.k.split('+'), v: null }));
  l.forEach((x) => { x.v = brewCalc(S, x.keys).v; });
  if (F) { const [a, d] = AX_CODE[F]; l = l.filter((x) => x.v[a] * d >= 2).sort((x, y) => (y.v[a] - x.v[a]) * d); }
  if (S.log.length > 5) h += axChips('shopLogF', F);
  if (!l.length) return h + '<p class="muted">' + (S.log.length ? 'Такого вы ещё не варили.' : 'Здесь появится всё, что вы сварите.') + '</p>';
  return h + l.map((x) => {
    const cnt = {}; x.keys.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
    return '<div class="logr">' + potionMed(x.v, 'sm') + '<div class="grow"><b>' + potionName(x.v) + '</b><div class="small">' + vecText(x.v) + '</div><div class="small muted">' + Object.keys(cnt).map((k) => keyName(k) + (keyM(k) ? ' (' + keyTags(k) + ')' : '') + (cnt[k] > 1 ? ' × ' + cnt[k] : '')).join(', ') + '</div></div></div>';
  }).join('');
}
ACT.shopLog = () => { openSheet('Журнал', logHtml()); };
ACT.shopLogT = (el) => { SUI.logT = el.dataset.t; ACT.shopLog(); };
ACT.shopLogF = (el) => { SUI.logF = SUI.logF === el.dataset.f ? null : el.dataset.f; ACT.shopLog(); };
