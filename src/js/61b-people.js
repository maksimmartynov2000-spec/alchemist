// ===================== Вид игры: лица посетителей и гостей =====================
// Портрет собирается из частей в поле 64×64. Описание — строкой «ключ:значение»:
// s кожа (0–3), h волосы (цвет), hs причёска, b борода, hat убор, hc его цвет, w одежда, f — женское лицо, o — пожилое, x — деталь
const SKIN_T = [['#f2c9a0', '#d79f73'], ['#e6b184', '#c08a5c'], ['#c98d5e', '#a06a40'], ['#8f5f3e', '#6c4429']];
const LOOKS = {
  // посетители
  'Крестьянка': 's:1 f:1 h:#8a5a30 hs:fr hat:scarf hc:#c8503c w:#6f8a4a',
  'Кузнец': 's:2 h:#3a2618 hs:short b:full w:#5a4636 x:apron hat:band hc:#8a3a24',
  'Стражник': 's:0 h:#6a4a2a hat:helm hc:#aab4c0 w:#7a2f2a b:mus x:mail',
  'Купец': 's:1 h:#5a3a20 hs:short b:goat hat:turban hc:#d9a233 w:#5a2f6a x:chain',
  'Монах': 's:0 o:1 h:#9a8a78 hs:tons w:#6a4a30 hat:hoodb hc:#553a26 b:none',
  'Травница': 's:1 f:1 h:#a8622a hs:long w:#4f7a44 hat:wreath hc:#7fc05a',
  'Рыцарь': 's:0 h:#c89a4a hs:mid w:#93a0b0 x:plate b:goat',
  'Бард': 's:0 h:#7a4a22 hs:mid hat:beret hc:#c2417e w:#3f6a8a x:feather',
  'Охотник': 's:1 h:#4a3420 b:stub hat:hood hc:#4a6a34 w:#5a4a2c',
  'Моряк': 's:2 h:#2e2018 b:full hat:band hc:#3a78b8 w:#dfe6ee x:strip',
  'Студент': 's:0 h:#3a2a1e hs:messy w:#3a4a7a x:glass hat:sqcap hc:#26304e',
  'Ведьма': 's:0 f:1 h:#3b2a4e hs:long hat:witch hc:#43305f w:#5a3f78',
  'Мельник': 's:0 o:1 h:#e8e0d0 hs:short b:mus hat:cap hc:#e6ddc8 w:#a89878',
  'Пекарь': 's:0 h:#8a5a30 b:mus hat:toque hc:#f6efe2 w:#efe6d4',
  'Звездочёт': 's:1 o:1 h:#dcd6ce b:long hat:wiz hc:#2d3a78 w:#36458c',
  'Гончар': 's:2 f:1 h:#4a2f1e hs:bun hat:band hc:#d08250 w:#a85c36',
  'Рыбак': 's:1 o:1 h:#b8b0a4 b:full hat:bucket hc:#5f7f8f w:#d0a03c',
  'Писарь': 's:0 h:#5a4a3a hs:short hat:beret hc:#3c3c5c w:#4c4c72 x:glass b:goat',
  'Пастух': 's:1 h:#b07a3a hs:messy hat:straw hc:#dcb765 w:#7f8f5a',
  'Трактирщик': 's:0 h:#a04a28 hs:bald b:mus w:#efe2cc x:apron',
  // с версии 10
  'Бабушка': 's:0 f:1 o:1 h:#ece6dc hs:fr hat:scarf hc:#8a6ab0 w:#7a5a8a x:glass',
  'Няня': 's:0 f:1 h:#b0703a hs:bun hat:bonnet hc:#f4ede0 w:#5f86a8 x:bib',
  'Прачка': 's:1 f:1 h:#c8782e hs:fr hat:band hc:#5aa8c8 w:#dfe8ee x:bib',
  'Портниха': 's:2 f:1 h:#2e1e18 hs:bun hat:none w:#8a4a8a x:tape',
  'Повариха': 's:1 f:1 h:#7a3a24 hs:fr hat:toque hc:#fbf4e6 w:#e8a87a x:bib',
  'Плотник': 's:1 h:#a8682e hs:short b:stub hat:cap hc:#7a8a5a w:#8a6a3a x:apron',
  'Сапожник': 's:0 o:1 h:#8a8078 hs:bald b:mus w:#6a4a3a x:apron',
  'Часовщик': 's:0 o:1 h:#d8d2c8 hs:short b:goat hat:none w:#2f3a4a x:mono',
  'Рудокоп': 's:2 h:#2a201a b:full hat:mine hc:#c89a3a w:#5a5048 x:soot',
  'Фонарщик': 's:1 h:#5a3a20 hs:mid hat:cap hc:#2f3f6a w:#3a4a78 x:lamp',
  'Ямщик': 's:1 h:#9a5a2a b:full hat:furh hc:#8a6a4a w:#8a2f2a',
  'Гонец': 's:2 h:#3a2418 hs:messy hat:band hc:#3aa890 w:#2f7a6a x:strap',
  'Сторож': 's:0 o:1 h:#a8a098 b:mus hat:hood hc:#3f4a68 w:#38405a x:lamp',
  'Путешественница': 's:2 f:1 h:#4a2a1a hs:long hat:straw hc:#d8b070 w:#3f8a7a x:strap',
  'Учительница': 's:0 f:1 h:#6a4a30 hs:bun hat:none w:#4a6a4a x:glass',
  'Актриса': 's:0 f:1 h:#c83a3a hs:long hat:none w:#7a1f4a x:pearl',
  'Гадалка': 's:2 f:1 h:#1f1520 hs:long hat:turban hc:#7a3fa8 w:#a83f5a x:pearl',
  'Невеста': 's:0 f:1 h:#d8a050 hs:long hat:veil hc:#ffffff w:#f6eef2 x:pearl',
  'Цветочница': 's:1 f:1 h:#8a4a20 hs:long hat:wreath hc:#ff9ad0 w:#c86a9a x:leaf',
  'Молочница': 's:0 f:1 h:#e8c060 hs:fr hat:bonnet hc:#dff0ff w:#5a8ac8 x:freck',
  'Садовник': 's:1 o:1 h:#c8c0b0 b:full hat:straw hc:#c8a858 w:#5a8a4a x:leaf',
  'Пчеловод': 's:1 h:#6a4a2a b:stub hat:net hc:#e8d090 w:#e0c878',
  'Библиотекарь': 's:3 f:1 h:#2a1a14 hs:bun hat:none w:#6a4a2f x:glass',
  'Фокусник': 's:0 h:#1f1a2a hs:short b:goat hat:top hc:#2a2438 w:#4a2f8a x:bow',
  // гости с историями
  // те, кто жил в доме (версия 14)
  'Северин': 's:0 o:1 h:#8f8478 hs:mid b:goat w:#3a4a52 x:glass',
  'Лея': 's:0 f:1 h:#a2562a hs:long hat:band hc:#e8b85a w:#a8453a x:freck',
  aglaya: 's:0 f:1 o:1 h:#cfc6ba hs:fr hat:scarf hc:#3f7a4a w:#5a7a3c x:leaf',
  tishka: 's:0 h:#e08a3a hs:messy hat:cap hc:#8a5a34 w:#b87a3a x:freck',
  prohor: 's:2 h:#2a1c14 hs:bald b:full w:#4a3a30 x:apron',
  marta: 's:2 f:1 h:#5a2a1a hs:long hat:tric hc:#26405f w:#2f5a80 x:chain',
  nikodim: 's:0 o:1 h:#e6e0d6 hs:tons b:long w:#3f3028 x:chain',
  irma: 's:0 f:1 h:#7a2f2a hs:bun w:#a83f72 x:pearl hat:none',
  foma: 's:1 h:#4a3a2a hs:messy hat:wiz hc:#6a4a9a w:#50408a x:glass b:goat',
  gugo: 's:0 o:1 h:#b88a4a hs:mid b:mus hat:coron hc:#f0c04a w:#7a2436 x:fur',
};
const HAIR = {
  short: '<path d="M20.4 27c-1.6-11 4-16 11.6-16s13.2 5 11.6 16c-1.2-4.600-2.600-6.600-4.600-7.600-4.600 1.500-9.400 1.200-14 0-2 1-3.400 3-4.600 7.600z"/>',
  mid: '<path d="M18.600 38c-2.600-17 3-28 13.400-28s16 11 13.400 28c-2.400-2-3.400-5-3.200-11-1-4-2.600-6-4.400-7-3.800 1.700-8.400 1.200-11.600 0-1.800 1-3.400 3-4.400 7 .2 6-.8 9-3.200 11z"/>',
  messy: '<path d="M19.600 28c-2.600-6-1.600-9 .4-11l-1-4 4.400 1 1.600-4 4 2.600 3-3.600 3 3.600 4.400-2 .8 4 4.200 0-1.600 4c1.600 3 1.600 6-.4 9.400-1.200-4.600-2.600-6-4.600-7-4.600 1.500-9.400 1.200-13.600 0-2 1-3.400 2.400-4.600 7z"/>',
  fr: '<path d="M20.600 27c-1-9 4-14.500 11.400-14.500S44.400 18 43.400 27C42 21 38 18.500 32 18.500S22 21 20.600 27z"/>',
  bald: '<path d="M20.200 30c-1.200-5-.8-8 .8-10 .6 3 .6 6 .6 9zM43.800 30c1.200-5 .8-8-.8-10-.6 3-.6 6-.6 9z"/>',
  tons: '<path d="M20 30c-1.600-7 .2-12 3.600-14.600C27 17 37 17 40.400 15.400 43.800 18 45.600 23 44 30c-.8-5-1.800-8-3.600-9.600-5 1.400-11.800 1.400-16.800 0C21.800 22 20.800 25 20 30z"/>',
  bun: '<circle cx="32" cy="8.500" r="5.400"/><path d="M20.400 27c-1.600-11 4-16 11.600-16s13.200 5 11.600 16c-2-6-6-8-11.600-8s-9.600 2-11.600 8z"/>',
};
HAIR.long = HAIR.fr;
const BEARD = {
  full: '<path d="M21.200 27.500c-.8 13 3.800 21 10.800 21s11.600-8 10.800-21c-1.400 4.600-3.600 6-5.600 5.400-3.200-1.800-7.200-1.800-10.400 0-2 .6-4.200-.8-5.600-5.400z"/>',
  long: '<path d="M21.200 27.500c-1.600 16 4 32 10.800 34 6.800-2 12.400-18 10.800-34-1.400 4.600-3.600 6-5.600 5.400-3.200-1.800-7.200-1.800-10.400 0-2 .6-4.200-.8-5.600-5.400z"/>',
  mus: '<path d="M25 35.400q3-4 7-1.600 4-2.400 7 1.600-3.800 1.400-7-.2-3.200 1.600-7 .2z"/>',
  goat: '<path d="M27 34q2.500-1.800 5-.4 2.500-1.400 5 .4-1 1-2 .8.600 6-3 9.200-3.600-3.200-3-9.200-1 .2-2-.8z"/>',
  stub: '<path d="M21.600 29c0 8 4.400 13 10.400 13s10.400-5 10.400-13c-1.600 4-3.600 5.400-5.400 5-3-1.600-7-1.600-10 0-1.800.4-3.800-1-5.400-5z" opacity=".45"/>',
};
// уборы: [под лицом, поверх]; {c} — цвет, {d} — темнее
const HATS = {
  scarf: ['<path d="M17 30c-2-14 5-21 15-21s17 7 15 21c-.6 6-2 10-4 13H21c-2-3-3.400-7-4-13z" fill="{d}"/>', '<path d="M18.600 27C18 15 24 9.500 32 9.500S46 15 45.400 27c-2.800-6.500-7-8.800-13.400-8.800S21.400 20.500 18.600 27z" fill="{c}"/><path d="M26 42.500l6 3.500 6-3.500-2 7.500-4-2-4 2z" fill="{c}"/><g fill="#fff" fill-opacity=".5"><circle cx="25" cy="17" r="1"/><circle cx="32" cy="13.500" r="1"/><circle cx="39" cy="17" r="1"/></g>'],
  band: ['', '<path d="M20 22.500c4-3 20-3 24 0v-3.800c-4-3-20-3-24 0z" fill="{c}"/><path d="M44 20l5 1-3 2 2 4-5-4z" fill="{d}"/>'],
  helm: ['', '<path d="M19 27c-.8-13 5-18 13-18s13.800 5 13 18l-3-1c-1-4-4-5-10-5s-9 1-10 5z" fill="{c}"/><path d="M30.600 9h2.800v23h-2.800z" fill="{d}"/><path d="M32 9V4" stroke="{d}" stroke-width="2"/><path d="M22 14q3-4 8-4" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" fill="none"/>'],
  turban: ['', '<path d="M18 23c-3-10 5-16 14-16s17 6 14 16c-6-4-22-4-28 0z" fill="{c}"/><path d="M19 20c8-8 18-10 26-4M24 9.500c8 2 14 6 20 11" stroke="{d}" stroke-width="1.800" fill="none"/><circle cx="32" cy="14.500" r="2.600" fill="#c8324a" stroke="#ffe3a0"/>'],
  hood: ['<path d="M13 52c-3-28 6-45 19-45s22 17 19 45z" fill="{d}"/>', '<path d="M15 50c-3-26 5-41 17-41s20 15 17 41c-4-3-6-9-6-20-.6-8-5-12-11-12s-10.400 4-11 12c0 11-2 17-6 20z" fill="{c}"/>'],
  hoodb: ['<path d="M14 56c0-10 4-15 18-15s18 5 18 15z" fill="{c}"/>', '<path d="M17 50q15 9 30 0-3 9-15 9t-15-9z" fill="{c}"/>'],
  wreath: ['', '<path d="M19.500 22c5-6 20-6 25 0" stroke="#5a8a3a" stroke-width="3" fill="none"/><g fill="{c}"><ellipse cx="22" cy="19" rx="3" ry="1.700" transform="rotate(-35 22 19)"/><ellipse cx="42" cy="19" rx="3" ry="1.700" transform="rotate(35 42 19)"/></g><circle cx="27" cy="17" r="2.200" fill="#fff"/><circle cx="37" cy="17" r="2.200" fill="#ffd0e0"/><circle cx="32" cy="16" r="2.400" fill="#ffe27a"/>'],
  beret: ['', '<path d="M17 22C16 11 26 7 36 8.500c9 1.500 13 7 10 11.500-7-2-20-2-29 2z" fill="{c}"/><path d="M18 22.500c8-4 20-4 27-1.800" stroke="{d}" stroke-width="2.600" fill="none"/>'],
  sqcap: ['', '<path d="M20.500 22c2-4 21-4 23 0v-5h-23z" fill="{d}"/><path d="M32 6l18 7-18 7-18-7z" fill="{c}"/><path d="M46 14.500v9" stroke="#ffcf5a" stroke-width="1.500"/><circle cx="46" cy="24.500" r="1.800" fill="#ffcf5a"/>'],
  witch: ['', '<path d="M21 20C25 10 30 2 41-1c-2 5-1 12 3 21z" fill="{c}"/><path d="M8 23c6-7 42-7 48 0-8 3-40 3-48 0z" fill="{d}"/><path d="M22.400 17.500c6-2 14-2 20.200 0l.8 2.700c-7-1.600-15-1.600-21.800 0z" fill="#c8a24a"/>'],
  wiz: ['', '<path d="M19 22C24 13 27 5 33-4c5 9 8 17 12 26-8-3-18-3-26 0z" fill="{c}"/><path d="M17.500 23.500c8-4 21-4 29 0l-.6-4c-8-3.400-20-3.400-27.800 0z" fill="{d}"/><g fill="#ffe27a"><path d="M32 6l1 2.400 2.600.2-2 1.700.7 2.500-2.300-1.400-2.300 1.400.7-2.500-2-1.700 2.600-.2z"/><circle cx="27" cy="16" r="1"/><circle cx="38" cy="15" r="1.200"/></g>'],
  cap: ['', '<path d="M19 21C18 11 25 8 32 8s14 3 13 13c-7-3-19-3-26 0z" fill="{c}"/><path d="M18 22c5-4 17-4 23-1.500-6 .4-15 2-21 4.500z" fill="{d}"/>'],
  toque: ['', '<path d="M21 17C13 15 15 4 23 5.500 25-2 39-2 41 5.500 49 4 51 15 43 17z" fill="{c}"/><path d="M21 22c5-2.600 17-2.600 22 0v-6H21z" fill="#ddd2be"/><path d="M27 6v7M32 4v9M37 6v7" stroke="#cdbfa6" stroke-width="1.200"/>'],
  bucket: ['', '<path d="M22 19c0-9 4-12 10-12s10 3 10 12z" fill="{c}"/><path d="M14 24c4-7 32-7 36 0-9-2.600-27-2.600-36 0z" fill="{d}"/>'],
  straw: ['', '<path d="M22 19c0-8 4-11 10-11s10 3 10 11z" fill="{c}"/><path d="M9 21.500c8-5 38-5 46 0-9 4-37 4-46 0z" fill="{c}"/><path d="M22 17.500c6-1.600 14-1.600 20 0" stroke="#a8453a" stroke-width="2.800" fill="none"/><path d="M12 21.500c9 2 31 2 40 0" stroke="{d}" fill="none"/>'],
  tric: ['', '<path d="M11 19C19 8 27 6 32 6s13 2 21 13c-7 4-13 4.500-21 4.500S18 23 11 19z" fill="{c}"/><path d="M12 19c12-6 28-6 40 0" stroke="#e8c060" stroke-width="1.800" fill="none"/><circle cx="32" cy="13" r="2.200" fill="#e8c060"/>'],
  bonnet: ['<path d="M17.500 30c-2-15 5-22 14.500-22s16.500 7 14.500 22c-.6 4-2 7-3.600 9H21c-1.600-2-3-5-3.500-9z" fill="{d}"/>', '<path d="M18.600 25C18 13 24 7.500 32 7.500S46 13 45.400 25c-3-5-7-7-13.400-7s-10.400 2-13.400 7z" fill="{c}"/><path d="M18.400 25.500c3-5.500 7.400-7.600 13.600-7.600s10.600 2.100 13.600 7.600" stroke="#fff" stroke-width="2.200" stroke-dasharray="2.600 1.600" fill="none"/><path d="M28 43l4 3 4-3 1 5-5-1.500L27 48z" fill="{c}"/>'],
  veil: ['<path d="M12 60c-2-30 6-50 20-50s22 20 20 50z" fill="{c}" fill-opacity=".55"/>', '<path d="M20 21c3-9 21-9 24 0-7-4-17-4-24 0z" fill="{c}"/><path d="M17 50c-1-18 1-28 5-31M47 50c1-18-1-28-5-31" stroke="{c}" stroke-opacity=".8" stroke-width="2" fill="none"/><g fill="#ffd0e0"><circle cx="26" cy="16.500" r="2.200"/><circle cx="32" cy="14.800" r="2.500"/><circle cx="38" cy="16.500" r="2.200"/></g>'],
  mine: ['', '<path d="M19 23c-.6-10 5-15 13-15s13.600 5 13 15c-8-3-18-3-26 0z" fill="{c}"/><path d="M16.500 24c8-4 23-4 31 0l-1-3c-9-3-20-3-29 0z" fill="{d}"/><circle cx="32" cy="14.500" r="4" fill="#fff3b0" stroke="{d}" stroke-width="1.600"/><circle cx="32" cy="14.500" r="7" fill="#ffe27a" opacity=".22"/>'],
  furh: ['', '<path d="M20 17c0-7 5-10 12-10s12 3 12 10z" fill="{c}"/><path d="M17 24c-1.500-6 2-8 5-8h20c3 0 6.500 2 5 8-8-3-22-3-30 0z" fill="{d}"/><path d="M19 21l2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2" stroke="#fff" stroke-opacity=".25" fill="none"/>'],
  net: ['<path d="M13 48c-1-18 2-28 6-31h26c4 3 7 13 6 31-10 6-28 6-38 0z" fill="#f4ecd0" fill-opacity=".25"/>', '<path d="M22 17c0-7 4-10 10-10s10 3 10 10z" fill="{c}"/><path d="M10 20c8-5 36-5 44 0-8 3-36 3-44 0z" fill="{d}"/><path d="M15 22v24M21 23v27M43 23v27M49 22v24M14 30q18 5 36 0M14 40q18 6 36 0" stroke="#f4ecd0" stroke-opacity=".35" stroke-width=".9" fill="none"/>'],
  top: ['', '<path d="M22.500 18L21 2c7-2.400 15-2.400 22 0l-1.500 16z" fill="{c}"/><path d="M22.300 14c6 1.600 13.400 1.600 19.400 0l-.3 4H22.600z" fill="#c23a5a"/><path d="M14 20c7-4.500 29-4.500 36 0-8 3-28 3-36 0z" fill="{d}"/><path d="M25 4v11" stroke="#fff" stroke-opacity=".25" stroke-width="1.600"/>'],
  coron: ['', '<path d="M20 21l-1.600-10 6 4.500L32 7l7.600 8.500 6-4.500L44 21c-7-2.600-17-2.600-24 0z" fill="{c}"/><path d="M20 21.500c7-2.600 17-2.600 24 0" stroke="{d}" stroke-width="2" fill="none"/><circle cx="32" cy="15.500" r="1.900" fill="#d8324a"/><circle cx="25" cy="17" r="1.300" fill="#5ab4e6"/><circle cx="39" cy="17" r="1.300" fill="#5ab4e6"/>'],
};
const XTRA = {
  apron: '<path d="M22 66l2-13h16l2 13z" fill="#7a5a3c"/><path d="M24 53l-3-6M40 53l3-6" stroke="#5c432c" stroke-width="1.800"/>',
  mail: '<path d="M18 52q14 7 28 0l1 5q-15 7-30 0z" fill="#9aa6b2"/><path d="M19 55q13 6 26 0" stroke="#5f6b78" stroke-dasharray="1.500 1.500" fill="none"/>',
  chain: '<path d="M22 50q10 13 20 0" stroke="#f0c04a" stroke-width="2.200" fill="none"/><circle cx="32" cy="57" r="2.800" fill="#f0c04a" stroke="#8a5a1a"/>',
  plate: '<path d="M10 62q0-11 11-13l3 8zM54 62q0-11-11-13l-3 8z" fill="#c4ced8" stroke="#6a7684"/><path d="M24 50q8 5 16 0l-1 7q-7 3-14 0z" fill="#dbe3ea"/>',
  feather: '<path d="M42 12c3-9 9-11 14-10-1 6-6 10-13 12z" fill="#ffe27a"/><path d="M42 13L54 4" stroke="#b88a2a"/>',
  strip: '<path d="M12 57q20 7 40 0M16 52q16 6 32 0" stroke="#3a78b8" stroke-width="2.200" fill="none"/>',
  leaf: '<path d="M42 52q8-6 12-1-5 5-12 1z" fill="#9ad86a"/><path d="M42 53q5-1 11-2" stroke="#4a7a3a" fill="none"/>',
  pearl: '<g fill="#fff5ea"><circle cx="24" cy="48" r="1.700"/><circle cx="27.500" cy="50.500" r="1.700"/><circle cx="32" cy="51.500" r="2"/><circle cx="36.500" cy="50.500" r="1.700"/><circle cx="40" cy="48" r="1.700"/></g><circle cx="21" cy="33" r="1.500" fill="#ffd27a"/><circle cx="43" cy="33" r="1.500" fill="#ffd27a"/>',
  fur: '<path d="M10 62c2-10 8-14 22-14s20 4 22 14q-10-6-22-6t-22 6z" fill="#f3ead8"/><g fill="#3a2a20"><circle cx="19" cy="56" r="1.200"/><circle cx="27" cy="53" r="1.200"/><circle cx="37" cy="53" r="1.200"/><circle cx="45" cy="56" r="1.200"/></g>',
  freck: '<g fill="#b8643a" opacity=".7"><circle cx="25" cy="31" r=".7"/><circle cx="27" cy="32.200" r=".7"/><circle cx="37" cy="32.200" r=".7"/><circle cx="39" cy="31" r=".7"/></g>',
  bib: '<path d="M23 67l2-14q7 4 14 0l2 14z" fill="#f7f1e6"/><path d="M25 53q-1-4-2-5M39 53q1-4 2-5" stroke="#d8cfc0" stroke-width="1.800" fill="none"/>',
  tape: '<path d="M22 49q1 8 0 15M42 49q-1 8 0 15" stroke="#ffd84a" stroke-width="3.200" fill="none"/><path d="M21 52h2.400M21 56h2.400M21 60h2.400M40.600 52H43M40.600 56H43M40.600 60H43" stroke="#7a5a10" stroke-width=".9"/>',
  lamp: '<path d="M46 50v4" stroke="#3a2a1a" stroke-width="1.600"/><circle cx="46" cy="57" r="8" fill="#ffd84a" opacity=".25"/><path d="M42.500 54h7l1 8h-9z" fill="#ffe89a" stroke="#6a4a1a" stroke-width="1.300"/>',
  strap: '<path d="M16 52L42 66" stroke="#6a4024" stroke-width="4"/><path d="M29 57l5 2.700" stroke="#e8c060" stroke-width="4.400"/>',
  bow: '<path d="M32 51l-7-3.500v7zM32 51l7-3.500v7z" fill="#c23a5a"/><circle cx="32" cy="51" r="1.700" fill="#8a1f3a"/>',
  glass: '', mono: '', soot: '',
};
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => clamp(Math.round(parseInt(hex.substr(i, 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('');
// mood 'sad' — попробовал и не то
const FACES = {};
function faceSvg(id, mood) {
  const fk = id + (mood || '');
  if (FACES[fk]) return FACES[fk];
  const L = {}; (LOOKS[id] || LOOKS['Крестьянка']).split(' ').forEach((p) => { const i = p.indexOf(':'); L[p.slice(0, i)] = p.slice(i + 1); });
  const [sk, sd] = SKIN_T[+L.s || 0], hr = L.h || '#5a3a20', hat = HATS[L.hat] || ['', ''], col = (t) => t.replace(/\{c\}/g, L.hc).replace(/\{d\}/g, L.hc ? shade(L.hc, 0.68) : '');
  const f = +L.f, o = +L.o, brow = shade(hr, o ? 0.85 : 0.75);
  let s = '<g fill="' + shade(hr, 0.8) + '">' + (L.hs === 'long' ? '<path d="M17.500 25c0-10 6-15 14.500-15s14.500 5 14.500 15c0 10 1 18 4 25H13.500c3-7 4-15 4-25z"/>' : '') + '</g>' + col(hat[0]);
  // плечи, шея, голова
  s += '<path d="M6 67c1-13 10-19 26-19s25 6 26 19z" fill="' + L.w + '"/><path d="M32 48c16 0 25 6 26 19H40z" fill="#000" opacity=".16"/><path d="M24.500 48.600 32 57l7.500-8.400" fill="' + sd + '" stroke="' + shade(L.w, 0.6) + '" stroke-width="1.600"/><path d="M27.400 37h9.200v11.500q-4.600 5-9.200 0z" fill="' + sd + '"/>'
    + (XTRA[L.x] && !['feather', 'freck'].includes(L.x) ? XTRA[L.x] : '')
    + '<ellipse cx="20.800" cy="28.500" rx="2.300" ry="3" fill="' + sd + '"/><ellipse cx="43.200" cy="28.500" rx="2.300" ry="3" fill="' + sd + '"/><path d="M21 25c0-9 4.600-13 11-13s11 4 11 13c0 10-5 ' + (f ? 17.500 : 17) + '-11 ' + (f ? 17.500 : 17) + 'S21 35 21 25z" fill="' + sk + '"/><path d="M34 12.100c5.600.6 9 4.500 9 12.900 0 9-4.600 16-10 17 4-5 5.500-10 5.300-17-.1-6-1.300-10-4.300-12.900z" fill="' + sd + '" opacity=".45"/>';
  // лицо
  s += (f ? '<g fill="#e8705a" opacity=".32"><ellipse cx="25.600" cy="32.600" rx="2.600" ry="1.700"/><ellipse cx="38.400" cy="32.600" rx="2.600" ry="1.700"/></g>' : '')
    + '<g fill="#fff"><ellipse cx="27.500" cy="28" rx="2.300" ry="' + (f ? 2 : 1.700) + '"/><ellipse cx="36.500" cy="28" rx="2.300" ry="' + (f ? 2 : 1.700) + '"/></g><g fill="#2a1a12"><circle cx="27.800" cy="28.100" r="1.450"/><circle cx="36.200" cy="28.100" r="1.450"/></g><g fill="#fff"><circle cx="28.300" cy="27.500" r=".5"/><circle cx="36.700" cy="27.500" r=".5"/></g>'
    + '<path d="M24.600 ' + (f ? '24.700q2.800-1.600 5.200-.4M34.200 24.300q2.400-1.200 5.200.4' : '24.900q2.600-1.900 5.400-.5M34 24.400q2.800-1.400 5.400.5') + '" stroke="' + brow + '" stroke-width="' + (f ? 1.200 : o ? 2 : 1.700) + '" stroke-linecap="round" fill="none"/>'
    + '<path d="M32.300 28.500l-1.500 4q1.200 1 2.500.3" stroke="' + sd + '" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    + (o ? '<path d="M23.600 31q1.600 1.400 3.400 1.200M40.400 31q-1.600 1.400-3.400 1.200" stroke="' + sd + '" stroke-width=".9" fill="none"/>' : '');
  if (L.b && BEARD[L.b]) s += '<g fill="' + hr + '">' + BEARD[L.b] + '</g>';
  s += '<path d="' + (mood === 'sad' ? 'M29.200 37.600q2.800-2.200 5.600 0' : 'M29 36.300q3 ' + (f ? 2.400 : 1.900) + ' 6 0') + '" stroke="' + (f ? '#b8443a' : '#8a4a3a') + '" stroke-width="' + (f ? 1.700 : 1.400) + '" stroke-linecap="round" fill="none"/>';
  if (L.x === 'glass') s += '<g fill="#cfe8f0" fill-opacity=".25" stroke="#d9b45a" stroke-width="1.100"><circle cx="27.400" cy="28.200" r="3.700"/><circle cx="36.600" cy="28.200" r="3.700"/><path d="M31.100 27.800q.9-.6 1.800 0"/></g>';
  if (L.x === 'freck') s += XTRA.freck;
  if (L.x === 'mono') s += '<circle cx="36.600" cy="28.200" r="4" fill="#cfe8f0" fill-opacity=".25" stroke="#d9b45a" stroke-width="1.300"/><path d="M40 30.500q3 8 1 17" stroke="#d9b45a" stroke-width=".9" fill="none"/>';
  if (L.x === 'soot') s += '<g fill="#1a1410" opacity=".3"><path d="M22.500 31q3-1 4.500 1-1 2-4 1zM37 33q3-2 5-1-1 3-4 2.600z"/><circle cx="33" cy="20" r="1.400"/></g>';
  s += '<g fill="' + hr + '">' + (HAIR[L.hs] || '') + '</g>' + col(hat[1]) + (L.x === 'feather' ? XTRA.feather : '');
  return (FACES[fk] = '<svg class="fc" viewBox="0 -3 64 64" aria-hidden="true">' + s + '</svg>');
}
const faceMed = (id, c, cls, mood) => '<span class="med face' + (cls ? ' ' + cls : '') + '" style="--c:' + c + '">' + faceSvg(id, mood) + '</span>';
