// Загружает движки приложения (src/js/00–59, без экранов) в отдельную область, как в браузере, и отдаёт нужные имена.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
function load(names) {
  const dir = path.join(__dirname, '..', 'src', 'js');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f < '6').sort();
  const code = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const ctx = vm.createContext({ console });
  return vm.runInContext(code + '\n;({' + names.join(',') + '})', ctx);
}
module.exports = { load };
