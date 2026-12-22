// ===================== «Головоломки»: экран =====================
// Состояние (alc:puz): { max: открытый уровень, stars: {L: 1…3}, cur: {L, inv, moves, undos, hist: [inv…]} | null, view: 'list' | 'level', fin }
let PUZ = null;
function puzNewState() { return { max: 1, stars: {}, cur: null, view: 'list', fin: 0 }; }
function puzSanitize(p) {
  const out = puzNewState();
  if (!p || typeof p !== 'object') return out;
  if (Number.isInteger(p.max) && p.max >= 1) out.max = p.max;
  if (p.stars) for (const k in p.stars) if (+k >= 1 && [1, 2, 3].includes(p.stars[k])) out.stars[k] = p.stars[k];
  if (p.cur && Number.isInteger(p.cur.L) && p.cur.L >= 1 && p.cur.L <= out.max && p.cur.inv) out.cur = { L: p.cur.L, inv: p.cur.inv, moves: p.cur.moves || 0, undos: p.cur.undos || 0, hist: Array.isArray(p.cur.hist) ? p.cur.hist.slice(-200) : [] };
  // начатый уровень из прежней версии (с другими веществами) — начать его заново
  if (out.cur) { const ids = new Set(puzItems(puzLevel(out.cur.L))); if ([out.cur.inv, ...out.cur.hist].some((v) => !v || Object.keys(v).some((k) => !ids.has(k)))) out.cur = null; }
  out.view = p.view === 'level' && out.cur ? 'level' : 'list';
  out.fin = p.fin ? 1 : 0;
  return out;
}
function savePuz() { store.set('puz', PUZ); }
const starSvg = (cls) => '<svg class="' + cls + '" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l6.200 12.900 14.100 1.900-10.300 9.800 2.600 14L24 35.800 11.400 42.600l2.600-14L3.700 18.800l14.100-1.900z"/><path class="hi" d="M24 9.500l4.600 9.500 5 .7L24 24z"/></svg>';
const puzStarStr = (n) => [0, 1, 2].map((i) => starSvg('st' + (i < n ? ' on' : '') + ' s' + i)).join('');

TABS.puz = {
  render() {
    if (PUZ.view === 'level' && PUZ.cur) return puzLevelView();
    setTitle('Головоломки');
    const total = sum(Object.values(PUZ.stars));
    let html = tipHtml('p1', 'Уровни открываются по порядку. Чем короче решение, тем больше звёзд: три — за самый короткий путь без отмен.') + '<div class="card row"><div class="grow"><div class="small muted">Звёзд</div><div style="font-family:var(--f-title);font-size:26px;color:var(--gold2)">' + total + ' <span class="small muted">из ' + PUZ_FINAL * 3 + '</span></div></div>'
      + '<button type="button" class="btn pri" data-a="puzPlay" data-l="' + Math.min(PUZ.max, PUZ.max) + '">' + (PUZ.cur ? 'Продолжить ' + PUZ.cur.L : 'Уровень ' + PUZ.max) + '</button></div>';
    for (let c = 0; c < PUZ_CHAPTERS.length; c++) {
      const from = c * 10 + 1;
      html += '<div class="chap card' + (from > PUZ.max ? ' far' : '') + '"><div class="chap-h ' + chapSkin(c) + '" aria-hidden="true"></div><div class="chap-t"><b class="seal" style="--c:' + CHAP_C[c] + '">' + (c + 1) + '</b><span class="grow">' + PUZ_CHAPTERS[c] + '</span><span class="small muted nowrap">' + sum(Object.keys(PUZ.stars).filter((k) => +k >= from && +k < from + 10).map((k) => PUZ.stars[k])) + ' из 30</span></div><div class="lvls">';
      for (let L = from; L < from + 10; L++) {
        const lock = L > PUZ.max;
        const st = PUZ.stars[L] || 0;
        html += '<button type="button" class="lv' + (lock ? ' lock' : '') + (L === PUZ.max ? ' cur' : '') + (st ? ' win' : '') + '"' + (lock ? ' disabled' : ' data-a="puzPlay" data-l="' + L + '"') + '>' + (L === PUZ_FINAL ? medP(PUZ_FORCED[PUZ_FINAL], 'xs') : L) + (st ? '<small>' + '★'.repeat(st) + '</small>' : '') + '</button>';
      }
      html += '</div></div>';
    }
    if (PUZ.max > PUZ_FINAL) {
      html += '<div class="chap card"><div class="h-sec" style="margin-top:0">Свободная игра</div><p class="muted small">Уровни без конца — всё труднее. Пройдено сверх шестидесяти: ' + (PUZ.max - PUZ_FINAL - 1) + '.</p><button type="button" class="btn pri wide" data-a="puzPlay" data-l="' + PUZ.max + '">Уровень ' + PUZ.max + '</button></div>';
    }
    $('#app').innerHTML = html;
  },
};

