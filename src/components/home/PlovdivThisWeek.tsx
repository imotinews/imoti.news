import { getImotBgDistricts, getPlovdivCityWide, perSqm } from "@/lib/market-ticker";

function Change({ value }: { value: number | null }) {
  if (value === null) return null;
  const up = value > 0;
  const down = value < 0;
  return (
    <span className={`text-xs font-semibold ${up ? "text-up" : down ? "text-down" : "text-muted-foreground"}`}>
      {up ? "▲ +" : down ? "▼ −" : ""}
      {String(Math.abs(value)).replace(".", ",")}%
    </span>
  );
}

const SHOWN_DISTRICTS = ["Център", "Каменица 1", "Кършияка", "Тракия"];

// Small data box: what a square metre costs in Plovdiv this week, by the
// sites' own published figures. Changes are against the same site a week
// earlier; they appear once there are two weeks of data.
export default async function PlovdivThisWeek() {
  const [city, districts] = await Promise.all([getPlovdivCityWide(), getImotBgDistricts()]);
  if (!city) return null;
  const shown = SHOWN_DISTRICTS.flatMap((name) => districts.filter((d) => d.district === name));

  return (
    <div className="border-t border-foreground/60 px-1 pt-3">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Пловдив тази седмица</p>
      <div className="mt-1.5 flex items-baseline gap-2">
        <b className="font-serif text-[22px] font-semibold leading-none">{perSqm(city.all.value)}</b>
        <Change value={city.all.change} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">средна цена на кв. м, всички апартаменти</p>

      <dl className="mt-3 divide-y divide-border border-t border-border text-[13px]">
        {city.twoRoom && (
          <div className="flex items-center justify-between py-1">
            <dt>Двустайни</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              {perSqm(city.twoRoom.value)} <Change value={city.twoRoom.change} />
            </dd>
          </div>
        )}
        {city.threeRoom && (
          <div className="flex items-center justify-between py-1">
            <dt>Тристайни</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              {perSqm(city.threeRoom.value)} <Change value={city.threeRoom.change} />
            </dd>
          </div>
        )}
      </dl>
      <p className="mt-1 text-[11px] text-muted-foreground">По обявите в alo.bg</p>

      {shown.length > 0 && (
        <>
          <dl className="mt-3 divide-y divide-border border-t border-border text-[13px]">
            {shown.map((d) => (
              <div key={d.district} className="flex items-center justify-between py-1">
                <dt>{d.district}</dt>
                <dd className="flex items-center gap-1.5 font-medium">
                  {perSqm(d.value)} <Change value={d.change} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-[11px] text-muted-foreground">По квартали, по обявите в imot.bg</p>
        </>
      )}
    </div>
  );
}
