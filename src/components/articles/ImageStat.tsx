import type { ImageStat } from "@/lib/image-stats";

// Up to three figures from the story in one row, each with what it is and its
// source under it (decided 18.12). "overlay" sits on the darkened bottom of a
// picture; "band" is a dark strip under the picture, for phones, so the
// numbers stay readable and do not cover the whole photo.
export default function ImageStats({
  stats,
  layout = "overlay",
  size = "sm",
  className = "",
}: {
  stats: ImageStat[];
  layout?: "overlay" | "band";
  size?: "sm" | "lg";
  className?: string;
}) {
  if (stats.length === 0) return null;
  const single = stats.length === 1;
  const band = layout === "band";

  const valueSize = band
    ? single ? "text-[30px]" : "text-[23px]"
    : size === "lg"
      ? single ? "text-[76px]" : "text-[54px]"
      : single ? "text-[46px]" : "text-[36px]";
  const labelSize = band ? "text-[11px]" : size === "lg" ? "text-base" : single ? "text-sm" : "text-[13px]";
  const sourceSize = band ? "text-[10px]" : size === "lg" ? "text-[13px]" : single ? "text-xs" : "text-[11px]";
  const pad = band ? "px-2.5" : size === "lg" ? "px-5" : "px-4";

  return (
    <div className={`flex text-white ${band ? "bg-[#14191f] px-3 py-3" : ""} ${className}`}>
      {stats.map((stat, index) => (
        <div
          key={index}
          className={`${single ? "flex-none" : "min-w-0 flex-1"} ${
            index === 0 ? "pr-2" : `border-l border-white/30 ${pad}`
          }`}
        >
          <b className={`block font-serif font-bold leading-none tracking-[-0.01em] ${valueSize}`}>{stat.value}</b>
          {stat.label && <span className={`mt-1.5 block leading-tight ${labelSize}`}>{stat.label}</span>}
          {stat.source && <span className={`mt-0.5 block leading-tight text-white/70 ${sourceSize}`}>{stat.source}</span>}
        </div>
      ))}
    </div>
  );
}
