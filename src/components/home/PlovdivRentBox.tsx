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
      <div className="mt-1.5 flex items-baseline gap-2">
        <b className="font-serif text-[22px] font-semibold leading-none">{num(stats.city.rent)} €/м²</b>
        <span className="text-xs text-muted-foreground">наем на месец, средно; по квартали в €/м²</span>
      </div>
      <table className="mt-2 w-full text-xs">
        <thead>
          <tr className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
            <th className="pb-1 text-left font-bold">Квартал</th>
            <th className="whitespace-nowrap pb-1 text-right font-bold">Наем</th>
            <th className="whitespace-nowrap pb-1 text-right font-bold">Изплаща се</th>
          </tr>
        </thead>
        <tbody>
          {hoods.map((h) => (
            <tr key={h.name} className="border-t border-border/70">
              <td className="whitespace-nowrap py-[3px] font-semibold">{h.name.replace(/^Христо /, "")}</td>
              <td className="py-[3px] text-right">{num(h.rent)}</td>
              <td className="py-[3px] text-right">за {paybackYears(h.yieldPct)} г.</td>
            </tr>
          ))}
        </tbody>
      </table>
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
