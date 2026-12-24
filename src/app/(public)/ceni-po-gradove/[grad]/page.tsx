import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import PriceHistoryChart from "@/components/prices/PriceHistoryChart";
import { formatArticleDate } from "@/lib/article-helpers";
import { CITY_PAGES, cityBySlug, cityHref, getCityNews, inCity } from "@/lib/city-pages";
import {
  FEW_LISTINGS,
  getAllCityPrices,
  getAloDistricts,
  getLongChange,
  getPriceHistory,
  getYearChanges,
  perSqm,
} from "@/lib/market-ticker";
import { siteUrl } from "@/lib/newsletter/resend-client";
import { REGISTRY_URL, getCitySales, shortQuarter } from "@/lib/registry-sales";
import { NSI_PAGES, NSI_REGION_OF, getNsiLatest, quarterLabel, type NsiChange } from "@/lib/nsi-hpi";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ grad: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const city = cityBySlug((await params).grad);
  if (!city) return { title: "Градът не е намерен" };
  const prices = await getAllCityPrices();
  const own = prices.find((p) => p.city === city.name);
  const title = `Цени на имотите ${inCity(city.name)}: средна цена на кв. м`;
  const description = own
    ? `Средната цена на квадратен метър по обявите за апартаменти ${inCity(city.name)} е ${perSqm(own.all)}. Двустайни, тристайни, промяна за седмица и за година, цените от 2013 г. насам и имотните новини ${inCity(city.name)}.`
    : `Цените на апартаментите ${inCity(city.name)}: средна цена на квадратен метър, промяна за година, история от 2013 г. и имотните новини ${inCity(city.name)}.`;
  const url = siteUrl(cityHref(city.name));
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "website" } };
}

