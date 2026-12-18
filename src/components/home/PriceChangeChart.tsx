import { formatChange } from "@/lib/market-data";

export type CityChange = { city: string; change: number };

// Horizontal bars around a zero line: growth to the right in petrol blue,
// a fall to the left in red. Scaled to the largest change.
export default function PriceChangeChart({
  title,
  subtitle,
  changes,
  source,
}: {
  title: string;
  subtitle: string;
  changes: CityChange[];
  source: string;
}) {
  const max = Math.max(...changes.map((c) => Math.abs(c.change)), 0.1);
  const hasFall = changes.some((c) => c.change < 0);
  const zero = hasFall ? 25 : 0; // % from the left where the zero line sits
  const span = hasFall ? 58 : 80; // % of the width the largest bar may take

  return (
    <figure className="border-t-[3px] border-foreground bg-muted px-5 pb-4 pt-4">
      <figcaption>
        <span className="block text-[17px] font-bold">{title}</span>
        <span className="block text-sm text-muted-foreground">{subtitle}</span>
      </figcaption>
      <div className="mt-2">
        {changes.map((item) => {
          const width = (Math.abs(item.change) / max) * span;
          const negative = item.change < 0;
          return (
            <div key={item.city} className="my-3 grid grid-cols-[112px_1fr] items-center gap-2.5 text-base">
              <span className={`whitespace-nowrap ${item.city === "Пловдив" ? "font-extrabold" : "font-semibold"}`}>{item.city}</span>
              <div className="relative h-7">
                <span aria-hidden="true" className="absolute inset-y-[-4px] w-px bg-[#8b8178]" style={{ left: `${zero}%` }} />
                <span
                  aria-hidden="true"
                  className={`absolute top-[3px] h-[22px] ${negative ? "bg-down" : item.city === "Пловдив" ? "bg-primary" : "bg-[#5d8f9c]"}`}
                  style={{ left: `${negative ? zero - width : zero}%`, width: `${width}%` }}
                />
                <span
                  className="absolute top-[3px] whitespace-nowrap text-[15px] font-bold"
                  style={{ left: `calc(${negative ? zero : zero + width}% + 8px)` }}
                >
                  {formatChange(item.change)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">{source}</p>
    </figure>
  );
}
