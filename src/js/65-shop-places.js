// ===================== «Лавка»: страницы — котёл, наука, мастерская, огород, походы, заказы, гости, великие работы =====================
const SHOP_VIEWS = {};
const purse = (S, kn) => '<div class="stat"><span class="pill">' + coinHtml() + '<b>' + fmt(S.gold) + '</b></span>' + (kn ? '<span class="pill">' + knHtml() + '<b>' + fmt(S.kn) + '</b></span>' : '') + '</div>';
// сделать действие движка, показать отказ или перерисовать
function shopDo(r, ok, sound) {
  if (!r || !r.ok) { toast((r && r.why) || 'Не получится'); sfx('fail'); return false; }
  shopSave(); sfx(sound || 'clink');
  if (ok) toast(ok);
  render();
  return true;
}

// ---------- котёл: сварить впрок ----------
SHOP_VIEWS.lab = {
  title: 'Котёл',
  html: (S) => purse(S) + '<div class="shop2"><div><div class="card brew' + (S.brew ? '' : ' cbar') + '">' + shopCauldHtml(S) + '</div>'
    + (S.brew ? '' : '<div class="btns" style="margin-top:12px">' + btn('shopMarket', 'Рынок') + btn('shopLog', 'Журнал') + '</div>')
    + '<div class="card"><div class="row" style="margin-bottom:6px"><b class="grow">Полка</b><span class="small muted">' + S.shelf.length + ' из ' + shelfCap(S) + '</span></div>' + potionsHtml(S, 'shopPotInfo') + '</div></div>'
    + '<div>' + (S.brew ? '' : '<div class="h-sec" style="margin-top:14px">Запасы</div>' + shopShelfHtml(S, true)) + '</div></div>'
    + tipHtml('l1', 'Утром можно пробовать без спешки: сложите то, что похоже по смыслу, и посмотрите, что выйдет. Готовое ждёт на полке.'),
};
ACT.shopPotInfo = (el) => {
  const p = SHOP.shelf[+el.dataset.i];
  if (!p) return;
  const e = SHOP.log.find((x) => x.k === p.k);
  openSheet(potionName(SHOP, p.v), '<div class="row" style="margin-bottom:12px">' + potionMed(p.v, 'lg') + '<div class="grow"><div class="sees">' + (e ? e.s.map((t) => '<p>' + esc(t) + '</p>').join('') : '') + '</div></div></div><p class="small muted">Сварено из: ' + p.k.split('+').map(keyFull).join(', ') + '.</p>'
    + '<div class="btns" style="margin-top:16px">' + btn('shopPotDrop', 'Вылить одно', { cls: 'sm danger', d: { i: el.dataset.i } }) + '</div>');
};
ACT.shopPotDrop = (el) => { SHOP.shelf.splice(+el.dataset.i, 1); saveShop(); closeSheet(); sfx('drop'); render(); };

// ---------- кладовая ----------
SHOP_VIEWS.stock = {
  title: 'Кладовая',
  html: (S) => '<p class="muted" style="margin:0 4px 12px">Коснитесь ингредиента, чтобы попробовать щепотку и узнать, что он делает. ' + (tasteLeft(S) ? plural(tasteLeft(S), 'Осталась ', 'Остались ', 'Осталось ') + tasteLeft(S) + ' ' + plural(tasteLeft(S), 'проба', 'пробы', 'проб') + ' на сегодня.' : 'Пробы на сегодня кончились.') + '</p>' + shopShelfHtml(S, false) + '<div class="btns two">' + btn('shopNotes', 'Заметки', { cls: 'big' }) + btn('shopMarket', 'Рынок', { cls: 'big' }) + '</div>',
};

