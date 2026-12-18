// Number formats shared by the price blocks. The figures themselves now come
// from the collected prices (src/lib/market-ticker.ts); the hand-written
// Имотека numbers that used to live here were replaced on 19.12.2026 by
// alo.bg's monthly history.

export function formatChange(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${String(Math.abs(value)).replace(".", ",")}%`;
}
