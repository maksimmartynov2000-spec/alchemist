// ===================== «Открытия»: экран =====================
let DISC = null;
const DUI = { sel: [], cat: 'all', lastNew: null, res: null, busy: false };
function saveDisc() { store.set('disc', DISC); }

TABS.disc = {
  render() {
    setTitle('Открытия');
    const D = DISC;
    const total = discTotal();
    const n = D.found.length;
    const hint = D.hint ? PAIR[D.hint.k] : null;
    const hintIds = hint ? (D.hint.lv === 2 ? [hint.a, hint.b] : [hint.a]) : [];
    const cats = CATS.filter((c) => D.found.some((id) => SUB[id].cat === c.id));
    if (DUI.cat !== 'all' && !cats.some((c) => c.id === DUI.cat)) DUI.cat = 'all';
    const items = D.found.filter((id) => DUI.cat === 'all' || SUB[id].cat === DUI.cat);
    const slot = (i) => {
      const id = DUI.sel[i];
      return '<button type="button" class="slot" data-a="discUnsel" data-i="' + i + '" aria-label="' + (id ? 'Убрать: ' + esc(SUB[id].name) : 'Пусто') + '">'
        + (id ? medSub(id) + '<span class="slot-n">' + esc(SUB[id].name) + '</span>' : '') + '</button>';
    };
    const r = DUI.res;
    const out = r && r.out ? SUB[r.out] : null;
    const resHtml = '<div class="kot" id="dKot">' + caulHtml(out && out.c) + '<div class="slot res" id="dRes">' + (out ? medSub(r.out) + '<span class="slot-n">' + esc(out.name) + '</span>' : '') + '</div></div>';
    $('#app').innerHTML = '<div class="disc">'
      + '<section class="lab" id="dLab">'
      + '<div class="mix" id="dMix">' + slot(0) + slot(1) + resHtml + '</div>'
      + (!DUI.sel.length && !r ? '<div class="lab-hint">Коснитесь двух веществ ниже</div>' : '')
      + '<div class="prog"><span class="nowrap"><span class="muted small">Открыто</span> <b>' + n + '</b> <span class="muted small">из ' + total + '</span></span><div class="prog-line"><i style="width:' + (100 * n / total).toFixed(1) + '%"></i></div></div><div class="lab-bar">'
      + '<button type="button" class="btn sm sq" data-a="discLeft" aria-label="Ещё не открыто"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg></button>'
      + '<button type="button" class="btn sm" data-a="discHint"' + (D.hints || D.hint ? '' : ' disabled') + '>Подсказка' + (D.hints ? ' · ' + D.hints : '') + '</button>'
      + '<button type="button" class="btn sm" data-a="discBook">Книга</button></div>'
      + '</section>'
      + '<section>' + discTips(D) + '<div class="chips">' + '<button type="button" class="chip' + (DUI.cat === 'all' ? ' on' : '') + '" data-a="discCat" data-c="all">Все<small>' + n + '</small></button>'
      + cats.map((c) => '<button type="button" class="chip' + (DUI.cat === c.id ? ' on' : '') + '" data-a="discCat" data-c="' + c.id + '">' + c.name + '<small>' + D.found.filter((id) => SUB[id].cat === c.id).length + '</small></button>').join('') + '</div>'
      + '<div class="grid cab" id="dGrid">' + items.map((id) => {
        const cls = ['it'];
        if (discDone(D, id)) cls.push('done');
        if (hintIds.includes(id)) cls.push('hint');
        if (DUI.sel.includes(id)) cls.push('sel');
        return '<button type="button" class="' + cls.join(' ') + '" data-a="discPick" data-lp="discInfo" data-id="' + id + '">' + medSub(id) + '<span class="nm">' + esc(SUB[id].name) + '</span>' + (DUI.lastNew === id ? '<i class="new"></i>' : '') + '</button>';
      }).join('') + '</div></section></div>';
    cabFill();
  },
};
// полка последнего ряда тянется до края шкафа, даже если веществ в нём мало
function cabFill() {
  const g = $('#dGrid');
  if (!g) return;
  const old = $('.fl', g); if (old) old.remove();
  const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length, k = (cols - g.childElementCount % cols) % cols;
  if (k) { const e = document.createElement('i'); e.className = 'fl'; e.style.gridColumn = 'span ' + k; g.appendChild(e); }
}

