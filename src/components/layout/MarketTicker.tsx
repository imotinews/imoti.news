import { getTickerItems, type TickerItem } from "@/lib/market-ticker";

function Pill({ change, label }: { change: number; label?: string }) {
  return (
    <span
      className={`rounded-[3px] px-1.5 text-[13px] font-bold ${
        change > 0 ? "bg-up" : change < 0 ? "bg-down" : "bg-white/20"
      }`}
      title={label}
    >
      {change > 0 ? "▲ +" : change < 0 ? "▼ −" : ""}
      {String(Math.abs(change)).replace(".", ",")}%
      <span className="font-normal opacity-80"> {label}</span>
    </span>
  );
}

function Item({ item }: { item: TickerItem }) {
  return (
    <span className="inline-flex items-center gap-2 px-6">
      <span className="text-white/85">{item.label}</span>
      {item.value && <b className="font-semibold text-white">{item.value}</b>}
      {item.change != null && <Pill change={item.change} label={item.changeLabel} />}
      {item.yearChange != null && <Pill change={item.yearChange} label="за година" />}
      <span className="text-xs text-white/50">{item.source}</span>
      <span aria-hidden="true" className="pl-4 text-white/25">
        ■
      </span>
    </span>
  );
}

// A slowly moving strip of prices, like a stock ticker. It stops while the
// mouse is over it, and moves at half speed for people who asked their
// device for less motion.
export default async function MarketTicker() {
  const items = await getTickerItems();
  if (items.length === 0) return null;

  return (
    <div className="ticker bg-ink-bar text-sm text-white" aria-label="Цени на имотите">
      <div className="ticker__track py-2">
        <div className="ticker__run">
          {items.map((item, i) => (
            <Item key={i} item={item} />
          ))}
        </div>
        <div className="ticker__run" aria-hidden="true">
          {items.map((item, i) => (
            <Item key={i} item={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
