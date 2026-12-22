'use strict';
// Бот для похода «Слияния»: ставит элемент туда, где поле после хода выглядит лучше всего (смотрит на один ход вперёд).
// Не идеальный игрок: будущих элементов не считает, инструменты применяет просто. pol — как выбирать усиления: 'rnd' или список любимых.
module.exports = function questBot(W, G, opt) {
  const o = opt || {}, rnd = W.seedRnd((o.seed || 1) * 7 + 1), N = W.MG_W * W.MG_H, V = [1, 3.2, 10, 31, 95, 290, 880];
  const clone = (g) => ({ ...g, cells: g.cells.slice(), next: g.next.slice(), goals: g.goals.map((x) => ({ ...x })), ch: { ...g.ch } });
  const value = (g) => {
    if (g.done || g.over === 'win') return 1e6 + g.left * 10;
    if (g.over) return -1e6;
    let s = 0; const seen = new Set(), wants = g.goals.filter((x) => x.have < x.n);
    for (const x of g.goals) s += x.have * (x.k === 'make' ? V[x.t] * 6 : x.k === 'ring' ? 26 : x.k === 'soot' ? 16 : 400);
    const wt = {}; for (const x of wants) { if (x.k === 'make') wt[x.c] = Math.max(wt[x.c] || 0, x.t); if (x.k === 'feed') { wt[x.want[x.have].c] = x.want[x.have].t; } }
    let free = 0;
    for (let p = 0; p < N; p++) {
      const it = g.cells[p];
      if (!it) { free++; continue; }
      if (it.c === 's') { s -= 3; continue; }
      if (typeof it.c !== 'number' || seen.has(p)) continue;
      const grp = W.mqGroup(g.cells, p); grp.forEach((q) => seen.add(q));
      const w = it.c in wt ? 1 : 0.35, open = new Set(); grp.forEach((q) => W.mgNb(q).forEach((n) => { if (!g.cells[n]) open.add(n); }));
      // пара с выходом на свободную клетку почти готова; одиночка без соседей-близнецов — слабее
      s += V[it.t] * w * (grp.length >= 2 ? (open.size ? 3.4 : 1.6) : open.size ? 1.15 : 0.5);
      for (const q of grp) for (const n of W.mgNb(q)) { const y = g.cells[n]; if (!y || typeof y.c !== 'number' || y.c === it.c) continue; if (y.c === W.mqFeeds(it.c)) s += (wants.some((x) => x.k === 'ring') ? 5 : 0.6 * V[y.t] * (y.c in wt ? 1 : 0.3)) * (grp.length >= 2 ? 1 : 0.4); else if (y.c === W.mqCools(it.c)) s -= 0.4 * V[y.t] * (y.c in wt ? 1 : 0.2); }
      if (g.kind === 'furn' && it.c in wt) for (const q of grp) { const d = Math.min(...W.MQ_FURN.map((f) => Math.abs(f % 6 - q % 6) + Math.abs(Math.floor(f / 6) - Math.floor(q / 6)))); s -= V[it.t] * 0.25 * (d - 1); }
      // рядом с сажей слияние полезнее
      if (wants.some((x) => x.k === 'soot')) { let k = 0; for (const q of grp) for (const n of W.mgNb(q)) if (g.cells[n] && g.cells[n].c === 's') k++; s += k * (grp.length >= 2 ? 6 : 2); }
    }
    // свободная клетка, где слияние готово: чем лучше итог и соседи, тем ценнее
    const ring = wants.some((x) => x.k === 'ring');
    for (let p = 0; p < N; p++) {
      if (g.cells[p]) continue;
      let top = 0; const nb = W.mgNb(p), done = new Set();
      for (const q of nb) {
        const it = g.cells[q]; if (!it || typeof it.c !== 'number' || done.has(it.c + ':' + it.t)) continue; done.add(it.c + ':' + it.t);
        const set = new Set(); for (const x of nb) { const y = g.cells[x]; if (y && y.c === it.c && y.t === it.t) W.mqGroup(g.cells, x).forEach((z) => set.add(z)); }
        if (set.size < 2) continue;
        let v = V[it.t] * (it.c in wt ? 1.2 : 0.4);
        for (const x of nb) { const y = g.cells[x]; if (!y || typeof y.c !== 'number' || set.has(x)) continue; if (y.c === W.mqFeeds(it.c)) v += ring ? 13 : V[y.t] * (y.c in wt ? 1.6 : 0.5); else if (y.c === W.mqCools(it.c)) v -= V[y.t] * (y.c in wt ? 1 : 0.3); if (y.c === it.c && y.t === it.t + 1) v += V[y.t] * 0.7; }
        top = Math.max(top, v * (it.t < 2 ? 1 : 0.7));
      }
      s += top * 0.8;
    }
    return s + Math.min(free, 14) * 3 + (free < 5 ? (free - 5) * 40 : 0);
  };
  const one = (g) => { const out = []; for (let p = 0; p < N; p++) { const t = clone(g); if (!W.mqPlace(t, p)) continue; out.push([p, value(t) + rnd() * (o.noise || 0.5), t]); } return out.sort((a, b) => b[1] - a[1]); };
  // лучшая клетка: на два хода вперёд — «Сейчас» и «Потом» игрок видит
  const best = (g, quick) => {
    const a = one(g); if (!a.length) return [null, -Infinity];
    if (quick || a[0][1] > 5e5) return [a[0][0], a[0][1]];
    let b = null, bv = -Infinity;
    for (const [p, v, t] of a.slice(0, 7)) { const z = t.done || t.over ? v : Math.max(v, (one(t)[0] || [0, -1e7])[1]); if (z > bv) { bv = z; b = p; } }
    return [b, bv];
  };
  let steps = 0; const st = { stages: [], picks: [] };
  while (!G.over && steps++ < 900) {
    if (o.check) o.check(G);
    if (G.pick) {
      st.stages.push({ kind: G.kind, left: G.left, max: G.max });
      const id = o.pol && o.pol !== 'rnd' ? G.pick.slice().sort((a, b) => o.pol.indexOf(b) - o.pol.indexOf(a))[0] : rnd.pick(G.pick);
      st.picks.push(id); W.mqPick(G, id); continue;
    }
    let [p, v] = best(G), act = null;
    const tryTool = (id, a, b, gain) => { if (!W.mqHas(G, id)) return; const t = clone(G); if (!W.mqTool(t, id, a, b)) return; const [, w] = t.done || t.over ? [0, value(t)] : best(t, id !== 'swap' && id !== 'shelf' && id !== 'drain'); if (w > v + gain) { v = w; act = [id, a, b]; } };
    tryTool('swap', undefined, undefined, 1); if (!G.hold || steps % 2) tryTool('shelf', undefined, undefined, 2);
    if (G.ch.drain > 0) tryTool('drain', undefined, undefined, 12);
    if (G.ch.tongs > 0) for (let q = 0; q < N; q += 1) if (G.cells[q] && rnd() < 0.3) tryTool('tongs', q, undefined, 25);
    if (G.ch.bellows > 0) for (let q = 0; q < N; q++) if (G.cells[q] && G.cells[q].t >= 1) tryTool('bellows', q, undefined, 60);
    if (G.ch.ladle > 0) { const gr = []; for (let q = 0; q < N; q++) if (W.mqIs(G.cells[q])) gr.push(q); for (let k = 0; k < 14; k++) { const a = rnd.pick(gr.length ? gr : [0]), b = rnd.int(0, N - 1); tryTool('ladle', a, b, 25); } }
    if (act) { W.mqTool(G, ...act); continue; }
    if (p === null) break;
    const ev = W.mqPlace(G, p); if (o.onMove) o.onMove(G, ev);
  }
  st.over = G.over; st.why = G.left > 0 ? 'full' : 'moves'; st.st = G.st; st.kind = G.kind; st.n = G.n;
  return st;
};
