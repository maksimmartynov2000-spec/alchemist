// ===================== «Лавка»: экран =====================
let SHOP = null;
function saveShop() { store.set('shop', SHOP); store.set('shopBest', SHOP_BEST); }
let SHOP_BEST = { days: 0, earned: 0, runs: 0, fin: 0 };

const ingMed = (x, cls) => med(x.g, x.c, cls);
// свойства ингредиента — три маленькие полоски, как у котла: по 4 деления в каждую сторону, одно деление — 1
function ingBars(v) {
  return '<span class="ib">' + [0, 1, 2].map((a) => {
    const x = v[a], n = Math.abs(x);
    let cells = '';
    for (let i = -4; i < 4; i++) {
      const on = x < 0 ? i >= -n : x > 0 && i < n;
      cells += '<i' + (on && (x < 0 ? i < 0 : i >= 0) ? ' style="background:' + axColor(a, Math.sign(x)) + '"' : '') + '></i>';
    }
    return '<span class="ibl' + (x < 0 ? ' on' : '') + '" style="color:' + AXES[a].nc + '">' + AXES[a].n + '</span><span class="ibt">' + cells + '</span>'
      + '<span class="ibr' + (x > 0 ? ' on' : '') + '" style="color:' + AXES[a].pc + '">' + AXES[a].p + '</span>';
  }).join('') + '</span>';
}
function reqChips(o, v) {
  return '<div class="reqs">' + o.req.map((q) => {
    const st = v ? (reqOk(q, v) ? ' ok' : ' no') : '';
    return '<span class="req' + st + '"' + (st ? '' : ' style="color:' + axColor(q.ax, q.dir) + '"') + '>' + (v ? (reqOk(q, v) ? '✓ ' : '✗ ') : '') + reqText(q) + '</span>';
  }).join('') + '</div>';
}
function statBar(S) {
  return '<div class="stat"><span class="pill">День <b>' + S.day + '</b></span>'
    + '<span class="pill">' + med('coin', '#ffcc33', 'xs') + '<b>' + fmt(S.gold) + '</b></span>'
    + '<span class="pill">Репутация <b>' + S.rep + '</b><span class="repbar"><i style="width:' + S.rep + '%"></i></span></span>'
    + (S.fin ? '<span class="pill" style="color:var(--gold2)">Придворный алхимик</span>' : '') + '</div>';
}
// шкала одного свойства: от −8 до +8, отметки требований
function gaugeHtml(a, val, reqs, any) {
  const M = 8, pct = (x) => 50 + (clamp(x, -M, M) / M) * 50;
  const left = Math.min(pct(0), pct(val)), w = Math.abs(pct(val) - pct(0));
  const col = val ? axColor(a, Math.sign(val)) : 'transparent';
  const mine = reqs.filter((q) => q.ax === a);
  const done = any && mine.length && mine.every((q) => reqOk(q, [0, 1, 2].map((i) => (i === a ? val : 0))));
  const marks = mine.map((q) => (q.no ? '' : '<i class="gmark" style="left:calc(' + pct(q.dir * q.min) + '% - 1.5px)"></i>')).join('');
  return '<div class="gauge"><span class="l" style="color:' + AXES[a].nc + '">' + AXES[a].n + '</span><div class="gtrack"><i class="gfill" style="left:' + left + '%;width:' + w + '%;background:' + col + '"></i>' + marks + '</div>'
    + '<span style="color:' + AXES[a].pc + '">' + AXES[a].p + ' <span class="gval">' + (val ? (val > 0 ? '+' : '−') + Math.abs(val) : '0') + '</span>' + (done ? ' <span class="gok">✓</span>' : '') + '</span></div>';
}

