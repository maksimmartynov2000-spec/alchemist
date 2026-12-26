// ===================== «Головоломки»: экран =====================
// Состояние (alc:puz): { v: 2, stars: {L: 1…3}, free: {глава: решено сверх десяти}, cur, view: 'list' | 'level', fin }
// cur варки: { L, told: 1 — цель назвали прямо, s: {inv, vol}, moves, undos, hist: [{s, moves}], perm: {ключ правила: вещество под кляксой}, know: {то же, но уже выяснено} }
// cur склянок: { L, p: [что в склянке], log: [{i, j, out}], g: {'i:вещество': 1 — нет, 2 — да}, bad: неверных проверок, pick: выбранная склянка }
// До версии 12 уровни были другие (без v): звёзды начинаются заново — решение владельца от 22.12.2026.
let PUZ = null;
const BOT_L = 'АБВГДЕЖ';
// aid — запасные склянки (подарки дома): ещё один опыт (cur.plus) или одна отмена не в счёт
function puzNewState() { return { v: 2, stars: {}, free: {}, cur: null, view: 'list', fin: 0, aid: 0 }; }
function puzSanitize(p) {
  const out = puzNewState();
  if (!p || typeof p !== 'object' || p.v !== 2) return out;
  if (p.stars) for (const k in p.stars) if (+k >= 1 && +k <= PUZ_LAST && [1, 2, 3].includes(p.stars[k])) out.stars[k] = p.stars[k];
  if (p.free) for (let c = 1; c <= PUZ_CHAPTERS.length; c++) if (p.free[c] > 0) out.free[c] = Math.min(990, Math.round(p.free[c]) || 0);
  out.fin = p.fin ? 1 : 0;
  out.aid = clamp(Math.round(+p.aid) || 0, 0, 99);
  try { out.cur = puzCurOk(p.cur); } catch (e) { out.cur = null; }
  out.view = p.view === 'level' && out.cur ? 'level' : 'list';
  return out;
}
// Начатый уровень из хранилища: всё на месте и подходит к уровню — иначе начать его заново
function puzCurOk(c) {
  if (!c || !Number.isInteger(c.L) || c.L < 1 || (c.L > PUZ_LAST && (c.L < 1001 || c.L > PUZ_CHAPTERS.length * 1000 + 990))) return null;
  const lvl = puzLevel(c.L), ids = new Set(puzItems(lvl)), num = (x) => Math.max(0, Math.round(+x) || 0);
  if (lvl.kind === 'bot') {
    if (!Array.isArray(c.p) || c.p.length !== lvl.items.length || JSON.stringify(c.p.slice().sort()) !== JSON.stringify(lvl.items.slice().sort())) return null;
    const all = c.p.concat(lvl.help || []), log = (c.log || []).filter((e) => e.i < e.j && all[e.j] && botOut(lvl, all[e.i], all[e.j]) === e.out).map((e) => ({ i: e.i, j: e.j, out: e.out })), g = {};
    for (const k in c.g || {}) { const [i, id] = k.split(':'); if (c.p[i] && ids.has(id) && [1, 2].includes(c.g[k])) g[k] = c.g[k]; }
    return { L: c.L, p: c.p.slice(), log, g, bad: num(c.bad), pick: null, plus: Math.min(9, num(c.plus)) };
  }
  const st = (s) => { if (!s || !s.inv || Object.keys(s.inv).some((k) => !ids.has(k) || !(s.inv[k] > 0))) throw 0; const vol = {}; for (const k in s.vol || {}) { if (!s.inv[k] || s.vol[k].length !== s.inv[k]) throw 0; vol[k] = s.vol[k].slice(); } return { inv: { ...s.inv }, vol }; };
  const b = puzBlots(lvl), perm = {}, know = {};
  for (const q of b) { perm[q.k] = c.perm[q.k]; if (c.know && c.know[q.k] === perm[q.k]) know[q.k] = perm[q.k]; }
  if (JSON.stringify(Object.values(perm).sort()) !== JSON.stringify(b.map((q) => q.out).sort())) return null;
  return { L: c.L, told: c.told ? 1 : 0, s: st(c.s), moves: num(c.moves), undos: num(c.undos), hist: (c.hist || []).slice(-200).map((h) => ({ s: st(h.s), moves: num(h.moves) })), perm, know };
}
function savePuz() { store.set('puz', PUZ); }

// ---------- что открыто ----------
const puzFrom = (c) => (c - 1) * PUZ_N + 1;
const puzDone = (c) => { let n = 0; for (let L = puzFrom(c); L < puzFrom(c) + PUZ_N; L++) if (PUZ.stars[L]) n++; return n; };
const puzChOpen = (c) => c === 1 || puzDone(c - 1) >= PUZ_OPEN || puzDone(c) > 0;
// в главе доступны решённые и три первых нерешённых: один трудный уровень не запирает остальные
function puzOpenL(L) {
  if (L > 1000) return puzDone(puzCh(L)) === PUZ_N && L % 1000 === (PUZ.free[puzCh(L)] || 0) + 1;
  const c = puzCh(L);
  if (!puzChOpen(c)) return false;
  let miss = 0;
  for (let k = puzFrom(c); k < L; k++) if (!PUZ.stars[k]) miss++;
  return !!PUZ.stars[L] || miss < 3;
}
// куда ведёт «Дальше»: следующий нерешённый, потом пропущенные, потом свободная игра той же главы
function puzNextL(after) {
  const un = []; for (let L = 1; L <= PUZ_LAST; L++) if (!PUZ.stars[L] && puzOpenL(L)) un.push(L);
  if (after > 1000) return after % 1000 < 990 ? after + 1 : null;
  return un.find((L) => L > (after || 0)) || un[0] || (puzDone(puzCh(after || 1)) === PUZ_N ? puzCh(after || 1) * 1000 + (PUZ.free[puzCh(after || 1)] || 0) + 1 : null);
}
const puzName = (L) => (L > 1000 ? 'Свободная игра · ' + (L % 1000) : 'Уровень ' + L);

