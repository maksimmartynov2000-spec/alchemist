// ===================== Копия прогресса: с телефона на планшет одним файлом =====================
// Файл — простой JSON: { app: 'alchemist', v: 1, at: дата, d: { ключ хранилища: значение } }. Ничего никуда не отправляется само.
// Загрузка сначала показывает, что в копии и что сейчас; прежнее остаётся в запасе (alc:bak) — его можно вернуть.
const COPY_KEYS = ['disc', 'shop', 'shopBest2', 'puz', 'merge', 'mgBest', 'mgView', 'quest', 'mqBest', 'home', 'tips'];
let COPY_IN = null; // разобранная копия, ждёт «Заменить»
function copyMake() {
  const d = {};
  for (const k of COPY_KEYS) { const v = store.get(k, null); if (v !== null) d[k] = v; }
  return { app: 'alchemist', v: 1, at: new Date().toISOString(), d };
}
// что в копии — человеческими словами; не разобралось — null
function copySum(c) {
  if (!c || c.app !== 'alchemist' || !c.d || typeof c.d !== 'object') return null;
  try {
    const d = c.d, s = d.shop ? shopSanitize(d.shop) : null, H = homeSanitize(d.home || null), q = d.mqBest || {};
    return [
      ['Веществ открыто', String(discSanitize(d.disc || null).found.length)],
      ['Лавка', s ? 'день ' + s.day : 'не начата'],
      ['Звёзд в «Головоломках»', String(sum(Object.values(puzSanitize(d.puz || null).stars)))],
      ['Побед в походе', String(sum(Object.values(q.wins || {}).map((x) => +x || 0)))],
      ['Рекорд «Слияния»', fmt(+(d.mgBest || {}).score || 0)],
      ['Свечей в доме', homeLit(H) + ' из 16'],
    ];
  } catch (e) { return null; }
}
const copyDate = (at) => { const t = new Date(at); return isNaN(t) ? '' : t.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', ' + t.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); };
function copyRowsHtml() {
  return '<div class="h-sec">Копия прогресса</div><p class="small muted" style="margin:0 2px 10px">Один файл со всеми режимами: сохраните его про запас или откройте на другом устройстве.</p>'
    + '<div class="btns"><button type="button" class="btn" data-a="copySave">Сохранить</button><button type="button" class="btn" data-a="copyLoad">Загрузить</button></div>'
    + ((store.get('bak', null) || {}).d ? '<button type="button" class="btn wide ghost" style="margin-top:10px" data-a="copyBack">Вернуть, как было до ' + ((store.get('bak', null) || {}).r ? 'сброса' : 'загрузки') + '</button>' : '') + clSideRows();
}
ACT.copySave = async () => {
  sfx('tap');
  const txt = JSON.stringify(copyMake()), name = 'alchemist-' + new Date().toISOString().slice(0, 10) + '.json';
  // телефон и планшет — меню «Поделиться», компьютер — обычная загрузка файла
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    const f = new File([txt], name, { type: 'application/json' });
    if (navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
  }
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 20000);
  toast('Копия сохранена: ' + name, 3000);
};
ACT.copyLoad = () => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.json,application/json,text/plain'; i.id = 'copyFile'; i.hidden = true;
  i.addEventListener('change', async () => { const f = i.files[0]; i.remove(); if (f) copyRead(await f.text().catch(() => '')); });
  document.body.appendChild(i); i.click();
};
function copyRead(txt) {
  let c = null; try { c = JSON.parse(txt); } catch (e) { /* не наш файл */ }
  const a = copySum(c), b = copySum(copyMake());
  if (!a) { toast('Это не копия «Алхимика»', 3000); sfx('fail'); return; }
  COPY_IN = c;
  openSheet('Загрузить копию?', '<p class="muted" style="margin-top:0">Копия от ' + esc(copyDate(c.at) || 'неизвестного дня') + '.</p><div class="copyt"><span></span><b>В копии</b><b>Сейчас</b>'
    + a.map((r, i) => '<span>' + r[0] + '</span><span class="v">' + esc(r[1]) + '</span><span class="v muted">' + esc(b[i][1]) + '</span>').join('') + '</div>'
    + '<p class="small muted">Всё на этом устройстве станет таким, как в копии. То, что есть сейчас, останется в запасе: вернуть можно здесь же, в настройках.' + (cloud.on() ? ' Открытое раньше, что есть в облаке, добавится снова.' : '') + '</p>'
    + '<div class="btns"><button type="button" class="btn" data-a="closeSheet">Отмена</button><button type="button" class="btn pri" data-a="copyGo">Заменить</button></div>');
}
// перед сбросом — всё в запас. Сбрасывают режимы один за другим (10 минут) — остаётся то, что было до первого
function copyKeep() {
  const b = store.get('bak', null) || {};
  if (b.r && b.d && Date.now() - new Date(b.at) < 600000) return true;
  const c = copyMake(); c.r = 1; if (b.side) c.side = b.side;
  return store.set('bak', c);
}
function copyPut(c) {
  const old = copyMake(), side = (store.get('bak', null) || {}).side;
  if (side) old.side = side; // запас партий (82-cloud-own) остаётся
  if (!store.set('bak', old)) { toast('Не хватает места в памяти браузера', 3000); return; }
  for (const k of COPY_KEYS) { if (c.d[k] === undefined) store.del(k); else store.set(k, c.d[k]); }
  store.set = () => true; // до перезагрузки прежнее состояние уже ничего не запишет
  location.replace(location.pathname + '?copy=1');
}
ACT.copyGo = () => { if (COPY_IN) copyPut(COPY_IN); };
ACT.copyBack = () => { const c = store.get('bak', null); if (c && c.d) copyRead(JSON.stringify(c)); };
