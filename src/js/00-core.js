// ===================== Общее: хранение, случайные числа, мелочи =====================
// Всё хранится на устройстве, в localStorage под ключами alc:…; с личным кодом — ещё и в облаке (57-cloud, 82-cloud-own) (на github.io у всех приложений владельца один адрес).
const APP = { key: 'alc:', name: 'Алхимик' };

let storeWatch = null; // облако следит, что поменялось (82-cloud-own.js)
const store = {
  get(k, def) { try { const v = localStorage.getItem(APP.key + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(APP.key + k, JSON.stringify(v)); } catch (e) { return false; } if (storeWatch) storeWatch(k, v); return true; },
  del(k) { try { localStorage.removeItem(APP.key + k); } catch (e) { /* нет хранилища */ } if (storeWatch) storeWatch(k, null); },
};

// Случайные числа по зерну (mulberry32): уровни головоломок и цены дня повторяются один в один.
function seedRnd(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}
const RND = seedRnd((Date.now() ^ (Math.random() * 1e9)) >>> 0);

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (arr) => arr.reduce((a, b) => a + b, 0);
// склонение: plural(5, 'ход', 'хода', 'ходов')
// «21 золотой», «5 золотых»
const goldN = (n) => fmt(n) + ' ' + plural(n, 'золотой', 'золотых', 'золотых');
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
