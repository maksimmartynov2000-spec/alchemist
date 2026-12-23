// ===================== Тихий фон: огонь в печи, бульканье, ночь за окном (Web Audio, без файлов и без музыки) =====================
// Свой выключатель в настройках (alc:amb), от «Звука» не зависит. Начинается с первого касания, молчит, пока игра свёрнута.
// Громкость каждого слоя своя в каждом режиме: в «Слиянии» и доме слышнее огонь, в «Открытиях» — котёл, в «Лавке» — ночь.
const AMB_MIX = { disc: [0.5, 1, 0.5], shop: [0.55, 0.35, 0.9], puz: [0.45, 0.4, 0.7], merge: [1, 0.25, 0.35], home: [0.9, 0.1, 0.9] };
const Ambient = {
  on: true, bus: null, lay: null, timer: 0, tab: 'disc', next: [0, 0, 0],
  // шум: один раз на 4 секунды, дальше по кругу; концы сведены, чтобы не щёлкало
  noise(c) {
    const n = Math.floor(c.sampleRate * 4), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), f = Math.floor(n / 8);
    let v = 0;
    for (let i = 0; i < n; i++) { v = (v + 0.03 * (Math.random() * 2 - 1)) / 1.03; d[i] = v * 6; }
    for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
    const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = f / c.sampleRate; s.loopEnd = 4;
    return s;
  },
  start() {
    if (!this.on || typeof document === 'undefined' || document.hidden) return;
    Sound.unlock();
    const c = Sound.ctx;
    if (!c) return;
    if (c.state !== 'running') { const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
    if (!this.bus) {
      this.bus = c.createGain(); this.bus.gain.value = 0.0001; this.bus.connect(c.destination);
      this.lay = [0, 1, 2].map(() => { const g = c.createGain(); g.gain.value = 0; g.connect(this.bus); return g; });
      const src = this.noise(c), band = (type, f, q, vol, to) => { const x = c.createBiquadFilter(), g = c.createGain(); x.type = type; x.frequency.value = f; x.Q.value = q; g.gain.value = vol; src.connect(x); x.connect(g); g.connect(to); return [x, g]; };
      band('lowpass', 220, 0.4, 0.16, this.lay[0]); // гул печи
      const [wf, wg] = band('bandpass', 420, 0.8, 0.1, this.lay[2]); // ветер: медленно то сильнее, то тише
      const lfo = c.createOscillator(), a = c.createGain(), b = c.createGain();
      lfo.frequency.value = 0.07; a.gain.value = 130; b.gain.value = 0.055; lfo.connect(a); a.connect(wf.frequency); lfo.connect(b); b.connect(wg.gain); lfo.start(); src.start();
    }
    this.mix(this.tab);
    this.bus.gain.setTargetAtTime(0.5, c.currentTime, 1.2);
    if (!this.timer) { this.next = [0, 0.8, 4].map((x) => c.currentTime + x); this.timer = setInterval(() => this.tick(), 700); }
  },
  stop() {
    clearInterval(this.timer); this.timer = 0;
    const c = Sound.ctx;
    if (this.bus && c) { this.bus.gain.cancelScheduledValues(c.currentTime); this.bus.gain.setTargetAtTime(0.0001, c.currentTime, 0.15); }
  },
  mix(tab) {
    this.tab = tab;
    if (this.lay) this.lay.forEach((g, i) => g.gain.setTargetAtTime((AMB_MIX[tab] || AMB_MIX.disc)[i], Sound.ctx.currentTime, 0.8));
  },
  // короткий звук в слое: частота от → до
  blip(l, f0, f1, dur, vol, at, type) {
    const c = Sound.ctx, o = c.createOscillator(), g = c.createGain(), t = Math.max(at, c.currentTime);
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.lay[l]); o.start(t); o.stop(t + dur + 0.02);
  },
  tick() {
    const c = Sound.ctx, R = Math.random;
    if (!c || c.state !== 'running') return;
    const till = c.currentTime + 1;
    for (let i = 0; i < 3; i++) if (this.next[i] < c.currentTime - 2) this.next[i] = c.currentTime;
    while (this.next[0] < till) { const f = 900 + R() * 2600; this.blip(0, f, f * 0.4, 0.012 + R() * 0.02, 0.02 + R() * 0.05, this.next[0], 'triangle'); this.next[0] += R() < 0.3 ? 0.04 + R() * 0.1 : 0.25 + R() * 1.1; } // потрескивает
    while (this.next[1] < till) { const f = 170 + R() * 190; this.blip(1, f, f * (1.7 + R() * 0.7), 0.07 + R() * 0.07, 0.03 + R() * 0.04, this.next[1]); this.next[1] += R() < 0.35 ? 0.12 + R() * 0.16 : 0.9 + R() * 2.4; } // булькает
    while (this.next[2] < till) { const n = 3 + Math.floor(R() * 3), v = 0.006 + R() * 0.008; for (let k = 0; k < n; k++) this.blip(2, 3900, 3800, 0.035, v, this.next[2] + k * 0.075); this.next[2] += 2.5 + R() * 6; } // сверчок
  },
};
