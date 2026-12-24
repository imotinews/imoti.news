// Infographics (decided 24.12.2026): the figures are part of the picture
// itself (scripts/infographic.tsx). Since 25.12.2026 the infographic is kept in
// articles.infographic_url and shown only inside the story; the story's
// imageUrl is its cover, shown in the carousel and lists like any photo.
// The file name still marks the uploaded infographic.
export const INFOGRAPHIC_PREFIX = "infografika";

export function isInfographic(imageUrl: string | null | undefined): boolean {
  return !!imageUrl && imageUrl.includes(`/${INFOGRAPHIC_PREFIX}-`);
}