const dayMonth = (date: Date) => date.toLocaleDateString("bg-BG", { day: "numeric", month: "long", timeZone: "UTC" });
const monthYear = (d: Date | string) =>
  new Date(d).toLocaleDateString("bg-BG", { month: "long", year: "numeric", timeZone: "UTC" });
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${String(Math.abs(v)).replace(".", ",")}%`;

function Change({ value, label }: { value: number | null | undefined; label: string }) {
  if (value == null) return null;
  const tone = value > 0 ? "text-up" : value < 0 ? "text-down" : "text-muted-foreground";
  return (
    <span className="mt-1 block text-sm">
      <b className={tone}>
        {value > 0 ? "▲ " : value < 0 ? "▼ " : ""}
        {pct(value)}
      </b>{" "}
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

function Tile({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="border-t-2 border-foreground pt-3">
      <span className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">{label}</span>
      <b className="mt-1 block font-serif text-[30px] font-semibold leading-none sm:text-[34px]">{value}</b>
      {children}
    </div>
  );
}

export default async function CityPage({ params }: Props) {
  const city = cityBySlug((await params).grad);
  if (!city) notFound();
  const isPlovdiv = city.name === "Пловдив";
  const compare = isPlovdiv ? ["Пловдив", "София"] : city.name === "София" ? ["София", "Пловдив"] : [city.name, "Пловдив", "София"];

  const [prices, years, tenYears, history, news, districts, nsi, sales] = await Promise.all([
    getAllCityPrices(),
    getYearChanges(),
    getLongChange(city.name, 10),
    getPriceHistory(compare),
    getCityNews(city.name),
    isPlovdiv ? getAloDistricts() : Promise.resolve([]),
    getNsiLatest(),
    getCitySales(city.name),
  ]);
  const salesTop = sales ? Math.max(...sales.series.map((s) => s.sales)) : 1;
  const nsiOwn = nsi?.cities[city.name] ?? null;
  const region = NSI_REGION_OF[city.name];
  const nsiArea: NsiChange | null = nsiOwn ?? (region ? nsi?.regions[region] ?? null : null);
  const rank = prices.findIndex((p) => p.city === city.name);
  const own = rank >= 0 ? prices[rank] : null;
  const year = years.get(city.name);
  const few = own ? own.listings < FEW_LISTINGS : false;
  const ownSeries = history.series.find((s) => s.city === city.name);
  const rows = ownSeries
    ? history.months
        .map((m, i) => ({ m, v: ownSeries.values[i], d: new Date(m) }))
        .filter(({ d, v }, i) => v !== null && (d.getUTCMonth() === 11 || i === history.months.length - 1))
        .reverse()
    : [];

  return (
    <Container>
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <Link href="/ceni-po-gradove" className="text-[15px] font-bold text-primary hover:underline">
          Цени по градове
        </Link>
        <h1 className="mt-1 font-serif text-[32px] font-bold leading-tight sm:text-[44px]">Цени на имотите {inCity(city.name)}</h1>
        {own ? (
          <p className="mt-3 max-w-[780px] text-[17px] leading-relaxed text-[#3d3833]">
            Средната цена на квадратен метър по обявите за продажба на апартаменти {inCity(city.name)} е{" "}
            <b>{perSqm(own.all)}</b>, към {dayMonth(own.asOf)}. {city.name} е на {rank + 1}-о място по цена сред 27-те областни
            града.
            {few && ` Внимание: средната е от под ${FEW_LISTINGS} обяви и не е надеждна.`}
          </p>
        ) : (
          <p className="mt-3 text-[17px] text-muted-foreground">Още няма събрани цени за този град.</p>
        )}
      </div>

      {own && (
        <section className="grid grid-cols-2 gap-x-6 gap-y-6 py-6 lg:grid-cols-4">
          <Tile label="Всички апартаменти" value={perSqm(own.all)}>
            <Change value={own.allChange} label="за седмица" />
          </Tile>
          {own.twoRoom ? (
            <Tile label="Двустайни" value={perSqm(own.twoRoom)}>
              <Change value={year?.twoRoom} label="за година" />
            </Tile>
          ) : null}
          {own.threeRoom ? (
            <Tile label="Тристайни" value={perSqm(own.threeRoom)}>
              <Change value={year?.threeRoom} label="за година" />
            </Tile>
          ) : null}
          <Tile label="За година" value={year?.all != null ? pct(year.all) : "–"}>
            {tenYears && (
              <span className="mt-1 block text-sm text-muted-foreground">
                за 10 години: <b className="text-foreground">{pct(tenYears.change)}</b>
              </span>
            )}
          </Tile>
        </section>
      )}

      {nsi && nsiArea && (
        <section className="border-t border-border py-6">
          <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[28px]">Цените по реални сделки (НСИ)</h2>
          <p className="mt-2 max-w-[780px] text-[16px] leading-relaxed text-[#3d3833]">
            {nsiOwn ? (
              <>
                По данни на НСИ от вписаните сделки цените на жилищата {inCity(city.name)} са{" "}
                <b>{nsiArea.all != null ? pct(nsiArea.all) : "–"}</b> спрямо година по-рано ({quarterLabel(nsi.quarter)}).
              </>
            ) : (
              <>
                НСИ не дава отделни данни за {city.name}. В {region} район, в който е градът, цените по вписаните сделки са{" "}
                <b>{nsiArea.all != null ? pct(nsiArea.all) : "–"}</b> спрямо година по-рано ({quarterLabel(nsi.quarter)}).
              </>
            )}
            {nsi.country?.all != null && <> За цялата страна: {pct(nsi.country.all)}.</>}
          </p>
          <div className="mt-4 grid max-w-[560px] grid-cols-3 gap-x-6">
            {(
              [
                ["Всички жилища", nsiArea.all],
                ["Нови", nsiArea.new],
                ["Съществуващи", nsiArea.existing],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="border-t-2 border-foreground pt-2">
                <span className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
                <b className={`mt-1 block font-serif text-[26px] font-semibold leading-none ${value == null ? "text-muted-foreground" : ""}`}>
                  {value != null ? pct(value) : "–"}
                </b>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Източник:{" "}
            <a href={nsiOwn ? NSI_PAGES.cities : NSI_PAGES.regions} className="underline hover:text-primary" rel="noopener" target="_blank">
              НСИ, индекс на цените на жилищата
            </a>
            , промяна спрямо същото тримесечие година по-рано. Смята се от реалните сделки в имотния регистър, а не от обявите;
            затова може да се различава от офертните цени по-горе.
          </p>
        </section>
      )}

      {sales && (
        <section className="border-t border-border py-6">
          <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[28px]">Колко имоти се продават</h2>
          <p className="mt-2 max-w-[780px] text-[16px] leading-relaxed text-[#3d3833]">
            През {shortQuarter(sales.last.quarter).replace("тр.", "тримесечие на")} г. в службата по вписванията{" "}
            {city.name} са вписани <b>{sales.last.sales.toLocaleString("bg-BG")}</b> продажби на имоти
            {sales.change != null && sales.before && (
              <>
                , с <b>{pct(sales.change)}</b> спрямо същото тримесечие година по-рано ({sales.before.sales.toLocaleString("bg-BG")})
              </>
            )}
            .
          </p>
          <div className="mt-4 flex h-[140px] max-w-[640px] items-end gap-1.5" role="img" aria-label={`Продажби по тримесечия, ${city.name}`}>
            {sales.series.map((s, i) => {
              const last = i === sales.series.length - 1;
              // A phone shows the last eight quarters only.
              const old = i < sales.series.length - 8;
              return (
                <div
                  key={s.quarter}
                  className={`h-full min-w-0 flex-1 flex-col items-center justify-end ${old ? "hidden sm:flex" : "flex"}`}
                  title={`${shortQuarter(s.quarter)}: ${s.sales}`}
                >
                  <span className={`mb-1 text-[11px] tabular-nums ${last ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                    {s.sales.toLocaleString("bg-BG")}
                  </span>
                  <i
                    className={`block w-full rounded-t-[3px] ${last ? "bg-primary" : "bg-[#c9b8a4]"}`}
                    style={{ height: `${Math.max(Math.round((s.sales / salesTop) * 100), 2)}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex max-w-[640px] gap-1.5 border-t border-foreground pt-1">
            {sales.series.map((s, i) => (
              <span
                key={s.quarter}
                className={`min-w-0 flex-1 text-center text-[10px] leading-tight text-muted-foreground ${i < sales.series.length - 8 ? "hidden sm:block" : ""}`}
              >
                {shortQuarter(s.quarter).replace(" тр. ", "/")}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Източник:{" "}
            <a href={REGISTRY_URL} className="underline hover:text-primary" rel="noopener" target="_blank">
              Агенция по вписванията
            </a>
            , продажби, вписани в службата по вписванията {city.name}. Службата обхваща града и населените места около него
            (района на районния съд). Без II и III тримесечие на 2023 г.
          </p>
        </section>
      )}

      {isPlovdiv && districts.length > 0 && (
        <section className="border-t border-border py-6">
          <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[28px]">Двустайните по райони</h2>
          <table className="mt-3 w-full max-w-[560px] border-collapse text-[15px] tabular-nums">
            <thead>
              <tr className="border-b-2 border-foreground text-xs uppercase tracking-[0.06em] text-muted-foreground">
                <th className="py-2 text-left font-bold">Район</th>
                <th className="py-2 text-right font-bold">€ на кв. м</th>
                <th className="py-2 text-right font-bold">За седмица</th>
              </tr>
            </thead>
            <tbody>
              {[...districts]
                .sort((a, b) => b.value - a.value)
                .map((d) => (
                  <tr key={d.district} className="border-b border-border">
                    <td className="py-2">{d.district}</td>
                    <td className="py-2 text-right">{Math.round(d.value)}</td>
                    <td className="py-2 text-right text-sm">{d.change != null ? pct(d.change) : "–"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="mt-2 text-sm text-muted-foreground">
            Източник: alo.bg, обявите за двустайни апартаменти.{" "}
            <Link href="/#kvartali" className="font-bold text-primary hover:underline">
              Наемите и цените по квартали (Реалистимо) →
            </Link>
          </p>
        </section>
      )}

      {history.months.length > 1 && ownSeries && (
        <section className="border-t-[3px] border-foreground py-6">
          <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[30px]">
            Цените {inCity(city.name)} от {new Date(history.months[0]).getUTCFullYear()} г. насам
          </h2>
          <p className="mb-4 mt-2 max-w-[780px] text-[16px] leading-relaxed text-[#3d3833]">
            Средна цена на квадратен метър по обявите, месец по месец
            {compare.length > 1 && <>, в сравнение с {compare.slice(1).join(" и ")}</>}.
          </p>
          <PriceHistoryChart months={history.months} series={history.series} />
          {rows.length > 0 && (
            <details className="mt-4 text-[15px]">
              <summary className="cursor-pointer font-bold text-primary">Числата по години</summary>
              <table className="mt-2 w-full max-w-[420px] border-collapse tabular-nums">
                <tbody>
                  {rows.map(({ m, v }) => (
                    <tr key={m} className="border-b border-border">
                      <td className="py-1.5">{monthYear(m)}</td>
                      <td className="py-1.5 text-right">{v} € на кв. м</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </section>
      )}

      {news.length > 0 && (
        <section className="border-t-[3px] border-foreground py-6">
          <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[30px]">Новини за имотите {inCity(city.name)}</h2>
          <ul className="mt-2 divide-y divide-border">
            {news.map((a) => (
              <li key={a.slug}>
                <Link href={`/statia/${a.slug}`} className="group block py-3">
                  <span className="text-sm font-bold text-primary">{a.category?.name}</span>
                  <span className="mt-0.5 block font-serif text-[19px] font-semibold leading-snug group-hover:text-primary">
                    {a.title}
                  </span>
                  {a.publishedAt && <span className="text-sm text-muted-foreground">{formatArticleDate(a.publishedAt)}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <Link href={`/tarsene?q=${encodeURIComponent(city.name)}`} className="mt-2 inline-block font-bold text-primary hover:underline">
            Всички новини за {city.name} →
          </Link>
        </section>
      )}

      <section className="border-t-[3px] border-foreground pb-12 pt-6">
        <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Цените в другите градове</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {CITY_PAGES.filter((c) => c.name !== city.name).map((c) => (
            <Link
              key={c.slug}
              href={`/ceni-po-gradove/${c.slug}`}
              className="rounded-[3px] border border-border bg-white/60 px-3 py-1.5 text-[15px] hover:border-foreground"
            >
              {c.name}
            </Link>
          ))}
        </div>
        <p className="mt-6 max-w-[780px] text-sm leading-relaxed text-muted-foreground">
          Източник: alo.bg, средни цени по обявите за продажба на апартаменти, всяка седмица; историята е от месечните средни
          на alo.bg. Цените са от обявите (офертни), не от сключени сделки. Промяната за година е последният месец спрямо същия
          месец година по-рано.{" "}
          <Link href="/kak-smyatame" className="font-bold text-primary hover:underline">
            Как смятаме →
          </Link>
        </p>
      </section>
    </Container>
  );
}
