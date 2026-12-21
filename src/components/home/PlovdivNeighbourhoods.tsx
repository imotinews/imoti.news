import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionRule from "@/components/home/SectionRule";
import Rotator from "@/components/home/Rotator";
import { REALISTIMO, monthName, num, paybackYears, realistimoFresh } from "@/lib/realistimo-data";

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")}%`;
const tone = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted-foreground");

function Big({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  return (
    <div>
      <b className={`block whitespace-nowrap font-serif text-[30px] font-bold leading-none sm:text-[36px] ${className}`}>{value}</b>
      <span className="block max-w-[220px] text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

function More() {
  if (!REALISTIMO.articleSlug) return null;
  return (
    <Link href={`/statia/${REALISTIMO.articleSlug}`} className="mt-5 inline-block font-bold text-primary hover:underline">
      Подробно: цените по квартали →
    </Link>
  );
}

// Slide A: the dearest neighbourhoods in the monthly index, with the change on the month.
function Dearest() {
  const { index } = REALISTIMO;
  const top = Math.max(...index.hoods.map((h) => h.avg));
  const first = index.hoods.reduce((a, b) => (b.avg > a.avg ? b : a));
  const riser = index.hoods.reduce((a, b) => (b.change > a.change ? b : a));
  const month = monthName(index.month);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-10">
      <div>
        <span className="text-[15px] font-bold text-accent">Цени по квартали</span>
        <h2 className="mt-2 font-serif text-[26px] font-bold leading-tight sm:text-[32px]">
          Най-скъпият квартал в Пловдив е {first.name}, с {first.avg} евро на квадратен метър
        </h2>
        <p className="mt-2 text-muted-foreground">
          Средна офертна цена на апартаментите по обявите в Реалистимо, {month} г.
          {riser.change > 0 && ` За месец най-много са поскъпнали обявите в ${riser.name}, с ${num(riser.change)} на сто.`}
        </p>
        <div className="mt-5 grid max-w-[440px] grid-cols-2 gap-6">
          <Big value={`${index.city.avg} €/м²`} label="средно в Пловдив" />
          {riser.change > 0 && <Big value={signed(riser.change)} label={`${riser.name}, най-голям ръст за месец`} className="text-up" />}
        </div>
        <More />
      </div>
      <figure className="border-t-[3px] border-foreground bg-muted px-5 pb-4 pt-4">
        <figcaption>
          <span className="block text-[17px] font-bold">{index.hoods.length}-те най-скъпи квартала</span>
          <span className="block text-sm text-muted-foreground">Средна офертна цена, €/м², и промяна за месец</span>
        </figcaption>
        <div className="mt-3">
          {[...index.hoods, { name: "Пловдив, общо", ...index.city }].map((h) => {
            const city = h.name === "Пловдив, общо";
            return (
              <div
                key={h.name}
                className={`grid grid-cols-[minmax(0,130px)_minmax(0,1fr)_48px_56px] items-center gap-2 py-1 text-sm sm:grid-cols-[150px_minmax(0,1fr)_54px_62px] sm:gap-2.5 ${
                  city ? "mt-1.5 border-t border-border pt-2 font-bold" : ""
                }`}
              >
                <span className="truncate">{h.name}</span>
                <i
                  aria-hidden="true"
                  className={`block h-3.5 rounded-r ${city ? "bg-primary" : "bg-[#5d8f9c]"}`}
                  style={{ width: `${Math.round((h.avg / top) * 100)}%` }}
                />
                <b className="text-right">{h.avg}</b>
                <span className={`text-right text-[13px] font-semibold ${tone(h.change)}`}>{signed(h.change)}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Източник:{" "}
          <a href={index.url} target="_blank" rel="noopener" className="underline">
            Индекс Реалистимо, {month}
          </a>
          , лиценз CC BY 4.0. Офертни цени, не цени по сделки.
        </p>
      </figure>
    </div>
  );
}

// Slide B: the big neighbourhoods, price, rent and yield.
function RentAndYield() {
  const { stats } = REALISTIMO;
  const hoods = [...stats.hoods].sort((a, b) => b.median - a.median);
  const top = Math.max(...hoods.map((h) => h.median));
  const best = hoods.reduce((a, b) => (b.yieldPct > a.yieldPct ? b : a));
  const worst = hoods.reduce((a, b) => (b.yieldPct < a.yieldPct ? b : a));
  const month = monthName(stats.asOf.slice(0, 7));

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-10">
      <div>
        <span className="text-[15px] font-bold text-accent">Купуване или наем</span>
        <h2 className="mt-2 font-serif text-[26px] font-bold leading-tight sm:text-[32px]">
          Апартамент в {best.name} се изплаща от наем за около {paybackYears(best.yieldPct)} години, в {worst.name} за около{" "}
          {paybackYears(worst.yieldPct)}
        </h2>
        <p className="mt-2 text-muted-foreground">
          Медианни офертни цени и наеми на апартаментите по обявите в Реалистимо, {month} г. Доходността е годишният наем
          спрямо цената, преди данъци и разходи.
        </p>
        <div className="mt-5 grid max-w-[440px] grid-cols-2 gap-6">
          <Big value={`${num(stats.city.rent)} €/м²`} label="наем на месец, средно в Пловдив" />
          <Big value={`${num(stats.city.yieldPct)}%`} label="доходност от наем годишно, преди разходи" />
        </div>
        <More />
      </div>
      <figure className="border-t-[3px] border-foreground bg-muted px-5 pb-4 pt-4">
        <figcaption>
          <span className="block text-[17px] font-bold">Цена, наем и доходност по квартали</span>
          <span className="block text-sm text-muted-foreground">Медиана по обявите за апартаменти</span>
        </figcaption>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              <th className="pb-1.5 text-left font-bold">Квартал</th>
              <th className="pb-1.5 text-right font-bold">€/м²</th>
              <th className="hidden pb-1.5 sm:table-cell" />
              <th className="pb-1.5 text-right font-bold">Наем €/м²</th>
              <th className="pb-1.5 text-right font-bold">Доходност</th>
            </tr>
          </thead>
          <tbody>
            {[...hoods, { name: "Пловдив, общо", ...stats.city }].map((h) => {
              const city = h.name === "Пловдив, общо";
              return (
                <tr key={h.name} className={city ? "border-t-2 border-border font-bold" : "border-t border-border/70"}>
                  <td className={`py-1.5 pr-2 ${city ? "" : "font-semibold"}`}>{h.name}</td>
                  <td className="py-1.5 text-right">{h.median}</td>
                  <td className="hidden w-[30%] py-1.5 pl-3 sm:table-cell">
                    <i
                      aria-hidden="true"
                      className={`block h-3 rounded-r ${city ? "bg-primary" : "bg-[#5d8f9c]"}`}
                      style={{ width: `${Math.round((h.median / top) * 100)}%` }}
                    />
                  </td>
                  <td className="py-1.5 text-right">{num(h.rent)}</td>
                  <td className="py-1.5 text-right font-bold">{num(h.yieldPct)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">
          Източник:{" "}
          <a href={stats.url} target="_blank" rel="noopener" className="underline">
            Реалистимо, статистика на цените
          </a>
          , лиценз CC BY 4.0. Офертни цени и наеми, не сделки.
        </p>
      </figure>
    </div>
  );
}

// "Кварталите в Пловдив" on the home page (decided 22.12.2026): two slides that
// change by themselves every 20 seconds or with the arrows. Figures from
// Realistimo, refreshed by hand once a month (see realistimo-data.ts).
export default function PlovdivNeighbourhoods() {
  if (!realistimoFresh()) return null;
  return (
    <section id="kvartali" className="scroll-mt-4 pb-10">
      <Container>
        <SectionRule title="Кварталите в Пловдив" />
        <Rotator
          variant="arrows"
          interval={20000}
          labels={["Най-скъпите квартали", "Наем и доходност"]}
          slides={[<Dearest key="a" />, <RentAndYield key="b" />]}
        />
      </Container>
    </section>
  );
}
