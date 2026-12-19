// ===================== «Лавка алхимика»: данные и движок =====================
// У каждого ингредиента три свойства-оси: Жар/Холод, Жизнь/Смерть, Свет/Тьма (вектор [T, L, M]).
// Зелье — сумма свойств ингредиентов в котле: противоположное гасит друг друга. Покупатель просит зелье с нужными свойствами.
// День: утро (рынок, улучшения) → посетители по одному → вечер (аренда, итог). Можно прогореть: долг больше SHOP_DEBT — лавку закрывают.
const AXES = [
  { p: 'Жар', n: 'Холод', pc: '#ff8a3a', nc: '#7fd0ff' },
  { p: 'Жизнь', n: 'Смерть', pc: '#ff5f7a', nc: '#9ee05a' },
  { p: 'Свет', n: 'Тьма', pc: '#ffe27a', nc: '#a48ae6' },
];
const AX_ADJ = [['Огненное', 'Ледяное'], ['Целебное', 'Ядовитое'], ['Светлое', 'Тёмное']];
const axName = (ax, dir) => (dir > 0 ? AXES[ax].p : AXES[ax].n);
const axColor = (ax, dir) => (dir > 0 ? AXES[ax].pc : AXES[ax].nc);
// «без Тьмы», «без Холода»… — родительный падеж
const AX_GEN = [['Жара', 'Холода'], ['Жизни', 'Смерти'], ['Света', 'Тьмы']];

// Ингредиенты: id|название|знак|цвет|T,L,M|цена|вид (h — трава, m — минерал, a — животное, r — редкое)|репутация для открытия
const ING_SRC = `
romashka|Ромашка|flower|#fff2a0|0,2,1|4|h|0
krapiva|Крапива|grass|#7ad35a|1,1,0|3|h|0
myata|Мята|leaf|#7fe0b0|-2,1,0|3|h|0
shalfey|Шалфей|leaf|#a8c890|0,1,1|3|h|0
imbir|Имбирь|root|#e8b860|2,1,0|5|h|0
buzina|Бузина|berries|#9a7ae0|-1,2,0|5|h|0
ugol|Толчёный уголь|coal|#9a8e84|1,0,-2|3|m|0
sol|Соль|sym_salt|#f2f2f2|0,0,1|2|m|0
zhaba|Слизь жабы|toad|#96bc50|0,-2,-2|5|a|0
med|Мёд|drop|#f0a826|1,2,0|5|a|0
polyn|Полынь|grass|#b8c8a0|0,-1,2|4|h|15
chesnok|Чеснок|bulb|#f0e8d8|1,0,2|4|h|15
valeriana|Корень валерианы|root|#c8a080|0,1,-1|4|h|15
ognecvet|Огнецвет|flower|#ff6a3a|3,0,1|7|h|25
ledmokh|Ледяной мох|leaf|#a8e8ff|-3,0,0|6|h|25
belladonna|Белладонна|berries|#6a4ab0|0,-3,-1|6|h|25
sera|Серный порошок|sym_sulf|#f3dc3a|2,-1,-1|5|m|25
boligolov|Болиголов|flower|#d8e0c0|-1,-3,0|6|h|35
voron|Перо ворона|feather|#7a7ab0|-1,-1,-2|5|a|35
triton|Глаз тритона|eye|#ffb84a|1,-1,2|6|a|35
mandragora|Мандрагора|root|#d0aa70|0,3,-2|12|h|45
rtut|Ртуть|sym_merc|#d7dde6|0,-2,2|8|m|45
serebro|Серебряная пыль|sym_silver|#e6ecf2|0,1,2|10|m|45
yantar|Янтарь|orb|#ffaa2a|1,0,2|9|m|45
zhemchug|Жемчуг|orb|#f5efe6|-1,1,1|8|m|55
mysh|Крыло летучей мыши|bat|#9a8ab8|0,-1,-3|6|a|55
rosa|Лунная роса|drop|#c8d8ff|-1,0,3|9|m|55
drakon|Драконья кровь|drop|#e0283a|3,2,-1|25|r|60
feniks|Пепел феникса|ash|#ff8a3a|3,3,1|35|r|60
zvezda|Звёздная пыль|star|#fff0a0|0,1,4|30|r|60
`;
const INGS = ING_SRC.trim().split('\n').map((line, i) => {
  const [id, name, g, c, v, price, kind, rep] = line.split('|');
  return { i, id, name, g, c, v: v.split(',').map(Number), price: +price, kind, rep: +rep };
});
const ING = Object.fromEntries(INGS.map((x) => [x.id, x]));

