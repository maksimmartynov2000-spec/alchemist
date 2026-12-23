// ===================== Мир веществ: стихии, вещества, рецепты =====================
// Мир «Открытий» (у «Головоломок» свой — 38-puz-world.js, рецепты отсюда там не показываются). Номер вещества (id) не менять: по нему хранится прогресс.
// Строка вещества: id|название|рисунок (GLYPH в 10-art.js)|цвет|раздел|пояснение (по желанию)
const CATS = [
  { id: 'el', name: 'Стихии' },
  { id: 'sky', name: 'Небо' },
  { id: 'nat', name: 'Природа' },
  { id: 'min', name: 'Камни' },
  { id: 'met', name: 'Металлы' },
  { id: 'sub', name: 'Вещества' },
  { id: 'cre', name: 'Существа' },
  { id: 'lab', name: 'Лаборатория' },
  { id: 'opus', name: 'Великое делание', s: 'Делание' },
];

const SUBS_SRC = `
fire|Огонь|tri_up|#ff7b3a|el|Одна из четырёх стихий. Знак — треугольник вершиной вверх: огонь поднимается.
water|Вода|tri_dn|#4aa3ff|el|Одна из четырёх стихий. Знак — треугольник вершиной вниз: вода стекает.
earth|Земля|tri_dn_l|#c09a5e|el|Одна из четырёх стихий. Знак воды, перечёркнутый: тяжёлая и сухая.
air|Воздух|tri_up_l|#bfe6ff|el|Одна из четырёх стихий. Знак огня, перечёркнутый: лёгкий и влажный.
steam|Пар|steam|#d9e2ee|el
lava|Лава|lava|#ff5a1f|el
energy|Энергия|spark|#ffd84a|el
mud|Грязь|mud|#9a7650|nat
mist|Туман|mist|#a9b8c8|el
dust|Пыль|dust|#c9b38f|el
heat|Жар|heat|#ff9a3c|el
sea|Море|wave|#3a8ae0|nat
stone|Камень|rock|#a49e94|min
wind|Ветер|swirl|#a8e0f0|el
cloud|Облако|cloud|#e8eef6|sky
rain|Дождь|rain|#6fb2ff|sky
lightning|Молния|bolt|#ffe066|sky
storm|Гроза|storm|#9aa6e6|sky
obsidian|Обсидиан|shard|#8a76b0|min|Вулканическое стекло: лава, застывшая так быстро, что не успела стать камнем.
sand|Песок|sand|#e2c37b|min
glass|Стекло|pane|#9fe3e8|lab
clay|Глина|clay|#d0805a|min
brick|Кирпич|brick|#c8603e|lab
life|Жизнь|heart|#ff5f7a|nat
sprout|Росток|sprout|#7dd35a|nat
grass|Трава|grass|#62c24c|nat
tree|Дерево|tree|#58b050|nat
forest|Лес|forest|#45a050|nat
logs|Брёвна|log|#b07a42|nat
charcoal|Уголь|coal|#8a7e74|min
campfire|Костёр|campfire|#ff8a3a|el
smoke|Дым|smoke|#aaa39c|el
ash|Пепел|ash|#bdb5ab|min
salt|Соль|sym_salt|#f2f2f2|sub|Одно из трёх начал алхимии: Соль — тело, то, что остаётся.
volcano|Вулкан|volcano|#e8602e|nat
sulfur|Сера|sym_sulf|#f3dc3a|sub|Одно из трёх начал алхимии: Сера — душа вещества, то, что горит.
ore|Руда|ore|#9a8878|min
iron|Железо|sym_iron|#bcc3cd|met|Металл Марса. Его знак — щит и копьё.
rust|Ржавчина|flakes|#c25a30|sub
steel|Сталь|ingot|#d4dbe4|met|Железо, закалённое в огне вместе с углём. Прочнее чистого железа.
cinnabar|Киноварь|crystal|#e0443a|min|Красный камень, из которого алхимики добывали ртуть.
mercury|Ртуть|sym_merc|#d7dde6|met|Одно из трёх начал алхимии: Ртуть — дух, текучее и летучее. Металл Меркурия.
lead|Свинец|sym_lead|#8e97a4|met|Самый тяжёлый и «низкий» металл, металл Сатурна. Его мечтали превратить в золото.
copper|Медь|sym_copper|#e08a52|met|Металл Венеры.
tin|Олово|sym_tin|#c6cbd2|met|Металл Юпитера.
bronze|Бронза|ingot|#d6924c|met|Сплав меди и олова. Из неё лили колокола и пушки.
sky|Небо|sky|#8fc7ff|sky
sun|Солнце|sun|#ffc93a|sky
moon|Луна|moon|#ece6cc|sky
star|Звезда|star|#fff0a0|sky
night|Ночь|night|#8a8ce6|sky
eclipse|Затмение|eclipse|#d9a04a|sky
silver|Серебро|sym_silver|#e6ecf2|met|Металл Луны.
gold|Золото|sym_gold|#ffcc33|met|Металл Солнца, совершенный металл. Цель многих алхимиков — но не главная.
cold|Холод|cold|#a8e8ff|el
ice|Лёд|ice|#bdf0ff|el
snow|Снег|snow|#f0f8ff|sky
crystal|Кристалл|crystal|#b9f2ff|min
diamond|Алмаз|gem|#eafcff|min
ruby|Рубин|gem|#ff4466|min
sapphire|Сапфир|gem|#5a84ff|min
emerald|Изумруд|gem|#3ad884|min
moonstone|Лунный камень|orb|#cfd8ff|min
mountain|Гора|mountain|#9a9daa|nat
glacier|Ледник|mountain|#a8e6ff|nat
desert|Пустыня|dunes|#e6b866|nat
oasis|Оазис|palm|#5ac48a|nat
swamp|Болото|swamp|#7f9a44|nat
island|Остров|island|#58c0a0|nat
pearl|Жемчуг|orb|#f5efe6|min
fish|Рыба|fish|#5ab4e6|cre
bird|Птица|bird|#e8d2a0|cre
salamander|Саламандра|lizard|#ff6a2a|cre|Дух огня. Алхимики верили, что саламандра живёт в пламени и не сгорает.
toad|Жаба|toad|#96bc50|cre
phoenix|Феникс|bird|#ff7a2a|cre|Птица, которая сгорает и возрождается из пепла. Знак обновления в алхимии.
bat|Летучая мышь|bat|#9a8ab8|cre
dragon|Дракон|dragon|#ec5a44|cre
bee|Пчела|bee|#f2c23a|cre
flower|Цветок|flower|#ff8ac8|nat
pollen|Пыльца|dust|#ffe27a|nat
honey|Мёд|drop|#f0a826|nat
wax|Воск|wax|#f3dfa0|lab
candle|Свеча|candle|#ffe7a8|lab
mandrake|Мандрагора|root|#d0aa70|nat|Корень, похожий на человечка. Главная трава колдунов и травников.
mushroom|Гриб|mushroom|#e0704e|nat
poison|Яд|skull|#9ee05a|lab
boiling|Кипяток|boil|#8ac8ff|el
decoction|Отвар|bottle|#b0cc60|lab
healing|Лечебное зелье|bottle|#ff5a72|lab
antidote|Противоядие|bottle|#6ae0b0|lab
sleep|Сонное зелье|bottle|#9a9aee|lab
invis|Зелье невидимости|bottle|#aab6c6|lab
tincture|Настойка|bottle|#e0a250|lab
flask|Колба|flask|#bfeff2|lab
alembic|Перегонный куб|alembic|#e08a52|lab|Сосуд для перегонки: пар поднимается, остывает и стекает в отдельную колбу.
hourglass|Песочные часы|hourglass|#e6c27a|lab
fruit|Плод|fruit|#ff7a4a|nat
juice|Сок|drop|#ffa040|nat
wine|Вино|goblet|#c8385a|lab
vinegar|Уксус|bottle|#d8c86a|sub
aquavitae|Аква вита|bottle|#f0e6c0|sub|«Вода жизни» — так алхимики называли винный спирт, полученный перегонкой.
oil|Масло|drop|#dcc640|sub
lamp|Лампа|lamp|#ffcf6a|lab
lye|Щёлок|bowl|#cfe0e6|sub
soap|Мыло|soap|#e6f0ff|lab
acid|Кислота|drop|#b8f03a|sub|«Купоросное масло» алхимиков — едкая жидкость, растворяющая металлы.
aquaregia|Царская водка|bottle|#ffb84a|sub|Смесь кислот, которая растворяет даже золото — «царя металлов».
vitriol|Купорос|crystal|#4ac06a|sub
potablegold|Питьевое золото|goblet|#ffd84a|opus|Золото, растворённое в царской водке. Алхимики считали его лекарством от всех болезней.
ink|Чернила|drop|#6a7ad0|lab
paper|Бумага|paper|#f2ead6|lab
scroll|Свиток|scroll|#e8d8b0|lab
book|Книга|book|#c87a4a|lab
grimoire|Гримуар|book|#9a5ac8|lab|Книга заклинаний и рецептов, которую пишут ночью и не показывают никому.
resin|Смола|drop|#d0922e|nat
amber|Янтарь|orb|#ffaa2a|min
electrum|Электрум|ingot|#f0d890|met|Сплав золота и серебра. Из него чеканили одни из первых монет.
amalgam|Амальгама|orb|#c8d0d8|met|Сплав ртути с другим металлом: ртуть будто растворяет золото и серебро.
mirror|Зеркало|mirror|#d8f0ff|lab
magnet|Магнит|magnet|#ec5a5a|met|Камень, который притягивает железо. Древние греки думали, что у него есть душа.
blade|Клинок|blade|#dfe6ee|lab
wall|Стена|wall|#c07a56|lab
tower|Башня|tower|#b8987a|lab
laboratory|Лаборатория|labo|#e0b25a|lab
golem|Голем|golem|#d0805a|cre|Глиняный великан, которого оживляют словом.
homunculus|Гомункул|homunc|#ffb0c8|cre|Крошечный человек, выращенный в колбе, — самая дерзкая мечта алхимиков.
light|Свет|light|#fff4b0|sky
shadow|Тень|shadow|#8a8aa6|sky
darkness|Тьма|dark|#8a7ad0|sky
rainbow|Радуга|rainbow|#ff9ad0|sky
soul|Душа|soul|#c8e0ff|opus|У алхимиков — то, что оживляет вещество. Её знаком считали серу.
ghost|Призрак|ghost|#d0d8f0|cre
dew|Лунная роса|drop|#c8d8ff|nat|Роса, собранная в полнолуние. Ей приписывали особую силу.
featherph|Перо феникса|feather|#ff9a3a|cre
dragonblood|Драконья кровь|drop|#e0283a|cre|Так называли тёмно-красную смолу одного дерева — и верили, что это настоящая кровь дракона.
aether|Эфир|spiral|#c8b8ff|opus|Тонкая материя, из которой, как думали, состоят небеса.
quintessence|Квинтэссенция|quint|#f0e0ff|opus|«Пятая сущность» — то, что стоит за четырьмя стихиями.
azoth|Азот|star6|#a8f0ff|opus|Всеобщее лекарство алхимиков, «начало и конец всего».
alkahest|Алкагест|drop|#e0ff8a|opus|Всеобщий растворитель. Шутили: в чём же его хранить?
rebis|Ребис|rebis|#e0a0ff|opus|«Двойная вещь»: соединение Серы и Ртути, мужского и женского начал.
prima|Первоматерия|orb|#a89888|opus|Первоматерия — бесформенное начало, из которого делают Камень.
nigredo|Нигредо|stage|#9a8aa6|opus|Первая стадия Великого делания — почернение: вещество «умирает» и распадается.
albedo|Альбедо|stage|#f4f4f4|opus|Вторая стадия — побеление: очищение после тьмы.
citrinitas|Цитринитас|stage|#ffd84a|opus|Третья стадия — пожелтение: пробуждение солнечного начала.
rubedo|Рубедо|stage|#ff4a4a|opus|Четвёртая стадия — покраснение: Великое делание почти завершено.
stone_ph|Философский камень|philo|#ff4a5a|opus|Цель Великого делания. Превращает свинец в золото и дарует долгую жизнь.
elixir|Эликсир жизни|bottle|#ff9ad8|opus|Философский камень, растворённый в «воде жизни». Венец алхимии.
aurora|Северное сияние|aurora|#7af0c0|sky
comet|Комета|comet|#bfe8ff|sky|Гостья с хвостом. Её появления боялись и записывали в летописи.
meteor|Метеорит|meteor|#d08a5a|sky|Небесный камень. Самые древние железные клинки ковали из таких.
hail|Град|hail|#c8e4f4|sky
river|Река|stream|#4ab0f0|nat
waterfall|Водопад|waterfall|#7ad0ff|nat
geyser|Гейзер|geyser|#a8e0e8|nat
whale|Кит|whale|#6a9ad8|cre
siren|Русалка|siren|#4ad0a0|cre
spider|Паук|spider|#a89ab8|cre
web|Паутина|web|#dfe4ea|nat
moth|Мотылёк|moth|#e0c8a0|cre
firefly|Светлячок|firefly|#d8ff6a|cre
owl|Сова|owl|#d0a878|cre
cat|Кошка|cat|#f0a85a|cre
unicorn|Единорог|unicorn|#f4d8ff|cre|Его рогу приписывали силу очищать любую отраву. За него выдавали бивень нарвала.
dwarf|Гном|dwarf|#e07a4a|cre|У алхимика Парацельса гномы — духи земли: ходят сквозь неё, как мы сквозь воздух.
gunpowder|Порох|barrel|#b0a498|sub|Китайские алхимики искали с ним бессмертие. Нашли совсем другое.
firework|Фейерверк|rocket|#ff7ac0|lab
bell|Колокол|bell|#e8b860|lab
clock|Часы|clock|#e0c080|lab
compass|Компас|compass|#ff8a6a|lab|Первые такие приборы делали так: намагниченную иглу пускали плавать в чашке.
map|Карта|map|#e6cf98|lab
ship|Корабль|ship|#c89868|lab
flour|Мука|sack|#f4ecd8|lab
dough|Тесто|dough|#f0d8a8|lab
bread|Хлеб|bread|#e0a050|lab
porcelain|Фарфор|vase|#e8f2ff|lab|Европа не знала его секрета, пока его не открыл алхимик Бётгер, от которого требовали золото.
lens|Линза|lens|#b8ecff|lab
telescope|Телескоп|spyglass|#d8a860|lab
observatory|Обсерватория|dome|#9ab0e8|lab
perfume|Духи|perfume|#ffa8d8|lab
tea|Чай|cup|#d89a5a|lab
garden|Сад|garden|#ff9ab0|nat
broom|Метла|broom|#c8a060|lab
salve|Мазь|jar|#c8e0a0|lab
snowman|Снеговик|snowman|#eef6ff|cre
cave|Пещера|cave|#8a80a0|nat
treasure|Клад|chest|#ffcc4a|lab
dream|Сновидение|dreamc|#b0a8ff|opus|Алхимики записывали сны рядом с опытами: искали в них подсказки.
`;

