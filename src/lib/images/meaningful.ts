import { isAiIllustration } from "./ai-illustration";

// Decision of 14.12.2026: the public site shows a picture only when it is the
// real thing (the building, the plan, the place). Generic pictures, Unsplash
// stock and AI illustrations, stay in the database but are not shown.
export function isMeaningfulImage(imageUrl: string | null | undefined): imageUrl is string {
  if (!imageUrl) return false;
  if (imageUrl.includes("unsplash.com")) return false;
  if (isAiIllustration(imageUrl)) return false;
  return true;
}