const UPGRADES = [
  { id: 'slot3', name: 'Котёл побольше', d: 'В котёл можно класть 3 ингредиента.', cost: 120, g: 'cauldron' },
  { id: 'slot4', name: 'Большой котёл', d: 'В котёл можно класть 4 ингредиента.', cost: 420, need: 'slot3', rep: 30, g: 'cauldron' },
  { id: 'sign1', name: 'Вывеска', d: 'Каждый день на одного посетителя больше.', cost: 150, g: 'scroll' },
  { id: 'sign2', name: 'Резная вывеска', d: 'Ещё на одного посетителя больше.', cost: 380, need: 'sign1', rep: 40, g: 'scroll' },
  { id: 'herb', name: 'Договор с травником', d: 'Травы на рынке дешевле на четверть.', cost: 180, g: 'leaf' },
  { id: 'still', name: 'Перегонный куб', d: 'Главное свойство каждого зелья сильнее на 1.', cost: 300, rep: 25, g: 'alembic' },
  { id: 'book', name: 'Тетрадь рецептов', d: 'Кнопка «Подобрать»: самый дешёвый подходящий состав из ваших запасов.', cost: 200, g: 'book' },
  { id: 'cozy', name: 'Уютная лавка', d: 'Чаевые больше, репутация растёт быстрее.', cost: 240, rep: 20, g: 'candle' },
  { id: 'smug', name: 'Знакомый контрабандист', d: 'На рынке появляются редкие ингредиенты: драконья кровь, пепел феникса, звёздная пыль.', cost: 350, rep: 50, g: 'feather' },
];
const UPG = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// События дня (с 3-го дня, примерно через день)
const EVENTS = [
  { id: 'fair', name: 'Ярмарка', d: 'Все ингредиенты сегодня на 30 % дешевле.', g: 'coin' },
  { id: 'drought', name: 'Неурожай', d: 'Травы сегодня в полтора раза дороже.', g: 'dunes' },
  { id: 'plague', name: 'Поветрие', d: 'Многие ищут лечебные зелья и платят за них больше.', g: 'skull' },
  { id: 'tax', name: 'Сборщик податей', d: 'Утром забрал десятую часть золота.', g: 'coin' },
  { id: 'holiday', name: 'Праздник', d: 'Сегодня на два посетителя больше, и все щедрее.', g: 'star' },
  { id: 'trader', name: 'Бродячий торговец', d: 'Привёз редкий ингредиент — только сегодня и со скидкой.', g: 'person' },
  { id: 'frost', name: 'Заморозки', d: 'Все хотят согреться.', g: 'snow' },
  { id: 'rival', name: 'Новый конкурент', d: 'Через улицу открылась лавка — сегодня платят меньше.', g: 'tower' },
  { id: 'moon', name: 'Полнолуние', d: 'Сегодня просят зелья Света и Тьмы и платят за них больше.', g: 'moon' },
];
const EVT = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

