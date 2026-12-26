// ===================== «Слияние»: выбор режима и поход к печи (экран) =====================
// alc:quest — начатый поход; alc:mqBest — { wins: {жар: побед}, far: дальше всего (этапов пройдено), runs, ups: {id: 1 — встречалось}, heat: выбранный жар, gift: усилений в дорогу из дома }
// MG.view: 'hub' — выбор режима, 'end' — игра на рекорд, 'run' — поход
const MQ = { g: null, best: { wins: {}, far: 0, runs: 0, ups: {}, heat: 1, gift: 0 }, arm: null, from: null, ask: 0 }; // ask — которая просьба печи на полосе
function saveQuest() { store.set('quest', MQ.g); store.set('mqBest', MQ.best); store.set('mgView', MG.view); }
function questLoad() {
  MQ.g = mqSanitize(store.get('quest', null));
  if (MQ.g && MQ.g.over) MQ.g = null;
  const b = store.get('mqBest', null) || {}, n = (x, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+x) || lo));
  const wins = {}; for (let h = 1; h <= 5; h++) if (b.wins && b.wins[h] > 0) wins[h] = n(b.wins[h], 1, 1e6);
  const ups = {}; for (const u of MQ_UPS) if (b.ups && b.ups[u.id]) ups[u.id] = 1;
  MQ.best = { wins, far: n(b.far, 0, MQ_N), runs: n(b.runs, 0, 1e6), ups, heat: 1, gift: n(b.gift, 0, 99) };
  MQ.best.heat = n(b.heat, 1, mqHeatMax());
  const v = store.get('mgView', 'hub');
  MG.view = v === 'end' || (v === 'run' && MQ.g) ? v : 'hub';
}
const mqHeatMax = () => { let h = 1; while (h < 5 && MQ.best.wins[h]) h++; return h; };
const mqWins = () => sum(Object.values(MQ.best.wins));
function mgGo(v) { nav(() => { MG.view = v; MQ.arm = MQ.from = null; saveQuest(); }, v === 'hub'); }
const mgHub = () => { if (!MG.busy) mgGo('hub'); };