const starSvg = (cls) => '<svg class="' + cls + '" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l6.2 12.9 14.1 1.9-10.3 9.8 2.6 14L24 35.8 11.4 42.6l2.6-14L3.7 18.8l14.1-1.9z"/><path class="hi" d="M24 9.5l4.6 9.5 5 .7L24 24z"/></svg>';
const puzStarStr = (n) => [0, 1, 2].map((i) => starSvg('st' + (i < n ? ' on' : '') + ' s' + i)).join('');
const CLOCK = '<svg class="clk" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 5 4 6 5 9-1 3-5 4-5 9M17 3c0 5-4 6-5 9 1 3 5 4 5 9"/></svg>';
const BLOT = '<svg class="blot" viewBox="0 0 48 48" aria-hidden="true"><path d="M23 5c4-1 5 5 9 5s8-2 9 2-4 5-3 9 6 4 5 8-7 1-10 4 0 9-5 10-4-6-8-6-7 5-10 2 2-6 0-10-8-4-7-9 7-2 9-5 1-9 5-9 3-1 6-1z"/><circle cx="43" cy="37" r="2.4"/><circle cx="6" cy="10" r="1.9"/><circle cx="38" cy="44" r="1.5"/><text x="24" y="32">?</text></svg>';

TABS.puz = {
  render() {
    if (PUZ.view === 'level' && PUZ.cur) return puzLevel(PUZ.cur.L).kind === 'bot' ? botView() : puzLevelView();
    setTitle('Головоломки');
    const total = sum(Object.values(PUZ.stars)), go = PUZ.cur ? PUZ.cur.L : puzNextL(0);
    let html = tipHtml('p1', 'В каждой главе своё правило. Решили шесть уровней — открылась следующая глава. Три звезды — за самое короткое решение без отмен.') + '<div class="card row"><div class="grow"><div class="small muted">Звёзд</div><div style="font-family:var(--f-title);font-size:26px;color:var(--gold2)">' + total + ' <span class="small muted">из ' + PUZ_LAST * 3 + '</span></div></div>'
      + (go ? '<button type="button" class="btn pri" data-a="puzPlay" data-l="' + go + '">' + (PUZ.cur ? 'Продолжить' + (go < 1000 ? ' ' + go : '') : puzName(go)) + '</button>' : '') + '</div>';
    for (let c = 1; c <= PUZ_CHAPTERS.length; c++) {
      const from = puzFrom(c), open = puzChOpen(c), ch = PUZ_CHAPTERS[c - 1], done = puzDone(c);
      html += '<div class="chap card' + (open ? '' : ' far') + '"><div class="chap-h ' + chapSkin(c - 1) + '" aria-hidden="true"></div><div class="chap-t"><b class="seal" style="--c:' + CHAP_C[c - 1] + '">' + c + '</b><span class="grow">' + ch.name + '</span><span class="small muted nowrap">' + sum(Object.keys(PUZ.stars).filter((k) => puzCh(+k) === c).map((k) => PUZ.stars[k])) + ' из 30</span></div>'
        + '<div class="chap-d"><b>' + ch.rule + '.</b> ' + (open ? ch.d : 'Откроется, когда решите ' + PUZ_OPEN + ' уровней прошлой главы.') + '</div><div class="lvls">';
      for (let L = from; L < from + PUZ_N; L++) {
        const lock = !puzOpenL(L), st = PUZ.stars[L] || 0;
        html += '<button type="button" class="lv' + (lock ? ' lock' : '') + (L === go ? ' cur' : '') + (st ? ' win' : '') + '"' + (lock ? ' disabled' : ' data-a="puzPlay" data-l="' + L + '"') + '>' + (L === PUZ_FINAL ? med('star', '#ffd78a', 'xs') : L) + (st ? '<small>' + '★'.repeat(st) + '</small>' : '') + '</button>';
      }
      html += '</div>' + (done === PUZ_N ? '<button type="button" class="btn wide free" data-a="puzPlay" data-l="' + (c * 1000 + (PUZ.free[c] || 0) + 1) + '">Свободная игра' + (PUZ.free[c] ? '<span class="small muted"> · решено ' + PUZ.free[c] + '</span>' : '') + '</button>' : '') + '</div>';
    }
    $('#app').innerHTML = html;
  },
};

