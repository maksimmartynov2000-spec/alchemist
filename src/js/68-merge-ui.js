// ===================== «Слияние»: игра на рекорд (экран) =====================
// Выбор режима и поход — 69-quest-ui.js
// alc:merge — текущая партия; alc:mgBest — рекорды {score, top, quint, games}
const MG = { g: null, best: { score: 0, top: 0, quint: 0, games: 0 }, busy: false, view: 'hub' };
function saveMerge() { store.set('merge', MG.g); store.set('mgBest', MG.best); }
function mgItemMed(it, cls) {
  if (it.c === 'w') return med('sym_merc', '#d7dde6', cls);
  if (it.c === 'x') return med('crucible', '#ff7d6c', cls);
  const ch = MG_CHAINS[it.c];
  return med(ch.tiers[it.t][1], ch.c, (cls || '') + (it.t > 3 ? ' top' : it.t > 1 ? ' mid' : ''));
}
function mgTier(it) {
  if (typeof it.c !== 'number') return '';
  return '<span class="tier' + (it.t > 3 ? ' g' : it.t > 1 ? ' s' : '') + '">' + (it.t + 1) + '</span>';
}
// Клетки, где текущий элемент сразу даст слияние (или куда можно бросить Тигель)
function mgHints(G) {
  const it = G.next[0], out = new Set();
  for (let p = 0; p < G.cells.length; p++) {
    if (it.c === 'x') { if (G.cells[p]) out.add(p); continue; }
    if (G.cells[p]) continue;
    const cur = it.c === 'w' ? mgWild(G.cells, p) : it;
    const test = G.cells.slice(); test[p] = { c: cur.c, t: cur.t };
    if (mgGroup(test, p).length >= 3) out.add(p);
  }
  return out;
}

