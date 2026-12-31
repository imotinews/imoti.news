// Bulgarian district towns, for tagging stock photos with a town and finding
// the town a story is about. A photo tagged with a town goes only on stories
// whose headline names that town (decided 17.12.2026).
export const CITIES = [
  "Благоевград", "Бургас", "Варна", "Велико Търново", "Видин", "Враца", "Габрово",
  "Добрич", "Кърджали", "Кюстендил", "Ловеч", "Монтана", "Пазарджик", "Перник",
  "Плевен", "Пловдив", "Разград", "Русе", "Силистра", "Сливен", "Смолян", "София",
  "Стара Загора", "Търговище", "Хасково", "Шумен", "Ямбол",
] as const;

// Adjective stems ("пловдивските", "варненски"), so "пловдивските офиси"
// counts as a story about Plovdiv too.
export const ADJECTIVES: Record<string, string[]> = {
  "Благоевград": ["благоевградск"], "Бургас": ["бургаск"], "Варна": ["варненск"],
  "Велико Търново": ["търновск", "великотърновск"], "Видин": ["видинск"], "Враца": ["врачанск"],
  "Габрово": ["габровск"], "Добрич": ["добричк"], "Кърджали": ["кърджалийск"],
  "Кюстендил": ["кюстендилск"], "Ловеч": ["ловешк"], "Монтана": ["монтанск"],
  "Пазарджик": ["пазарджишк"], "Перник": ["пернишк"], "Плевен": ["плевенск"],
  "Пловдив": ["пловдивск"], "Разград": ["разградск"], "Русе": ["русенск"],
  "Силистра": ["силистренск"], "Сливен": ["сливенск"], "Смолян": ["смолянск"],
  "София": ["софийск"], "Стара Загора": ["старозагорск"], "Търговище": ["търговищк"],
  "Хасково": ["хасковск"], "Шумен": ["шуменск"], "Ямбол": ["ямболск"],
};

const LETTER = "а-яёѝa-z";

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// The first of the given towns that the text names, or null. The town's own
// name must stand as a whole word with a capital letter; an adjective stem only has to start a word.
export function findCityInText(text: string, cities: string[]): string | null {
  const padded = ` ${text} `;
  const lower = padded.toLowerCase();
  let best: { city: string; at: number } | null = null;
  for (const city of cities) {
    const name = city.toLowerCase();
    // The name itself needs its capital letter: "прага за облагане" is not Prague.
    const named = [...lower.matchAll(new RegExp(`(?<![${LETTER}])${escape(name)}(?![${LETTER}])`, "g"))]
      .map((match) => match.index)
      .find((at) => padded[at] !== lower[at]);
    const stems = (ADJECTIVES[city] ?? []).map((stem) => lower.search(new RegExp(`(?<![${LETTER}])${escape(stem)}`)));
    for (const at of [named ?? -1, ...stems]) {
      if (at >= 0 && (!best || at < best.at)) best = { city, at };
    }
  }
  return best?.city ?? null;
}

// Countries and cities abroad that stories name in their headlines. A photo
// taken from a link for such a story is tagged with the place, the same way
// a photo of a Bulgarian town is.
export const PLACES_ABROAD = [
  "Австралия", "Австрия", "Албания", "Англия", "Белгия", "Бразилия", "Великобритания", "Германия", "Гърция", "Дания",
  "Египет", "Естония", "Израел", "Индия", "Ирландия", "Исландия", "Испания", "Италия", "Канада", "Катар", "Кипър",
  "Китай", "Латвия", "Литва", "Люксембург", "Малта", "Мексико", "Монако", "Нидерландия", "Нова Зеландия", "Норвегия",
  "ОАЕ", "Полша", "Португалия", "Румъния", "САЩ", "Саудитска Арабия", "Северна Македония", "Сингапур", "Словакия",
  "Словения", "Сърбия", "Тайланд", "Турция", "Украйна", "Унгария", "Уелс", "Финландия", "Франция", "Хонконг", "Хърватия",
  "Черна гора", "Чехия", "Швейцария", "Швеция", "Шотландия", "Южна Корея", "Япония",
  "Абу Даби", "Амстердам", "Атина", "Барселона", "Белград", "Берлин", "Братислава", "Брюксел", "Будапеща", "Букурещ",
  "Валенсия", "Варшава", "Виена", "Вилнюс", "Дубай", "Дъблин", "Женева", "Загреб", "Истанбул", "Копенхаген", "Краков", "Лисабон",
  "Лондон", "Любляна", "Мадрид", "Маями", "Милано", "Мюнхен", "Ню Йорк", "Париж", "Порто", "Прага", "Рига", "Рим", "Севиля", "Скопие",
  "Солун", "Стокхолм", "Талин", "Токио", "Торонто", "Франкфурт", "Хага", "Хамбург", "Хелзинки", "Цюрих",
];

/**
 * The place a headline is about, at home or abroad. In "Андермат: купувачи от
 * Сингапур..." that is what stands before the colon, never Singapore.
 */
export function findPlaceInHeadline(title: string): string | null {
  const subject = title.match(/^([^:]{2,40}):\s/)?.[1] ?? title;
  return findCityInText(subject, [...CITIES, ...PLACES_ABROAD]);
}