// ---------- наука: дерево исследований ----------
const SCI_H = 104; // высота ступени; столбцы — шестые доли ширины
SHOP_VIEWS.sci = {
  title: 'Наука',
  html: (S) => {
    const n = techN(S), rk = shopRank(S), nx = RANKS[rk + 1];
    // линии: каждая — от нужного исследования к новому
    // яркие — те, что ведут к доступному сейчас; пройденное бледнеет, чтобы в переплетении было видно, куда идти дальше
    const lines = ['', '', ''];
    for (const t of TECHS) for (const id of t.needs) {
      const f = TECH[id], x1 = f.col * 100 + 50, y1 = (f.row - 1) * SCI_H + 50, x2 = t.col * 100 + 50, y2 = (t.row - 1) * SCI_H + 6;
      const on = !!S.tech[id], c = BRANCHES[f.col].c, z = S.tech[t.id] ? 1 : on && techState(S, t) === 'open' ? 2 : 0;
      lines[z] += '<path d="M' + x1 + ' ' + y1 + (f.col === t.col ? 'V' + y2 : 'C' + x1 + ' ' + (y1 + 46) + ' ' + x2 + ' ' + (y2 - 46) + ' ' + x2 + ' ' + y2) + '" stroke="' + (on ? c : '#6b5a48') + '" stroke-opacity="' + [0.38, 0.26, 1][z] + '"' + (f.col === t.col ? '' : ' stroke-dasharray="' + (on ? '0' : '3 5') + '"') + (z === 2 ? ' class="go"' : '') + '/>';
    }
    const now = TECHS.filter((t) => techState(S, t) === 'open').sort((a, b) => a.col - b.col || a.row - b.row);
    return purse(S, 1)
      + '<div class="card sci-top"><div class="row"><div class="grow"><b style="color:var(--gold2)">' + RANKS[rk][1] + '</b><div class="small muted">Изучено ' + n + ' из ' + TECHS.length + (nx ? '. Следующая ступень — «' + nx[1] + '», после ' + nx[0] + ' ' + plural(nx[0], 'исследования', 'исследований', 'исследований') : '') + '</div></div>'
      + (S.today.scroll ? '<span class="small muted" style="text-align:right">Новая рукопись —<br>завтра</span>' : btn('shopScrollGo', 'Рукопись: ' + knN(scrollKn(S)) + ' за ' + goldN(scrollCost(S)), { off: S.gold < scrollCost(S) })) + '</div></div>'
      + (now.length ? '<div class="card sci-now"><b>Можно изучить сейчас</b><div class="nowl">' + now.map((t) => '<button type="button" class="nowt" data-a="shopTech" data-id="' + t.id + '">' + med(t.g, BRANCHES[t.col].c, 'sm') + '<span class="grow"><b>' + t.name + '</b><span class="cost"><span class="' + (S.kn < t.kn ? 'no' : '') + '">' + knHtml() + t.kn + '</span><span class="' + (S.gold < t.gold ? 'no' : '') + '">' + coinHtml() + fmt(t.gold) + '</span></span></span></button>').join('') + '</div></div>' : '')
      + '<div class="sci"><div class="sci-h">' + BRANCHES.map((b) => '<b style="color:' + b.c + '">' + b.s + '</b>').join('') + '</div>'
      + '<div class="sci-g" style="height:' + 9 * SCI_H + 'px"><svg viewBox="0 0 600 ' + 9 * SCI_H + '" preserveAspectRatio="none" aria-hidden="true">' + lines.join('') + '</svg>'
      + TECHS.map((t) => {
        const st = techState(S, t), can = st === 'open' && !techWhy(S, t);
        return '<button type="button" class="tn ' + st + (can ? ' can' : '') + (t.work ? ' wk' : '') + '" data-a="shopTech" data-id="' + t.id + '" style="left:' + (t.col * 100 / 6).toFixed(3) + '%;top:' + (t.row - 1) * SCI_H + 'px;--b:' + BRANCHES[t.col].c + '">'
          + med(t.g, BRANCHES[t.col].c) + (t.fork ? '<i class="fk" aria-label="Развилка">' + (st === 'done' ? '✓' : '<svg viewBox="0 0 12 12"><path d="M6 11V7L2.5 2M6 7l3.5-5"/></svg>') + '</i>' : st === 'done' ? '<i class="fk">✓</i>' : '') + '<span>' + t.s + '</span></button>';
      }).join('') + '</div></div>'
      + tipHtml('n1', 'Знания дают довольные посетители и новые зелья. Линии показывают, что нужно изучить сначала: ветви переплетаются. Коснитесь круга — что это даст и сколько стоит.');
  },
};
function techSheet(id, opt) {
  const S = SHOP, t = TECH[id], st = techState(S, t), b = BRANCHES[t.col], why = techWhy(S, t);
  const need = t.needs.map((n) => '<button type="button" class="pill" data-a="shopTech" data-id="' + n + '" style="min-height:40px;cursor:pointer;color:' + (S.tech[n] ? 'var(--ok)' : 'var(--muted)') + '">' + (S.tech[n] ? '✓ ' : '') + TECH[n].name + '</button>').join('');
  const next = TECHS.filter((x) => x.needs.includes(id)).map((x) => x.name);
  const w = WORK[id];
  openSheet(t.name, '<div class="row" style="align-items:flex-start;margin-bottom:12px">' + med(t.g, b.c, 'lg') + '<div class="grow"><div class="small" style="color:' + b.c + ';font-weight:700">' + b.name + ' · ступень ' + t.row + '</div><div style="margin-top:4px">' + t.d + '</div></div></div>'
    + (w ? '<p class="muted">' + w.d + '</p>' : '')
    + (t.fork ? '<div class="forks">' + t.fork.map((f) => '<button type="button" class="fork' + ((st === 'done' ? S.tech[id] : opt) === f.id ? ' on' : '') + '" data-a="shopFork" data-id="' + id + '" data-o="' + f.id + '"' + (st === 'done' ? ' disabled' : '') + '><b>' + f.name + '</b><span class="small">' + f.d + '</span></button>').join('') + '</div>'
      + (st === 'done' ? '' : '<p class="small muted">Выбрать можно только одно, и это навсегда.</p>') : '')
    + (need && st !== 'done' ? '<div class="small muted" style="margin:10px 0 6px">Сначала нужно</div><div class="gots" style="justify-content:flex-start">' + need + '</div>' : '')
    + (next.length ? '<p class="small muted" style="margin:12px 0 0">Ведёт к: ' + next.join(', ') + '.</p>' : '')
    + (st === 'done' ? '<p style="color:var(--ok);font-weight:700">✓ Изучено</p>'
      : '<div class="row" style="margin:16px 0 10px"><span class="pill">' + knHtml() + '<b>' + t.kn + '</b></span><span class="pill">' + coinHtml() + '<b>' + fmt(t.gold) + '</b></span></div>'
        + btn('shopLearnGo', why || (t.fork && !opt ? 'Выберите один из путей' : 'Изучить'), { cls: 'pri big wide', d: { id, o: opt || '' }, off: !!why || (t.fork && !opt) })));
}
ACT.shopTech = (el) => { sfx('tap'); techSheet(el.dataset.id); };
ACT.shopFork = (el) => { sfx('tap'); techSheet(el.dataset.id, el.dataset.o); };
ACT.shopLearnGo = (el) => {
  const t = TECH[el.dataset.id], r = shopLearn(SHOP, t.id, el.dataset.o || undefined);
  if (r.ok) closeSheet();
  if (!shopDo(r, null, 'big')) return;
  if (r.rank) showOver('<div class="ov-kick">Новая ступень</div><div class="ov-glow ov-pop" style="--c:#ffd78a">' + med('tower', '#ffd78a', 'xl') + '</div><div class="ov-name">' + r.rank + '</div><div class="ov-d">' + t.name + ' изучено. Лавка растёт: посетители платят больше, но и аренда выше.</div><div class="ov-hint">Коснитесь, чтобы продолжить</div>', render, 'win');
  else toast('Изучено: ' + t.name);
};
ACT.shopScrollGo = () => { const r = shopScroll(SHOP); shopDo(r, r.ok ? 'Рукопись прочитана: +' + knN(r.n) : '', 'new'); };

