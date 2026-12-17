// Up to three figures from a story, written over its picture (decided 18.12):
// each with what it is and where it comes from. Only numbers that appear in
// the story's own text, so nothing on the picture is made up.

export type ImageStat = { value: string; label: string | null; source: string | null };

export const MAX_IMAGE_STATS = 3;

const clip = (input: unknown, max: number): string | null => {
  const text = typeof input === "string" ? input.trim().slice(0, max) : "";
  return text || null;
};

export function makeImageStat(value: unknown, label: unknown, source: unknown): ImageStat | null {
  const v = clip(value, 16);
  return v ? { value: v, label: clip(label, 60), source: clip(source, 40) } : null;
}

// Reads the database value; anything malformed is dropped.
export function parseImageStats(raw: unknown): ImageStat[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (item && typeof item === "object" ? makeImageStat(item.value, item.label, item.source) : null))
    .filter((stat): stat is ImageStat => stat !== null)
    .slice(0, MAX_IMAGE_STATS);
}

// The digits of a value as they must appear in the text: "+15,5%" -> "15,5".
export function statDigits(value: string): string {
  return value.replace(/[^\d,.]/g, "").replace(/^[.,]+|[.,]+$/g, "");
}

// The first value whose digits are not in the text, if any.
export function statMissingFromText(stats: ImageStat[], text: string): string | null {
  for (const stat of stats) {
    const digits = statDigits(stat.value);
    if (digits && !text.includes(digits)) return digits;
  }
  return null;
}