// ---------- выбор режима ----------
const questSkin = () => skin('quest', () => {
  let b = ''; const R = seedRnd(5);
  for (let y = 0; y < 5; y++) for (let x = -1; x < 10; x++) b += '<rect x="' + (x * 42 + (y % 2 ? 20 : 0)) + '" y="' + y * 26 + '" width="39" height="23" rx="4" fill="' + ['#3a2d26', '#33271f', '#41332a'][R.int(0, 2)] + '"/>';
  let sp = ''; for (let i = 0; i < 26; i++) sp += '<circle cx="' + (96 + R() * 168).toFixed(0) + '" cy="' + (14 + R() * 82).toFixed(0) + '" r="' + (0.8 + R() * 1.6).toFixed(1) + '" fill="#ffd08a" opacity="' + (0.4 + R() * 0.6).toFixed(2) + '"/>';
  return svgImg(360, 124, '<defs>' + rg('q', '#ff8a2a', 0.95) + rg('q2', '#ffd27a', 1) + '</defs><rect width="360" height="124" fill="#17100c"/>' + b
    + '<path d="M104 124V74a76 76 0 0 1 152 0v50z" fill="#1a110c" stroke="#6e5a4c" stroke-width="12"/><path d="M104 124V74a76 76 0 0 1 152 0v50z" fill="none" stroke="#120c09" stroke-width="2"/><ellipse cx="180" cy="122" rx="120" ry="104" fill="url(#q)"/>'
    + '<path d="M128 124c-4-26 12-32 14-54 12 10 12 22 12 28 6-16 20-26 18-52 20 16 26 36 24 54 6-6 8-14 7-22 14 14 22 28 18 46z" fill="#ff7a24"/><path d="M146 124c-2-18 10-22 12-36 10 8 12 16 14 22 6-10 10-18 10-28 14 14 24 26 18 42z" fill="#ffc24a"/><ellipse cx="180" cy="122" rx="30" ry="20" fill="url(#q2)"/>'
    + '<path d="M92 124h176" stroke="#8a7464" stroke-width="7"/>' + sp, 'xMidYMid slice');
});
function mgHubView() {
  setTitle('Слияние');
  const Q = MQ.g, B = MQ.best, hm = mqHeatMax(), h = MQ_HEATS[B.heat - 1], seen = Object.keys(B.ups).length;
  let html = '<div class="places-m"><div class="card mode"><div class="mode-h ' + questSkin() + '" aria-hidden="true"></div><div class="mode-t"><span class="grow">Поход к печи</span>' + (mqWins() ? '<span class="small muted nowrap">побед: ' + mqWins() + '</span>' : '') + '</div>'
    + '<div class="chap-d">Семь этапов. Печь просит загадками, стихии влияют друг на друга, а после каждого этапа вы берёте одно из трёх усилений.</div>';
  if (Q) html += '<div class="small" style="margin-bottom:12px">Сейчас: этап ' + (Q.st + 1) + ' из ' + MQ_N + ' — ' + MQ_KINDS[Q.kind].name + (Q.heat > 1 ? ', жар ' + Q.heat : '') + '</div><div class="btns"><button type="button" class="btn" data-a="mqQuitAsk">Закончить</button><button type="button" class="btn pri" data-a="mqResume">Продолжить</button></div>';
  else html += '<div class="heat"><span class="small muted">Жар печи</span>' + MQ_HEATS.map((x, i) => '<button type="button" class="hbtn' + (i + 1 === B.heat ? ' on' : '') + '" data-a="mqHeat" data-h="' + (i + 1) + '"' + (i + 1 > hm ? ' disabled' : '') + ' aria-label="Жар ' + (i + 1) + '">' + (i + 1) + (B.wins[i + 1] ? '<i>✓</i>' : '') + '</button>').join('') + '</div>'
    + '<div class="small muted" style="margin:0 0 12px"><b style="color:var(--gold2)">' + h.name + '.</b> ' + (B.heat > 1 ? 'Всё, что раньше. ' : '') + h.d + (hm < 5 && B.heat === hm ? ' Победите — откроется жар\u00a0' + (hm + 1) + '.' : '') + '</div>'
    + '<button type="button" class="btn pri wide" data-a="mqStart">В поход</button>';
  html += '<div class="mode-f"><span class="small muted">' + (B.runs ? 'Походов: ' + B.runs + ' · пройдено этапов: до ' + B.far : 'Один поход — минут пятнадцать') + '</span><button type="button" class="btn sm" data-a="mqBook">Усиления ' + seen + '/' + MQ_UPS.length + '</button></div></div>';
  const G = MG.g, on = G && !G.over && G.n > 0;
  html += '<div class="card mode"><div class="mode-h ' + chapSkin(5) + '" aria-hidden="true"></div><div class="mode-t"><span class="grow">На рекорд</span><span class="small muted nowrap">рекорд ' + fmt(MG.best.score) + '</span></div><div class="chap-d">Одно поле без конца — пока есть куда ставить. Собирайте цепочки до высших ступеней.</div>'
    + (on ? '<div class="small" style="margin-bottom:12px">Сейчас: ход ' + G.n + ', ' + fmt(G.score) + ' ' + plural(G.score, 'очко', 'очка', 'очков') + '</div>' : '') + '<button type="button" class="btn ' + (Q ? '' : on ? 'pri ' : '') + 'wide" data-a="mgEndGo">' + (on ? 'Продолжить' : 'Играть') + '</button></div></div>';
  $('#app').innerHTML = html;
}
ACT.mgEndGo = () => { sfx('tap'); mgGo('end'); };
ACT.mqHeat = (el) => { const h = +el.dataset.h; if (h > mqHeatMax()) return; MQ.best.heat = h; saveQuest(); sfx('tap'); render(); };
ACT.mqStart = () => { MQ.g = mqNew(MQ.best.heat); MQ.best.runs++; sfx('bubble'); mgGo('run'); if (MQ.best.gift) mqGiftAsk(); else mqIntro(); };
function mqGiftAsk() {
  const G = MQ.g, ids = mqOffer(G, 1), n = MQ.best.gift;
  showOver('<div class="ov-kick">Подарок дома</div><div class="ov-name">Усиление в дорогу</div><div class="ov-d">Есть ' + n + '. Возьмёте одно сейчас или прибережёте?</div>' + mqPicks(G, ids, 'mqGiftGo') + '<div class="btns fin-b"><button type="button" class="btn" data-a="mqGiftNo">Приберечь</button></div>', null, 'spark', true);
}
ACT.mqGiftNo = () => { closeOverSilently(); mqIntro(); };
ACT.mqGiftGo = (el) => { const G = MQ.g, id = el.dataset.id; if (!G || !(MQ.best.gift > 0) || !mqGift(G, id)) return; MQ.best.gift--; MQ.best.ups[id] = 1; closeOverSilently(); saveQuest(); render(); mqIntro(); };
ACT.mqResume = () => { sfx('tap'); mgGo('run'); };
ACT.mqQuitAsk = () => openSheet('Закончить поход?', '<p>Этот поход пропадёт вместе с усилениями. Рекорды останутся.</p><div class="btns"><button type="button" class="btn" data-a="closeSheet">Отмена</button><button type="button" class="btn danger" data-a="mqQuit">Закончить</button></div>');
ACT.mqQuit = () => { MQ.g = null; closeSheet(); mgGo('hub'); };
const upMed = (u, cls) => med(u.g, u.c, cls);
ACT.mqBook = () => openSheet('Усиления', '<p class="small muted">Что встречалось в походах. Остальные ещё впереди.</p><div class="upl">' + MQ_UPS.map((u) => (MQ.best.ups[u.id] ? '<div class="upi">' + upMed(u, 'sm') + '<div class="grow"><b>' + u.name + '</b><div class="small muted">' + u.d + '</div></div></div>' : '<div class="upi far"><span class="med sm" style="--c:#6b5236">?</span><div class="grow small muted">Ещё не встречалось</div></div>')).join('') + '</div>');

