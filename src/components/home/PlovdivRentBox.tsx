import Link from "next/link";
import { num, paybackYears, type Realistimo } from "@/lib/realistimo-data";

// The box next to the lead, first slide: rent by neighbourhood in Plovdiv and how
// many years the rent takes to pay the price back. No price per m² here, so it
// never stands next to alo.bg's Plovdiv price with a different number.
export default function PlovdivRentBox({ data }: { data: Realistimo }) {
  const { stats } = data;
  const hoods = [...stats.hoods].sort((a, b) => b.yieldPct - a.yieldPct);

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Наем по квартали в Пловдив</p>
      <p className="mt-1.5 whitespace-nowrap leading-none">
        <b className="font-serif text-[26px] font-semibold">{num(stats.city.rent)}</b>
        <span className="ml-1 text-sm font-semibold">€ на кв. м</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">средният месечен наем в града</p>
      <table className="mt-2.5 w-full table-fixed text-xs tabular-nums">
        <colgroup>
          <col />
          <col className="w-[52px]" />
          <col className="w-[84px]" />
        </colgroup>
        <thead>
          <tr className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
            <th className="pb-1 text-left font-bold">Квартал</th>
            <th className="pb-1 text-right font-bold">€/кв. м</th>
            <th className="whitespace-nowrap pb-1 text-right font-bold">Изплаща се</th>
          </tr>
        </thead>
        <tbody>
          {hoods.map((h) => (
            <tr key={h.name} className="border-t border-border/70">
              <td className="truncate py-[3px] font-semibold">{h.name.replace(/^Христо /, "")}</td>
              <td className="py-[3px] text-right">{num(h.rent)}</td>
              <td className="py-[3px] text-right">{paybackYears(h.yieldPct)} г.</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-muted-foreground">Подредени от най-бързо изплащане: за колко години наемът връща цената.</p>
      <div className="mt-1.5 flex items-baseline justify-between text-[11px] text-muted-foreground">
        <a href={stats.url} target="_blank" rel="noopener" className="hover:underline">
          по обявите в Реалистимо
        </a>
        <Link href="/#kvartali" className="text-xs font-bold text-primary hover:underline">
          Всички квартали →
        </Link>
      </div>
    </div>
  );
}