function puzStart(L, fresh) {
  const lvl = puzLevel(L);
  if (fresh || !PUZ.cur || PUZ.cur.L !== L) PUZ.cur = lvl.kind === 'bot' ? { L, p: RND.shuffle(lvl.items.slice()), log: [], g: {}, bad: 0, pick: null } : { L, s: puzS0(lvl), moves: 0, undos: 0, hist: [], perm: puzPerm(lvl, RND), know: {} };
  PUZ.view = 'level';
  PZ.arm = null; PZ.tell = 0;
  savePuz();
}
const PZ = { arm: null, tell: 0 }; // какая склянка ждёт второго касания «Вылить»; tell — ждёт второго касания «Назвать прямо»
ACT.puzPlay = (el) => { const L = +el.dataset.l; if (!puzOpenL(L)) return; sfx('tap'); nav(() => puzStart(L)); };
// назад к списку — на прежнее место; ушли по уровням далеко — туда, где последний из них
function puzBack(L) {
  L = L > 0 ? L : PUZ.cur && PUZ.cur.L;
  nav(() => { PUZ.view = 'list'; savePuz(); }, true);
  const el = $('#app .lv[data-l="' + L + '"]'), r = el && el.getBoundingClientRect();
  if (r && (r.top < $('.appbar').offsetHeight || r.bottom > $('.tabbar').getBoundingClientRect().top)) el.scrollIntoView({ block: 'center' });
}

// ---------- уровень варки ----------
const puzTip = (lvl) => tipHtml('p7', 'Загадка — об одном из веществ справа от стрелок. Нашли похожее — идите назад: из чего оно выходит? Коснитесь правила — смешаете.')
  || (lvl.L > 1 ? tipHtml('p2', 'Оба вещества слева тратятся, а часть правил — ловушки. Ошиблись — «Отменить».') : '')
  || (PUZ.cur && PUZ.cur.moves ? tipHtml('p11', 'Сомневаетесь, не зашли ли в тупик? Под правилами — «Ещё можно решить?». Путь не покажет, но скажет, сколько ходов отменить.') : '')
  || (lvl.cap ? tipHtml('p3', 'Сваренное занимает склянку, а их всего ' + lvl.cap + '. Нет свободной — не смешать. Вылить лишнее — два касания склянки.') : '')
  || (Object.keys(lvl.life).length ? tipHtml('p5', 'Число у песочных часов — сколько смешиваний вещество проживёт, прежде чем испортится. Запасы не портятся.') : '')
  || (lvl.also ? tipHtml('p9', 'Загадок две — нужно сварить и то, и другое. Готовое не тратьте: победа, когда обе цели стоят рядом.') : '')
  || (lvl.keep ? tipHtml('p10', 'Вещество со знаком ∞ не тратится: берите его в любое смешивание. Второе вещество тратится как обычно.') : '')
  || (puzBlots(lvl).length ? tipHtml('p6', 'Итог под кляксой узнаете, когда смешаете. Что там бывает — в списке над правилами. Везение не нужно.') : '');