// ---------- мастерская ----------
SHOP_VIEWS.work = {
  title: 'Мастерская',
  html: (S) => {
    const M = methodsOf(S);
    if (!SUI.m || !M.some((m) => m.id === SUI.m)) SUI.m = M[0].id;
    const m = METHOD[SUI.m], free = jobMax(S) - S.jobs.length;
    const jobs = S.jobs.map((j, i) => { const [k, n] = jobOut(j); return '<div class="mk">' + ingMed(j.k, 'sm') + '<div class="grow"><div class="nm">' + keyName(j.k) + ' × ' + j.n + '</div><div class="small muted">' + METHOD[j.m].name.toLowerCase() + ' → завтра ' + n + ' шт.</div></div>' + btn('shopJobUndo', 'Отменить', { d: { i } }) + '</div>'; }).join('');
    const list = invKeys(S).filter((k) => !jobWhy(S, k, m.id) && S.inv[k] >= (m.per || 1));
    return '<div class="card"><div class="row"><b class="grow">' + (free ? 'Свободных столов: ' + free : 'Все столы заняты до утра') + '</b><span class="small muted">до ' + jobSize(S) + ' шт. на стол</span></div>' + jobs + '</div>'
      + '<div class="chips" style="margin-top:14px">' + M.map((x) => '<button type="button" class="chip' + (x.id === m.id ? ' on' : '') + '" data-a="shopMeth" data-m="' + x.id + '">' + x.name + '</button>').join('') + '</div>'
      + '<p class="muted" style="margin:2px 4px 10px">' + m.d + '</p>'
      + (list.length ? stockWrap(list, (k, hid) => '<button type="button" class="itm" data-a="shopJobAsk" data-id="' + k + '"' + (free ? '' : ' disabled') + hid + '>' + ingMed(k) + '<span class="nm">' + esc(keyName(k)) + '</span>' + (keyM(k) ? '<span class="tg">' + keyTags(k) + '</span>' : '') + knowTag(S, k) + '<i class="cnt" aria-label="запас">' + S.inv[k] + '</i></button>')
        : '<p class="muted">В запасах нет ничего, что это изменит.</p>')
      + tipHtml('w1', 'Выберите способ и ингредиент. Здесь только то, что этим способом правда меняется. Работа идёт ночью — готово будет утром.');
  },
};
ACT.shopMeth = (el) => { SUI.m = el.dataset.m; sfx('tap'); render(); };
ACT.shopJobAsk = (el) => {
  const S = SHOP, k = el.dataset.id, m = METHOD[SUI.m], per = m.per || 1;
  let mx = Math.min(invN(S, k), jobSize(S)); mx -= mx % per;
  const n = clamp(+(el.dataset.n || mx), per, mx);
  const st = (d, off) => btn('shopJobAsk', d < 0 ? '−' : '+', { cls: 'sm sq', d: { id: k, n: n + d }, off });
  openSheet(m.name + ': ' + keyName(k), '<div class="row">' + ingMed(k, 'lg') + '<p class="grow muted" style="margin:0">' + m.d + '</p></div>'
    + '<div class="stepper" style="margin:18px 0">' + '<span class="muted">Штук</span>' + st(-per, n <= per) + '<b>' + n + '</b>' + st(per, n >= mx) + (per > 1 ? '<span class="small muted">выйдет ' + n / per + '</span>' : '') + '</div>'
    + btn('shopJobGo', 'Оставить до утра', { cls: 'pri big wide', d: { id: k, n } }));
};
ACT.shopJobGo = (el) => { closeSheet(); const r = shopJob(SHOP, el.dataset.id, SUI.m, +el.dataset.n); shopDo(r, r.ok ? 'К утру будет готово' : ''); };
ACT.shopJobUndo = (el) => { shopJobUndo(SHOP, +el.dataset.i); shopDo({ ok: true }, '', 'tap'); };

