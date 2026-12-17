"use client";

import { updateStockPhotoCity } from "@/lib/actions/stock-photos";
import { CITIES } from "@/lib/cities";

export default function StockPhotoCityPicker({ photoId, currentCity }: { photoId: string; currentCity: string | null }) {
  const options: string[] = [...CITIES];
  if (currentCity && !options.includes(currentCity)) options.unshift(currentCity);

  return (
    <form action={updateStockPhotoCity.bind(null, photoId)}>
      <select
        name="city"
        defaultValue={currentCity ?? ""}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground"
      >
        <option value="">— без град —</option>
        {options.map((city) => (
          <option key={city} value={city}>
            {city}
          </option>
        ))}
      </select>
    </form>
  );
}