// Рецепты: «а+б=в» (порядок а и б не важен). Можно получить одно вещество разными рецептами.
const RECIPES_SRC = `
fire+water=steam
fire+earth=lava
fire+air=energy
water+earth=mud
water+air=mist
earth+air=dust
fire+fire=heat
water+water=sea
earth+earth=stone
air+air=wind
steam+air=cloud
cloud+water=rain
energy+air=lightning
cloud+lightning=storm
sea+wind=storm
lava+water=obsidian
lava+air=stone
stone+water=sand
sand+fire=glass
lightning+sand=glass
mud+sand=clay
clay+heat=brick
sea+lightning=life
mud+energy=life
life+earth=sprout
sprout+rain=grass
sprout+earth=tree
tree+tree=forest
tree+stone=logs
logs+heat=charcoal
logs+fire=campfire
campfire+air=smoke
grass+fire=ash
sea+heat=salt
lava+earth=volcano
volcano+air=sulfur
stone+heat=ore
ore+fire=iron
iron+water=rust
iron+charcoal=steel
ore+sulfur=cinnabar
cinnabar+fire=mercury
ore+earth=lead
ore+energy=copper
ore+sand=tin
copper+tin=bronze
cloud+air=sky
sky+fire=sun
sky+stone=moon
sky+energy=star
sky+moon=night
sun+moon=eclipse
lead+moon=silver
silver+sun=gold
wind+rain=cold
cold+water=ice
cold+rain=snow
ice+stone=crystal
charcoal+stone=diamond
crystal+fire=ruby
crystal+water=sapphire
crystal+grass=emerald
crystal+moon=moonstone
stone+stone=mountain
ice+mountain=glacier
sand+sand=desert
desert+water=oasis
mud+grass=swamp
volcano+sea=island
sand+sea=pearl
life+water=fish
life+air=bird
life+lava=salamander
life+swamp=toad
bird+fire=phoenix
bird+night=bat
salamander+bird=dragon
sprout+sun=flower
flower+air=pollen
pollen+life=bee
bee+flower=honey
honey+heat=wax
wax+fire=candle
sprout+moon=mandrake
sprout+swamp=mushroom
toad+mushroom=poison
water+heat=boiling
boiling+grass=decoction
decoction+life=healing
healing+poison=antidote
mandrake+decoction=sleep
glass+air=flask
flask+copper=alembic
glass+sand=hourglass
tree+sun=fruit
fruit+water=juice
juice+hourglass=wine
wine+air=vinegar
wine+alembic=aquavitae
aquavitae+grass=tincture
fruit+stone=oil
flask+oil=lamp
ash+water=lye
lye+oil=soap
sulfur+steam=acid
acid+salt=aquaregia
iron+acid=vitriol
aquaregia+gold=potablegold
charcoal+water=ink
logs+water=paper
paper+ink=scroll
scroll+scroll=book
book+darkness=grimoire
tree+heat=resin
resin+hourglass=amber
gold+silver=electrum
mercury+silver=amalgam
glass+silver=mirror
iron+lightning=magnet
steel+stone=blade
brick+brick=wall
wall+wall=tower
tower+alembic=laboratory
clay+life=golem
flask+life=homunculus
sun+air=light
light+stone=shadow
shadow+night=darkness
rain+sun=rainbow
light+life=soul
soul+night=ghost
moon+mist=dew
phoenix+wind=featherph
dragon+tree=dragonblood
air+star=aether
aether+life=quintessence
mercury+quintessence=azoth
aquaregia+quintessence=alkahest
sulfur+mercury=rebis
rebis+salt=prima
prima+heat=nigredo
nigredo+moon=albedo
albedo+sun=citrinitas
citrinitas+life=rubedo
rubedo+star=stone_ph
stone_ph+lead=gold
stone_ph+aquavitae=elixir
shadow+decoction=invis
light+cold=aurora
star+ice=comet
star+earth=meteor
ice+storm=hail
mountain+rain=river
river+mountain=waterfall
steam+earth=geyser
sea+life=whale
fish+soul=siren
life+dust=spider
spider+wall=web
candle+life=moth
bee+light=firefly
bird+book=owl
life+night=cat
rainbow+life=unicorn
life+mountain=dwarf
sulfur+charcoal=gunpowder
gunpowder+paper=firework
bronze+tower=bell
hourglass+steel=clock
magnet+water=compass
compass+paper=map
logs+sea=ship
grass+stone=flour
flour+water=dough
dough+heat=bread
clay+ash=porcelain
glass+light=lens
lens+sky=telescope
telescope+tower=observatory
flower+aquavitae=perfume
boiling+flower=tea
flower+flower=garden
logs+grass=broom
wax+decoction=salve
snow+snow=snowman
mountain+shadow=cave
gold+cave=treasure
sleep+soul=dream
meteor+heat=iron
river+salt=sea
garden+bee=honey
cave+life=bat
`;