// ---------- огород ----------
SHOP_VIEWS.garden = {
  title: 'Огород',
  html: (S) => {
    const ripe = S.beds.filter((b) => b && !b.left).length;
    return '<p class="muted" style="margin:0 4px 12px">Одна штука — на посадку, соберёте ' + growN(S) + '. Простые травы растут 2 дня, дорогие дольше.</p>'
      + '<div class="beds">' + S.beds.map((b, i) => {
        if (!b) return '<button type="button" class="bed" data-a="shopPlantAsk" data-i="' + i + '"><span class="plot ' + bedSkin(0) + '"><span class="plus">+</span></span><b>Посадить</b></button>';
        const x = ING[b.id];
        return '<button type="button" class="bed' + (b.left ? ' grow1' : ' ripe') + '" data-a="shopPickGo" data-i="' + i + '"><span class="plot ' + bedSkin(b.left ? (b.left > 1 ? 1 : 2) : 3) + '">' + (b.left ? '' : ingMed(b.id, 'sm')) + '</span><b>' + x.name + '</b><small>' + (b.left ? 'ещё ' + daysN(b.left) : 'собрать × ' + growN(S)) + '</small></button>';
      }).join('') + '</div>'
      + (ripe > 1 ? btn('shopPickAll', 'Собрать всё', { cls: 'pri big wide mt' }) : '')
      + tipHtml('g1', 'Сажайте то, что дорого на рынке или что нужно часто. Засуха и заморозки останавливают рост на день, тёплый дождь ускоряет.');
  },
};
ACT.shopPlantAsk = (el) => {
  const S = SHOP, l = invKeys(S).filter((k) => !keyM(k) && canGrow(S, k));
  openSheet('Что посадить?', l.length ? '<div class="shelf one">' + l.map((k) => '<button type="button" class="ing two" data-a="shopPlantGo" data-i="' + el.dataset.i + '" data-id="' + k + '">' + ingMed(k, 'sm') + '<span class="ingn"><span class="nm">' + esc(ING[k].name) + '</span><span class="cnt">запас: ' + S.inv[k] + '</span></span><span class="small muted" style="text-align:right">' + daysN(growDays(S, k)) + '<br>вырастет ' + growN(S) + '</span></button>').join('') + '</div>'
    : '<p class="muted">Нужна хотя бы одна трава из запасов. Купите её на рынке.</p>' + btn('shopMarket', 'Рынок', { cls: 'pri wide' }));
};
ACT.shopPlantGo = (el) => { closeSheet(); shopDo(shopPlant(SHOP, +el.dataset.i, el.dataset.id), 'Посажено: ' + ING[el.dataset.id].name, 'drop'); };
ACT.shopPickGo = (el) => {
  const b = SHOP.beds[+el.dataset.i], r = shopPick(SHOP, +el.dataset.i);
  if (!r) { toast('Ещё растёт: ' + daysN(b.left)); return; }
  shopDo({ ok: true }, 'Собрано: ' + keyName(r.k) + ' × ' + r.n);
};
ACT.shopPickAll = () => { let n = 0; SHOP.beds.forEach((b, i) => { const r = shopPick(SHOP, i); if (r) n += r.n; }); shopDo({ ok: true }, 'Собрано: ' + n + ' шт.'); };