// одноразовые подсказки «Открытий»
function discTips(D) {
  return tipHtml('d1', 'Коснитесь двух веществ — они смешаются в котле. Одно можно взять дважды. Есть такой рецепт — откроется новое вещество.')
    || (D.mixes ? tipHtml('d2', 'Не всё смешивается — пробуйте другие пары. Застряли — «Подсказка». Глаз — список того, что ещё не открыто. Долгое касание вещества — описание и рецепты.') : '')
    || (D.found.some((id) => discDone(D, id)) ? tipHtml('d3', 'Бледное вещество — все рецепты с ним найдены, его можно не пробовать.') : '');
}
// «Ещё не открыто»: только названия и тёмные силуэты — без рецептов (решение владельца от 22.12.2026)
ACT.discLeft = () => {
  const D = DISC, left = discTotal() - D.found.length;
  openSheet('Ещё не открыто', '<p class="muted" style="margin:0 0 4px">' + (left ? 'Осталось ' + left + ' ' + plural(left, 'вещество', 'вещества', 'веществ') + '. Как их получить — придумайте сами.' : 'Открыто всё!') + '</p>'
    + CATS.map((c) => {
      const all = SUBS.filter((s) => s.cat === c.id), l = all.filter((s) => !discHas(D, s.id));
      if (!l.length) return '';
      return '<div class="h-sec">' + c.name + ' <span class="small muted" style="font-family:var(--f-body)">' + l.length + ' из ' + all.length + '</span></div><div class="grid">' + l.map((s) => '<div class="it sil">' + med(s.g, '#6b5a4a') + '<span class="nm">' + esc(s.name) + '</span></div>').join('') + '</div>';
    }).join(''));
};
ACT.discCat = (el) => { DUI.cat = el.dataset.c; render(); };
ACT.discUnsel = (el) => {
  const i = +el.dataset.i;
  if (DUI.sel[i]) { DUI.sel.splice(i, 1); sfx('tap'); render(); }
};
ACT.discPick = (el) => {
  if (DUI.busy) return; // показывается новое вещество
  const id = el.dataset.id;
  if (DUI.sel.length >= 2) DUI.sel = [];
  DUI.sel.push(id);
  DUI.res = null;
  sfx('drop');
  const from = el.querySelector('.med').getBoundingClientRect();
  render();
  const slot = $$('#dMix .slot')[DUI.sel.length - 1];
  const m = slot && slot.querySelector('.med');
  if (m) m.style.opacity = '0';
  flyMed(from, slot, medSub(id), 300).then(() => { if (m) m.style.opacity = ''; });
  if (DUI.sel.length === 2) setTimeout(discDoMix, 360);
};
function discDoMix() {
  if (DUI.sel.length < 2) return;
  const [a, b] = DUI.sel;
  const res = discMix(DISC, a, b);
  saveDisc();
  // оба вещества падают в котёл, и только потом видно, что вышло
  const slots = $$('#dMix>.slot'), from = slots.map((s) => $('.med', s)).filter(Boolean).map((m) => m.getBoundingClientRect());
  DUI.sel = [];
  DUI.res = null;
  DUI.busy = res.res === 'new';
  slots.forEach((s) => { s.innerHTML = ''; }); // экран целиком обновится, когда вещества упадут: иначе новое видно раньше времени
  discDrop(from, [a, b]).then(() => discShow(res, a, b));
}
// падение в котёл: по дуге в горло, уменьшаясь
function discDrop(from, ids) {
  const k = $('#dKot .ck-l');
  if (RM() || !k) return Promise.resolve();
  const to = k.getBoundingClientRect(), x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
  return Promise.all(from.map((b, i) => {
    const e = document.createElement('div'), x = b.left + b.width / 2, y = b.top + b.height / 2, dx = x1 + (i ? 9 : -9) - x, dy = y1 - y;
    e.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;transform:translate(-50%,-50%)';
    e.innerHTML = medSub(ids[i]);
    $('#fx').appendChild(e);
    const at = (p, up, s) => 'translate(calc(-50% + ' + (dx * p).toFixed(1) + 'px),calc(-50% + ' + (dy * p - up).toFixed(1) + 'px)) scale(' + s + ')';
    return e.animate([{ transform: at(0, 0, 1.1) }, { transform: at(0.35, 34, 1), offset: 0.35 }, { transform: at(0.75, 30, 0.8), offset: 0.7 }, { transform: at(1, 0, 0.3), opacity: 0.2 }], { duration: 330, easing: 'cubic-bezier(.5,.1,.7,.7)' }).finished.then(() => e.remove(), () => e.remove());
  }));
}
function discShow(res, a, b) {
  // пока вещества падали, игрок мог уже выбрать следующее — тогда результат в котле не показываем
  if (!DUI.sel.length) DUI.res = res;
  if (UI.tab === 'disc') render();
  const mouth = $('#dKot .ck-l');
  if (res.res === 'none') {
    sfx('fail');
    puff(mouth);
    const m = $('#dKot'); if (m) m.classList.add('shake');
    toast(SUB[a].name + ' и ' + SUB[b].name + ' не смешиваются');
    return;
  }
  const rm = $('#dRes .med');
  if (rm && !RM()) rm.animate([{ transform: 'translateY(46px) scale(.3)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.4,1)' });
  burst(mouth, SUB[res.out].c, res.res === 'new' ? 16 : 10, 74);
  if (res.res === 'new') {
    DUI.lastNew = res.out;
    const s = SUB[res.out];
    const html = '<div class="ov-kick">' + (res.fin ? 'Великое делание' : 'Новое вещество') + '</div>'
      + '<div class="ov-glow ov-pop" style="--c:' + s.c + '">' + medSub(res.out, 'xl') + '</div>'
      + '<div class="ov-name">' + esc(s.name) + '</div>'
      + '<div class="ov-rec">' + esc(SUB[a].name) + ' + ' + esc(SUB[b].name) + '</div>'
      + (s.d ? '<div class="ov-d">' + esc(s.d) + '</div>' : '')
      + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>';
    // сначала вещество всплывает в котле, потом открывается показ
    const show = () => { DUI.busy = false; showOver(html, () => { if (res.fin && !DISC.fin) discFinale(); else render(); }, res.fin ? 'final' : 'new'); };
    if (RM()) show(); else { sfx('bubble'); setTimeout(show, 480); }
  } else if (res.res === 'recipe') {
    sfx('known');
    toast('Новый рецепт: ' + SUB[res.out].name);
  } else {
    sfx('bubble');
    toast('Уже известно: ' + SUB[res.out].name);
  }
}
function discFinale() {
  DISC.fin = 1; saveDisc();
  const html = '<div class="ov-kick">Великое делание завершено</div>'
    + '<div class="ov-glow ov-pop" style="--c:#ff4a5a">' + medSub(FINAL_ID, 'xl') + '</div>'
    + '<div class="ov-name">Вы — алхимик</div>'
    + '<div class="ov-d">Свинец станет золотом, а из Камня и «воды жизни» можно сделать Эликсир жизни. Открыто ' + DISC.found.length + ' веществ из ' + discTotal() + ' за ' + DISC.mixes + ' ' + plural(DISC.mixes, 'смешивание', 'смешивания', 'смешиваний') + '. Остальное ждёт.</div>'
    + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>';
  showOver(html, render, 'win');
}
ACT.discHint = () => {
  const h = discHint(DISC);
  saveDisc();
  if (!h) { toast(DISC.hints ? 'Сейчас подсказать нечего' : 'Подсказки кончились — откройте ещё ' + (DISC_HINT_EVERY - DISC.sinceHint)); return; }
  const r = PAIR[h.k];
  DUI.cat = 'all';
  render();
  sfx('clink');
  toast(h.lv === 2 ? 'Смешайте: ' + SUB[r.a].name + ' и ' + SUB[r.b].name : 'Попробуйте ' + SUB[r.a].name + ' с чем-нибудь');
  const el = $('#dGrid .it.hint');
  if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
};
function discRecipesOf(id) {
  return MAKES[id].filter((r) => DISC.rec[r.k]).map((r) => esc(SUB[r.a].name) + ' + ' + esc(SUB[r.b].name));
}
ACT.discInfo = (el) => {
  const id = el.dataset.id, s = SUB[id];
  const rec = BASE.includes(id) ? ['Стихия — есть с самого начала'] : discRecipesOf(id);
  const left = USES[id].filter((r) => !DISC.rec[r.k]).length;
  sfx('clink');
  openSheet(s.name, '<div class="row" style="align-items:flex-start;gap:16px">' + medSub(id, 'lg') + '<div class="grow">'
    + (s.d ? '<p style="margin:0 0 10px">' + esc(s.d) + '</p>' : '')
    + '<div class="small muted">Как получено</div><div>' + rec.join('<br>') + '</div>'
    + '<div class="small muted" style="margin-top:10px">' + (left ? 'Участвует ещё в ' + left + ' ' + plural(left, 'рецепте', 'рецептах', 'рецептах') + ', которых вы пока не нашли' : 'Все рецепты с ним найдены') + '</div>'
    + '</div></div>');
};
ACT.discBook = () => {
  const D = DISC;
  const nrec = Object.keys(D.rec).length;
  let html = '<p class="muted small" style="margin-top:0">Открыто ' + D.found.length + ' из ' + discTotal() + ' веществ, найдено ' + nrec + ' из ' + RECIPES.length + ' рецептов. Смешиваний: ' + D.mixes + '.</p>';
  for (const c of CATS) {
    const ids = D.found.filter((id) => SUB[id].cat === c.id);
    const all = SUBS.filter((s) => s.cat === c.id).length;
    if (!ids.length) continue;
    html += '<div class="h-sec">' + c.name + ' <span class="small muted">' + ids.length + ' / ' + all + '</span></div>';
    html += ids.map((id) => '<div class="bk-row">' + medSub(id, 'md') + '<div class="grow"><div class="nm">' + esc(SUB[id].name) + '</div><div class="rc">' + (BASE.includes(id) ? 'стихия' : discRecipesOf(id).join(' · ')) + '</div></div></div>').join('');
  }
  openSheet('Книга алхимика', html);
};