// Цель: загадка на пергаменте; решённый уровень и «Назвать прямо» показывают название
function puzGoalHtml(C, lvl) {
  const known = PUZ.stars[C.L] || C.told, n = lvl.min;
  const st = '<div class="small"><span style="color:var(--gold2)">' + (C.told ? '★★' : '★★★') + '</span> <span class="muted">' + (puzBlots(lvl).length ? 'не больше ' + n + ' ' + plural(n, 'смешивания', 'смешиваний', 'смешиваний') : 'за ' + n + ' ' + plural(n, 'смешивание', 'смешивания', 'смешиваний')) + ' без отмен</span></div>';
  if (known) return '<div class="goal" style="margin-top:6px"><span class="aim" style="--c:' + PSUB[lvl.target].c + '">' + spCircle('#e8b85a') + medP(lvl.target, 'lg') + '</span><div class="grow"><div class="small muted">Получите</div><div class="t">' + esc(PSUB[lvl.target].name) + (lvl.goalN > 1 ? ' ×' + lvl.goalN : '') + '</div>' + st + '</div></div>';
  return '<div class="ask"><span class="med md" style="--c:#e8b85a"><b>?</b></span><div class="grow"><span class="rid-k">Сварите' + (lvl.goalN > 1 ? ' дважды' : '') + ' то, о чём загадка</span><span class="rid-t">' + esc(puzAsk(lvl)) + '</span></div></div>'
    + '<div class="row ask-b">' + st.replace('class="small"', 'class="small grow"') + '<button type="button" class="btn sm' + (PZ.tell ? ' warn' : '') + '" data-a="puzTell">' + (PZ.tell ? 'Минус звезда?' : 'Назвать прямо') + '</button></div>';
}
ACT.puzTell = () => { const C = PUZ.cur; if (!C || C.told) return; if (!PZ.tell) { PZ.tell = 1; sfx('tap'); render(); return; } PZ.tell = 0; C.told = 1; savePuz(); sfx('known'); render(); };
// Двойной заказ: обе цели рядом, готовая отмечена
function puzGoalTwo(C, lvl) {
  const known = PUZ.stars[C.L] || C.told, n = lvl.min, has = (id) => C.s.inv[id] > 0;
  const st = '<div class="small grow"><span style="color:var(--gold2)">' + (C.told ? '★★' : '★★★') + '</span> <span class="muted">за ' + n + ' ' + plural(n, 'смешивание', 'смешивания', 'смешиваний') + ' без отмен</span></div>';
  const ids = [lvl.target, lvl.also], ok = '<b class="done">✓</b>';
  if (known) return '<div class="small muted" style="margin-top:8px">Получите оба</div><div class="two">' + ids.map((id) => '<span class="tw' + (has(id) ? ' ok' : '') + '">' + medP(id, 'md') + '<span class="t">' + esc(PSUB[id].name) + (id === lvl.target && lvl.goalN > 1 ? ' ×' + lvl.goalN : '') + '</span>' + (has(id) ? ok : '') + '</span>').join('') + '</div>' + st;
  return ids.map((id, i) => '<div class="ask"><span class="med md" style="--c:#e8b85a"><b>' + (has(id) ? '✓' : i + 1) + '</b></span><div class="grow"><span class="rid-k">' + (has(id) ? 'Готово' : i ? 'И второе' : 'Сварите то, о чём загадка') + '</span><span class="rid-t">' + esc(puzAsk(lvl, id)) + '</span></div></div>').join('')
    + '<div class="row ask-b">' + st + '<button type="button" class="btn sm' + (PZ.tell ? ' warn' : '') + '" data-a="puzTell">' + (PZ.tell ? 'Минус звезда?' : 'Назвать прямо') + '</button></div>';
}
function puzLevelView() {
  const C = PUZ.cur, lvl = puzLevel(C.L), S = C.s;
  setTitle(puzName(C.L), puzBack);
  const ch = PUZ_CHAPTERS[puzCh(C.L) - 1], items = puzItems(lvl), won = puzWon(lvl, S), blots = puzBlots(lvl), split = !!lvl.cap || Object.keys(lvl.life).length > 0;
  const life = (id) => (lvl.life[id] ? '<span class="lf">' + CLOCK + lvl.life[id] + '</span>' : '');
  const side = lvl.rules.some((q) => q.n > 1 || lvl.life[q.out]); // справа от итога — «×2» и сколько проживёт; место одно у всех правил
  const cellHtml = (id, n, lf) => '<span class="pc">' + medP(id, 'sm') + (id === lvl.keep ? '<span class="inf">∞</span>' : '') + '<span class="nm">' + esc(PSUB[id].name) + '</span></span>' + (lf && side ? '<span class="qx">' + (n > 1 ? '<span class="x2">×' + n + '</span>' : '') + (lf ? life(id) : '') + '</span>' : '');
  const can = lvl.rules.map((q) => puzCan(lvl, S, q)), room = lvl.rules.map((q) => puzNoRoom(lvl, S, q));
  const rules = lvl.rules.map((q, i) => '<button type="button" class="rule' + (room[i] ? ' full' : '') + '" data-a="puzRule" data-i="' + i + '"' + ((can[i] || room[i]) && !won ? '' : ' disabled') + '>'
    + cellHtml(q.a, 1) + '<span class="p">+</span>' + cellHtml(q.b, 1) + '<span class="arr">→</span>' + (q.blot && !C.know[q.k] ? '<span class="pc">' + BLOT + '<span class="nm">клякса</span></span>' + (side ? '<span class="qx"></span>' : '') : cellHtml(puzOut(q, C.perm), q.n, 1)) + '</button>').join('');
  const iv = (id) => '<div class="iv" data-id="' + id + '">' + medP(id, 'md') + '<span class="n">' + (id === lvl.keep ? '∞' : S.inv[id]) + '</span><span class="nm">' + esc(PSUB[id].name) + '</span></div>';
  const raw = items.filter((id) => S.inv[id] > 0 && (!split || puzRaw(lvl, id)));
  // стол: каждая склянка отдельно, рядом — сколько ещё проживёт
  const table = split ? items.filter((id) => S.inv[id] > 0 && !puzRaw(lvl, id)).flatMap((id) => Array.from({ length: S.inv[id] }, (_, k) => [id, S.vol[id] ? S.vol[id][k] : 0])) : [];
  const slot = ([id, t], k) => '<' + (lvl.cap ? 'button type="button" data-a="puzPour" data-k="' + k + '"' : 'div') + ' class="iv fl' + (t === 1 ? ' last' : '') + (PZ.arm === k ? ' arm' : '') + '" data-id="' + id + '">' + medP(id, 'md') + (t ? '<span class="lf">' + CLOCK + t + '</span>' : '') + '<span class="nm">' + (PZ.arm === k ? 'Вылить?' : esc(PSUB[id].name)) + '</span></' + (lvl.cap ? 'button' : 'div') + '>';
  const free = lvl.cap ? Math.max(0, lvl.cap - table.length) : 0;
  const stuck = !won && !can.some(Boolean) ? (room.some(Boolean) ? 'Свободной склянки нет: вылейте лишнее или отмените ход.' : 'Тупик: смешивать больше нечего. Отмените ход или начните заново.') : '';
  const left = blots.filter((q) => !C.know[q.k]).map((q) => q.out).sort();
  $('#app').innerHTML = puzTip(lvl)
    + '<div class="puz2"><div>'
    + '<div class="card pgoal"><div class="small muted pch">' + ch.name + ' · ' + ch.rule.toLowerCase() + (C.L === PUZ_FINAL ? ' · финал' : '') + '</div>' + (lvl.also ? puzGoalTwo : puzGoalHtml)(C, lvl) + '</div>'
    + '<div class="card pst"><div class="row pst-h"><div class="grow"><div class="small muted">Смешиваний</div><div class="nowrap"><b>' + C.moves + '</b>' + (PUZ.stars[C.L] ? ' <span class="small" style="color:var(--gold2)">' + '★'.repeat(PUZ.stars[C.L]) + '</span>' : '') + '</div></div>'
    + '<button type="button" class="btn sm" data-a="puzUndo"' + (C.hist.length ? '' : ' disabled') + '>Отменить</button><button type="button" class="btn sm" data-a="puzRestart"' + (C.moves || C.undos || C.hist.length ? '' : ' disabled') + '>Заново</button></div>'
    + (PUZ.aid && C.undos ? '<button type="button" class="btn wide aid" style="margin:0 0 12px" data-a="puzAid"><span>Запасная склянка · ' + PUZ.aid + '<small>одна отмена не в счёт</small></span></button>' : '')
    + '<div class="small muted plab">' + (split ? 'Запасы на полке' : 'Есть сейчас') + '</div><div class="inv cabs"' + (split ? '' : ' id="pInv"') + '>' + (raw.length ? raw.map(iv).join('') : '<span class="muted">Ничего не осталось</span>') + '</div>'
    + (split ? '<div class="small muted plab tl">' + (lvl.cap ? 'На столе · склянок ' + lvl.cap : 'На столе') + '</div><div class="inv table" id="pInv">' + table.map(slot).join('') + Array(free).fill('<div class="iv fl none"><i class="ring"></i><span class="nm">пусто</span></div>').join('') + (!table.length && !lvl.cap ? '<span class="muted small">Пока пусто</span>' : '') + '</div>' : '')
    + (stuck ? '<div class="card dead" style="margin-top:12px;box-shadow:none">' + stuck + '</div>' : '')
    + '</div></div>'
    + '<div class="card"><div class="small muted" style="margin-bottom:8px">Правила — коснитесь, чтобы смешать. ' + (lvl.keep ? 'Тратится всё, кроме вещества со знаком ∞' : 'Оба вещества слева тратятся') + '</div>'
    + (blots.length ? '<div class="under">' + (left.length ? '<span class="small muted">Под кляксами' + (blots.length > left.length ? ' осталось' : '') + '</span>' + left.map((id) => '<span class="pill">' + medP(id, 'xs') + esc(PSUB[id].name) + life(id) + '</span>').join('') : '<span class="small muted">Все кляксы разгаданы</span>') + '</div>' : '')
    + '<div class="rules">' + rules + '</div>' + (won ? '' : '<button type="button" class="btn wide way" data-a="puzWayGo"' + (C.moves ? '' : ' disabled') + '>Ещё можно решить?</button>') + '</div></div>';
}
// «Ещё можно решить?» — да или сколько ходов назад это было можно; самого пути не показывает, звёзд не стоит
ACT.puzWayGo = () => {
  const C = PUZ.cur, lvl = puzLevel(C.L), n = puzWay(lvl, C.s, C.know, C.hist), sure = puzBlots(lvl).length;
  sfx(n ? 'fail' : 'known');
  toast(!n ? (sure ? 'Да, отсюда цель выйдет наверняка' : 'Да, отсюда цель ещё можно получить') : n > 0 ? (sure ? 'Наверняка уже не выйдет. ' : 'Отсюда уже не выйдет. ') + 'Отмените ' + n + ' ' + plural(n, 'ход', 'хода', 'ходов') : 'Отсюда уже не выйдет. Начните заново', 3600);
};
ACT.puzRule = (el) => {
  const C = PUZ.cur, lvl = puzLevel(C.L), q = lvl.rules[+el.dataset.i];
  if (!q || puzWon(lvl, C.s)) return;
  if (puzNoRoom(lvl, C.s, q)) { sfx('fail'); toast('Свободной склянки нет — вылейте лишнее'); return; }
  if (!puzCan(lvl, C.s, q)) return;
  const out = puzOut(q, C.perm), news = q.blot && !C.know[q.k];
  C.hist.push({ s: C.s, moves: C.moves });
  const t = puzApply(lvl, C.s, q, out), lost = t.lost; delete t.lost;
  C.s = t; C.moves++; PZ.arm = null; PZ.tell = 0;
  if (news) { C.know[q.k] = out; const left = puzBlots(lvl).filter((x) => !C.know[x.k]); if (left.length === 1) C.know[left[0].k] = C.perm[left[0].k]; }
  savePuz();
  sfx(news ? 'known' : q.n > 1 ? 'merge' : 'bubble');
  const to = $$('#app .rule[data-i="' + el.dataset.i + '"] .pc').pop(), from = to && to.firstChild.getBoundingClientRect(); // итог справа от стрелки: оттуда вещество и летит
  render();
  const iv = $('#pInv .iv[data-id="' + out + '"]:last-of-type') || $('#pInv .iv[data-id="' + out + '"]');
  if (iv) {
    const m = iv.querySelector('.med'), hit = () => { m.style.opacity = ''; if (!m.isConnected) return; iv.classList.add('flash'); burst(m, PSUB[out].c, 9, 44); };
    if (RM()) hit(); else { m.style.opacity = '0'; flyMed(from, m, medP(out, 'md'), 300).then(hit); }
  }
  if (puzWon(lvl, C.s)) { setTimeout(puzWin, 450); return; }
  if (lost.length) { sfx('burn'); toast('Испортилось: ' + lost.map((id) => PSUB[id].name).join(', ')); } else if (news) toast('Под кляксой — ' + PSUB[out].name);
  if (!lvl.rules.some((r) => puzCan(lvl, C.s, r))) sfx('fail');
};
// вылить: первое касание спрашивает, второе выливает
ACT.puzPour = (el) => {
  const C = PUZ.cur, k = +el.dataset.k, lvl = puzLevel(C.L);
  if (puzWon(lvl, C.s)) return;
  if (PZ.arm !== k) { PZ.arm = k; sfx('tap'); render(); return; }
  PZ.arm = null;
  C.hist.push({ s: C.s, moves: C.moves }); C.s = puzDump(C.s, el.dataset.id);
  savePuz(); sfx('burn'); render();
};
ACT.puzAid = () => { const C = PUZ.cur; if (!C || !(PUZ.aid > 0)) return; if (puzLevel(C.L).kind === 'bot') C.plus = (C.plus || 0) + 1; else if (C.undos > 0) C.undos--; else return; PUZ.aid--; savePuz(); sfx('clink'); render(); };
ACT.puzUndo = () => { const C = PUZ.cur; if (!C.hist.length) return; const h = C.hist.pop(); C.s = h.s; C.moves = h.moves; C.undos++; PZ.arm = null; savePuz(); sfx('tap'); render(); };
ACT.puzRestart = () => { sfx('tap'); puzStart(PUZ.cur.L, true); render(); };

