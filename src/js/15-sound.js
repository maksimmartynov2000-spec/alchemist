// ===================== Звук: синтез в самой игре (Web Audio), без файлов =====================
// На iPhone звук включается после первого касания и подчиняется переключателю «Без звука».
const Sound = {
  ctx: null,
  on: true,
  unlock() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { this.ctx = null; }
  },
  // один тон: частота (или [от, до]), длительность, форма, громкость, задержка
  tone(f, dur, type, vol, delay) {
    const c = this.ctx;
    if (!c || !this.on) return;
    if (c.state === 'suspended') c.resume();
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    if (Array.isArray(f)) { o.frequency.setValueAtTime(f[0], t0); o.frequency.exponentialRampToValueAtTime(f[1], t0 + dur); } else o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  play(name) {
    if (!this.on) return;
    this.unlock();
    if (!this.ctx) return;
    const T = (f, d, ty, v, dl) => this.tone(f, d, ty, v, dl);
    switch (name) {
      case 'tap': T([520, 640], 0.06, 'sine', 0.05); break;
      case 'drop': T([300, 720], 0.12, 'sine', 0.09); break; // бульк в котёл
      case 'bubble': for (let i = 0; i < 4; i++) T([220 + i * 60, 520 + i * 90], 0.09, 'sine', 0.07, i * 0.07); break;
      case 'new': [523, 659, 784, 1047].forEach((f, i) => T(f, 0.45, 'triangle', 0.09, i * 0.09)); T([1568, 2093], 0.6, 'sine', 0.04, 0.36); break;
      case 'known': T(660, 0.18, 'triangle', 0.07); T(880, 0.22, 'triangle', 0.05, 0.08); break;
      case 'fail': T([180, 110], 0.22, 'triangle', 0.1); break;
      case 'spark': for (let i = 0; i < 5; i++) T([1500 + i * 260, 2300 + i * 300], 0.05, 'triangle', 0.045, i * 0.045); break;
      case 'hum': T([98, 131], 0.7, 'triangle', 0.13); T([147, 196], 0.7, 'sine', 0.08, 0.05); T([294, 330], 0.5, 'sine', 0.03, 0.12); break;
      case 'clink': T(2093, 0.25, 'sine', 0.05); T(2637, 0.3, 'sine', 0.035, 0.02); break;
      case 'coin': T(1319, 0.09, 'square', 0.035); T(1760, 0.22, 'square', 0.03, 0.08); break;
      case 'merge': T([392, 784], 0.16, 'triangle', 0.08); T(1175, 0.2, 'sine', 0.04, 0.1); break;
      case 'big': [392, 523, 659, 784, 1047].forEach((f, i) => T(f, 0.5, 'triangle', 0.08, i * 0.07)); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, 0.6, 'triangle', 0.08, i * 0.11)); break;
      case 'final': [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => T(f, 1.1, 'triangle', 0.07, i * 0.14)); T([2093, 3136], 1.4, 'sine', 0.03, 0.9); break;
      case 'place': T([440, 360], 0.07, 'sine', 0.06); break;
      case 'burn': T([300, 80], 0.35, 'sawtooth', 0.04); break;
      default: break;
    }
  },
};
const sfx = (n) => Sound.play(n);
