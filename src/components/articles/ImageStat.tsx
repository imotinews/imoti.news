export type ImageStatData = {
  imageStatValue?: string | null;
  imageStatLabel?: string | null;
  imageStatSource?: string | null;
};

export function hasImageStat(stat: ImageStatData): boolean {
  return Boolean(stat.imageStatValue?.trim());
}

// A figure from the story written over its picture (decided 17.12): the
// picture is darkened on the left and the number is set in our own type, so
// it is exact and sharp at any size. Place inside a `relative` picture box.
export default function ImageStat({ stat, size = "sm" }: { stat: ImageStatData; size?: "sm" | "lg" }) {
  if (!hasImageStat(stat)) return null;
  const large = size === "lg";
  const label = [stat.imageStatLabel, stat.imageStatSource].filter(Boolean).join(", ");

  return (
    <div
      className={`pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-r from-[rgba(14,18,24,0.86)] via-[rgba(14,18,24,0.5)] to-transparent text-white ${
        large ? "p-6 sm:p-8" : "p-3"
      }`}
    >
      <b
        className={`block font-serif font-bold leading-none tracking-[-0.01em] ${
          large ? "text-[52px] sm:text-[76px]" : "text-[34px]"
        }`}
      >
        {stat.imageStatValue}
      </b>
      {label && (
        <span
          className={`mt-1.5 block leading-snug text-white/90 ${
            large ? "max-w-[60%] text-[15px] sm:text-[17px]" : "max-w-[75%] text-[11px]"
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
}