// ---------- походы ----------
SHOP_VIEWS.trips = {
  title: 'Походы',
  html: (S) => {
    const free = tripMax(S) - S.trips.length;
    return purse(S) + (S.trips.length ? '<div class="card">' + S.trips.map((t) => { const p = PLACE[t.p]; return '<div class="mk">' + landMed(p, 'md') + '<div class="grow"><div class="nm">' + p.name + '</div><div class="small muted">' + (t.left === 1 ? 'вернутся завтра утром' : 'вернутся через ' + daysN(t.left)) + (t.pot ? ', с зельем' : '') + '</div></div></div>'; }).join('') + '</div>' : '')
      + '<div class="places">' + PLACES.map((p) => {
        const land = '<div class="land ' + landSkin(p.id) + '" aria-hidden="true"></div>';
        if (!has(S, p.tech)) return '<div class="card place lock">' + land + '<div class="row">' + med(p.g, p.c, 'md') + '<div class="grow"><b>' + p.name + '</b><div class="small muted">Откроет наука: «' + TECH[p.tech].name + '»</div></div></div></div>';
        const c = tripCost(S, p);
        return '<div class="card place">' + land + '<div class="row">' + med(p.g, p.c, 'md') + '<div class="grow"><b>' + p.name + '</b><div class="small muted">' + daysN(tripDays(S, p)) + ' · находок ' + tripN(S, p, 0) + ', +' + knN(p.kn) + '</div></div><span class="pay">' + goldN(c) + '</span></div>'
          + '<div class="loot">' + p.loot.map(([id]) => '<button type="button" data-a="shopIngInfo" data-id="' + id + '">' + ingMed(id, 'sm') + '<small>' + ING[id].name + '</small></button>').join('') + '</div>'
          + '<div class="small say2">«' + p.ask + '»' + (S.trk[p.id] ? '<div class="muted" style="margin-top:4px">В прошлый раз помогло: ' + actName(S, S.trk[p.id]).toLowerCase() + '</div>' : '') + '</div>'
          + '<div class="btns">' + btn('shopTripGo', 'Отправить', { cls: 'pri', d: { p: p.id }, off: !free || S.gold < c }) + btn('shopTripAsk', 'Дать зелье…', { d: { p: p.id }, off: !free || S.gold < c || !S.shelf.length }) + '</div></div>';
      }).join('') + '</div>'
      + tipHtml('t2', 'Подмастерье уходит на несколько дней и приносит то, чего нет на рынке. Дайте с собой верное зелье с полки — находок будет в полтора раза больше. Угадали ли, узнаете, когда вернутся.');
  },
};
ACT.shopTripGo = (el) => { const p = PLACE[el.dataset.p]; closeSheet(); shopDo(shopTrip(SHOP, p.id, el.dataset.i === undefined ? null : +el.dataset.i), p.name + ': вернутся через ' + daysN(tripDays(SHOP, p))); };
// какое зелье с полки: в дорогу, заказчику или мастерам
ACT.shopTripAsk = (el) => { const p = PLACE[el.dataset.p]; sfx('tap'); openSheet('Что дать в дорогу?', '<p class="say2">«' + p.ask + '»</p>' + potionsHtml(SHOP, 'shopTripGo', ' data-p="' + p.id + '"')); };