// ---------- поход: экран этапа ----------
const SOOT = '<svg class="soot" viewBox="0 0 48 48" aria-hidden="true"><path d="M9 34c-5-5-2-11 3-12-2-7 5-12 11-9 5-5 14-2 14 5 6 1 8 8 4 12 1 7-7 11-12 7-6 5-17 4-20-3z"/><g class="l"><circle cx="18" cy="24" r="3"/><circle cx="28" cy="20" r="2.2"/><circle cx="31" cy="30" r="3.2"/><circle cx="21" cy="33" r="1.8"/></g></svg>';
const RUBBLE = '<svg class="rubble" viewBox="0 0 48 48" aria-hidden="true"><path class="a" d="M5 40l4-13 9-5 8 5 2 13z"/><path class="b" d="M22 41l3-15 9-5 9 8 1 12z"/><path class="c" d="M14 23l5-10 10-3 7 7-3 8-10 2z"/><path class="h" d="M19 13l10-3M9 27l9-5M25 26l9-5"/></svg>';
const elC = (c) => MG_CHAINS[c].c, elN = (c) => MG_CHAINS[c].name;
const EL_ACC = ['Огонь', 'Воду', 'Землю', 'Воздух'];
const mqMed = (it, cls) => (it.c === 's' ? SOOT : it.c === 'b' ? RUBBLE : mgItemMed(it, cls));
function mqGoalHtml(G, big) {
  return G.goals.map((g) => {
    const hid = '<span class="med ' + (big ? 'sm' : 'xs') + '" style="--c:' + (g.k === 'make' ? elC(g.c) : '#e8b85a') + '"><b class="qm"></b></span>', A = mqAsks(G).filter((a) => a.q === G.goals.indexOf(g));
    if (g.k === 'feed') return '<span class="gl-p feed">' + g.want.map((w, i) => '<span class="fw' + (i < g.have ? ' ok' : i === g.have ? ' now' : '') + '">' + (A[i].known ? mgItemMed(w, big ? 'sm' : 'xs') : hid) + (i < g.have ? '<i>✓</i>' : '') + '</span>').join('') + '</span>';
    return '<span class="gl-p' + (g.have >= g.n ? ' ok' : '') + '">' + (g.k === 'make' ? (A[0].known ? mgItemMed(g, big ? 'sm' : 'xs') : hid) : g.k === 'soot' ? SOOT : WHEEL) + '<b>' + (g.have >= g.n ? '✓' : g.have + '/' + g.n) + '</b>' + '</span>';
  }).join('');
}
const WHEEL = '<svg class="wheel" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#e8d0a0" stroke-width="2.6" stroke-linecap="round"><path d="M31 8.500a17 17 0 0 1 8.5 8.500M39.5 31a17 17 0 0 1-8.5 8.500M17 39.500A17 17 0 0 1 8.5 31M8.5 17A17 17 0 0 1 17 8.5"/></g><circle cx="24" cy="7" r="5.5" fill="#a8e0f0"/><circle cx="41" cy="24" r="5.5" fill="#ff8a3a"/><circle cx="24" cy="41" r="5.5" fill="#d0a060"/><circle cx="7" cy="24" r="5.5" fill="#4aa3ff"/></svg>';
// Просьбы печи словами: в начале этапа и по касанию полосы
const mqAskOne = (a) => '«' + esc(a.t) + '»';
// стихию печь называет сразу, ступень — загадкой
const mqWhat = (a) => (a.c === undefined ? '' : a.known ? mgName({ c: a.c, t: a.tier }) : 'стихия: ' + elN(a.c)) + (a.n > 1 && a.c !== undefined ? ' · нужно ' + a.n : '');
function mqAskList(G, tell) {
  return '<div class="asks">' + mqAsks(G).map((a) => '<div class="nt' + (a.done ? ' done' : '') + '">' + (a.c === undefined ? '' : a.known ? mgItemMed({ c: a.c, t: a.tier }, 'sm') : '<span class="med sm" style="--c:#e8b85a"><b class="qm"></b></span>') + '<span class="grow">' + mqAskOne(a) + (a.c === undefined ? '' : '<small>' + mqWhat(a) + (a.done ? ' ✓' : '') + '</small>') + '</span></div>'
    + (tell && !a.known ? '<div class="small muted">Одно из этих:</div><div class="mqch">' + MG_CHAINS[a.c].tiers.map((x, t) => (t ? '<span>' + mgItemMed({ c: a.c, t }, 'xs') + esc(mgName({ c: a.c, t })) + '</span>' : '')).join('') + '</div><button type="button" class="btn sm wide" data-a="mqTellGo" data-q="' + a.q + '" data-i="' + (a.i === undefined ? '' : a.i) + '"' + (G.left > MQ_TELL ? '' : ' disabled') + '>Спросить прямо · ' + MQ_TELL + ' хода</button>' : '')).join('') + '</div>';
}
const mqGoalText = (G) => G.goals.map((g) => (g.k === 'ring' ? 'Накормите соседей слияниями: ' + g.n + ' ' + plural(g.n, 'раз', 'раза', 'раз') + '.' : g.k === 'soot' ? 'Счистите всю сажу.' : '')).filter(Boolean).join(' ');
// Полоса под целями: просьба, которую печь повторяет. Листается, если просьб несколько
function mqStrip(G) {
  const A = mqAsks(G), open = A.filter((a) => !a.done), L = open.length ? open : A, k = MQ.ask % L.length, a = L[k], what = mqWhat(a);
  return '<div class="rid mqs"><button type="button" class="rid-m" data-a="mqAskSheet"><span class="rid-b"><span class="rid-k">Печь просит' + (L.length > 1 ? ' · ' + (k + 1) + ' из ' + L.length : '') + (what ? ' · ' + what : '') + '</span><span class="rid-t">' + mqAskOne(a) + '</span></span></button>'
    + (L.length > 1 ? '<button type="button" class="rid-n" data-a="mqAskNext" aria-label="Следующая просьба">' + nextIco + '</button>' : '') + '</div>';
}
ACT.mqAskNext = () => { if (MG.busy) return; MQ.ask++; sfx('tap'); render(); };
ACT.mqAskSheet = () => { const G = MQ.g; if (!G || MG.busy) return; openSheet('Что просит печь', mqAskList(G, true) + '<p class="small muted">' + (mqGoalText(G) || 'Догадались — слейте это на поле, и печь отзовётся.') + '</p>'); };
ACT.mqTellGo = (el) => { const G = MQ.g; if (!G || MG.busy || !mqTell(G, +el.dataset.q, el.dataset.i === '' ? undefined : +el.dataset.i)) return; saveQuest(); sfx('known'); render(); ACT.mqAskSheet(); };
function mqHints(G) {
  const it = G.next[0], out = new Set();
  if (MQ.arm) {
    for (let p = 0; p < G.cells.length; p++) { const x = G.cells[p]; if (MQ.arm === 'ladle' && MQ.from !== null ? !x : mqIs(x) || (MQ.arm === 'tongs' && x && x.c === 's')) out.add(p); }
    return out;
  }
  for (let p = 0; p < G.cells.length; p++) {
    const x = G.cells[p];
    if (it.c === 'x') { if (x && (mqIs(x) || x.c === 's')) out.add(p); continue; }
    if (x) continue;
    const cur = it.c === 'w' ? mqWild(G, p) : it, test = G.cells.slice(); test[p] = { c: cur.c, t: cur.t };
    if (mqGroup(test, p).length >= mqNeed(G, cur.t)) out.add(p);
  }
  return out;
}
const mqCell = (G, x, p) => {
  if (x && x.c === 'f') return p === MQ_FURN[0] ? '<span class="furn">' + mqFurn(G) + '</span>' : '';
  return x ? mqMed(x) + mgTier(x) : '';
};
function mqFurn(G) {
  const g = G.goals.find((q) => q.k === 'feed'), w = g && g.want[Math.min(g.have, g.n - 1)];
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M6 96V46a44 42 0 0 1 88 0v50z" fill="#4a3a30" stroke="#1a110c" stroke-width="3"/><path d="M18 96V50a32 32 0 0 1 64 0v46z" fill="#1a0c06"/><path class="fl" d="M24 96c-3-20 9-26 11-42 9 8 9 17 9 22 5-12 14-20 13-38 15 12 20 28 19 42 4-4 6-10 5-16 8 10 8 22 3 32z" fill="#ff7a24"/><path class="fl b" d="M38 96c-2-14 8-18 9-28 8 6 9 12 11 17 4-8 7-12 7-19 9 9 13 20 9 30z" fill="#ffc24a"/><path d="M4 96h92" stroke="#8a7464" stroke-width="6"/></svg>' + (w && g.have < g.n ? '<span class="want">' + (g.told && g.told[g.have] ? mgItemMed(w, 'md') : '<span class="med md" style="--c:#e8b85a"><b class="qm"></b></span>') + '</span>' : '');
}
function mqTips(G) {
  return (G.goals.some((g) => g.k === 'make' || g.k === 'feed') ? tipHtml('q4', 'Печь называет стихию, а что именно — загадкой. Коснитесь просьбы: увидите, из чего выбирать. Догадались — слейте это на поле.') : '')
    || tipHtml('q1', 'Слияние кормит соседей следующей стихии — они растут на ступень. А стихию напротив гасит.')
    || (G.kind === 'furn' ? tipHtml('q3', 'Догадались, чего хочет печь, — соберите это рядом с ней. Она проглотит и попросит следующее.') : '')
    || (G.ups.some((id) => MQ_UP[id].tool) ? tipHtml('q2', 'Под полем — ваши инструменты, ход они не тратят. Коснитесь инструмента, потом клетки. Число — сколько раз ещё можно на этом этапе.') : '');
}
function mqRunView() {
  const G = MQ.g;
  setTitle('Этап ' + (G.st + 1) + ' из ' + MQ_N, mgHub);
  const now = G.next[0], hints = G.done || G.over ? new Set() : mqHints(G), burn = MQ.arm ? MQ.arm === 'tongs' : now.c === 'x', see = mqHas(G, 'tube') ? 4 : 1;
  const cells = G.cells.map((x, p) => '<button type="button" class="cell' + (x && x.c === 'f' ? ' fur' : x && x.c === 'b' ? ' rk' : '') + (hints.has(p) ? (burn ? ' burn' : ' can') : '') + (MQ.from === p ? ' from' : '') + '" data-a="mqTap" data-p="' + p + '"' + (x && x.c === 'b' ? ' tabindex="-1"' : '') + ' aria-label="' + (x ? (x.c === 's' ? 'Сажа' : x.c === 'b' ? 'Завал' : x.c === 'f' ? 'Печь' : esc(mgName(x))) : 'Пусто') + '">' + mqCell(G, x, p) + '</button>').join('');
  const tools = MQ_UPS.filter((u) => u.tool && mqHas(G, u.id)), c = now.c;
  const say = MQ.arm ? (MQ.arm === 'ladle' && MQ.from !== null ? 'Черпак: теперь свободная клетка' : MQ_UP[MQ.arm].name + ': коснитесь элемента' + (MQ.arm === 'tongs' ? ' или сажи' : ''))
    : c === 'x' ? 'Тигель: сожгите элемент или сажу' : c === 'w' ? '<b>Ртуть</b> станет тем, что сольётся' : '<b>' + esc(mgName(now)) + '</b> · ' + elN(c) + ' <span style="color:' + elC(mqFeeds(c)) + '">кормит ' + EL_ACC[mqFeeds(c)] + '</span>' + (mqHas(G, 'calm') ? '' : ', гасит ' + EL_ACC[mqCools(c)]);
  $('#app').innerHTML = (G.pick || G.over ? '' : mqTips(G)) + '<div class="mg2 mq' + (tools.length ? ' tl' : '') + '"><div class="mg-top"><div class="mg-score"><div class="small muted">' + MQ_KINDS[G.kind].name + '</div><div class="goals">' + mqGoalHtml(G) + '</div></div>'
    + '<div class="mv' + (G.left <= 5 ? ' few' : '') + '"><b id="mqLeft">' + G.left + '</b><span>' + plural(G.left, 'ход', 'хода', 'ходов') + '</span></div>'
    + '<div class="mg-next"><div class="now">' + mgItemMed(now, 'lg') + '<span>Сейчас</span></div><div class="now">' + (see > 1 ? '<div class="see">' + G.next.slice(1, 1 + see).map((x) => mgItemMed(x, 'xs')).join('') + '</div>' : mgItemMed(G.next[1], 'sm')) + '<span>Потом</span></div></div>' + mqStrip(G) + '</div>'
    + '<div class="mg-name" id="mgName">' + say + '</div>'
    + '<div class="tray"><div class="board" id="mgBoard">' + cells + '</div></div>'
    + '<div class="mg-btns">' + (tools.length ? '<div class="tools">' + tools.map((u) => { const n = G.ch[u.id]; return '<button type="button" class="tool' + (MQ.arm === u.id ? ' on' : '') + '" data-a="mqTool" data-id="' + u.id + '"' + (u.ch && !(n > 0) ? ' disabled' : '') + '>' + (u.id === 'shelf' && G.hold ? mgItemMed(G.hold, 'f44') : upMed(u, 'f44')) + (u.ch ? '<i>' + (n || 0) + '</i>' : '') + '<span>' + (u.s || u.name) + '</span></button>'; }).join('') + '</div>' : '')
    + '<div class="btns"><button type="button" class="btn sm" data-a="mqWheel">Круг стихий</button><button type="button" class="btn sm" data-a="mqMine">Усиления · ' + G.ups.length + '</button></div></div></div>';
  if ((G.pick || G.over) && !UI.over && !MG.busy) setTimeout(() => { if (UI.tab === 'merge' && MG.view === 'run' && !UI.over) (G.over ? mqFinish : mqStageOver)(); }, 0);
}
ACT.mqWheel = () => {
  const P = [[50, 13], [87, 50], [50, 87], [13, 50]];
  openSheet('Круг стихий', '<div class="whl"><svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#e8c890" stroke-width="1.6" stroke-linecap="round"><path d="M63 16a37 37 0 0 1 20 20M79 37l5 0 0-6"/><path d="M84 63a37 37 0 0 1-20 20M63 79l0 5 6 0"/><path d="M37 84a37 37 0 0 1-20-20M21 63l-5 0 0 6"/><path d="M16 37a37 37 0 0 1 20-20M37 21l0-5-6 0"/></g><g stroke="#ff7d6c" stroke-width="1.3" stroke-dasharray="3 3"><path d="M50 28V72M28 50H72"/></g></svg>'
    + MQ_RING.map((c, i) => '<span class="wn" style="left:' + P[i][0] + '%;top:' + P[i][1] + '%">' + med(MG_CHAINS[c].tiers[3][1], elC(c), 'md') + '<b>' + elN(c) + '</b></span>').join('') + '</div>'
    + '<p>Слияние влияет на четыре соседние клетки.</p><p><b style="color:var(--gold2)">По кругу — кормит.</b> Воздух раздувает Огонь. От Огня остаётся зола — Земля. Из Земли бьют ключи — Вода. Вода паром уходит в Воздух. Накормленный сосед вырастает на ступень и может слиться дальше.</p><p><b style="color:#ff9a86">Напротив — гасит.</b> Огонь и Вода, Земля и Воздух отнимают друг у друга ступень. Самый слабый пропадает, и клетка свободна.</p>');
};
ACT.mqMine = () => {
  const G = MQ.g, n = {}; G.ups.forEach((id) => { n[id] = (n[id] || 0) + 1; });
  openSheet('Усиления похода', (G.ups.length ? '<div class="upl">' + Object.keys(n).map((id) => '<div class="upi">' + upMed(MQ_UP[id], 'sm') + '<div class="grow"><b>' + MQ_UP[id].name + (n[id] > 1 ? ' ×2' : '') + '</b><div class="small muted">' + MQ_UP[id].d + '</div></div></div>').join('') + '</div>' : '<p>Пока нет. Пройдите этап — выберете одно из трёх.</p>')
    + '<h3 class="h-sec">Этап ' + (G.st + 1) + '. ' + MQ_KINDS[G.kind].name + '</h3><p>' + MQ_KINDS[G.kind].d + (mqGoalText(G) ? ' ' + mqGoalText(G) : '') + '</p>' + mqAskList(G) + (G.heat > 1 ? '<p class="small muted">Жар ' + G.heat + ' — ' + MQ_HEATS[G.heat - 1].name.toLowerCase() + '.</p>' : '') + '<button type="button" class="btn danger wide" style="margin-top:14px" data-a="mqQuitAsk">Закончить поход</button>');
};