const CUSTOMERS = [
  { name: 'Крестьянка', c: '#e8b860' }, { name: 'Кузнец', c: '#ff8a3a' }, { name: 'Стражник', c: '#bcc3cd' },
  { name: 'Купец', c: '#ffcc33' }, { name: 'Монах', c: '#c8a080' }, { name: 'Травница', c: '#7ad35a' },
  { name: 'Рыцарь', c: '#dfe6ee' }, { name: 'Бард', c: '#ff8ac8' }, { name: 'Охотник', c: '#96bc50' },
  { name: 'Моряк', c: '#5ab4e6' }, { name: 'Студент', c: '#a8c8ff' }, { name: 'Ведьма', c: '#a48ae6' },
  { name: 'Мельник', c: '#f0e8d8' }, { name: 'Пекарь', c: '#f0a826' }, { name: 'Звездочёт', c: '#fff0a0' },
];
const NEED = {
  '0+': ['чтобы согреться в дороге', 'от зимней стужи', 'для кузнечного горна', 'чтобы разжечь сырые дрова'],
  '0-': ['чтобы остудить жар', 'от летнего зноя', 'чтобы сбить лихорадку', 'для погреба, чтобы ничего не портилось'],
  '1+': ['чтобы подлечиться', 'от простуды', 'для больной коровы', 'чтобы быстрее заживали раны'],
  '1-': ['от крыс в амбаре', 'от сорняков на огороде', 'против волков у овчарни', 'от жуков в саду'],
  '2+': ['чтобы видеть в темноте', 'для ясной головы перед экзаменом', 'чтобы найти потерянное', 'чтобы сны были светлые'],
  '2-': ['чтобы стать незаметным', 'для тихой ночной охоты', 'чтобы спрятать клад', 'чтобы крепко уснуть'],
};

const SHOP_START_GOLD = 50;
const SHOP_DEBT = 80;      // долг больше этого — лавку закрывают
const ROYAL_PAY = 1500;
const ROYAL_REQ = [{ ax: 1, dir: 1, min: 9 }, { ax: 2, dir: 1, min: 6 }, { ax: 0, dir: 1, min: 2 }];

function shopNew(seed) {
  const S = {
    seed: seed || RND.int(1, 2 ** 30), day: 1, gold: SHOP_START_GOLD, rep: 10, inv: { romashka: 2, krapiva: 2, myata: 2, imbir: 2 },
    up: {}, phase: 'morning', ev: null, trader: null, orders: [], oi: 0, slots: [], today: shopToday(),
    royal: 0, royalAt: 0, fin: 0, closed: 0, served: 0, earned: 0,
  };
  return S;
}
function shopToday() { return { inc: 0, spent: 0, ok: 0, bad: 0, skip: 0, rent: 0, tax: 0, rep0: 0 }; }
function shopSanitize(s) {
  if (!s || typeof s !== 'object' || !Number.isFinite(s.day)) return shopNew();
  const S = shopNew(s.seed);
  for (const k of ['day', 'gold', 'rep', 'oi', 'royal', 'royalAt', 'fin', 'closed', 'served', 'earned']) if (Number.isFinite(+s[k])) S[k] = Math.round(+s[k]);
  S.rep = clamp(S.rep, 0, 100);
  S.day = Math.max(1, S.day);
  S.inv = {};
  if (s.inv) for (const k in s.inv) if (ING[k] && s.inv[k] > 0) S.inv[k] = Math.floor(s.inv[k]);
  S.up = {};
  if (s.up) for (const k in s.up) if (UPG[k]) S.up[k] = 1;
  S.phase = ['morning', 'day', 'evening'].includes(s.phase) ? s.phase : 'morning';
  S.ev = EVT[s.ev] ? s.ev : null;
  S.trader = ING[s.trader] ? s.trader : null;
  S.orders = Array.isArray(s.orders) ? s.orders.filter((o) => o && Array.isArray(o.req)) : [];
  S.slots = Array.isArray(s.slots) ? s.slots.filter((x) => ING[x]) : [];
  if (s.today) Object.assign(S.today, s.today);
  if (S.phase === 'day' && S.oi >= S.orders.length) S.phase = S.orders.length ? 'evening' : 'morning';
  return S;
}

const shopSlots = (S) => (S.up.slot4 ? 4 : S.up.slot3 ? 3 : 2);
function shopRent(day) { return Math.min(90, 10 + 4 * Math.floor((day - 1) / 3)); }
function shopVisitors(S) { return 3 + (S.up.sign1 ? 1 : 0) + (S.up.sign2 ? 1 : 0) + Math.min(3, Math.floor(S.rep / 30)) + (S.ev === 'holiday' ? 2 : 0); }
// Доступен ли ингредиент на рынке сегодня
function ingOpen(S, x) {
  if (x.kind === 'r') return (!!S.up.smug && S.rep >= x.rep) || S.trader === x.id;
  return S.rep >= x.rep;
}
const shopAvail = (S) => INGS.filter((x) => ingOpen(S, x));
// Цена сегодня: своя «погода» у каждого ингредиента (−20…+25 %), события и скидки
function ingPrice(S, x) {
  const r = seedRnd(S.seed * 31 + S.day * 997 + x.i * 13);
  let p = x.price * (0.8 + r() * 0.45);
  if (S.ev === 'fair') p *= 0.7;
  if (S.ev === 'drought' && x.kind === 'h') p *= 1.5;
  if (S.up.herb && x.kind === 'h') p *= 0.75;
  if (S.trader === x.id) p *= 0.8;
  return Math.max(1, Math.round(p));
}