function puzStart(L) {
  const lvl = puzLevel(L);
  if (!PUZ.cur || PUZ.cur.L !== L) PUZ.cur = { L, inv: { ...lvl.start }, moves: 0, undos: 0, hist: [] };
  PUZ.view = 'level';
  savePuz();
}
ACT.puzPlay = (el) => { const L = +el.dataset.l; if (L > PUZ.max) return; sfx('tap'); puzStart(L); window.scrollTo(0, 0); render(); };
function puzBack() { PUZ.view = 'list'; savePuz(); render(); }

function puzLevelView() {
  const C = PUZ.cur, lvl = puzLevel(C.L);
  setTitle('Уровень ' + C.L, puzBack);
  const items = puzItems(lvl);
  const invIds = items.filter((id) => (C.inv[id] || 0) > 0);
  const canAny = lvl.rules.some((q) => puzCan(C.inv, q));
  const won = puzWon(lvl, C.inv);
  const cellHtml = (id, n) => '<span class="pc">' + medP(id, 'sm') + '<span class="nm">' + esc(PSUB[id].name) + '</span></span>' + (n > 1 ? '<span class="x2">×' + n + '</span>' : '');
  const rules = lvl.rules.map((q, i) => '<button type="button" class="rule" data-a="puzRule" data-i="' + i + '"' + (puzCan(C.inv, q) && !won ? '' : ' disabled') + '>'
    + cellHtml(q.a, 1) + '<span class="p">+</span>' + cellHtml(q.b, 1) + '<span class="arr">→</span>' + cellHtml(q.out, q.n) + '</button>').join('');
  $('#app').innerHTML = tipHtml('p2', 'Цель — вверху. Правило тратит оба вещества слева и даёт то, что справа; бледное сейчас не сделать. Есть ловушки — они тратят нужное. Ошиблись — «Отменить».')
    + '<div class="puz2"><div>'
    + '<div class="card"><div class="small muted">' + esc(puzChapter(C.L)) + (C.L === PUZ_FINAL ? ' · финал' : '') + '</div><div class="goal" style="margin-top:6px"><span class="aim" style="--c:' + PSUB[lvl.target].c + '">' + spCircle('#e8b85a') + medP(lvl.target, 'lg') + '</span>' + '<div class="grow"><div class="small muted">Получите</div><div class="t">' + esc(PSUB[lvl.target].name) + (lvl.goalN > 1 ? ' ×' + lvl.goalN : '') + '</div>'
    + '<div class="small"><span style="color:var(--gold2)">★★★</span> <span class="muted">— за ' + lvl.min + ' ' + plural(lvl.min, 'смешивание', 'смешивания', 'смешиваний') + ' без отмен</span></div></div></div></div>'
    + '<div class="card"><div class="row" style="margin-bottom:12px"><div class="grow"><div class="small muted">Смешиваний</div><div class="nowrap"><b>' + C.moves + '</b>' + (PUZ.stars[C.L] ? ' <span class="small" style="color:var(--gold2)">' + '★'.repeat(PUZ.stars[C.L]) + '</span>' : '') + '</div></div>'
    + '<button type="button" class="btn sm" data-a="puzUndo"' + (C.hist.length ? '' : ' disabled') + '>Отменить</button><button type="button" class="btn sm" data-a="puzRestart"' + (C.moves ? '' : ' disabled') + '>Заново</button></div>'
    + '<div class="small muted" style="margin-bottom:8px">Есть сейчас</div><div class="inv cabs" id="pInv">' + (invIds.length ? invIds.map((id) => '<div class="iv" data-id="' + id + '">' + medP(id, 'md') + '<span class="n">' + C.inv[id] + '</span><span class="nm">' + esc(PSUB[id].name) + '</span></div>').join('') : '<span class="muted">Ничего не осталось</span>') + '</div>'
    + (!canAny && !won ? '<div class="card dead" style="margin-top:12px;box-shadow:none">Тупик: смешивать больше нечего. Отмените ход или начните заново.</div>' : '')
    + '</div></div>'
    + '<div class="card"><div class="small muted" style="margin-bottom:8px">Правила — коснитесь, чтобы смешать. Оба вещества слева тратятся</div><div class="rules">' + rules + '</div></div></div>';
}
ACT.puzRule = (el) => {
  const C = PUZ.cur, lvl = puzLevel(C.L);
  const q = lvl.rules[+el.dataset.i];
  if (!q || !puzCan(C.inv, q)) return;
  C.hist.push(C.inv);
  C.inv = puzApply(C.inv, q);
  C.moves++;
  savePuz();
  sfx(q.n > 1 ? 'merge' : 'bubble');
  render();
  const iv = $('#pInv .iv[data-id="' + q.out + '"]');
  if (iv) { iv.classList.add('flash'); burst(iv.querySelector('.med'), PSUB[q.out].c, 9, 44); }
  if (puzWon(lvl, C.inv)) setTimeout(puzWin, 450);
  else if (!lvl.rules.some((r) => puzCan(C.inv, r))) sfx('fail');
};
ACT.puzUndo = () => { const C = PUZ.cur; if (!C.hist.length) return; C.inv = C.hist.pop(); C.moves--; C.undos++; savePuz(); sfx('tap'); render(); };
ACT.puzRestart = () => { const C = PUZ.cur, lvl = puzLevel(C.L); C.inv = { ...lvl.start }; C.undos += 3; C.moves = 0; C.hist = []; savePuz(); sfx('tap'); render(); };
function puzWin() {
  const C = PUZ.cur, lvl = puzLevel(C.L);
  const st = puzStars(lvl, C.moves, C.undos);
  const L = C.L;
  PUZ.stars[L] = Math.max(PUZ.stars[L] || 0, st);
  if (L >= PUZ.max) PUZ.max = L + 1;
  PUZ.cur = null;
  const fin = L === PUZ_FINAL && !PUZ.fin;
  if (fin) PUZ.fin = 1;
  savePuz();
  const html = '<div class="ov-kick">' + (fin ? 'Великое делание' : 'Уровень ' + L + ' решён') + '</div>'
    + '<div class="ov-glow ov-pop" style="--c:' + PSUB[lvl.target].c + '">' + medP(lvl.target, 'xl') + '</div>'
    + '<div class="stars">' + puzStarStr(st) + '</div>'
    + '<div class="ov-rec">' + C.moves + ' ' + plural(C.moves, 'смешивание', 'смешивания', 'смешиваний') + (C.moves > lvl.min ? ' — можно за ' + lvl.min : C.undos ? ' — кратчайший путь, но с отменами' : ' — кратчайший путь') + '</div>'
    + (fin ? '<div class="ov-d">Шестьдесят уровней позади, Великий магистерий получен. Дальше — свободная игра: уровни без конца.</div>' : '')
    + '<div class="btns" style="width:100%;margin-top:10px"><button type="button" class="btn" data-a="puzToList">К уровням</button><button type="button" class="btn" data-a="puzAgain" data-l="' + L + '">Ещё раз</button><button type="button" class="btn pri" data-a="puzNextGo" data-l="' + (L + 1) + '">Дальше</button></div>';
  showOver(html, () => { if (PUZ.view === 'level' && !PUZ.cur) puzBack(); }, fin ? 'final' : 'win');
}
ACT.puzToList = () => { PUZ.view = 'list'; savePuz(); closeOver(); render(); };
ACT.puzAgain = (el) => { closeOverSilently(); PUZ.cur = null; puzStart(+el.dataset.l); render(); };
ACT.puzNextGo = (el) => { closeOverSilently(); puzStart(+el.dataset.l); window.scrollTo(0, 0); render(); };
function closeOverSilently() { overCb = null; closeOver(); }
