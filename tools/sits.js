// Проверка текстов «Лавки»: формат, длина, род, решения, флаги; сводка по действиям. Правила — docs/sits.md.
// node tools/sits.js                       — всё, что лежит в src/js/31d-*
// node tools/sits.js черновик.txt          — черновик с ситуациями (без обёртки), вместе с готовыми: ловит повторы id
// node tools/sits.js черновик.txt folk     — черновик с историями гостей; let — с письмами
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'src', 'js');
const rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const { sitCheck, folkCheck } = require('./sitcheck');
const file = process.argv[2], kind = process.argv[3] || 'sit', draft = file ? fs.readFileSync(file, 'utf8') : null;
const files = fs.readdirSync(dir).filter((f) => /^31d-/.test(f)).sort();
let code = rd('30-shop-data.js').split('// ---------- обработка')[0] + rd('31b-shop-say.js') + rd('31c-shop-people.js') + files.map(rd).join('\n');
if (draft !== null) code += '\n' + { sit: 'SIT_SRC', folk: 'FOLK_SRC', let: 'LET_SRC' }[kind] + '.push(' + JSON.stringify(draft) + ');';
code += rd('31e-sits.js');
const W = vm.runInNewContext('const GLYPH = {};' + code + ';({SITS,FOLK,LETS,SIT_ERR,EFFS,EFF,CUSTOMERS,sitFits,saySex,sayTgt})', { console });
const err = W.SIT_ERR.slice(), cnt = {}, steps = W.FOLK.flatMap((f) => f.steps);
const sets = new Set(W.SITS.concat(steps, W.LETS).flatMap((s) => s.sol.flatMap((x) => x.set)));
for (const e of W.EFFS) cnt[e.id] = 0;
function part(name, k, all) {
  let mine = all;
  if (draft !== null) { if (k !== kind) return; const n = k === 'folk' ? draft.trim().split(/\n\s*\n/).filter((b) => b.trim()[0] === '@').length : draft.trim().split(/\n\s*\n/).length; mine = all.slice(all.length - n); }
  for (const e of sitCheck(W, mine, all, sets, k)) err.push(e);
  console.log(name + ': ' + mine.length + ', пустяков ' + mine.filter((s) => !s.big).length + ', бед ' + mine.filter((s) => s.big).length + ', с двойными решениями ' + mine.filter((s) => s.sol.some((x) => x.e.length > 1)).length + ', слухов ' + mine.reduce((a, s) => a + s.sol.filter((x) => x.rum).length, 0));
  for (const s of mine) for (const x of s.sol) for (const e of x.e) cnt[e]++;
}
part('ситуаций', 'sit', W.SITS); part('встреч с гостями', 'folk', steps); part('писем', 'let', W.LETS);
if (draft === null || kind === 'folk') for (const e of folkCheck(W, W.FOLK)) err.push(e);
console.log('решений на действие: ' + Object.entries(cnt).sort((a, b) => a[1] - b[1]).map(([k, n]) => k + ' ' + n).join(', '));
console.log(err.length ? 'ОШИБКИ (' + err.length + '):\n' + err.slice(0, 80).join('\n') : 'Ошибок нет');
process.exit(err.length ? 1 : 0);
