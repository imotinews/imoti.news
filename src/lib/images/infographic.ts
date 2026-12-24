// Infographics (decided 24.12.2026): the figures are part of the picture
// itself (scripts/infographic.tsx). Since 25.12.2026 the infographic is kept in
// articles.infographic_url and shown only inside the story; the story's
// imageUrl is its cover, shown in the carousel and lists like any photo.
// The file name still marks the uploaded infographic.
export const INFOGRAPHIC_PREFIX = "infografika";

export function isInfographic(imageUrl: string | null | undefined): boolean {
  return !!imageUrl && imageUrl.includes(`/${INFOGRAPHIC_PREFIX}-`);
}

// The carousel version of an infographic (25.12.2026): the story's imageUrl.
// The top is left free for the headline; the cards along the bottom are part
// of the picture, so the site writes only the headline over it.
export const CAROUSEL_PREFIX = "infokarusel";

export function isCarouselInfographic(imageUrl: string | null | undefined): boolean {
  return !!imageUrl && imageUrl.includes(`/${CAROUSEL_PREFIX}-`);
}