const BASE = ['fire', 'water', 'earth', 'air'];
const FINAL_ID = 'stone_ph';

const SUBS = SUBS_SRC.trim().split('\n').map((line) => {
  const [id, name, g, c, cat, d] = line.split('|');
  return { id, name, g, c, cat, d: d || '' };
});
const SUB = Object.fromEntries(SUBS.map((s) => [s.id, s]));
const pairKey = (a, b) => (a < b ? a + '+' + b : b + '+' + a);
const RECIPES = RECIPES_SRC.trim().split('\n').map((line, i) => {
  const [l, out] = line.split('=');
  const [a, b] = l.split('+');
  return { i, a, b, out, k: pairKey(a, b) };
});
const PAIR = Object.fromEntries(RECIPES.map((r) => [r.k, r]));
const USES = {}; // вещество → рецепты, где оно участвует
const MAKES = {}; // вещество → рецепты, которые его дают
for (const s of SUBS) { USES[s.id] = []; MAKES[s.id] = []; }
for (const r of RECIPES) {
  USES[r.a].push(r);
  if (r.b !== r.a) USES[r.b].push(r);
  MAKES[r.out].push(r);
}
// Глубина: за сколько смешиваний самое короткое получение из стихий (для порядка в книге)
const DEPTH = (() => {
  const d = {};
  BASE.forEach((b) => { d[b] = 0; });
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of RECIPES) {
      if (d[r.a] === undefined || d[r.b] === undefined) continue;
      const v = Math.max(d[r.a], d[r.b]) + 1;
      if (d[r.out] === undefined || v < d[r.out]) { d[r.out] = v; changed = true; }
    }
  }
  return d;
})();