TABS.shop = {
  render() {
    setTitle('Лавка алхимика');
    const S = SHOP;
    let html = statBar(S) + shopTips(S);
    if (S.closed) html += shopClosedHtml(S);
    else if (S.phase === 'morning') html += shopMorningHtml(S);
    else if (S.phase === 'day') html += shopDayHtml(S);
    else html += shopEveningHtml(S);
    $('#app').innerHTML = html;
  },
};
// одноразовые подсказки лавки — по одной, в тот момент, когда игрок впервые дошёл до места
function shopTips(S) {
  if (S.closed) return '';
  if (S.phase === 'morning') return tipHtml('s1', 'Утром закупаетесь: «Рынок» — ингредиенты, «Улучшения» — для лавки. Готовы — «Открыть лавку», придут посетители.');
  if (S.phase === 'day') {
    return tipHtml('s2', 'Что нужно посетителю — в цветных метках. Касайтесь ингредиентов внизу: они ложатся в котёл, свойства складываются.')
      || (S.slots.length ? tipHtml('s3', 'Полоски — что выйдет, золотая черта — сколько нужно. У всех меток ✓ — «Сварить и отдать». Лишнее — коснитесь его в котле.') : '');
  }
  return tipHtml('s4', 'Вечером — аренда, она растёт каждые 3 дня. Долг больше ' + SHOP_DEBT + ' золотых — лавку закроют. Репутация открывает новые ингредиенты и приводит больше посетителей.');
}
function shopMorningHtml(S) {
  const ev = S.ev ? EVT[S.ev] : null;
  const unlockNext = INGS.filter((x) => x.kind !== 'r' && x.rep > S.rep).sort((a, b) => a.rep - b.rep)[0];
  return '<div class="card"><h2 style="font-size:24px;color:var(--gold2)">Утро · день ' + S.day + '</h2>'
    + '<p class="muted" style="margin:6px 0 12px">Сегодня придут ' + shopVisitors(S) + ' ' + plural(shopVisitors(S), 'посетитель', 'посетителя', 'посетителей') + (royalReady(S) ? ' — и гонец из королевского замка' : '') + '. Аренда вечером — ' + goldN(shopRent(S.day)) + '.</p>'
    + (ev ? '<div class="ev card" style="background:var(--card3);box-shadow:none">' + med(ev.g, '#ffd78a', 'md') + '<div><b>' + ev.name + '</b><div class="small muted">' + ev.d + (S.today.tax ? ' (−' + S.today.tax + ')' : '') + (S.trader ? ' Сегодня: ' + ING[S.trader].name + '.' : '') + '</div></div></div>' : '')
    + '<div class="btns" style="margin-top:14px"><button type="button" class="btn" data-a="shopMarket">Рынок</button><button type="button" class="btn" data-a="shopUps">Улучшения</button></div>'
    + '<button type="button" class="btn pri big wide" style="margin-top:12px" data-a="shopOpenDay">Открыть лавку</button></div>'
    + '<div class="h-sec">Запасы</div>' + shopShelfHtml(S, false)
    + (unlockNext ? '<p class="small muted">С репутацией ' + unlockNext.rep + ' на рынке появится: ' + esc(unlockNext.name) + '.</p>' : '');
}
function shopShelfHtml(S, active) {
  const ids = Object.keys(S.inv).filter((k) => S.inv[k] > 0).sort((a, b) => ING[a].i - ING[b].i);
  if (!ids.length) return '<p class="muted">Запасов нет — загляните на рынок.</p>';
  return '<div class="shelf">' + ids.map((id) => {
    const x = ING[id];
    const left = S.inv[id] - S.slots.filter((s) => s === id).length;
    return '<button type="button" class="ing" ' + (active ? 'data-a="shopPut" data-id="' + id + '"' + (left <= 0 || S.slots.length >= shopSlots(S) ? ' disabled' : '') : 'data-a="shopIngInfo" data-id="' + id + '"') + '>'
      + ingMed(x, 'sm') + '<span class="ingn"><span class="nm">' + esc(x.name) + '</span><span class="cnt">запас: ' + left + '</span></span>' + ingBars(x.v) + '</button>';
  }).join('') + '</div>';
}
function shopDayHtml(S) {
  const o = shopCur(S);
  const who = o.royal ? { name: 'Королевский гонец', c: '#ffd78a' } : CUSTOMERS[o.who];
  const v = S.slots.length ? brewVec(S.slots, !!S.up.still) : null;
  const slots = shopSlots(S);
  let cauld = '';
  for (let i = 0; i < slots; i++) {
    const id = S.slots[i];
    cauld += '<button type="button" class="slot" data-a="shopTake" data-i="' + i + '" aria-label="' + (id ? 'Вынуть: ' + esc(ING[id].name) : 'Пусто') + '">' + (id ? ingMed(ING[id]) : '') + '</button>';
  }
  const can = S.slots.length >= 2;
  return '<div class="shop2"><div class="card' + (o.royal ? ' royal' : '') + '"><div class="cust">' + med(o.royal ? 'star' : 'person', who.c, 'lg')
    + '<div class="grow"><div class="row"><span class="who grow">' + who.name + '</span><span class="small muted">' + (S.oi + 1) + ' из ' + S.orders.length + '</span></div>'
    + '<div class="q">«' + esc(o.txt) + '»</div>' + reqChips(o, v)
    + '<div class="row" style="margin-top:10px"><span class="pay">Заплатит ' + goldN(o.pay) + '</span></div></div></div></div>'
    + '<div class="card brew"><div class="cauld" id="sCauld">' + cauld + '</div>'
    + '<div class="gauges">' + [0, 1, 2].map((a) => gaugeHtml(a, v ? v[a] : 0, o.req, !!v)).join('') + '</div>'
    + '<div class="potion">' + (v ? potionName(v) + (S.up.still ? ' <span class="small muted">(с перегонкой)</span>' : '') : '<span class="small muted">' + (slots === 2 ? 'Положите в котёл 2 ингредиента' : 'Положите в котёл от 2 до ' + slots + ' ингредиентов') + '</span>') + '</div>'
    + '<div class="btns"><button type="button" class="btn pri big" data-a="shopBrewGo"' + (can ? '' : ' disabled') + '>Сварить и отдать</button></div>'
    + '<div class="btns">' + (S.up.book ? '<button type="button" class="btn sm" data-a="shopAuto">Подобрать</button>' : '') + '<button type="button" class="btn sm" data-a="shopMarket">Рынок</button><button type="button" class="btn sm ghost" data-a="shopSkipGo">Отказать</button></div></div></div>'
    + '<div class="h-sec">Запасы — коснитесь, чтобы положить в котёл</div>' + shopShelfHtml(S, true);
}
function shopEveningHtml(S) {
  const t = S.today;
  const dRep = S.rep - t.rep0;
  const net = t.inc - t.spent - t.rent - t.tax;
  return '<div class="card"><h2 style="font-size:24px;color:var(--gold2)">Вечер · день ' + S.day + '</h2>'
    + '<p class="muted" style="margin:6px 0 14px">Обслужено: ' + t.ok + (t.bad ? ', не угодили: ' + t.bad : '') + (t.skip ? ', отказ: ' + t.skip : '') + '.</p>'
    + '<div class="sum"><span>Выручка</span><span class="v" style="color:var(--ok)">+' + t.inc + '</span>'
    + '<span>Рынок и улучшения</span><span class="v">−' + t.spent + '</span>'
    + (t.tax ? '<span>Подать</span><span class="v">−' + t.tax + '</span>' : '')
    + '<span>Аренда</span><span class="v">−' + t.rent + '</span>'
    + '<span class="tot">Итог дня</span><span class="v tot" style="color:' + (net >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (net >= 0 ? '+' : '−') + Math.abs(net) + '</span>'
    + '<span>Репутация</span><span class="v">' + (dRep >= 0 ? '+' : '−') + Math.abs(dRep) + '</span></div>'
    + (S.gold < 0 ? '<p style="color:var(--bad);font-weight:600">Вы в долгу: ' + goldN(-S.gold) + '. Если долг станет больше ' + SHOP_DEBT + ', лавку закроют.</p>' : '')
    + '<button type="button" class="btn pri big wide" style="margin-top:14px" data-a="shopNext">Следующий день</button></div>';
}
function shopClosedHtml(S) {
  return '<div class="card" style="text-align:center"><h2 style="font-size:26px;color:var(--bad)">Лавку закрыли за долги</h2>'
    + '<p class="muted">Гильдия алхимиков забрала ключи. Лавка проработала ' + S.day + ' ' + plural(S.day, 'день', 'дня', 'дней') + ' и заработала ' + goldN(S.earned) + '.</p>'
    + '<p class="small muted">Лучший результат: ' + SHOP_BEST.days + ' ' + plural(SHOP_BEST.days, 'день', 'дня', 'дней') + ', ' + goldN(SHOP_BEST.earned) + '.</p>'
    + '<button type="button" class="btn pri big wide" data-a="shopRestart">Открыть новую лавку</button></div>';
}

// ---------- действия ----------
function shopBest() {
  SHOP_BEST.days = Math.max(SHOP_BEST.days, SHOP.day);
  SHOP_BEST.earned = Math.max(SHOP_BEST.earned, SHOP.earned);
  if (SHOP.fin) SHOP_BEST.fin = 1;
}
ACT.shopOpenDay = () => { shopOpen(SHOP); saveShop(); sfx('clink'); window.scrollTo(0, 0); render(); };
ACT.shopPut = (el) => {
  const id = el.dataset.id;
  if (!shopPut(SHOP, id)) return;
  sfx('drop');
  const from = el.querySelector('.med').getBoundingClientRect();
  saveShop(); render();
  const slot = $$('#sCauld .slot')[SHOP.slots.length - 1];
  const m = slot && slot.querySelector('.med');
  if (m) m.style.opacity = '0';
  flyMed(from, slot, ingMed(ING[id]), 300).then(() => { if (m) m.style.opacity = ''; });
};
ACT.shopTake = (el) => { if (SHOP.slots[+el.dataset.i]) { shopTake(SHOP, +el.dataset.i); sfx('tap'); saveShop(); render(); } };
ACT.shopAuto = () => {
  const o = shopCur(SHOP);
  const b = shopCheapest(SHOP, o, false);
  if (!b) { toast('Из ваших запасов такое не сварить — загляните на рынок'); sfx('fail'); return; }
  SHOP.slots = b.ids.slice();
  sfx('bubble'); saveShop(); render();
};
ACT.shopBrewGo = () => {
  const o = shopCur(SHOP);
  const r = shopBrew(SHOP);
  if (!r) return;
  shopBest(); saveShop();
  if (r.royal && r.ok) {
    showOver('<div class="ov-kick">Королевский заказ выполнен</div><div class="ov-glow ov-pop" style="--c:#ffd78a">' + med('star', '#ffd78a', 'xl') + '</div><div class="ov-name">Придворный алхимик</div>'
      + '<div class="ov-d">' + esc(r.name) + ' понравилось королю. Вам заплатили ' + goldN(r.pay) + ' и пожаловали звание. Лавка работает дальше — сколько захотите.</div><div class="ov-hint">Коснитесь, чтобы продолжить</div>', render, 'final');
    return;
  }
  if (r.ok) { sfx('coin'); toast(r.name + ': +' + goldN(r.pay) + (r.tip ? ' (чаевые ' + r.tip + ')' : ''), 2600); }
  else { sfx('fail'); toast((o.royal ? 'Гонец' : CUSTOMERS[o.who].name) + ': «Это не то, что я просил». Репутация ' + r.dRep, 2800); }
  window.scrollTo(0, 0);
  render();
};
ACT.shopSkipGo = () => { shopSkip(SHOP); shopBest(); saveShop(); sfx('tap'); toast('Посетитель ушёл. Репутация −2'); window.scrollTo(0, 0); render(); };
ACT.shopNext = () => { shopNextDay(SHOP); shopBest(); saveShop(); sfx('clink'); window.scrollTo(0, 0); render(); };
ACT.shopRestart = () => { SHOP_BEST.runs++; SHOP = shopNew(); shopMorning(SHOP); saveShop(); render(); };
ACT.shopIngInfo = (el) => {
  const x = ING[el.dataset.id];
  openSheet(x.name, '<div class="row" style="margin-bottom:14px">' + ingMed(x, 'lg') + '<div class="grow"><p class="muted" style="margin:0">Запас: ' + (SHOP.inv[x.id] || 0) + '<br>Обычная цена — ' + goldN(x.price) + '</p></div></div>'
    + '<p class="small muted">Положите в котёл — зелье сдвинется так:</p><div class="gauges">' + [0, 1, 2].map((a) => gaugeHtml(a, x.v[a], [], false)).join('') + '</div>');
};
function marketHtml() {
  const S = SHOP;
  const rows = INGS.map((x) => {
    const open = ingOpen(S, x);
    if (!open) {
      if (x.kind === 'r') return '';
      return '<div class="mk2 lock">' + ingMed(x, 'sm') + '<span class="ingn"><span class="nm">' + esc(x.name) + '</span><span class="small muted">с репутацией ' + x.rep + '</span></span>' + ingBars(x.v) + '</div>';
    }
    const p = ingPrice(S, x);
    const d = Math.round(100 * (p / x.price - 1));
    return '<div class="mk2">' + ingMed(x, 'sm') + '<span class="ingn"><span class="nm">' + esc(x.name) + '</span><span class="cnt' + (S.inv[x.id] ? '' : ' no') + '">запас: ' + (S.inv[x.id] || 0) + '</span></span>' + ingBars(x.v)
      + '<div class="mkb"><span class="pr">' + med('coin', '#ffcc33', 'xs') + '<b>' + p + '</b>' + (d ? '<span class="small" style="color:' + (d < 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (d > 0 ? 'дороже' : 'дешевле') + ' на ' + Math.abs(d) + '%</span>' : '') + '</span>'
      + '<button type="button" class="btn sm" data-a="shopBuyGo" data-id="' + x.id + '"' + (S.gold < p ? ' disabled' : '') + '>Купить</button>'
      + '<button type="button" class="btn sm" data-a="shopBuyGo" data-id="' + x.id + '" data-n="3"' + (S.gold < 3 * p ? ' disabled' : '') + '>3 шт. · ' + 3 * p + '</button></div></div>';
  }).join('');
  const rare = !S.up.smug ? '<p class="small muted">Редкие ингредиенты продаёт знакомый контрабандист (улучшение).</p>' : '';
  return tipHtml('k1', 'Полоски — как у котла: куда ингредиент сдвинет зелье, одно деление — 1. Цены меняются каждый день: «дороже на 20%» — чем обычно.', true)
    + '<div class="stat"><span class="pill">' + med('coin', '#ffcc33', 'xs') + '<b>' + fmt(S.gold) + '</b></span></div>' + rows + rare;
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
function upsHtml() {
  const S = SHOP;
  return '<div class="stat"><span class="pill">' + med('coin', '#ffcc33', 'xs') + '<b>' + fmt(S.gold) + '</b></span><span class="pill">Репутация <b>' + S.rep + '</b></span></div>'
    + UPGRADES.map((u) => {
      const have = S.up[u.id];
      let why = '';
      if (!have) {
        if (u.need && !S.up[u.need]) why = 'Сначала — «' + UPG[u.need].name + '»';
        else if ((u.rep || 0) > S.rep) why = 'Нужна репутация ' + u.rep;
      }
      return '<div class="mk' + (why ? ' lock' : '') + '">' + med(u.g, have ? '#86dc8e' : '#e8b85a', 'sm') + '<div class="grow"><div class="nm">' + u.name + '</div><div class="small muted">' + u.d + (why ? ' ' + why + '.' : '') + '</div></div>'
        + (have ? '<span class="pill" style="color:var(--ok)">Есть</span>' : '<button type="button" class="btn sm" data-a="shopUpGo" data-id="' + u.id + '"' + (why || S.gold < u.cost ? ' disabled' : '') + '>' + u.cost + '</button>') + '</div>';
    }).join('');
}
ACT.shopUps = () => { openSheet('Улучшения', upsHtml()); };
ACT.shopUpGo = (el) => {
  const r = shopUpgrade(SHOP, el.dataset.id);
  if (!r.ok) { toast(r.why); sfx('fail'); return; }
  sfx('big'); saveShop();
  const sh = $('#sheet'), top = sh.scrollTop;
  ACT.shopUps(); sh.scrollTop = top;
  toast('Куплено: ' + UPG[el.dataset.id].name);
  render();
};