// ---------- ходы и показ цепочки по частям ----------
ACT.mqTap = (el) => {
  const G = MQ.g, p = +el.dataset.p;
  if (!G || G.over || G.done || MG.busy) return;
  const no = () => { sfx('fail'); el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 400); };
  if (MQ.arm) {
    const id = MQ.arm;
    if (id === 'ladle' && MQ.from === null) { if (!mqIs(G.cells[p])) return no(); MQ.from = p; sfx('tap'); render(); return; }
    if (id === 'ladle' && MQ.from === p) { MQ.from = null; render(); return; }
    const was = G.cells.slice(), ev = id === 'ladle' ? mqTool(G, id, MQ.from, p) : mqTool(G, id, p);
    if (!ev) return no();
    MQ.arm = MQ.from = null; mqShow(ev, was); return;
  }
  const was = G.cells.slice(), ev = mqPlace(G, p);
  if (!ev) return no();
  mqShow(ev, was);
};
ACT.mqTool = (el) => {
  const G = MQ.g, id = el.dataset.id, u = MQ_UP[id];
  if (!G || G.over || G.done || MG.busy) return;
  if (u.cell) { MQ.arm = MQ.arm === id ? null : id; MQ.from = null; sfx('tap'); render(); return; }
  MQ.arm = MQ.from = null;
  const was = G.cells.slice(), ev = mqTool(G, id); if (!ev) return;
  sfx(id === 'drain' ? 'burn' : 'clink'); mqShow(ev, was, true);
};
const mqPaint = (cells) => { const b = $('#mgBoard'), G = MQ.g; if (!b) return; cells.forEach((x, p) => { const h = mqCell(G, x, p), c = b.children[p]; if (c && c.dataset.h !== h) { c.innerHTML = h; c.dataset.h = h; } c.classList.remove('can', 'burn', 'from'); }); };
const mqWait = (ms) => new Promise((r) => setTimeout(r, ms));
const mqBump = (c, k) => { const m = c && c.querySelector('.med'); if (m) m.animate(k > 0 ? [{ transform: 'scale(.6)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }] : [{ transform: 'scale(1.1)' }, { transform: 'scale(.72)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'cubic-bezier(.2,1.4,.4,1)' }); };
async function mqShow(ev, was, quiet) {
  const G = MQ.g; MG.busy = true; saveQuest();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, on = () => UI.tab === 'merge' && MG.view === 'run' && MQ.g === G && $('#mgBoard');
  let chain = 0;
  for (const e of ev) {
    if (!on()) break;
    const b = $('#mgBoard'), at = (p) => b.children[p];
    if (e.k === 'put') { mqPaint(e.cells); sfx('place'); if (!still) { mqBump(at(e.p), 1); if (ev.some((x) => x.k === 'merge')) await mqWait(130); } }
    else if (e.k === 'move') { mqPaint(e.cells); sfx('place'); mqBump(at(e.to), 1); await mqWait(still ? 0 : 160); }
    else if (e.k === 'burn') { sfx('burn'); burst(at(e.p), '#ff7a3a', 12, 50); puff(at(e.p)); mqPaint(e.cells); await mqWait(still ? 0 : 150); }
    else if (e.k === 'lift') { mqPaint(e.cells); sfx('spark'); mqBump(at(e.p), 1); burst(at(e.p), '#ffe0a0', 9, 44); await mqWait(still ? 0 : 200); }
    else if (e.k === 'merge') {
      chain++;
      if (!still) {
        const t = at(e.p).getBoundingClientRect();
        await Promise.all(e.from.filter((q) => q !== e.p).map((q) => { const c = at(q), m = c.querySelector('.med'), r = c.getBoundingClientRect(); return m ? m.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (t.left - r.left) + 'px,' + (t.top - r.top) + 'px) scale(.5)', opacity: 0 }], { duration: 210, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}) : 0; }));
        if (!on()) break;
      }
      mqPaint(e.cells); sfx(chain > 2 ? 'big' : 'merge');
      const c = at(e.p); mqBump(c, 1); burst(c, elC(e.it.c), e.it.t > 3 ? 18 : 11, e.it.t > 3 ? 90 : 56); wave(c, elC(e.it.c), 52);
      e.feed.forEach((q) => { mqBump(at(q), 1); at(q).classList.add('fed'); floatText(at(q), '▲'); });
      e.cool.forEach((q) => { mqBump(at(q), -1); at(q).classList.add('dim'); if (!e.cells[q]) puff(at(q)); floatText(at(q), '▼'); });
      e.soot.forEach((q) => puff(at(q))); e.rock.forEach((q) => { burst(at(q), '#c8c0b0', 10, 40); puff(at(q)); });
      if (e.gain) floatText($('#mqLeft'), '+1');
      await mqWait(still ? 0 : e.feed.length || e.cool.length ? 420 : 240);
      if (on()) [...e.feed, ...e.cool].forEach((q) => at(q).classList.remove('fed', 'dim'));
    } else if (e.k === 'eat') {
      const f = b.querySelector('.furn');
      if (!still && f) await Promise.all(e.eat.map((x) => { const c = at(x.p); const r = c.getBoundingClientRect(), t = f.getBoundingClientRect(), d = document.createElement('div'); d.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px'; d.innerHTML = mgItemMed(x.it, 'md'); $('#fx').appendChild(d); return d.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (t.left + t.width / 2 - r.left - 24) + 'px,' + (t.top + t.height / 2 - r.top - 24) + 'px) scale(.3)', opacity: 0.2 }], { duration: 420, easing: 'ease-in' }).finished.then(() => d.remove(), () => d.remove()); }));
      if (!on()) break;
      mqPaint(e.cells); sfx('big'); const fu = $('#mgBoard .furn'); if (fu) { burst(fu, '#ff9a3a', 22, 110); wave(fu, '#ff7a24', 90); fu.innerHTML = mqFurn(G); } toast('Печь довольна'); await mqWait(still ? 0 : 420);
    } else if (e.k === 'soot') { mqPaint(e.cells); puff(at(e.p)); mqBump(at(e.p), 1); await mqWait(still ? 0 : 160); }
    else if (e.k === 'chill') { mqPaint(e.cells); mqBump(at(e.p), -1); floatText(at(e.p), '▼'); toast('Сквозняк: элемент остыл'); await mqWait(still ? 0 : 260); }
    else if (e.k === 'free') toast('Цепная реакция — ход не потрачен');
    else if (e.k === 'breath') { sfx('big'); toast('Второе дыхание: ещё 10 ходов'); }
  }
  MG.busy = false;
  // слили именно то, что загадано, — печь отзывается, и загадка раскрыта
  G.goals.forEach((g) => { if (g.k === 'make' && g.have && !g.told) { g.told = 1; sfx('known'); toast('Угадали: печь просила — ' + mgName(g)); } });
  saveQuest();
  if (UI.tab !== 'merge' || MG.view !== 'run' || MQ.g !== G) return;
  if (G.pick || G.over) await mqWait(still ? 0 : 260);
  if (UI.tab === 'merge' && MG.view === 'run') render();
}

// ---------- между этапами ----------
function mqIntro() {
  const G = MQ.g, K = MQ_KINDS[G.kind]; MQ.ask = 0;
  showOver('<div class="ov-kick">Этап ' + (G.st + 1) + ' из ' + MQ_N + '</div><div class="ov-name">' + K.name + '</div><div class="ov-d">' + K.d + '</div>' + mqAskList(G) + (mqGoalText(G) ? '<div class="goals big">' + mqGoalHtml(G, true) + '</div><div class="ov-rec">' + mqGoalText(G) + '</div>' : '') + '<div class="ov-d">Ходов: ' + G.left + '</div><div class="ov-hint">Коснитесь, чтобы начать</div>', null, G.kind === 'furn' ? 'hum' : 'clink');
}
function mqStageOver() {
  const G = MQ.g; if (!G || !G.pick) return;
  MQ.best.far = Math.max(MQ.best.far, G.st + 1); G.pick.forEach((id) => { MQ.best.ups[id] = 1; }); saveQuest();
  showOver('<div class="ov-kick">Этап ' + (G.st + 1) + ' пройден</div><div class="ov-name">Выберите усиление</div>'
    + (G.bonus ? '<div class="ov-d">Осталось ходов: ' + G.left + '. ' + (G.bonus < G.left ? G.bonus + ' ' + plural(G.bonus, 'перейдёт', 'перейдут', 'перейдут') + ' дальше.' : 'Перейдут дальше.') + '</div>' : '')
    + mqPicks(G, G.pick, 'mqPick'), null, 'win', true);
}
const mqPicks = (G, ids, act) => '<div class="picks">' + ids.map((id) => { const u = MQ_UP[id]; return '<button type="button" class="pickb" data-a="' + act + '" data-id="' + id + '">' + upMed(u, 'md') + '<span class="grow"><b>' + u.name + (mqHas(G, id) ? ' ×2' : '') + '</b><small>' + u.d + '</small></span></button>'; }).join('') + '</div>';
ACT.mqPick = (el) => { const G = MQ.g; if (!G || !mqPick(G, el.dataset.id)) return; closeOverSilently(); saveQuest(); render(); mqIntro(); };
function mqFinish() {
  const G = MQ.g; if (!G || !G.over) return;
  const win = G.over === 'win', first = win && !MQ.best.wins[G.heat], left = G.goals.filter((g) => g.have < g.n);
  if (win) { MQ.best.wins[G.heat] = (MQ.best.wins[G.heat] || 0) + 1; MQ.best.far = MQ_N; if (first && G.heat < 5) MQ.best.heat = G.heat + 1; } else MQ.best.far = Math.max(MQ.best.far, G.st);
  MQ.g = null; saveQuest();
  const ups = '<div class="upsr">' + G.ups.map((id) => upMed(MQ_UP[id], 'sm')).join('') + '</div>';
  showOver('<div class="ov-kick">' + (win ? 'Поход окончен победой' : 'Поход окончен') + '</div>'
    + (win ? '<div class="ov-glow ov-pop" style="--c:#ff8a3a">' + med('campfire', '#ff8a3a', 'xl') + '</div>' : '') + '<div class="ov-name">' + (win ? 'Печь накормлена' : 'Этап ' + (G.st + 1) + '. ' + MQ_KINDS[G.kind].name) + '</div>'
    + '<div class="ov-d">' + (win ? 'Огонь горит ровно. До следующего раза печь будет спать.' : (G.left > 0 ? 'Поле заполнено, ставить некуда.' : 'Кончились ходы.') + ' Не хватило: ' + left.map((g) => (g.k === 'make' ? mgName(g) + (g.n - g.have > 1 ? ' ×' + (g.n - g.have) : '') : g.k === 'feed' ? g.want.slice(g.have).map(mgName).join(', ') : g.k === 'soot' ? 'счистить сажу, осталось ' + (g.n - g.have) : 'накормить соседей ещё ' + (g.n - g.have) + ' ' + plural(g.n - g.have, 'раз', 'раза', 'раз'))).join(', ') + '.') + '</div>'
    + (first && G.heat < 5 ? '<div class="ov-rec">Открыт жар ' + (G.heat + 1) + ' — ' + MQ_HEATS[G.heat].name.toLowerCase() + ' печь</div>' : '')
    + '<div class="ov-rec">Ходов: ' + G.n + ' · слияний: ' + G.merges + (G.chain > 1 ? ' · самая длинная цепочка: ' + G.chain : '') + '</div>' + (G.ups.length ? ups : '')
    + '<div class="btns" style="width:100%;margin-top:10px"><button type="button" class="btn" data-a="mqToHub">Готово</button><button type="button" class="btn pri" data-a="mqAgain">Ещё поход</button></div>', () => { if (MG.view === 'run' && !MQ.g) mgGo('hub'); }, win ? 'final' : 'fail');
}
ACT.mqToHub = () => { closeOverSilently(); mgGo('hub'); };
ACT.mqAgain = () => { closeOverSilently(); ACT.mqStart(); };
