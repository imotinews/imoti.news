// Infographics (decided 24.12.2026): the figures are part of the picture
// itself (scripts/infographic.tsx), so the site draws nothing over it: no
// figures, no headline. Recognised by the file name, like AI illustrations.
export const INFOGRAPHIC_PREFIX = "infografika";

export function isInfographic(imageUrl: string | null | undefined): boolean {
  return !!imageUrl && imageUrl.includes(`/${INFOGRAPHIC_PREFIX}-`);
}