// ---------- зелье ----------
function brewVec(ids, still) {
  const v = [0, 0, 0];
  for (const id of ids) { const x = ING[id]; if (x) for (let a = 0; a < 3; a++) v[a] += x.v[a]; }
  if (still && ids.length) {
    let best = -1;
    for (let a = 0; a < 3; a++) if (v[a] !== 0 && (best < 0 || Math.abs(v[a]) > Math.abs(v[best]))) best = a;
    if (best >= 0) v[best] += Math.sign(v[best]);
  }
  return v;
}
function potionName(v) {
  const ax = [0, 1, 2].filter((a) => Math.abs(v[a]) >= 2).sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]));
  if (!ax.length) return 'Мутная жижа';
  const adj = (a) => AX_ADJ[a][v[a] > 0 ? 0 : 1];
  if (ax.length === 1) return adj(ax[0]) + ' зелье';
  return adj(ax[0]) + ' ' + adj(ax[1]).toLowerCase() + ' зелье';
}
// Одно требование: {ax, dir, min} — «Свойство ≥ min»; {ax, dir, no: 1} — «без свойства» (в его сторону 0 или меньше)
const reqOk = (q, v) => (q.no ? v[q.ax] * q.dir <= 0 : v[q.ax] * q.dir >= q.min);
const orderOk = (o, v) => o.req.every((q) => reqOk(q, v));
const reqText = (q) => (q.no ? 'без ' + AX_GEN[q.ax][q.dir > 0 ? 0 : 1] : axName(q.ax, q.dir) + ' от ' + q.min);

// ---------- заказы ----------
function eventBias(S) { return S.ev === 'plague' ? '1+' : S.ev === 'frost' ? '0+' : S.ev === 'moon' ? (seedRnd(S.seed * 3 + S.day * 37)() < 0.5 ? '2+' : '2-') : null; }
function payMul(S, q) {
  let m = 1 + S.rep / 250;
  if (S.ev === 'rival') m *= 0.8;
  if (S.ev === 'holiday') m *= 1.1;
  if (S.ev === 'plague' && q.ax === 1 && q.dir > 0) m *= 1.3;
  if (S.ev === 'moon' && q.ax === 2) m *= 1.2;
  return m;
}
function genOrder(S, rnd, bias) {
  const pool = shopAvail(S);
  const slots = shopSlots(S);
  for (let tries = 0; tries < 60; tries++) {
    const k = rnd.int(2, slots);
    const ids = [];
    for (let i = 0; i < k; i++) ids.push(rnd.pick(pool).id);
    const v = brewVec(ids, false);
    const axes = [0, 1, 2].filter((a) => Math.abs(v[a]) >= 2).sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]) || rnd() - 0.5);
    if (!axes.length) continue;
    const main = axes[0];
    if (bias && tries < 40 && main + (v[main] > 0 ? '+' : '-') !== bias) continue;
    const slack = () => (rnd() < 0.55 ? 1 : 0);
    const req = [{ ax: main, dir: Math.sign(v[main]), min: Math.max(2, Math.abs(v[main]) - slack()) }];
    if (S.day >= 3 && axes[1] !== undefined && rnd() < 0.5) {
      const a = axes[1];
      req.push({ ax: a, dir: Math.sign(v[a]), min: Math.max(1, Math.abs(v[a]) - slack()) });
    }
    if (S.day >= 2 && rnd() < 0.4) {
      const rest = [0, 1, 2].filter((a) => !req.some((q) => q.ax === a));
      const a = rnd.pick(rest);
      const dir = v[a] > 0 ? -1 : v[a] < 0 ? 1 : (rnd() < 0.5 ? 1 : -1);
      req.push({ ax: a, dir, no: 1 });
    }
    // цена — от самого дешёвого состава по обычным ценам рынка, а не от того, что выпало случайно
    const o0 = { req };
    const cheap = shopCheapest(S, o0, true, true);
    if (!cheap) continue;
    const strength = sum(req.map((q) => q.min || 0));
    const pay = Math.round((cheap.c * (1.55 + rnd() * 0.45) + 1.5 * strength + 2) * payMul(S, req[0]));
    const who = rnd.int(0, CUSTOMERS.length - 1);
    const n1 = NEED[req[0].ax + (req[0].dir > 0 ? '+' : '-')];
    let txt = 'Мне нужно зелье ' + rnd.pick(n1);
    if (req[1] && !req[1].no) txt += ' — и ' + rnd.pick(NEED[req[1].ax + (req[1].dir > 0 ? '+' : '-')]);
    txt += '.';
    return { who, txt, req, pay, k };
  }
  // запасной простой заказ
  return { who: 0, txt: 'Мне нужно зелье, чтобы подлечиться.', req: [{ ax: 1, dir: 1, min: 2 }], pay: 18, k: 2 };
}
function royalOrder() {
  return { who: -1, royal: 1, txt: 'Королю нужен эликсир: сильная Жизнь, ясный Свет и немного тепла. Заплатим щедро — и назовём вас придворным алхимиком.', req: ROYAL_REQ.map((q) => ({ ...q })), pay: ROYAL_PAY, k: 4 };
}
// Королевский заказ приходит только в день, когда его можно сварить из того, что продаётся (редкое — у контрабандиста или заезжего торговца)
const royalReady = (S) => !S.fin && S.up.slot4 && S.rep >= 60 && S.day >= 10 && S.day >= S.royalAt && !!shopCheapest(S, royalOrder(), true, true);

