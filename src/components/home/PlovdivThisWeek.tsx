import Link from "next/link";
import { getAllCityPrices, getPlovdivCityWide, getYearChanges, perSqm } from "@/lib/market-ticker";

function Change({ value, label }: { value: number | null | undefined; label?: string }) {
  if (value == null) return null;
  const up = value > 0;
  const down = value < 0;
  return (
    <span className={`text-xs font-semibold ${up ? "text-up" : down ? "text-down" : "text-muted-foreground"}`}>
      {up ? "▲ +" : down ? "▼ −" : ""}
      {String(Math.abs(value)).replace(".", ",")}%
      {label && <span className="font-normal"> {label}</span>}
    </span>
  );
}

// The big cities Plovdiv is set against in the box.
const COMPARED = ["София", "Варна", "Бургас", "Пловдив", "Русе", "Стара Загора"];

// Variant В (chosen 18.12): Plovdiv's price this week, and short bars showing
// where Plovdiv stands against the big cities. All figures are alo.bg's own
// whole-city averages; the full list of 27 cities is on /ceni-po-gradove.
// framed: its own top rule; off when it sits inside the rotating box, which has one.
export default async function PlovdivThisWeek({ framed = true }: { framed?: boolean } = {}) {
  const [city, cities, years] = await Promise.all([getPlovdivCityWide(), getAllCityPrices(), getYearChanges()]);
  if (!city) return null;
  const compared = cities.filter((c) => COMPARED.includes(c.city));
  const top = Math.max(...compared.map((c) => c.all));

  return (
    <div className={framed ? "border-t border-foreground/60 pt-3" : ""}>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Пловдив тази седмица</p>
      <div className="mt-1.5 flex items-baseline gap-2">
        <b className="font-serif text-[22px] font-semibold leading-none">{perSqm(city.all.value)}</b>
        <Change value={city.all.change} label="за седмица" />
        <Change value={years.get("Пловдив")?.all} label="за година" />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {city.twoRoom || city.threeRoom
          ? [
              city.twoRoom && `двустайни ${Math.round(city.twoRoom.value)}`,
              city.threeRoom && `тристайни ${Math.round(city.threeRoom.value)}`,
            ]
              .filter(Boolean)
              .join(" · ") + " €/м²"
          : "средна цена на кв. м, всички апартаменти"}
      </p>

      {compared.length > 1 && (
        <>
          <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Спрямо големите градове
          </p>
          <ul className="mt-1">
            {compared.map((c) => {
              const own = c.city === "Пловдив";
              return (
                <li
                  key={c.city}
                  className={`grid grid-cols-[88px_minmax(0,1fr)_40px] items-center gap-2 py-[3px] text-xs ${own ? "font-bold" : ""}`}
                >
                  <span>{c.city}</span>
                  <i
                    className={`block h-2 rounded-[1px] ${own ? "bg-primary" : "bg-[#c9b8a4]"}`}
                    style={{ width: `${Math.round((c.all / top) * 100)}%` }}
                  />
                  <b className="text-right font-semibold">{Math.round(c.all)}</b>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="mt-1.5 flex items-baseline justify-between text-[11px] text-muted-foreground">
        <span>€/м², по обявите в alo.bg</span>
        <Link href="/ceni-po-gradove" className="text-xs font-bold text-primary hover:underline">
          Всички 27 града →
        </Link>
      </div>
    </div>
  );
}
