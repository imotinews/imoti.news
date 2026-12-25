// "Справочник" (decided 26.12.2026): links to the official sites people need for a
// property, grouped by what they are about to do. Only links: nothing is copied here.
// scripts/check-links.ts opens every one of them each Monday (the morning task).

export type GuideLink = { title: string; url: string; what: string; owner: string; cost?: "безплатно" | "платено" };
export type GuideTopic = { id: string; title: string; links: GuideLink[] };

export const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: "kupuvam",
    title: "Купувам или продавам",
    links: [
      {
        title: "Кадастрална карта",
        url: "https://kais.cadastre.bg/bg/Map",
        what: "Намери имота на картата и виж границите му. Документите се заявяват и плащат отделно.",
        owner: "Кадастърът",
      },
      {
        title: "Къде има одобрена кадастрална карта",
        url: "https://www.cadastre.bg/teritorii-s-vlezli-v-sila-zapovedi-za-odobryavane-na-kadastralna-karta-i-kadastralni-registri",
        what: "Провери дали населеното място вече има карта.",
        owner: "Кадастърът",
      },
      {
        title: "Скици и други услуги на кадастъра",
        url: "https://www.cadastre.bg/uslugi",
        what: "Какви документи издават и как се заявяват.",
        owner: "Кадастърът",
      },
      {
        title: "Имотен регистър онлайн",
        url: "https://www.registryagency.bg/bg/registri/imoten-registar/elektronni-spravki-v-imoten-registar/",
        what: "Сметни таксата предварително или виж докъде е стигнало заявлението ти.",
        owner: "Агенция по вписванията",
      },
      {
        title: "Справка за имот на гише",
        url: "https://www.registryagency.bg/bg/registri/imoten-registar/ustni-spravki/",
        what: "Справка по името на собственика. Трябват трите имена и ЕГН.",
        owner: "Агенция по вписванията",
        cost: "платено",
      },
      {
        title: "SMS, ако някой впише нещо по имота ти",
        url: "https://www.registryagency.bg/bg/registri/imoten-registar/sms-opovestyavane-otnosno-uslugi-predostavyani-ot-imoten-registar/",
        what: "За собственици на имоти. Заявява се на място в службата по вписванията.",
        owner: "Агенция по вписванията",
        cost: "безплатно",
      },
      {
        title: "Намери нотариус",
        url: "https://www.notary-chamber.bg/notaries",
        what: "Търсене на нотариус в цялата страна.",
        owner: "Нотариална камара",
      },
      {
        title: "Търговски регистър",
        url: "https://portal.registryagency.bg/CR/Reports/VerificationPersonOrg",
        what: "Провери фирмата на строителя или продавача.",
        owner: "Агенция по вписванията",
      },
      {
        title: "Имоти на търг",
        url: "https://sales.bcpea.org/properties",
        what: "Публичните продажби на частните съдебни изпълнители.",
        owner: "Камара на ЧСИ",
      },
      {
        title: "Търгове за държавни имоти",
        url: "https://estate-sales.uslugi.io/",
        what: "Електронната платформа за продажба на имоти на държавата.",
        owner: "Агенция за публичните предприятия",
      },
      {
        title: "Търгове на Община Пловдив",
        url: "https://www.plovdiv.bg/auctions/",
        what: "Обявените търгове и конкурси.",
        owner: "Община Пловдив",
      },
    ],
  },
  {
    id: "stroya",
    title: "Строя или ремонтирам",
    links: [
      {
        title: "Градоустройство в Пловдив",
        url: "https://www.plovdiv.bg/building/",
        what: "Общият устройствен план, обяви и услуги.",
        owner: "Община Пловдив",
      },
      {
        title: "Провери строителя",
        url: "https://register.ksb.bg/",
        what: "Вписана ли е фирмата в регистъра на строителите.",
        owner: "Камара на строителите",
      },
      {
        title: "Провери инженера",
        url: "https://kiip.bg/register",
        what: "Списък на инженерите проектанти.",
        owner: "Камара на инженерите",
      },
      {
        title: "Геодезисти",
        url: "https://www.cadastre.bg/practitioners/all",
        what: "Кой има право да работи по кадастъра.",
        owner: "Кадастърът",
      },
      {
        title: "Фирми за строителен надзор",
        url: "https://dnsk.bg/registri/registar-na-liczata-izvarshvasthi-dejnostta-konsultant-sagl-chl-166-al-1-t-1-ot-zut-2003/",
        what: "Регистърът на консултантите.",
        owner: "Строителен контрол (ДНСК)",
      },
      {
        title: "Разрешения за ползване",
        url: "https://dnsk.bg/registri/publichen-registar-na-razresheniyata-za-polzvane-izdadeni-ot-dnsk/",
        what: "Разрешенията, издадени от ДНСК.",
        owner: "Строителен контрол (ДНСК)",
      },
      {
        title: "Незаконни строежи",
        url: "https://dnsk.bg/registri/publichen-registar-na-vlezlite-v-sila-zapovedi-za-premahvane-na-nezakonni-stroezhi/",
        what: "Влезлите в сила заповеди за премахване.",
        owner: "Строителен контрол (ДНСК)",
      },
    ],
  },
  {
    id: "blok",
    title: "Живея в блок",
    links: [
      {
        title: "Правилата за етажната собственост",
        url: "https://www.mrrb.bg/bg/jilistna-politika/etajna-sobstvenost/zakon-za-upravlenie-na-etajnata-sobstvenost/",
        what: "Законът и готови образци на документи.",
        owner: "Регионално министерство",
      },
      {
        title: "Професионални домоуправители",
        url: "https://www.mrrb.bg/bg/registri/registur-na-profesionalnite-upraviteli-turgovci-po-chl-47b-ot-zues/",
        what: "Провери фирмата, която управлява входа.",
        owner: "Регионално министерство",
      },
    ],
  },
  {
    id: "danaci",
    title: "Данъци",
    links: [
      {
        title: "Местни данъци и такси, Пловдив",
        url: "https://www.plovdiv.bg/item/taxes/",
        what: "Как и къде се плащат.",
        owner: "Община Пловдив",
      },
      {
        title: "Дължа ли данък в Пловдив",
        url: "https://www.plovdiv.bg/%D1%81%D0%BF%D1%80%D0%B0%D0%B2%D0%BA%D0%B8-%D0%B7%D0%B0-%D1%84%D0%B8%D0%BD%D0%B0%D0%BD%D1%81%D0%BE%D0%B2%D0%B8-%D0%B7%D0%B0%D0%B4%D1%8A%D0%BB%D0%B6%D0%B5%D0%BD%D0%B8%D1%8F/",
        what: "Проверка на задълженията.",
        owner: "Община Пловдив",
      },
    ],
  },
  {
    id: "kredit",
    title: "Жилищен кредит",
    links: [
      {
        title: "Лихвите по кредитите",
        url: "https://www.bnb.bg/Statistics/StMonetaryInterestRate/StInterestRate/StIRInterestRate/index.htm",
        what: "Официалната статистика, всеки месец.",
        owner: "БНБ",
      },
      {
        title: "Провери кредитния посредник",
        url: "https://www.bnb.bg/BankSupervision/BSCreditIntermed/BSCIRegister/index.htm",
        what: "Вписан ли е в регистъра.",
        owner: "БНБ",
      },
      {
        title: "Преди да подпишеш кредит",
        url: "https://kzp.bg/bg/potrebiteli/good-to-know/credits",
        what: "Съвети за потребителските кредити.",
        owner: "Защита на потребителите",
      },
      {
        title: "Подай жалба",
        url: "https://kzp.bg/bg/signals",
        what: "Електронна форма за сигнали и жалби.",
        owner: "Защита на потребителите",
      },
    ],
  },
  {
    id: "zakoni",
    title: "Закони",
    links: [
      {
        title: "Закон за устройство на територията",
        url: "https://www.mrrb.bg/bg/zakon-za-ustrojstvo-na-teritoriyata-84665/",
        what: "Какво и как може да се строи.",
        owner: "Регионално министерство",
      },
      {
        title: "Закон за кадастъра и имотния регистър",
        url: "https://www.cadastre.bg/zakoni-agkk",
        what: "Кадастралната карта и вписванията.",
        owner: "Кадастърът",
      },
      {
        title: "Закон за местните данъци и такси",
        url: "https://www.mrrb.bg/bg/zakon-za-mestnite-danuci-i-taksi/",
        what: "Данъкът върху имота, данъкът при покупка, такса смет.",
        owner: "Регионално министерство",
      },
      {
        title: "Закон за земеделските земи",
        url: "https://www.mrrb.bg/bg/zakon-za-sobstvenostta-i-polzvaneto-na-zemedelskite-zemi-pravilnik-za-prilagane-na-zakona/",
        what: "Собственост и ползване на земята.",
        owner: "Регионално министерство",
      },
      {
        title: "Наредби за строителството",
        url: "https://www.mrrb.bg/bg/normativni-aktove/naredbi/",
        what: "Техническите правила и норми.",
        owner: "Регионално министерство",
      },
      {
        title: "Държавен вестник",
        url: "https://dv.parliament.bg/DVWeb/index.faces",
        what: "Новите закони и промени, вторник и петък.",
        owner: "Народно събрание",
      },
    ],
  },
  {
    id: "chisla",
    title: "Числа за пазара",
    links: [
      {
        title: "Цени на жилищата по градове",
        url: "/ceni-po-gradove",
        what: "27 града, обновява се всяка седмица.",
        owner: "imoti.news",
      },
      {
        title: "Цени по сделки",
        url: "https://www.nsi.bg/statistical-data/90",
        what: "Индексът на цените на жилищата, на тримесечие.",
        owner: "НСИ",
      },
      {
        title: "Брой продажби",
        url: "https://www.registryagency.bg/bg/registri/imoten-registar/statistika/",
        what: "Колко имоти се продават, по служби.",
        owner: "Агенция по вписванията",
      },
      {
        title: "Цени в Европа",
        url: "https://ec.europa.eu/eurostat/web/housing-price-statistics",
        what: "България и другите страни. На английски.",
        owner: "Евростат",
      },
    ],
  },
];

