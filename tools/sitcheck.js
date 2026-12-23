// Правила для текстов «Лавки» (ситуации, истории гостей, письма): их проверяют и tools/sits.js, и tests/engine.js.
// Действие не называем прямо в рассказе: корни, которых в просьбе быть не должно, если это действие — решение
const ROOT = {
  son: /усыпи|снотвор/i, bodr: /взбодри|бодрящ/i, teplo: /согре(ть|й)|обогре/i, holod: /остуди|заморозь|охлади/i, pamyat: /чтобы (он |она |они |я )?вспомн/i, zabv: /чтобы (он |она |они |я )?забы/i,
  tish: /чтобы (он |она |они |оно )?(за)?молча/i, svet: /осветить|подсветить/i, nevid: /невидим/i, zdorov: /вылечи(ть|те)|исцели/i, smeh: /рассмешить|развеселить/i, pokoy: /успокоить/i, pravda: /чтобы (он |она |они )?(сказал|признал)/i,
  chist: /отмыть|отстирать/i, prevr: /превратить/i, umen: /уменьшить/i, rost: /увеличить|вырастить/i, otpug: /отпугнуть|прогнать/i, priman: /приманить/i, klei: /приклеить|склеить/i,
};
const ROD = /(шёл|вёл|[нвз]ёс|вёз|лёг|жёг|рёг|рёк|пёк|тёк|лёк|плёл|брёл|мёл|цвёл|рёл)\{\|/i;
// list — что проверяем, all — все тексты того же вида (повторы), sets — флаги, которые кто-нибудь ставит; kind — sit | folk | let
function sitCheck(W, list, all, sets, kind) {
  const err = [], ids = {}, texts = {}, long = kind === 'sit' ? 0 : 60;
  for (const s of all) { ids[s.id] = (ids[s.id] || 0) + 1; texts[s.t] = (texts[s.t] || 0) + 1; }
  const clean = (t, w, max, min) => {
    const z = W.sayTgt(W.saySex(t, 1), 1) + ' ' + W.sayTgt(W.saySex(t, 0), 3);
    if (/[{}|<>\[\]]|undefined|NaN|  /.test(z)) err.push(w + ': скобки или пробелы: ' + t);
    if (!/[.!?…»]$/.test(t)) err.push(w + ': нет точки в конце: ' + t);
    if (ROD.test(t)) err.push(w + ': «шёл{|ла}» даёт «шёлла», пишем «ш{ёл|ла}»: ' + t);
    if (/["“”]| - |\.\.\./.test(t)) err.push(w + ': кавычки «», тире —, многоточие …: ' + t);
    if (/\d/.test(t)) err.push(w + ': цифры — словами: ' + t);
    if (t.length > max) err.push(w + ': длинно (' + t.length + ' > ' + max + '): ' + t);
    if (t.length < (min || 12)) err.push(w + ': коротко: ' + t);
  };
  for (const s of list) {
    const w = s.id;
    if (ids[s.id] > 1) err.push(w + ': id повторяется');
    if (texts[s.t] > 1) err.push(w + ': рассказ повторяется');
    if (!/^[a-z0-9_]{2,24}$/.test(s.id)) err.push(w + ': id — латиница, цифры, _, до 24 знаков');
    if (!s.t) { err.push(w + ': нет рассказа'); continue; }
    clean(s.t, w + ' рассказ', 230 + long, 50);
    if (!s.still) err.push(w + ': нет строки «- …»'); else clean(s.still, w + ' по-прежнему', 100);
    if (s.sol.length < 2) err.push(w + ': решений меньше двух');
    const seen = new Set();
    for (const x of s.sol) {
      const k = x.e.slice().sort().join('+');
      if (seen.has(k)) err.push(w + ': решение повторяется ' + k); seen.add(k);
      if (x.e.length > 2) err.push(w + ': больше двух действий сразу');
      if (x.e.length === 2 && (W.EFF[x.e[0]] || {}).opp === x.e[1]) err.push(w + ': ' + k + ' гасят друг друга');
      clean(x.t, w + ' ' + k, 190 + long, 20);
      if (x.rum) clean(x.rum, w + ' слух', 130, 25);
      if (x.e.length > 1) for (const e of x.e) if (!s.half[e] && !s.sol.some((y) => y.e.length === 1 && y.e[0] === e)) err.push(w + ': для ' + k + ' нет строки «/' + e + ': …»');
      if (!(x.pay > 0 && x.pay <= 3)) err.push(w + ': плата $' + x.pay);
      for (const e of x.e) if (ROOT[e] && ROOT[e].test(s.t)) err.push(w + ': в рассказе прямо названо действие ' + e);
    }
    for (const e in s.half) { clean(s.half[e], w + ' /' + e, 140); if (!s.sol.some((x) => x.e.length > 1 && x.e.includes(e))) err.push(w + ': строка «/' + e + '» ни к чему'); if (s.sol.some((x) => x.e.length === 1 && x.e[0] === e)) err.push(w + ': «/' + e + '» лишняя — ' + e + ' уже решение'); }
    for (const e in s.bad) { clean(s.bad[e], w + ' !' + e, 160); if (s.sol.some((x) => x.e.includes(e))) err.push(w + ': !' + e + ' и решение, и порча'); }
    for (const f of s.need.concat(s.not, (s.pre || []).map((p) => p[0]))) if (!sets.has(f)) err.push(w + ': флаг «' + f + '» никто не ставит');
    for (const p of s.pre || []) clean(p[1], w + ' ~' + p[0], 130, 10);
    if (kind === 'sit') {
      if (!W.CUSTOMERS.some((c) => W.sitFits(s, c))) err.push(w + ': некому рассказать (' + s.by + ')');
      if (Array.isArray(s.by)) for (const n of s.by) if (!W.CUSTOMERS.some((c) => c.name === n)) err.push(w + ': нет посетителя «' + n + '»');
      if (s.get || s.ask) err.push(w + ': награда и выбор бывают только у гостей');
    }
    if (kind === 'folk') {
      if (!s.get) err.push(w + ': нет награды «+ …»');
      if (s.ask) { clean(s.ask.t, w + ' выбор', 170, 15); for (const z of ['a', 'b']) { if (!s.ask[z]) err.push(w + ': нет второго ответа'); else { if (s.ask[z][0].length > 28) err.push(w + ': длинная кнопка ' + s.ask[z][0]); clean(s.ask[z][1], w + ' ответ', 170, 15); } } }
    }
    if (kind === 'let' && (!s.from || s.from.length > 34)) err.push(w + ': отправитель «' + s.from + '»');
  }
  return err;
}
function folkCheck(W, list) {
  const err = [];
  for (const f of list) {
    const w = 'гость ' + f.id;
    if (f.steps.length !== 5) err.push(w + ': встреч ' + f.steps.length + ', а нужно 5');
    if (!f.name || !f.who || !/^#[0-9a-f]{6}$/.test(f.c) || !f.perk) err.push(w + ': заголовок');
  }
  return err;
}
module.exports = { sitCheck, folkCheck, ROD };
