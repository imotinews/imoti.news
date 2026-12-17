// The 27 regional cities whose weekly prices we collect (decided 18.12.2026).
// Each site has its own address or numbers for a city; they were read from the
// sites' own city pickers on 18.12.2026, not guessed.
//   imotBg: path after https://www.imot.bg/ (Sofia is the default page)
//   alo:    region_id / location_ids on alo.bg's average-prices page
// imoti.net is collected for Plovdiv only.

export type PriceCity = { name: string; imotBg: string; alo: { region: number; location: number } };

export const PRICE_CITIES: PriceCity[] = [
  { name: "Пловдив", imotBg: "sredni-ceni/prodazhbi-plovdiv", alo: { region: 16, location: 3333 } },
  { name: "София", imotBg: "sredni-ceni", alo: { region: 22, location: 4342 } },
  { name: "Варна", imotBg: "sredni-ceni/prodazhbi-varna", alo: { region: 3, location: 554 } },
  { name: "Бургас", imotBg: "sredni-ceni/prodazhbi-burgas", alo: { region: 2, location: 300 } },
  { name: "Русе", imotBg: "sredni-ceni/prodazhbi-ruse", alo: { region: 18, location: 3564 } },
  { name: "Стара Загора", imotBg: "sredni-ceni/prodazhbi-stara-zagora", alo: { region: 23, location: 4550 } },
  { name: "Плевен", imotBg: "sredni-ceni/prodazhbi-pleven", alo: { region: 15, location: 3154 } },
  { name: "Сливен", imotBg: "sredni-ceni/prodazhbi-sliven", alo: { region: 20, location: 3792 } },
  { name: "Добрич", imotBg: "sredni-ceni/prodazhbi-dobrich", alo: { region: 8, location: 1846 } },
  { name: "Шумен", imotBg: "sredni-ceni/prodazhbi-shumen", alo: { region: 26, location: 5191 } },
  { name: "Перник", imotBg: "sredni-ceni/prodazhbi-pernik", alo: { region: 14, location: 3015 } },
  { name: "Хасково", imotBg: "sredni-ceni/prodazhbi-haskovo", alo: { region: 25, location: 5027 } },
  { name: "Ямбол", imotBg: "sredni-ceni/prodazhbi-yambol", alo: { region: 27, location: 5302 } },
  { name: "Пазарджик", imotBg: "sredni-ceni/prodazhbi-pazardzhik", alo: { region: 13, location: 2849 } },
  { name: "Благоевград", imotBg: "sredni-ceni/prodazhbi-blagoevgrad", alo: { region: 1, location: 19 } },
  { name: "Велико Търново", imotBg: "sredni-ceni/prodazhbi-veliko-tarnovo", alo: { region: 4, location: 734 } },
  { name: "Враца", imotBg: "sredni-ceni/prodazhbi-vratsa", alo: { region: 6, location: 1191 } },
  { name: "Габрово", imotBg: "sredni-ceni/prodazhbi-gabrovo", alo: { region: 7, location: 1351 } },
  { name: "Видин", imotBg: "sredni-ceni/prodazhbi-vidin", alo: { region: 5, location: 1047 } },
  { name: "Монтана", imotBg: "sredni-ceni/prodazhbi-montana", alo: { region: 12, location: 2734 } },
  { name: "Кюстендил", imotBg: "sredni-ceni/prodazhbi-kyustendil", alo: { region: 10, location: 2424 } },
  { name: "Кърджали", imotBg: "sredni-ceni/prodazhbi-kardzhali", alo: { region: 9, location: 2077 } },
  { name: "Ловеч", imotBg: "sredni-ceni/prodazhbi-lovech", alo: { region: 11, location: 2595 } },
  { name: "Търговище", imotBg: "sredni-ceni/prodazhbi-targovishte", alo: { region: 24, location: 4765 } },
  { name: "Силистра", imotBg: "sredni-ceni/prodazhbi-silistra", alo: { region: 19, location: 3677 } },
  { name: "Разград", imotBg: "sredni-ceni/prodazhbi-razgrad", alo: { region: 17, location: 3475 } },
  { name: "Смолян", imotBg: "sredni-ceni/prodazhbi-smolyan", alo: { region: 21, location: 4008 } },
];

export const PLOVDIV = PRICE_CITIES[0];
