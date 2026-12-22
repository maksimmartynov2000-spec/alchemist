// ===================== Мир «Головоломок»: свои вещества и свои рецепты =====================
// Решение владельца от 22.12.2026: головоломки не подсказывают рецепты «Открытий», поэтому вещества здесь другие —
// запасы старого мастера. Ни одно название не совпадает с «Открытиями» (проверяет tests/engine.js).
// Строка: id|название|рисунок (GLYPH в 10-art.js)|цвет|рецепты через запятую (вещества — только из строк выше).
const PSUBS_SRC = `
iskr|Искрица|spark|#ffb84a
rosin|Росинка|drop|#7ad0ff
pesch|Песчинка|sand|#d8b880
dymka|Дымка|mist|#b8b0d0
ship|Шипучка|boil|#9ae6ff|iskr+rosin
kalen|Калёнка|crucible|#ff8a4a|iskr+pesch
ilok|Илок|mud|#a08a62|rosin+pesch
chad|Чадок|smoke|#a89ab8|iskr+dymka
mgla|Мгла|cloud|#8fa6d8|rosin+dymka
pudra|Пудра|dust|#f0c8dc|pesch+dymka
penka|Пенка|swirl|#e8f4ff|ship+dymka,ship+rosin
okal|Окалина|flakes|#d87848|kalen+rosin,kalen+dymka
glaz|Глазурь|pane|#8ae8c8|kalen+ilok,ilok+iskr
sazha|Сажа|coal|#9088a8|chad+pesch,chad+kalen
marevo|Марево|heat|#ffb08a|kalen+mgla,mgla+iskr
zakv|Закваска|bowl|#d8a86a|ship+ilok,pudra+rosin
iney|Иней|snow|#cfefff|mgla+dymka,mgla+pudra
lak|Лак|bottle|#e08a48|sazha+ship,glaz+iskr
emal|Эмаль|orb|#6ad8e8|glaz+pudra,glaz+penka
opara|Опара|mushroom|#e8c890|zakv+marevo,zakv+kalen
hrupka|Хрупка|shard|#bfe8ff|iney+pesch,iney+glaz
sirop|Сироп|drop|#ff9ac0|penka+zakv,zakv+ship
ohra|Охра|clay|#d8a04a|okal+ilok,okal+pudra
zyb|Зыбь|wave|#7aa6f0|marevo+rosin,iney+marevo
biser|Бисер|pebble|#ffd8e8|emal+rosin,hrupka+penka
tush|Тушь|night|#9a8af0|lak+sazha,lak+rosin
braga|Брага|goblet|#e07a9a|opara+sirop,opara+rosin
olifa|Олифа|flask|#f0bc4a|lak+marevo,lak+ohra
zvonets|Звонец|crystal|#a8f0e0|hrupka+emal,hrupka+okal
surik|Сурик|ore|#ff7a5a|ohra+iskr,ohra+marevo
balz|Бальзам|bottle|#7ae08a|braga+sirop,braga+pudra
lazur|Лазурь|gem|#5a9cff|tush+zyb,emal+tush
pozol|Позолота|coin|#ffd04a|surik+olifa,olifa+zvonets
shelk|Шёлк|scroll|#f0c8ff|biser+penka,opara+biser
ugolek|Негасимый уголёк|campfire|#ff7a3a|surik+sazha,surik+chad
barhat|Бархат|leaf|#c870e8|shelk+tush,shelk+lak
blag|Благовоние|candle|#f0a8e0|balz+chad,balz+olifa
tink|Тинктура|bottle|#ff8a9a|balz+braga,balz+iskr
vitrazh|Витраж|pane|#a898ff|lazur+glaz,lazur+pozol
struna|Струна|magnet|#ffc88a|pozol+shelk,pozol+zvonets
govor|Говорящее стекло|mirror|#c8f0ff|vitrazh+struna,vitrazh+zvonets
drema|Дрёма|cloud|#a0a0ff|blag+zyb,tink+mgla
eho|Эхо|swirl|#a0f0d0|struna+zvonets,struna+hrupka
vytyazh|Вытяжка|alembic|#f0e08a|tink+olifa,tink+blag
greza|Грёза|rainbow|#ffa0e0|drema+blag,drema+barhat
gul|Гул|tornado|#8a9ae8|eho+marevo,eho+zyb
medv|Медвяница|bee|#ffcf5a|vytyazh+sirop,vytyazh+pozol
chekan|Чеканка|ingot|#e8d0a0|eho+pozol,govor+struna
karman|Карманная буря|storm|#6ab0ff|gul+iskr,gul+medv
morok|Морок|shadow|#a87af0|greza+tush,greza+govor
pereliv|Перелив|orb|#8af0f0|greza+emal,medv+lazur
pruzh|Пружина|spiral|#d0d8e8|chekan+struna,chekan+eho
chasy|Часы наоборот|hourglass|#ffd8a0|pruzh+morok,pruzh+govor
siyan|Сияние|light|#fff0a0|pereliv+medv,karman+pereliv
tish|Тишь|moon|#8a9af8|morok+iney,morok+drema
zarya|Заря|sky|#ffb0a0|siyan+vytyazh,siyan+greza
bezdna|Бездна|eclipse|#9070e0|tish+gul,tish+morok
hod|Вечный ход|sym_merc|#c8e0d0|chasy+pruzh,chasy+eho
klyuch|Ключ от всех дверей|ring|#ffe08a|hod+chekan,hod+zarya
ravnov|Равновесие|rebis|#c0f0d0|zarya+bezdna,zarya+tish
istok|Исток|stream|#8ae0ff|bezdna+rosin,bezdna+vytyazh
edin|Единство|quint|#ffd0f0|ravnov+klyuch,ravnov+istok
serdce|Сердце печи|heart|#ff8a6a|istok+ugolek,klyuch+ugolek
magist|Великий магистерий|star|#ff7a9a|edin+serdce,edin+zarya
`;
const PSUBS = [], PRECIPES = [];
for (const line of PSUBS_SRC.trim().split('\n')) {
  const [id, name, g, c, rec] = line.split('|');
  PSUBS.push({ id, name, g, c });
  for (const pair of rec ? rec.split(',') : []) { const [a, b] = pair.split('+'); PRECIPES.push({ i: PRECIPES.length, a, b, out: id, k: pairKey(a, b) }); }
}
const PSUB = Object.fromEntries(PSUBS.map((s) => [s.id, s]));
PSUB.pust = { id: 'pust', name: 'Пустышка', g: 'bottle', c: '#a8a098' }; // в склянках без этикеток: ни с чем не смешивается
const PMAKES = Object.fromEntries(PSUBS.map((s) => [s.id, PRECIPES.filter((r) => r.out === s.id)]));
// глубина: вещества идут в порядке «сначала из чего, потом что», поэтому хватает одного прохода
const PDEPTH = {};
for (const s of PSUBS) PDEPTH[s.id] = PMAKES[s.id].length ? 1 + Math.min(...PMAKES[s.id].map((r) => Math.max(PDEPTH[r.a], PDEPTH[r.b]))) : 0;
const medP = (id, cls) => { const s = PSUB[id]; return s ? med(s.g, s.c, cls) : ''; };
