// What the public sees: published articles whose time has come. An article
// may be published with a time later today (decided 21.12.2026: foreign deal
// stories go out by themselves, spread through the day); until then it stays
// hidden everywhere on the site, as if it were still a draft.
export function live() {
  return { status: "published" as const, publishedAt: { lte: new Date() } };
}
