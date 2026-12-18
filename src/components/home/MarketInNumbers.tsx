import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionRule from "@/components/home/SectionRule";
import PriceChangeChart from "@/components/home/PriceChangeChart";
import { getLongChange, getYearChanges, perSqm } from "@/lib/market-ticker";
import { formatChange } from "@/lib/market-data";

// The six biggest cities, set against each other over a year.
const CITIES = ["София", "Пловдив", "Варна", "Бургас", "Русе", "Стара Загора"];

const monthYear = (date: Date) =>
  date.toLocaleDateString("bg-BG", { month: "long", year: "numeric", timeZone: "UTC" }).replace(/ г\.$/, "");
const ordinal = (n: number) => `${n}-${n === 1 ? "ви" : n === 2 ? "ри" : n === 3 || n === 4 ? "ти" : "и"}`;
const COUNT_WORDS: Record<number, string> = { 2: "двата", 3: "трите", 4: "четирите", 5: "петте", 6: "шестте" };
const perCent = (value: number) => `${String(Math.abs(value)).replace(".", ",")} на сто`;

// "Пазарът в числа" on the home page, filled by itself every month from
// alo.bg's monthly history (decided 19.12.2026; replaces the hand-written
// Имотека figures). Every number is alo.bg's own average or worked out from
// two of them. Hidden when the monthly data has stopped coming.
export default async function MarketInNumbers() {
  const [years, tenYears] = await Promise.all([getYearChanges(), getLongChange("Пловдив", 10)]);
  const plovdiv = years.get("Пловдив");
  if (!plovdiv || plovdiv.all === null) return null;

  const month = plovdiv.month;
  const yearAgo = new Date(Date.UTC(month.getUTCFullYear() - 1, month.getUTCMonth(), 1));
  const changes = CITIES.flatMap((city) => {
    const change = years.get(city)?.all;
    return change == null ? [] : [{ city, change }];
  }).sort((a, b) => b.change - a.change);
  const rank = changes.findIndex((c) => c.city === "Пловдив") + 1;
  const now = tenYears?.now;

  return (
    <section className="pb-10">
      <Container>
        <SectionRule title="Пазарът в числа" />
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-10">
          <div>
            <span className="text-[15px] font-bold text-accent">Цени на жилищата</span>
            <h2 className="mt-2 font-serif text-[26px] font-bold leading-tight sm:text-[32px]">
              {plovdiv.all === 0
                ? "Цената на жилищата в Пловдив е същата като преди година"
                : `За година жилищата в Пловдив са ${plovdiv.all > 0 ? "поскъпнали" : "поевтинели"} с ${perCent(plovdiv.all)}`}
            </h2>
            <p className="mt-2 text-muted-foreground">
              Средна цена на квадратен метър по обявите за апартаменти в alo.bg, {monthYear(month)} г. спрямо{" "}
              {monthYear(yearAgo)} г.
              {changes.length > 1 &&
                ` По промяна за година Пловдив е ${ordinal(rank)} от ${COUNT_WORDS[changes.length] ?? `${changes.length}-те`} най-големи града.`}
            </p>
            <div className="mt-5 grid max-w-[440px] grid-cols-2 gap-6">
              {now && (
                <div>
                  <b className="block font-serif whitespace-nowrap text-[30px] font-bold leading-none sm:text-[36px]">{perSqm(now)}</b>
                  <span className="text-sm text-muted-foreground">средно в Пловдив</span>
                </div>
              )}
              {tenYears && (
                <div>
                  <b className="block font-serif whitespace-nowrap text-[30px] font-bold leading-none sm:text-[36px]">
                    {formatChange(tenYears.change)}
                  </b>
                  <span className="block max-w-[220px] text-sm text-muted-foreground">
                    за 10 години в Пловдив, от {monthYear(tenYears.from)} г.
                  </span>
                </div>
              )}
            </div>
            <Link href="/ceni-po-gradove" className="mt-5 inline-block font-bold text-primary hover:underline">
              Цените в 27-те града и от 2013 г. насам →
            </Link>
          </div>
          <PriceChangeChart
            title="Промяна на цената за една година"
            subtitle={`Всички апартаменти, ${monthYear(month)} г. спрямо ${monthYear(yearAgo)} г.`}
            changes={changes}
            source={`Източник: alo.bg, средни цени по обявите, данни към ${monthYear(month)} г.`}
          />
        </div>
      </Container>
    </section>
  );
}