// одноразовые подсказки «Слияния»
function mgTips(G, now) {
  if (G.over) return '';
  if (now.c === 'w') return tipHtml('m3', 'Ртуть — особый элемент: встаёт тем, с чем на этой клетке сразу сольётся.');
  if (now.c === 'x') return tipHtml('m4', 'Тигель сжигает любой элемент на поле — коснитесь того, что мешает.');
  return tipHtml('m1', 'Коснитесь клетки — туда встанет «Сейчас». Три одинаковых рядом (не наискосок) сливаются в элемент ступенью выше.')
    || (G.n >= 3 ? tipHtml('m2', 'Поле заполнилось — партия окончена. Слитый элемент может слиться снова — стройте цепочки. Все ступени — в «Цепочках».') : '');
}
TABS.merge = {
  render() {
    if (MG.view === 'run' && MQ.g) return mqRunView();
    if (MG.view !== 'end') return mgHubView();
    setTitle('На рекорд', mgHub);
    if (!MG.g) { MG.g = mgNew(); saveMerge(); }
    const G = MG.g;
    const hints = G.over ? new Set() : mgHints(G);
    const burn = G.next[0].c === 'x';
    const chN = mgChN(G.n);
    let cells = '';
    for (let p = 0; p < G.cells.length; p++) {
      const it = G.cells[p];
      const cls = 'cell' + (hints.has(p) ? (burn ? ' burn' : ' can') : '');
      cells += '<button type="button" class="' + cls + '" data-a="mgTap" data-p="' + p + '" aria-label="' + (it ? esc(mgName(it)) : 'Пусто') + '">' + (it ? mgItemMed(it) + mgTier(it) : '') + '</button>';
    }
    const now = G.next[0], then = G.next[1];
    const nextIn = chN < 4 ? (chN === 2 ? MG_CH3 : MG_CH4) - G.n : 0;
    $('#app').innerHTML = mgTips(G, now) + '<div class="mg2"><div class="mg-top"><div class="mg-score"><div class="small muted">Очки</div><b id="mgScore">' + fmt(G.score) + '</b><div class="small muted">Рекорд ' + fmt(Math.max(MG.best.score, G.score)) + '</div></div>'
      + '<div class="mg-next"><div class="now">' + mgItemMed(now, 'lg') + '<span>Сейчас</span></div><div class="now">' + mgItemMed(then, 'sm') + '<span>Потом</span></div></div></div>'
      + '<div class="mg-name" id="mgName">' + (now.c === 'x' ? 'Тигель: коснитесь элемента, чтобы сжечь его' : 'Ставите: <b>' + esc(mgName(now)) + '</b>' + (now.c === 'w' ? ' — станет тем, что сольётся' : '')) + '</div>'
      + '<div class="tray"><div class="board" id="mgBoard">' + cells + '</div></div>'
      + '<div class="btns mg-btns"><button type="button" class="btn sm" data-a="mgChains">Цепочки</button><button type="button" class="btn sm" data-a="mgNewAsk">Новая партия</button></div>'
      + '<p class="small muted mg-info">Ход ' + G.n + (nextIn > 0 ? ' · новая стихия через ' + nextIn + ' ' + plural(nextIn, 'ход', 'хода', 'ходов') : ' · все четыре стихии в игре') + (G.quint ? ' · Квинтэссенций: ' + G.quint : '') + (hints.size && !burn ? '<br>Светится клетка — там сразу будет слияние' : '') + '</p></div>';
  },
};
ACT.mgTap = (el) => {
  const G = MG.g;
  if (!G || G.over || MG.busy) return;
  const p = +el.dataset.p;
  const prevTop = G.top;
  const ev = mgPlace(G, p);
  if (!ev) { sfx('fail'); el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 400); return; }
  MG.best.score = Math.max(MG.best.score, G.score);
  MG.best.top = Math.max(MG.best.top, G.top);
  MG.best.quint = Math.max(MG.best.quint, G.quint);
  if (G.over) MG.best.games++;
  saveMerge();
  const merges = ev.filter((e) => e.k === 'merge' || e.k === 'quint');
  if (ev.some((e) => e.k === 'burn')) sfx('burn');
  else if (ev.some((e) => e.k === 'quint')) sfx('final');
  else if (merges.length) sfx(merges.length > 1 ? 'big' : 'merge');
  else sfx('place');
  // показ: слившиеся элементы стягиваются к клетке
  const anim = !matchMedia('(prefers-reduced-motion: reduce)').matches && merges.length;
  if (anim) {
    MG.busy = true;
    const board = $('#mgBoard');
    const target = board.children[p].getBoundingClientRect();
    const tasks = [];
    for (const m of merges) for (const q of m.from) {
      if (q === p) continue;
      const c = board.children[q];
      const r = c.getBoundingClientRect();
      const g = c.querySelector('.med');
      if (!g) continue;
      tasks.push(g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (target.left - r.left) + 'px,' + (target.top - r.top) + 'px) scale(.5)', opacity: 0 }], { duration: 230, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}));
    }
    Promise.all(tasks).then(() => { MG.busy = false; mgAfter(G, ev, p, prevTop); });
  } else mgAfter(G, ev, p, prevTop);
};
function mgAfter(G, ev, p, prevTop) {
  render();
  const c = $('#mgBoard').children[p];
  const m = c && c.querySelector('.med');
  if (m && ev.some((e) => e.k === 'merge')) m.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  const pts = sum(ev.filter((e) => e.pts).map((e) => e.pts));
  const last = ev.filter((e) => e.k === 'merge').pop(), hot = ev.find((e) => e.k === 'quint') || last;
  if (hot && UI.tab === 'merge') {
    const col = MG_CHAINS[hot.k === 'quint' ? hot.c : hot.it.c].c, big = hot.k === 'quint' || hot.it.t > 3;
    burst(c, col, big ? 20 : 11, big ? 96 : 58); wave(c, col, big ? 100 : 52);
    if (pts) floatText(c, '+' + fmt(pts));
  } else if (ev.some((e) => e.k === 'burn')) { burst(c, '#ff7a3a', 12, 50); puff(c); }
  const q = ev.find((e) => e.k === 'quint');
  if (q) toast('Квинтэссенция ' + MG_CHAINS[q.c].name.toLowerCase() + '! +' + fmt(q.pts), 3000);
  else if (G.top > prevTop && G.top >= 3) toast('Новая вершина: ' + mgName(ev.filter((e) => e.k === 'merge').pop().it) + ' · +' + fmt(pts), 2600);
  if (G.over) { MG.busy = true; setTimeout(() => { MG.busy = false; mgOver(); }, 500); } // busy — чтобы обновление не съело итог партии
}
function mgOver() {
  const G = MG.g;
  const rec = G.score >= MG.best.score && G.score > 0;
  const topIt = G.top ? MG_CHAINS.map((ch) => ch.tiers[G.top][0]).join(' / ') : '';
  showOver('<div class="ov-kick">Поле заполнено</div><div class="ov-name">' + fmt(G.score) + ' ' + plural(G.score, 'очко', 'очка', 'очков') + '</div>'
    + '<div class="ov-rec">' + (rec ? 'Новый рекорд!' : 'Рекорд — ' + fmt(MG.best.score)) + '</div>'
    + '<div class="ov-d">Ходов: ' + G.n + '. Слияний: ' + G.merges + '. Высшая ступень: ' + (G.top + 1) + (topIt ? ' (' + esc(topIt) + ')' : '') + '.' + (G.quint ? ' Квинтэссенций: ' + G.quint + '.' : '') + '</div>'
    + '<div class="btns" style="width:100%;margin-top:10px"><button type="button" class="btn pri big" data-a="mgNewGo">Новая партия</button></div>', null, rec ? 'win' : 'known');
}
ACT.mgNewAsk = () => {
  if (MG.g && !MG.g.over && MG.g.n > 5) openSheet('Начать новую партию?', '<p>Текущая партия закончится: ' + fmt(MG.g.score) + ' очков.</p><div class="btns"><button type="button" class="btn" data-a="closeSheet">Отмена</button><button type="button" class="btn pri" data-a="mgNewGo">Новая партия</button></div>');
  else ACT.mgNewGo();
};
ACT.mgNewGo = () => {
  if (MG.g && !MG.g.over && MG.g.n > 5) MG.best.games++;
  MG.g = mgNew(); saveMerge(); closeSheet(); overCb = null; closeOver(); sfx('bubble'); render();
};
ACT.mgChains = () => {
  const html = MG_CHAINS.map((ch, i) => '<div class="chain"><b style="color:' + ch.c + '">' + ch.name + '</b>' + ch.tiers.map((t, k) => '<span class="st">' + mgItemMed({ c: i, t: k }, 'sm') + esc(t[0]) + '</span>').join('') + '</div>').join('')
    + '<p class="small muted" style="margin-top:12px">Три одинаковых рядом — ступень выше. Три «Солнца» (или три вершины другой стихии) — Квинтэссенция: ' + fmt(MG_QUINT) + ' очков, и клетки свободны.</p>'
    + '<div class="row" style="margin-top:8px">' + mgItemMed({ c: 'w', t: 0 }, 'sm') + '<span class="small">Ртуть — становится тем, что даст слияние повыше</span></div>'
    + '<div class="row" style="margin-top:8px">' + mgItemMed({ c: 'x', t: 0 }, 'sm') + '<span class="small">Тигель — сжигает любой элемент на поле</span></div>'
    + '<p class="small muted" style="margin-top:12px">Рекорд: ' + fmt(MG.best.score) + ' · партий: ' + MG.best.games + (MG.best.quint ? ' · больше всего Квинтэссенций за партию: ' + MG.best.quint : '') + '</p>';
  openSheet('Цепочки стихий', html);
};