// ---------- показ победы ----------
function puzWinShow(L, st, art, c, text, name) {
  PZ.arm = null;
  if (L > 1000) PUZ.free[puzCh(L)] = L % 1000; else PUZ.stars[L] = Math.max(PUZ.stars[L] || 0, st);
  const c0 = puzCh(L), opened = L < 1000 && c0 < PUZ_CHAPTERS.length && puzDone(c0) === PUZ_OPEN && !puzDone(c0 + 1) && PUZ.said !== c0 + 1;
  if (opened) PUZ.said = c0 + 1;
  PUZ.cur = null;
  const fin = L === PUZ_FINAL && !PUZ.fin;
  if (fin) PUZ.fin = 1;
  savePuz();
  const nx = puzNextL(L);
  showOver('<div class="ov-kick">' + (fin ? 'Великое делание' : L > 1000 ? 'Решено' : 'Уровень ' + L + ' решён') + '</div>'
    + '<div class="ov-glow ov-pop" style="--c:' + c + '">' + art + '</div>'
    + (name ? '<div class="ov-name">' + esc(name) + '</div>' : '') + '<div class="stars">' + puzStarStr(st) + '</div>'
    + '<div class="ov-rec">' + text + '</div>'
    + (fin ? '<div class="ov-d">Великий магистерий получен. Но заказы не кончились: впереди ещё две главы, а в пройденных до конца ждёт свободная игра.</div>' : opened ? '<div class="ov-d">Открылась глава «' + PUZ_CHAPTERS[c0].name + '»: ' + PUZ_CHAPTERS[c0].rule.toLowerCase() + '.</div>' : '')
    + '<div class="btns" style="width:100%;margin-top:10px"><button type="button" class="btn" data-a="puzToList" data-l="' + L + '">К уровням</button>' + (L < 1000 ? '<button type="button" class="btn" data-a="puzAgain" data-l="' + L + '">Ещё раз</button>' : '') + (nx ? '<button type="button" class="btn pri" data-a="puzNextGo" data-l="' + nx + '">Дальше</button>' : '') + '</div>',
  () => { if (PUZ.view === 'level' && !PUZ.cur) puzBack(); }, fin ? 'final' : 'win');
}
function puzWin() {
  const C = PUZ.cur; if (!C || !C.s) return;
  const lvl = puzLevel(C.L), st = Math.min(C.told ? 2 : 3, puzStars(lvl, C.moves, C.undos)), sure = puzBlots(lvl).length;
  puzWinShow(C.L, st, lvl.also ? '<span class="twin">' + medP(lvl.target, 'lg') + medP(lvl.also, 'lg') + '</span>' : medP(lvl.target, 'xl'), PSUB[lvl.target].c, C.moves + ' ' + plural(C.moves, 'смешивание', 'смешивания', 'смешиваний') + (C.moves > lvl.min ? ' — ' + (sure ? 'хватает ' : 'можно за ') + lvl.min : C.undos ? ' — короче нельзя, но были отмены' : C.told ? ' — короче нельзя, но цель назвали прямо' : sure ? ' — точный расчёт' : ' — кратчайший путь'), PSUB[lvl.target].name + (lvl.also ? ' и ' + PSUB[lvl.also].name : ''));
}
ACT.puzToList = (el) => { closeOverSilently(); puzBack(+el.dataset.l); };
ACT.puzAgain = (el) => { closeOverSilently(); puzStart(+el.dataset.l, true); render(); };
ACT.puzNextGo = (el) => { closeOverSilently(); nav(() => puzStart(+el.dataset.l)); };
function closeOverSilently() { overCb = null; closeOver(); }