// ---------- ход дня ----------
// Утро: событие дня, торговец, налог. Вызывается при переходе на новый день (и для первого дня).
function shopMorning(S) {
  const r = seedRnd(S.seed * 7 + S.day * 101);
  S.ev = null; S.trader = null;
  S.today = shopToday();
  S.today.rep0 = S.rep;
  if (S.day >= 3 && r() < 0.5) S.ev = r.pick(EVENTS).id;
  if (S.ev === 'trader') S.trader = r.pick(INGS.filter((x) => x.kind === 'r')).id;
  if (S.ev === 'tax' && S.gold > 0) { const t = Math.max(5, Math.round(S.gold * 0.1)); S.gold -= t; S.today.tax = t; }
  S.phase = 'morning';
  S.orders = []; S.oi = 0; S.slots = [];
}
// Открыть лавку: очередь посетителей
function shopOpen(S, rnd) {
  rnd = rnd || seedRnd(S.seed * 13 + S.day * 7919);
  const n = shopVisitors(S);
  const bias = eventBias(S);
  S.orders = [];
  if (royalReady(S)) S.orders.push(royalOrder());
  while (S.orders.length < n) S.orders.push(genOrder(S, rnd, bias && rnd() < 0.6 ? bias : null));
  S.oi = 0; S.slots = []; S.phase = 'day';
}
const shopCur = (S) => (S.phase === 'day' ? S.orders[S.oi] || null : null);
function shopBuy(S, id, n) {
  const x = ING[id];
  n = n || 1;
  if (!x || !ingOpen(S, x)) return { ok: false, why: 'Этого сегодня нет на рынке' };
  const p = ingPrice(S, x) * n;
  if (S.gold < p) return { ok: false, why: 'Не хватает золота' };
  S.gold -= p; S.today.spent += p;
  S.inv[id] = (S.inv[id] || 0) + n;
  return { ok: true, p };
}
function shopUpgrade(S, id) {
  const u = UPG[id];
  if (!u || S.up[id]) return { ok: false, why: 'Уже есть' };
  if (u.need && !S.up[u.need]) return { ok: false, why: 'Сначала — «' + UPG[u.need].name + '»' };
  if ((u.rep || 0) > S.rep) return { ok: false, why: 'Нужна репутация ' + u.rep };
  if (S.gold < u.cost) return { ok: false, why: 'Не хватает золота' };
  S.gold -= u.cost; S.today.spent += u.cost; S.up[id] = 1;
  return { ok: true };
}
// Положить ингредиент из запасов в котёл / вынуть
function shopPut(S, id) {
  const used = S.slots.filter((x) => x === id).length;
  if (S.slots.length >= shopSlots(S) || (S.inv[id] || 0) <= used) return false;
  S.slots.push(id); return true;
}
function shopTake(S, i) { if (i >= 0 && i < S.slots.length) S.slots.splice(i, 1); }
// Сварить и отдать текущему посетителю
function shopBrew(S) {
  const o = shopCur(S);
  if (!o || S.slots.length < 2) return null;
  const v = brewVec(S.slots, !!S.up.still);
  for (const id of S.slots) { S.inv[id]--; if (!S.inv[id]) delete S.inv[id]; }
  const name = potionName(v);
  const ok = orderOk(o, v);
  let pay = 0, tip = 0, dRep;
  if (ok) {
    const main = o.req[0];
    if (!o.royal && v[main.ax] * main.dir >= main.min + 2) tip = Math.round(o.pay * (S.up.cozy ? 0.3 : 0.2));
    pay = o.pay + tip;
    S.gold += pay; S.today.inc += pay; S.today.ok++; S.served++; S.earned += pay;
    dRep = o.royal ? 10 : (tip || S.up.cozy ? 2 : 1);
    if (o.royal) S.fin = 1;
  } else {
    dRep = o.royal ? -5 : -4;
    S.today.bad++;
    if (o.royal) S.royalAt = S.day + 3;
  }
  S.rep = clamp(S.rep + dRep, 0, 100);
  S.slots = [];
  S.oi++;
  if (S.oi >= S.orders.length) shopEvening(S);
  return { ok, v, name, pay, tip, dRep, royal: !!o.royal };
}
function shopSkip(S) {
  const o = shopCur(S);
  if (!o) return;
  S.rep = clamp(S.rep - 2, 0, 100);
  if (o.royal) S.royalAt = S.day + 3;
  S.today.skip++;
  S.slots = [];
  S.oi++;
  if (S.oi >= S.orders.length) shopEvening(S);
}
function shopEvening(S) {
  const rent = shopRent(S.day);
  S.gold -= rent; S.today.rent = rent;
  S.phase = 'evening';
  if (S.gold < -SHOP_DEBT) S.closed = 1;
}
function shopNextDay(S) {
  if (S.phase !== 'evening' || S.closed) return;
  S.day++;
  shopMorning(S);
}

