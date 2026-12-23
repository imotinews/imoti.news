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
// name must stand as a whole word; an adjective stem only has to start a word.
export function findCityInText(text: string, cities: string[]): string | null {
  const lower = ` ${text.toLowerCase()} `;
  let best: { city: string; at: number } | null = null;
  for (const city of cities) {
    const name = city.toLowerCase();
    const patterns = [
      new RegExp(`(?<![${LETTER}])${escape(name)}(?![${LETTER}])`),
      ...(ADJECTIVES[city] ?? []).map((stem) => new RegExp(`(?<![${LETTER}])${escape(stem)}`)),
    ];
    for (const pattern of patterns) {
      const match = pattern.exec(lower);
      if (match && (!best || match.index < best.at)) best = { city, at: match.index };
    }
  }
  return best?.city ?? null;
}