// ---------- склянки без этикеток ----------
const botGlass = (c, ltr) => '<svg class="bot" viewBox="0 0 48 60" aria-hidden="true"><path class="bg" d="M19 5h10v14l10 25c2 6-1 11-7 11H16c-6 0-9-5-7-11l10-25z"/><path fill="' + c + '" d="M14.5 33h19l4.3 11.5c1.3 4.5-.8 8-5.3 8H15.5c-4.5 0-6.6-3.5-5.3-8z" opacity=".85"/><path class="hl" d="M21 20l-8 20"/><path class="ck" d="M18 2h12v5H18z"/><text x="24" y="48">' + ltr + '</text></svg>';
function botView() {
  const C = PUZ.cur, lvl = puzLevel(C.L), N = lvl.items.length, ch = PUZ_CHAPTERS[puzCh(C.L) - 1];
  setTitle(puzName(C.L), puzBack);
  const cnt = {}; lvl.items.forEach((id) => { cnt[id] = (cnt[id] || 0) + 1; });
  const kinds = puzItems(lvl).filter((id) => cnt[id]);
  const yes = (i) => kinds.find((id) => C.g[i + ':' + id] === 2), ready = Array.from({ length: N }, (_, i) => yes(i)).every(Boolean);
  const lim = lvl.lim + (C.plus || 0), over = C.log.length >= lim;
  const bottle = (i) => { const help = i === N, y = help ? lvl.help : yes(i), d = botDose(lvl, C.log, i) + (C.plus || 0), dry = d < 1;
    return '<button type="button" class="btl' + (C.pick === i ? ' sel' : '') + (help ? ' help' : '') + '" data-a="botPick" data-i="' + i + '"' + (dry || over ? ' disabled' : '') + '>' + botGlass(help ? PSUB[lvl.help].c : '#a89880', help ? '' : BOT_L[i]) + '<span class="nm">' + (y ? esc(PSUB[y].name) : '?') + '</span>' + (y ? medP(y, 'xs') : '') + (lvl.dose ? '<span class="ds">' + (help ? '' : '<i></i>'.repeat(Math.max(0, d)) + '<i class="o"></i>'.repeat(lvl.dose - Math.max(0, d))) + '</span>' : '') + '</button>'; };
  const nameOf = (i) => (i === N ? esc(PSUB[lvl.help].name) : BOT_L[i]);
  $('#app').innerHTML = (tipHtml('p4', 'Коснитесь двух склянок — смешаете по капле и увидите, что вышло. В таблице отмечайте: ✕ — не может быть, ✓ — точно оно.') || tipHtml('p8', 'Под склянками — приметы: что видно и чем пахнет. О каком веществе из списка это сказано? Догадку проверьте опытом.'))
    + '<div class="puz2"><div>'
    + '<div class="card"><div class="small muted">' + ch.name + ' · ' + ch.rule.toLowerCase() + '</div><div class="t bot-t">Что в какой склянке?</div><div class="small"><span style="color:var(--gold2)">★★★</span> <span class="muted">— не больше ' + lvl.par + ' ' + plural(lvl.par, 'опыта', 'опытов', 'опытов') + ' и верно с первой проверки</span></div>'
    + '<div class="btls n' + (N + (lvl.help ? 1 : 0)) + '">' + Array.from({ length: N + (lvl.help ? 1 : 0) }, (_, i) => bottle(i)).join('') + '</div>'
    + '<div class="notes">' + C.p.map((_, i) => [i, botNote(lvl, C.p, i)]).filter((x) => x[1]).map(([i, t]) => '<div class="nt"><b>' + BOT_L[i] + '</b><span>' + esc(t) + '</span></div>').join('') + '<div class="small muted">Остальные закопчены — не разглядеть.</div></div>'
    + '<div class="row"><div class="grow small muted">Опытов: <b style="color:var(--text)">' + C.log.length + '</b> из ' + lim + (lvl.dose ? ' · содержимого хватит на ' + (lvl.dose + (C.plus || 0)) + ' в каждой' : '') + '</div><button type="button" class="btn sm" data-a="puzRestart"' + (C.log.length || C.bad ? '' : ' disabled') + '>Заново</button></div>'
    + (C.log.length ? '<div class="blog">' + C.log.map((e, k) => '<button type="button" class="ble" data-a="botWhyGo" data-i="' + k + '"><b>' + nameOf(e.i) + ' + ' + nameOf(e.j) + '</b>' + (e.out ? '<span class="arr">→</span>' + medP(e.out, 'xs') + '<span>' + esc(PSUB[e.out].name) + '</span>' : '<span class="muted">— ничего</span>') + '<i class="q">?</i></button>').join('') + '</div>' : '')
    + (over ? '<div class="small muted" style="margin-top:8px">Опыты кончились. Отвечайте по тому, что узнали, или начните заново.</div>' + (PUZ.aid && (C.plus || 0) < 9 && C.log.length < N * (N - 1) / 2 + (lvl.help ? N : 0) ? '<button type="button" class="btn wide aid" style="margin-top:10px" data-a="puzAid"><span>Запасная склянка · ' + PUZ.aid + '<small>ещё один опыт</small></span></button>' : '') : '')
    + '</div></div><div>'
    + '<div class="card"><div class="small muted" style="margin-bottom:8px">Что с чем смешивается. Остальные пары — ничего не выйдет</div><div class="rules mini">'
    + lvl.rules.map((q) => '<div class="rule' + ([q.a, q.b, q.out].map((x) => PSUB[x].name).join('').length > 25 ? ' lng' : '') + '">' + medP(q.a, 'xs') + '<span class="nm">' + esc(PSUB[q.a].name) + '</span><span class="p">+</span>' + medP(q.b, 'xs') + '<span class="nm">' + esc(PSUB[q.b].name) + '</span><span class="arr">→</span>' + medP(q.out, 'xs') + '<span class="nm">' + esc(PSUB[q.out].name) + '</span></div>').join('') + '</div></div>'
    + '<div class="card"><div class="grid-b" style="--n:' + N + '"><span></span>' + Array.from({ length: N }, (_, i) => '<b class="gh">' + BOT_L[i] + '</b>').join('')
    + kinds.map((id) => '<span class="gn">' + medP(id, 'xs') + '<span>' + esc(PSUB[id].name) + (cnt[id] > 1 ? ' ×' + cnt[id] : '') + '</span></span>' + Array.from({ length: N }, (_, i) => { const v = C.g[i + ':' + id]; return '<button type="button" class="gc' + (v === 1 ? ' no' : v === 2 ? ' ok' : '') + '" data-a="botMark" data-k="' + i + ':' + id + '" aria-label="' + BOT_L[i] + ', ' + esc(PSUB[id].name) + '">' + (v === 1 ? '✕' : v === 2 ? '✓' : '') + '</button>'; }).join('')).join('') + '</div>'
    + '<button type="button" class="btn pri wide" style="margin-top:12px" data-a="botCheck"' + (ready ? '' : ' disabled') + '>' + (ready ? 'Проверить' : 'Отметьте ✓ для каждой склянки') + '</button></div></div></div>';
}
ACT.botPick = (el) => {
  const C = PUZ.cur, lvl = puzLevel(C.L), i = +el.dataset.i;
  if (C.pick === null || C.pick === undefined) { C.pick = i; sfx('tap'); render(); return; }
  if (C.pick === i) { C.pick = null; render(); return; }
  const a = Math.min(i, C.pick), b = Math.max(i, C.pick), all = C.p.concat(lvl.help || []);
  C.pick = null;
  if (C.log.some((e) => e.i === a && e.j === b)) { render(); toast('Это уже пробовали — ответ в записях'); return; }
  const out = botOut(lvl, all[a], all[b]);
  C.log.push({ i: a, j: b, out });
  savePuz(); sfx(out ? 'bubble' : 'fail'); render();
  const row = [...document.querySelectorAll('.ble')].pop();
  if (row) { row.classList.add('flash'); if (out) burst(row.querySelector('.med'), PSUB[out].c, 9, 40); }
};
// что следует из опыта: из каких пар такое выходит. Кто из них где — решает игрок
const botName = (lvl, i) => (i === lvl.items.length ? PSUB[lvl.help].name : BOT_L[i]);
ACT.botWhyGo = (el) => {
  const C = PUZ.cur, lvl = puzLevel(C.L), e = C.log[+el.dataset.i], a = botName(lvl, e.i), b = botName(lvl, e.j), nm = (x) => PSUB[x].name;
  const pairs = (l) => l.map(([x, y]) => '<div class="logr">' + medP(x, 'sm') + medP(y, 'sm') + '<div class="grow"><b>' + esc(nm(x)) + ' + ' + esc(nm(y)) + '</b></div></div>').join('');
  sfx('tap');
  openSheet('Опыт ' + a + ' + ' + b, e.out ? '<p style="margin-top:0">Вышло «' + esc(nm(e.out)) + '». Такое бывает только из ' + (botFrom(lvl, e.out).length > 1 ? 'этих пар' : 'этой пары') + ':</p>' + pairs(botFrom(lvl, e.out)) + '<p class="muted">Значит, ' + a + ' и ' + b + ' — ' + (botFrom(lvl, e.out).length > 1 ? 'одна из них' : 'эти двое') + '. Кто где, скажет опыт с третьей склянкой.</p>'
    : '<p style="margin-top:0">Ничего не вышло. Значит, ' + a + ' и ' + b + ' — точно не из этих пар:</p>' + pairs(botFrom(lvl)) + '<p class="muted">Узнаете, что в одной из них, — сразу вычеркнете кое-что для другой.</p>');
};
ACT.botMark = (el) => {
  const C = PUZ.cur, k = el.dataset.k, i = k.split(':')[0], v = ((C.g[k] || 0) + 1) % 3;
  if (v === 2) for (const x in C.g) if (x.split(':')[0] === i && C.g[x] === 2) delete C.g[x]; // в склянке — одно вещество
  if (v) C.g[k] = v; else delete C.g[k];
  savePuz(); sfx('tap'); render();
};
ACT.botCheck = () => {
  const C = PUZ.cur, lvl = puzLevel(C.L), ans = C.p.map((_, i) => lvl.items.find((id) => C.g[i + ':' + id] === 2));
  if (ans.some((x) => !x)) return;
  const need = lvl.items.slice().sort().join(), has = ans.slice().sort().join();
  if (need !== has) { const id = lvl.items.find((x) => ans.filter((y) => y === x).length !== lvl.items.filter((y) => y === x).length); sfx('fail'); toast(PSUB[id].name + ': отмечено ' + ans.filter((y) => y === id).length + ', а таких склянок ' + lvl.items.filter((y) => y === id).length); return; }
  // ответ спорит с уже сделанным опытом — это видно и без проверки: в ошибки не идёт
  const cl = botClash(lvl, C.log, ans);
  if (cl) { const all = ans.concat(lvl.help || []), must = botOut(lvl, all[cl.i], all[cl.j]); sfx('fail'); toast('Спорит с опытом ' + botName(lvl, cl.i) + ' + ' + botName(lvl, cl.j) + ': при таких отметках вышло бы ' + (must ? '«' + PSUB[must].name + '»' : '«ничего»') + (cl.out ? ', а вышло «' + PSUB[cl.out].name + '»' : ', а не вышло ничего'), 5200); return; }
  if (ans.join() !== C.p.join()) { C.bad++; savePuz(); sfx('fail'); render(); toast('Опытам не противоречит, но в склянках другое. Нужен ещё опыт или примета', 4200); return; }
  const n = C.log.length, st = botStars(lvl, n, C.bad);
  puzWinShow(C.L, st, '<span class="wbots">' + C.p.map((id, i) => botGlass(PSUB[id].c, BOT_L[i])).join('') + '</span>', '#e8b85a', n + ' ' + plural(n, 'опыт', 'опыта', 'опытов') + (C.bad ? ', проверок: ' + (C.bad + 1) : n > lvl.par ? ' — с приметами хватает ' + lvl.par : ' — нос и глаз не подвели'));
};