// Самый дешёвый состав из имеющегося (или из рынка, если market): перебор наборов по 2…slots ингредиентов
// base — по обычным ценам (без погоды дня и скидок): так считается плата за заказ.
// Перебор с отсечением: ингредиенты по возрастанию цены, ветку бросаем, как только она дороже лучшего найденного.
function shopCheapest(S, o, market, base) {
  const slots = shopSlots(S);
  const cost = (id) => (market && !base ? ingPrice(S, ING[id]) : ING[id].price);
  const ids = (market ? shopAvail(S).map((x) => x.id) : Object.keys(S.inv).filter((k) => S.inv[k] > 0))
    .map((id) => ({ id, c: cost(id) })).sort((a, b) => a.c - b.c);
  const still = !!S.up.still;
  let best = null;
  const cur = [], v = [0, 0, 0];
  const rec = (start, c) => {
    if (best && c >= best.c) return;
    if (cur.length >= 2) {
      const w = still ? brewVec(cur, true) : v;
      if (orderOk(o, w)) { best = { c, ids: cur.slice() }; return; }
    }
    if (cur.length >= slots) return;
    for (let i = start; i < ids.length; i++) {
      const { id, c: ci } = ids[i];
      if (best && c + ci >= best.c) break;
      if (!market && cur.filter((x) => x === id).length >= S.inv[id]) continue;
      const x = ING[id].v;
      cur.push(id); v[0] += x[0]; v[1] += x[1]; v[2] += x[2];
      rec(i, c + ci);
      cur.pop(); v[0] -= x[0]; v[1] -= x[1]; v[2] -= x[2];
    }
  };
  rec(0, 0);
  return best;
}
