// ===================== «Открытия»: экран =====================
let DISC = null;
const DUI = { sel: [], cat: 'all', lastNew: null, res: null, busy: false, land: false, rk: 0, say: null, sk: 0 };
function saveDisc() { store.set('disc', discPack(DISC)); }

TABS.disc = {
  render() {
    setTitle('Открытия');
    const D = DISC;
    const total = discTotal();
    const n = D.found.length;
    const cats = CATS.filter((c) => D.found.some((id) => SUB[id].cat === c.id));
    const use = D.found.filter((id) => !discDone(D, id)), few = n < 12; // пока веществ мало, разделы не нужны
    if (few || (DUI.cat === 'use' ? !use.length : DUI.cat !== 'all' && !cats.some((c) => c.id === DUI.cat))) DUI.cat = 'all';
    const items = DUI.cat === 'use' ? use : D.found.filter((id) => DUI.cat === 'all' || SUB[id].cat === DUI.cat);
    // выбрано одно вещество: что с ним уже пробовали — бледнеет, а о чём оно мечтало, видно на пергаменте
    const one = DUI.sel.length === 1 ? DUI.sel[0] : null;
    const slot = (i) => {
      const id = DUI.sel[i];
      return '<button type="button" class="slot" data-a="discUnsel" data-i="' + i + '" aria-label="' + (id ? 'Убрать: ' + esc(SUB[id].name) : 'Пусто') + '">'
        + (id ? medSub(id) + '<span class="slot-n">' + esc(SUB[id].name) + '</span>' : '') + '</button>';
    };
    const r = DUI.res;
    const out = r && r.out ? SUB[r.out] : null;
    const resHtml = '<div class="kot" id="dKot">' + caulHtml(out && out.c) + '<div class="slot res" id="dRes">' + (out ? medSub(r.out) + '<span class="slot-n">' + esc(out.name) + '</span>' : '') + '</div></div>';
    const chip = (c, name, k) => '<button type="button" class="chip' + (DUI.cat === c ? ' on' : '') + '" data-a="discCat" data-c="' + c + '">' + name + '<small>' + k + '</small></button>';
    $('#app').innerHTML = '<div class="disc"><div class="dside">'
      + '<section class="lab" id="dLab">'
      + '<div class="mix" id="dMix">' + slot(0) + slot(1) + resHtml + '</div>'
      + (!DUI.sel.length && !r ? '<div class="lab-hint">Коснитесь двух веществ ниже</div>' : '')
      + discStrip(D, one) + '</section>'
      + '<div class="dbar"><div class="prog"><span class="nowrap"><span class="muted small">Открыто</span> <b>' + n + '</b> <span class="muted small">из ' + total + '</span></span><div class="prog-line"><i style="width:' + (100 * n / total).toFixed(1) + '%"></i></div></div><div class="lab-bar">'
      + '<button type="button" class="btn sm sq" data-a="discLeft" aria-label="Ещё не открыто"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg></button>'
      + '<button type="button" class="btn sm" data-a="discHint"' + (D.hints || D.hint ? '' : ' disabled') + '>Подсказка' + (D.hints ? ' · ' + D.hints : '') + '</button>'
      + '<button type="button" class="btn sm" data-a="discBook">Книга</button></div></div></div>'
      + '<section>' + discTips(D) + (few ? '' : '<div class="chips">' + chip('all', 'Все', n) + (use.length < n ? chip('use', 'В деле', use.length) : '')
        + cats.map((c) => chip(c.id, c.s || c.name, D.found.filter((id) => SUB[id].cat === c.id).length)).join('') + '</div>')
      + '<div class="grid cab" id="dGrid">' + items.map((id) => {
        const cls = ['it'];
        if (discDone(D, id)) cls.push('done');
        if (D.hint && D.hint.id === id) cls.push('hint');
        if (DUI.sel.includes(id)) cls.push('sel');
        if (one && discTried(D, one, id)) cls.push('was');
        return '<button type="button" class="' + cls.join(' ') + '" data-a="discPick" data-lp="discInfo" data-id="' + id + '">' + medSub(id) + '<span class="nm">' + esc(SUB[id].name) + '</span>' + (DUI.lastNew === id ? '<i class="new"></i>' : discHeard(D, id).length ? '<i class="say"></i>' : '') + '</button>';
      }).join('') + '</div>' + clHello() + '</section></div>';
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
  if (DUI.land) return ''; // новое вещество ещё встаёт на полку — подсказка после него
  return tipHtml('d1', 'Коснитесь двух веществ — они смешаются в котле. Одно можно взять дважды. Есть такой рецепт — откроется новое вещество.')
    || (D.mixes ? tipHtml('d2', 'Не всё смешивается — пробуйте другие пары. Застряли — «Подсказка»: каждая следующая понятнее прежней. Глаз — список того, что ещё не открыто.') : '')
    || (Object.keys(D.say).length ? tipHtml('d5', 'Пара не подошла, зато вещество проговорилось, чего ему хочется. О ком это оно? Облачко останется на нём, пока желание не сбудется.') : '')
    || (DUI.say && DUI.say.warm ? tipHtml('d7', '«Тепло» — вещество из нужного раздела, но не то самое. Попробуйте другое оттуда же. Разделы — в «Книге» и над полкой.') : '')
    || (D.found.length >= 7 ? tipHtml('d6', 'На пергаменте — загадка мастера о веществе, которое уже можно получить. Коснитесь — там весь дневник.') : '')
    || (D.found.some((id) => discDone(D, id)) ? tipHtml('d3', 'Бледное вещество — все рецепты с ним найдены. Раздел «В деле» прячет такие. Долгое касание — описание и рецепты.') : '');
}
// ---------- дневник мастера ----------
// полоса пергамента на главном экране режима. Что на ней — по порядку: мечты выбранного вещества; что сказали только что;
// подсказка, пока не сбылась; дневник (загадка или новая запись). Стрелка листает. Высота одна и та же: иначе вещества прыгали бы под пальцем
function discPages(D, one) {
  // после нескольких неудач вещество называет раздел, где искать; «тепло» — второе вещество было из нужного раздела
  const say = (id, k, warm) => { const c = catShort(SUB[discPart(k, id)].cat), t = DREAM[k][id], nm = SUB[id].name; return warm ? { id, k: 'Тепло! ' + c, nm, t } : discMiss(D, id) >= DISC_CLEAR ? { id, k: 'Ищите: ' + c, nm, t } : { id, k: nm, t }; };
  if (one && discHeard(D, one).length) return discHeard(D, one).map((k) => say(one, k));
  const q = DUI.say;
  if (q && !DUI.sel.length) return [q.id ? say(q.id, q.k, q.warm) : { k: 'Оба молчат: пока не с кем', t: q.t, mute: 1 }];
  const h = D.hint;
  if (h && !DUI.sel.length && DUI.hint) {
    const l = [Object.assign(say(h.id, h.k), { k: 'Подсказка', nm: SUB[h.id].name })], e = discEcho(h);
    if (h.lv >= 2) l.push(e ? { k: 'Отклик: ' + catShort(SUB[discPart(h.k, h.id)].cat), to: h.id, t: e, mute: 1 } : { k: 'Никто не отзывается', to: h.id, t: 'Похоже, ждёт такого же, как само.', mute: 1 });
    if (h.lv >= 3) l.push({ k: 'Одно из трёх', nm: SUB[h.id].name, to: h.id, t: discTrio(D, h).map((x) => SUB[x].name).join(', ') + '.', mute: 1 });
    return l;
  }
  return null;
}
const catName = (id) => CATS.find((c) => c.id === id).name;
const catShort = (id) => { const c = CATS.find((x) => x.id === id); return '«' + (c.s || c.name) + '»'; };
// заголовок полосы — в одну строку на любом экране: имя вещества (оно и так на рисунке) — если помещается
const ridHead = (x, i, n) => { const t = x.nm && (x.k + x.nm).length + (n > 1 ? 9 : 0) <= 23 ? x.k + ' · ' + x.nm : x.k; return t + (n > 1 ? ' · ' + (i + 1) + (t.length > 22 ? '/' : ' из ') + n : ''); };
const nextIco = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
function discStrip(D, one) {
  const pg = discPages(D, one);
  if (pg) {
    const i = DUI.sk % pg.length, x = pg[i], more = pg.length > 1;
    return '<div class="rid tells' + (x.mute ? ' mute' : '') + '"><button type="button" class="rid-m" data-a="' + (x.id ? 'discInfo' : more ? 'discSayNext' : 'discHush') + '"' + (x.id ? ' data-id="' + x.id + '"' : '') + '>' + (x.id || x.to ? medSub(x.id || x.to, 'md' + (x.to ? ' far2' : '')) : '') + '<span class="rid-b"><span class="rid-k">' + esc(ridHead(x, i, pg.length)) + '</span><span class="rid-t">' + (x.mute ? '' : '«') + esc(x.t) + (x.mute ? '' : '»') + '</span></span></button>'
      + (more ? '<button type="button" class="rid-n" data-a="discSayNext" aria-label="Дальше">' + nextIco + '</button>' : '') + '</div>';
  }
  const fresh = notesOpen(D.found.length) > D.seenN, n = D.rid.length;
  // загадок ещё нет — первая строка дневника: полоса на месте с самого начала
  if (!fresh && !n) return D.found.length < BASE.length + 4 ? '<div class="rid mute"><button type="button" class="rid-m" data-a="discDiary"><span class="rid-b"><span class="rid-k">Дневник мастера · первая строка</span><span class="rid-t">Соедини любых двоих. Не поладят — прислушайся: кто-то из них вздохнёт.</span></span></button></div>' : '';
  const k = n ? DUI.rk % n : 0;
  return '<div class="rid' + (fresh ? ' fresh' : '') + '"><button type="button" class="rid-m" data-a="discDiary"><span class="rid-b"><span class="rid-k">' + (fresh ? 'Дневник мастера · новая запись' : 'Дневник мастера · загадка' + (n > 1 ? ' ' + (k + 1) + ' из ' + n : '')) + '</span><span class="rid-t">' + (fresh ? 'Коснитесь, чтобы прочитать' : esc(RIDDLE[D.rid[k]])) + '</span></span></button>'
    + (n > 1 && !fresh ? '<button type="button" class="rid-n" data-a="discRidNext" aria-label="Следующая загадка">' + nextIco + '</button>' : '') + '</div>';
}
ACT.discSayNext = () => { DUI.sk++; sfx('tap'); render(); };
ACT.discHush = () => { DUI.say = null; DUI.hint = 0; sfx('tap'); render(); };
ACT.discRidNext = () => { DUI.rk++; sfx('tap'); render(); };
ACT.discDiary = () => {
  const D = DISC, open = notesOpen(D.found.length), next = NOTES[open];
  const page = (t, cls) => '<div class="page-p' + (cls || '') + '">' + t + '</div>';
  let html = '';
  if (D.rid.length) html += '<div class="h-sec first">Загадки</div><p class="small muted ph">О том, что можно получить из уже открытого. За каждые три разгаданные — подсказка.</p>' + D.rid.map((id) => page(esc(RIDDLE[id]) + '<em>Раздел «' + catName(SUB[id].cat) + '»</em>')).join('');
  if (open) html += '<div class="h-sec' + (D.rid.length ? '' : ' first') + '">Записи</div>' + NOTES.slice(0, open).map((x, i) => page('<small>' + (i + 1) + '</small>' + esc(x[1]), i >= D.seenN ? ' fresh' : '')).reverse().join('');
  html += '<p class="small muted ph">' + (next ? 'Следующая запись — когда откроете ' + next[0] + ' ' + plural(next[0], 'вещество', 'вещества', 'веществ') + '.' : 'Больше записей нет.') + '</p>';
  if (D.solved.length) html += '<div class="h-sec">Разгаданные <span class="small muted" style="font-family:var(--f-body)">' + D.solved.length + '</span></div>' + D.solved.slice().reverse().map((id) => '<div class="bk-row">' + medSub(id, 'md') + '<div class="grow"><div class="nm">' + esc(SUB[id].name) + '</div><div class="rc">' + esc(RIDDLE[id]) + '</div></div></div>').join('');
  D.seenN = open; saveDisc();
  sfx('clink');
  openSheet('Дневник мастера', html);
  render();
};
// «Ещё не открыто»: только названия и тёмные силуэты — без рецептов (решение владельца от 22.12.2026)
ACT.discLeft = () => {
  const D = DISC, left = discTotal() - D.found.length;
  openSheet('Ещё не открыто', '<p class="muted" style="margin:0 0 4px">' + (left ? 'Осталось ' + left + ' ' + plural(left, 'вещество', 'вещества', 'веществ') + '. Как их получить — придумайте сами.' : 'Открыто всё!') + '</p>'
    + CATS.map((c) => {
      const all = SUBS.filter((s) => s.cat === c.id), l = all.filter((s) => !discHas(D, s.id));
      if (!l.length) return '';
      return '<div class="h-sec">' + c.name + ' <span class="small muted" style="font-family:var(--f-body)">осталось ' + l.length + '</span></div><div class="grid">' + l.map((s) => '<div class="it sil">' + med(s.g, '#6b5a4a') + '<span class="nm">' + esc(s.name) + '</span></div>').join('') + '</div>';
    }).join(''));
};
ACT.discCat = (el) => { DUI.cat = el.dataset.c; render(); };
ACT.discUnsel = (el) => {
  const i = +el.dataset.i;
  if (DUI.sel[i]) { DUI.sel.splice(i, 1); sfx('tap'); render(); }
};
ACT.discPick = (el) => {
  if (DUI.busy) return; // показывается новое вещество
  $('#toast').hidden = true; // надпись о прошлой паре уже не нужна
  const id = el.dataset.id;
  if (DUI.sel.length >= 2) DUI.sel = [];
  DUI.sel.push(id);
  DUI.res = null; DUI.say = null; DUI.sk = 0;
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
  // новое: до торжественного показа ни имени, ни рисунка нигде нет — экран остаётся прежним, котёл только вспыхивает
  if (res.res === 'new') { discReveal(res, a, b); return; }
  // пока вещества падали, игрок мог уже выбрать следующее — тогда результат в котле не показываем
  if (!DUI.sel.length) { DUI.res = res; DUI.sk = 0; DUI.say = res.res !== 'none' ? null : res.say || { t: res.mute }; }
  if (UI.tab === 'disc') render();
  const mouth = $('#dKot .ck-l');
  if (res.res === 'none') {
    discTellShow(res, mouth);
    return;
  }
  const rm = $('#dRes .med');
  if (rm && !RM()) rm.animate([{ transform: 'translateY(46px) scale(.3)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.4,1)' });
  burst(mouth, SUB[res.out].c, 10, 74);
  if (res.res === 'recipe') {
    sfx('known');
    toast('Новый рецепт: ' + SUB[res.out].name);
  } else {
    sfx('bubble');
    toast('Уже известно: ' + SUB[res.out].name);
  }
}
// Новое вещество: показ, потом оно встаёт на полку с именем, потом подсказка (решение владельца от 24.12.2026)
function discReveal(res, a, b) {
  const s = SUB[res.out], mouth = $('#dKot .ck-l');
  const html = '<div class="ov-kick">' + (res.fin ? 'Великое делание' : 'Новое вещество') + '</div>'
    + '<div class="ov-glow ov-pop" style="--c:' + s.c + '">' + medSub(res.out, 'xl') + '</div>'
    + '<div class="ov-name">' + esc(s.name) + '</div>'
    + '<div class="ov-rec">' + esc(SUB[a].name) + ' + ' + esc(SUB[b].name) + '</div>'
    + (res.rid ? '<div class="ov-rid"><b>Загадка разгадана</b>' + esc(RIDDLE[res.out]) + (DISC.solved.length % DISC_RID_HINT === 0 ? '<i>+1 подсказка</i>' : '') + '</div>' : '')
    + (s.d ? '<div class="ov-d">' + esc(s.d) + '</div>' : '')
    + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>';
  const show = () => { DUI.busy = false; showOver(html, () => { if (res.fin && !DISC.fin) discFinale(res); else discLand(res); }, res.fin ? 'final' : 'new'); if (!res.fin && !res.rid) overAuto(s.d ? 4600 : 2800); };
  if (RM()) show(); else { sfx('bubble'); burst(mouth, '#ffd78a', 16, 74); puff(mouth); setTimeout(show, 420); }
}
// показ закрыли: вещество в котле и летит оттуда на свою полку
function discLand(res) {
  DUI.lastNew = res.out;
  if (!DUI.sel.length) { DUI.res = res; DUI.sk = 0; DUI.say = null; }
  DUI.land = true;
  render();
  const it = $('#dGrid .it[data-id="' + res.out + '"]'), from = $('#dRes .med'), b = it && it.getBoundingClientRect();
  const seen = b && from && b.top > $('#dLab').getBoundingClientRect().bottom - 8 && b.bottom < $('.tabbar').getBoundingClientRect().top; // место на полке сейчас на экране
  const done = () => { DUI.land = false; if (UI.tab === 'disc' && !DUI.sel.length && !DUI.busy && !UI.over && !UI.sheet) render(); };
  if (RM() || !seen) { done(); return; }
  const m = $('.med', it), nm = $('.nm', it);
  m.style.opacity = nm.style.opacity = '0';
  flyMed(from, m, medSub(res.out), 380).then(() => { m.style.opacity = nm.style.opacity = ''; if (m.isConnected) { burst(m, SUB[res.out].c, 9, 46); sfx('clink'); } setTimeout(done, 260); });
}
// не смешалось: кто-то проговорился (слова — на пергаменте, облачко — на веществе) или оба молчат
function discTellShow(res, mouth) {
  const m = $('#dKot');
  if (m) m.classList.add(res.say ? 'humm' : 'shake');
  if (!res.say) { sfx('fail'); puff(mouth); return; }
  sfx('say'); wave(mouth, SUB[res.say.id].c, 64);
  const el = $('.rid.tells');
  if (el && !RM()) el.animate([{ transform: 'scale(.96)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
function discFinale(res) {
  DISC.fin = 1; saveDisc();
  const html = '<div class="ov-kick">Великое делание завершено</div>'
    + '<div class="ov-glow ov-pop" style="--c:#ff4a5a">' + medSub(FINAL_ID, 'xl') + '</div>'
    + '<div class="ov-name">Вы — алхимик</div>'
    + '<div class="ov-d">Свинец станет золотом, а из Камня и «воды жизни» можно сделать Эликсир жизни. Открыто ' + DISC.found.length + ' веществ из ' + discTotal() + ' за ' + DISC.mixes + ' ' + plural(DISC.mixes, 'смешивание', 'смешивания', 'смешиваний') + '. Остальное ждёт.</div>'
    + '<div class="ov-hint">Коснитесь, чтобы продолжить</div>';
  showOver(html, () => discLand(res), 'win');
}
ACT.discHint = () => {
  const D = DISC, was = D.hint;
  // подсказка есть, но её заслонило другое — показать ещё раз бесплатно; второе касание подряд просит следующую
  const again = D.hint && !(DUI.hint && !DUI.say && !DUI.sel.length), h = again ? D.hint : discHint(D);
  if (!again) saveDisc();
  if (!h && !D.hint) { toast(D.hints ? 'Сейчас подсказать нечего' : 'Подсказки кончились — откройте ещё ' + (DISC_HINT_EVERY - D.sinceHint)); return; }
  if (!h) toast(D.hints ? 'Больше подсказать нечего' : 'Подсказки кончились — вот последняя'); // напомнить прежнюю
  DUI.cat = 'all'; DUI.sel = []; DUI.res = null; DUI.say = null; DUI.hint = 1; DUI.sk = D.hint.lv - 1;
  render();
  sfx('clink');
  const el = $('#dGrid .it.hint');
  if (el && D.hint !== was) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
function discRecipesOf(id) {
  return MAKES[id].filter((r) => DISC.rec[r.k]).map((r) => esc(SUB[r.a].name) + ' + ' + esc(SUB[r.b].name));
}
ACT.discInfo = (el) => {
  const id = el.dataset.id, s = SUB[id];
  const rec = BASE.includes(id) ? ['Стихия — есть с самого начала'] : discRecipesOf(id);
  const left = USES[id].filter((r) => !DISC.rec[r.k]).length, now = discWants(DISC, id).length, heard = discHeard(DISC, id), tried = DISC.found.filter((x) => DISC.no[noKey(id, x)]);
  sfx('clink');
  openSheet(s.name, '<div class="row" style="align-items:flex-start;gap:16px">' + medSub(id, 'lg') + '<div class="grow">'
    + (s.d ? '<p style="margin:0 0 10px">' + esc(s.d) + '</p>' : '')
    + '<div class="small muted">Как получено</div><div>' + rec.join('<br>') + '</div>'
    + '<div class="small muted" style="margin-top:10px">' + (left ? 'Участвует ещё в ' + left + ' ' + plural(left, 'рецепте', 'рецептах', 'рецептах') + ', которых вы пока не нашли. ' + (now === left ? 'Всё нужное для ' + (left > 1 ? 'них' : 'него') + ' уже открыто.' : now ? 'Прямо сейчас ' + plural(now, 'получится', 'получатся', 'получатся') + ' ' + now + ', остальное — позже.' : 'Но нужное для ' + (left > 1 ? 'них' : 'него') + ' ещё не открыто.') : 'Все рецепты с ним найдены') + '</div>'
    + '</div></div>'
    + (heard.length ? '<div class="h-sec">О чём мечтает</div>' + heard.map((k) => '<div class="page-p">«' + esc(DREAM[k][id]) + '»' + (discMiss(DISC, id) >= DISC_CLEAR ? '<em>Ищет в разделе «' + catName(SUB[discPart(k, id)].cat) + '»</em>' : '') + '</div>').join('') : '')
    + (RIDDLE[id] ? '<div class="h-sec">В дневнике мастера</div><div class="page-p">' + esc(RIDDLE[id]) + '</div>' : '')
    + (tried.length ? '<div class="h-sec">Пробовали, не вышло <span class="small muted" style="font-family:var(--f-body)">' + tried.length + '</span></div><p class="small muted ph">' + tried.map((x) => esc(SUB[x].name)).join(', ') + '</p>' : ''));
};
// книга: разделы — кнопками, чтобы не листать всё подряд
ACT.discBook = () => { DUI.book = 'all'; discBookShow(); };
ACT.discBookC = (el) => { DUI.book = el.dataset.c; sfx('tap'); discBookShow(); };
function discBookShow() {
  const D = DISC, cats = CATS.map((c) => ({ c, ids: D.found.filter((id) => SUB[id].cat === c.id), all: SUBS.filter((s) => s.cat === c.id).length })).filter((x) => x.ids.length);
  const chip = (id, name) => '<button type="button" class="chip' + (DUI.book === id ? ' on' : '') + '" data-a="discBookC" data-c="' + id + '">' + name + '</button>';
  let html = '<p class="muted small" style="margin-top:0">Открыто ' + D.found.length + ' из ' + discTotal() + ' веществ, найдено ' + Object.keys(D.rec).length + ' из ' + RECIPES.length + ' рецептов. Смешиваний: ' + D.mixes + '.</p>'
    + (D.found.length < 12 ? '' : '<div class="chips disc">' + chip('all', 'Все') + cats.map((x) => chip(x.c.id, x.c.s || x.c.name)).join('') + '</div>');
  for (const x of cats) {
    if (DUI.book !== 'all' && DUI.book !== x.c.id) continue;
    html += '<div class="h-sec">' + x.c.name + ' <span class="small muted" style="font-family:var(--f-body)">' + x.ids.length + ' из ' + x.all + '</span></div>'
      + x.ids.map((id) => '<div class="bk-row">' + medSub(id, 'md') + '<div class="grow"><div class="nm">' + esc(SUB[id].name) + '</div><div class="rc">' + (BASE.includes(id) ? 'стихия' : discRecipesOf(id).join(' · ')) + '</div></div></div>').join('');
  }
  openSheet('Книга алхимика', html, D.found.length < 12 ? '' : 'tall');
}