// ---------- доска заказов ----------
SHOP_VIEWS.deals = {
  title: 'Доска заказов',
  html: (S) => {
    const head = (o, L = LET[o.let]) => '<div class="row">' + med(o.noble ? 'ring' : 'paper', o.noble ? '#ff8ac8' : '#ffd78a', 'md') + '<div class="grow"><b>' + esc(L.from) + '</b><div class="small muted">' + (o.noble ? 'Одно зелье, зато какое' : o.n + ' одинаковых ' + plural(o.n, 'зелье', 'зелья', 'зелий')) + '</div></div><span class="pay">' + goldN(o.pay) + '</span></div><div class="letter">«' + esc(sayFor(L, L.t, 0)) + '»</div>' + (o.hint ? '<div class="letter re">Ответ на пробу: «' + esc(o.hint) + '»</div>' : '');
    return purse(S) + (S.deals.length ? '<div class="h-sec" style="margin-top:4px">Вы взялись</div>' + S.deals.map((o) => {
      const left = o.due - S.day;
      return '<div class="card parch">' + head(o) + '<div class="row"><span class="grow small" style="color:' + (left <= 1 ? 'var(--bad)' : 'var(--muted)') + '">' + (left === 0 ? 'Последний день' : 'Ещё ' + daysN(left)) + '. Сдано ' + o.got + ' из ' + o.n + '</span>' + btn('shopDeliverAsk', S.shelf.length ? 'Отправить…' : 'Полка пуста', { cls: S.shelf.length ? 'sm pri' : 'sm', d: { id: o.id }, off: !S.shelf.length }) + '</div></div>';
    }).join('') : '')
      + '<div class="h-sec">Новые заказы</div>'
      + (S.offers.length ? S.offers.map((o) => '<div class="card parch">' + head(o) + '<div class="row"><span class="grow small muted">Срок — ' + daysN(o.days) + '. Сверху +' + knN(o.kn) + '</span>' + btn('shopAcceptGo', 'Взяться', { d: { id: o.id }, off: S.deals.length >= DEAL_MAX }) + '</div></div>').join('') : '<p class="muted">Доска пуста. Загляните завтра.</p>')
      + tipHtml('b2', 'Что поможет, поймите из письма. Взялись — варите впрок и отправляйте с полки. Не то — одно зелье уйдёт на пробу, а в ответ напишут, что вышло. Не успели в срок — пострадает репутация.');
  },
};
ACT.shopAcceptGo = (el) => shopDo(shopAccept(SHOP, +el.dataset.id), 'Договорились');
ACT.shopDeliverAsk = (el) => { const o = SHOP.deals.find((x) => x.id === +el.dataset.id); if (!o) return; sfx('tap'); openSheet('Что отправить?', '<p class="say2">«' + esc(sayFor(LET[o.let], LET[o.let].t, 0)) + '»</p>' + potionsHtml(SHOP, 'shopDeliverGo', ' data-id="' + o.id + '"')); };
ACT.shopDeliverGo = (el) => {
  const r = shopDeliver(SHOP, +el.dataset.id, +el.dataset.i);
  if (!r) return;
  closeSheet();
  if (!r.ok) { shopSave(); sfx('fail'); toast('Не подошло. Ответ — в письме.'); render(); return; }
  if (!r.done) { shopDo({ ok: true }, 'Приняли: ' + r.n, 'clink'); return; }
  shopSave();
  showOver('<div class="ov-kick">Заказ сдан</div><div class="ov-glow ov-pop" style="--c:#ffd78a">' + med('paper', '#ffd78a', 'xl') + '</div><div class="ov-d q">«' + esc(r.t) + '»</div>' + gotHtml(['+' + goldN(r.pay), '+' + knN(r.kn)].concat(r.dRep ? ['репутация +' + r.dRep] : [])) + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>', render, 'coin');
};

// ---------- гости ----------
const lastHeard = (S, id) => { const x = S.told.find((z) => z.w === id); return x ? 'В последний раз: «' + esc(x.r) + '»' : 'Ещё зайдёт.'; };
SHOP_VIEWS.folk = {
  title: 'Гости',
  html: (S) => {
    const met = FOLK.filter((f) => S.folk[f.id] && S.folk[f.id].s), rest = FOLK.length - met.length;
    return '<p class="muted" style="margin:0 4px 12px">Постоянные гости приходят снова и снова. У каждого — история из пяти встреч, а в конце — помощь лавке.</p>'
      + met.map((f) => { const s = S.folk[f.id].s, fin = folkDone(S, f.id);
        return '<div class="card"><div class="row" style="align-items:flex-start">' + faceMed(f.id, f.c, 'f56') + '<div class="grow"><b>' + f.name + '</b><span class="muted small">, ' + f.who + '</span><div class="dots" aria-label="Встреч: ' + s + ' из 5">' + f.steps.map((_, i) => '<i class="' + (i < s ? 'on' : '') + '"></i>').join('') + '</div>'
          + '<div class="small" style="margin-top:6px">' + (fin ? '<span style="color:var(--ok)">' + f.perk + '</span>' : '<span class="muted">' + lastHeard(S, f.id) + '</span>') + '</div></div></div></div>'; }).join('')
      + (rest ? '<p class="muted" style="margin:14px 4px">' + (met.length ? 'Ещё не знакомы: ' + rest + '. ' : 'Пока вы никого не знаете. ') + (has(S, 'l7') ? 'Скоро заглянут.' : 'Новых людей приводит наука, ветвь «Люди».') + '</p>' : '');
  },
};

// ---------- великие работы ----------
SHOP_VIEWS.works = {
  title: 'Великие работы',
  html: (S) => '<div class="card"><div class="row" style="margin-bottom:6px"><b class="grow">Полка</b><span class="small muted">' + S.shelf.length + ' из ' + shelfCap(S) + '</span></div>' + potionsHtml(S, 'shopPotInfo') + '</div>'
    + WORKS.map((w) => {
      const st = S.work[w.id];
      if (!st) return '<div class="card place lock"><div class="row">' + med(w.g, w.c, 'md') + '<div class="grow"><b>' + TECH[w.id].name + '</b><div class="small muted">Откроет наука, ветвь «' + BRANCHES[TECH[w.id].col].name + '»</div></div></div></div>';
      const why = workLeft(S, w.id);
      return '<div class="card' + (st.done ? '' : ' royal') + '"><div class="row" style="align-items:flex-start">' + med(w.g, w.c, 'md') + '<div class="grow"><b>' + TECH[w.id].name + '</b><div class="small muted">' + (st.done ? 'Закончено на ' + st.done + '-й день. Вы — ' + w.title.toLowerCase() + '.' : w.d) + '</div></div></div>'
        + (st.done ? '' : st.go ? '<p style="margin:12px 0 0;font-weight:600">В пути. Вернутся через ' + daysN(st.go) + '.</p>'
          : w.needs.map((n, i) => {
            const full = st.got[i] >= n.n, wait = w.gap && st.last === S.day, off = !S.shelf.length || !!why || wait;
            return '<div class="wneed"><div class="grow"><b>' + n.t + '</b> <span class="small muted">' + st.got[i] + ' из ' + n.n + '</span><div class="small" style="margin-top:3px">' + n.say + '</div>' + (st.hint && st.hint[i] && !full ? '<div class="small" style="margin-top:4px;color:#ffb0a0">Последняя проба. ' + st.hint[i] + '</div>' : '') + '</div>' + (full ? '<span class="gok">✓</span>' : btn('shopWorkAsk', wait ? 'Завтра' : 'Сдать…', { cls: off ? 'sm' : 'sm pri', d: { id: w.id, i }, off })) + '</div>';
          }).join('') + (why ? '<p class="small" style="color:var(--bad);margin:10px 0 0">' + why + '.</p>' : '')) + '</div>';
    }).join('')
    + tipHtml('u2', 'Великая работа — финал ветви. Сварите нужное на полку и сдайте отсюда. Не подошло — проба пропадёт, зато мастера расскажут, что они увидели.'),
};
ACT.shopWorkAsk = (el) => { const n = WORK[el.dataset.id].needs[+el.dataset.i]; sfx('tap'); openSheet(n.t, '<p class="say2">' + n.say + '</p>' + potionsHtml(SHOP, 'shopWorkGo', ' data-id="' + el.dataset.id + '" data-n="' + el.dataset.i + '"')); };
ACT.shopWorkGo = (el) => {
  const id = el.dataset.id, r = workGive(SHOP, id, +el.dataset.n, +el.dataset.i);
  closeSheet();
  if (r.hint) { shopSave(); sfx('fail'); toast('Не подошло. ' + r.hint, 3400); render(); return; }
  if (!shopDo(r, r.done ? '' : r.go ? 'Всё собрано. В путь! Вернутся через ' + daysN(r.go) : 'Принято', 'big')) return;
  if (r.done) shopWorkDone(id);
};
