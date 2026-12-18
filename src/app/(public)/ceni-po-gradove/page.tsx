import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import { FEW_LISTINGS, getAllCityPrices, getYearChanges, perSqm } from "@/lib/market-ticker";
import { siteUrl } from "@/lib/newsletter/resend-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Цени на жилищата по градове",
  description:
    "Средна цена на квадратен метър по обявите за продажба в 27-те областни града на България, всяка седмица.",
  alternates: { canonical: siteUrl("/ceni-po-gradove") },
  openGraph: { title: "Цени на жилищата по градове", type: "website" },
};

const dayMonth = (date: Date) => date.toLocaleDateString("bg-BG", { day: "numeric", month: "long", timeZone: "UTC" });

function Change({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-muted-foreground">–</span>;
  const up = value > 0;
  const down = value < 0;
  return (
    <span className={`font-semibold ${up ? "text-up" : down ? "text-down" : "text-muted-foreground"}`}>
      {up ? "▲ +" : down ? "▼ −" : ""}
      {String(Math.abs(value)).replace(".", ",")}%
    </span>
  );
}

// All 27 regional cities, by alo.bg's own whole-city averages (decided
// 18.12). Plovdiv is marked; cities whose average rests on few ads are grey.
export default async function CityPricesPage() {
  const [cities, years] = await Promise.all([getAllCityPrices(), getYearChanges()]);
  const top = Math.max(...cities.map((c) => c.all), 1);
  const newest = Math.max(...cities.map((c) => c.asOf.getTime()), 0);
  const hasChanges = cities.some((c) => c.allChange !== null);

  return (
    <Container>
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <span className="text-[15px] font-bold text-primary">Пазарът в числа</span>
        <h1 className="mt-1 font-serif text-[32px] font-bold leading-tight sm:text-[44px]">Цени на жилищата по градове</h1>
        <p className="mt-3 max-w-[780px] text-[17px] leading-relaxed text-[#3d3833]">
          Средна цена на квадратен метър по обявите за продажба в 27-те областни града, обновява се всяка седмица.
          {newest > 0 && <> Данни към {dayMonth(new Date(newest))}.</>} Градовете със сив цвят имат под {FEW_LISTINGS}{" "}
          обяви: при толкова малко обяви средната цена не е надеждна.
        </p>
      </div>

      {cities.length === 0 ? (
        <p className="py-10 text-muted-foreground">Още няма събрани цени.</p>
      ) : (
        <div className="pb-10 pt-4">
          <table className="w-full border-collapse text-[15px]">
            <thead>
              <tr className="border-b-2 border-foreground text-xs uppercase tracking-[0.06em] text-muted-foreground">
                <th className="py-2 pr-2 text-left font-bold">Град</th>
                <th className="hidden w-[30%] md:table-cell" aria-label="Графика" />
                <th className="px-2 py-2 text-right font-bold">Всички</th>
                <th className="hidden px-2 py-2 text-right font-bold sm:table-cell">Двустайни</th>
                <th className="hidden px-2 py-2 text-right font-bold sm:table-cell">Тристайни</th>
                <th className="hidden px-2 py-2 text-right font-bold sm:table-cell">За седмица</th>
                <th className="py-2 pl-2 text-right font-bold">За година</th>
              </tr>
            </thead>
            <tbody>
              {cities.map((c, index) => {
                const own = c.city === "Пловдив";
                const few = c.listings < FEW_LISTINGS;
                return (
                  <tr
                    key={c.city}
                    className={`border-b border-border ${own ? "bg-primary/[0.07] font-bold" : ""} ${few ? "text-muted-foreground" : ""}`}
                  >
                    <td className="py-2 pr-2">
                      {index + 1}. {c.city}
                      {few && (
                        <span className="ml-1.5 whitespace-nowrap rounded-sm border border-border px-1.5 py-px text-[11px] font-medium">
                          малко обяви
                        </span>
                      )}
                      {c.asOf.getTime() !== newest && (
                        <span className="ml-1.5 whitespace-nowrap text-[11px] font-normal text-muted-foreground">
                          към {dayMonth(c.asOf)}
                        </span>
                      )}
                    </td>
                    <td className="hidden px-2 md:table-cell">
                      <i
                        className={`block h-[9px] ${own ? "bg-primary" : few ? "bg-[#ddd1c3]" : "bg-[#c9b8a4]"}`}
                        style={{ width: `${Math.round((c.all / top) * 100)}%` }}
                      />
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-right">{perSqm(c.all)}</td>
                    <td className="hidden whitespace-nowrap px-2 py-2 text-right sm:table-cell">
                      {c.twoRoom ? perSqm(c.twoRoom) : "–"}
                    </td>
                    <td className="hidden whitespace-nowrap px-2 py-2 text-right sm:table-cell">
                      {c.threeRoom ? perSqm(c.threeRoom) : "–"}
                    </td>
                    <td className={`hidden whitespace-nowrap px-2 py-2 text-right text-sm sm:table-cell ${few ? "opacity-60" : ""}`}>
                      <Change value={c.allChange} />
                    </td>
                    <td className={`whitespace-nowrap py-2 pl-2 text-right text-sm ${few ? "opacity-60" : ""}`}>
                      <Change value={years.get(c.city)?.all} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted-foreground">
            Източник: alo.bg, средни цени по обявите за продажба на апартаменти. Промяната за година е от месечната
            история на alo.bg: последният месец спрямо същия месец година по-рано.
            {!hasChanges && " Промяната за седмица се появява, когато има данни от две поредни седмици."}
          </p>
        </div>
      )}
    </Container>
  );
}