// The quiet line under a story ("Справочник: Кадастрална карта ↗ · …", decided
// 26.12.2026): only under laws and loans, at most two links, and only when the
// headline itself is about them. Nothing fits = no line.
const CATEGORIES_WITH_LINE = ["regulatsii-zakoni", "ipoteki-finansirane"];
const ABROAD =
  /великобритания|англия|лондон|германия|берлин|франция|париж|испания|италия|гърция|турция|румъния|полша|австрия|швейцария|нидерланд|швеция|норвегия|дания|португалия|ирландия|унгария|чехия|сърбия|хърватия|македония|русия|украйна|сащ|(?:^|[^а-я])фед(?:$|[^а-я])|америк|канада|китай|япония|корея|индия|дубай|оае|саудитск|австралия/i;
const PLOVDIV = /пловдив/i;

const RULES: { when: RegExp; links: string[]; plovdiv?: string[] }[] = [
  { when: /незаконн\S* (?:строеж|постройк|сгради|къщи)/i, links: ["Незаконни строежи", "Закон за устройство на територията"] },
  { when: /кадаст|скица/i, links: ["Кадастрална карта", "Закон за кадастъра и имотния регистър"] },
  { when: /етажна\S* собственост|домоуправител|домсъвет|професионалн\S* управител/i, links: ["Правилата за етажната собственост", "Професионални домоуправители"] },
  { when: /имотн\S* (?:регистър|измам)|вписвания/i, links: ["SMS, ако някой впише нещо по имота ти", "Имотен регистър онлайн"] },
  { when: /нотариус|нотариалн/i, links: ["Намери нотариус"] },
  { when: /публичн\S* продаж|съдебн\S* изпълнител/i, links: ["Имоти на търг"] },
  {
    when: /данък\S* (?:върху|за|при покупка на) (?:\S+ )?(?:имот|жилищ|сград)|данък сгради|такса смет|данъчн\S* оценк|местн\S* данъ/i,
    links: ["Закон за местните данъци и такси"],
    plovdiv: ["Местни данъци и такси, Пловдив", "Закон за местните данъци и такси"],
  },
  { when: /земеделск\S* зем/i, links: ["Закон за земеделските земи"] },
  {
    when: /(?:^|[^А-Яа-я])(?:ПУП|ОУП|ЗУТ)(?:$|[^А-Яа-я])|устройствен\S* план|застрояван|презастро|разрешени\S* за строеж/,
    links: ["Закон за устройство на територията"],
    plovdiv: ["Градоустройство в Пловдив", "Закон за устройство на територията"],
  },
  { when: /кредитн\S* посредни/i, links: ["Провери кредитния посредник", "Преди да подпишеш кредит"] },
  { when: /кредит|ипоте|лихв/i, links: ["Лихвите по кредитите", "Преди да подпишеш кредит"] },
];

export function guideLinksFor(title: string, categorySlug: string | undefined): GuideLink[] {
  if (!categorySlug || !CATEGORIES_WITH_LINE.includes(categorySlug) || ABROAD.test(title)) return [];
  const rule = RULES.find((r) => r.when.test(title));
  if (!rule) return [];
  const names = (PLOVDIV.test(title) && rule.plovdiv) || rule.links;
  const all = GUIDE_TOPICS.flatMap((topic) => topic.links);
  return names.map((name) => all.find((l) => l.title === name)).filter((l): l is GuideLink => Boolean(l));
}
