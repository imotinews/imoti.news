import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";
import { ADJECTIVES } from "@/lib/cities";
import { PRICE_CITIES } from "@/lib/price-stats/cities";
import { slugify } from "@/lib/slugify";

// A page per regional city (decided 23.12.2026): "Plovdiv in depth, Bulgaria in
// breadth". Every city gets the free figures we have; Plovdiv gets more.

export type CityPage = { name: string; slug: string };

// The usual Latin spellings people type, where the site's slugify differs.
const SLUG_OVERRIDES: Record<string, string> = { София: "sofia", Кърджали: "kardzhali", Пазарджик: "pazardzhik" };
const citySlug = (name: string) => SLUG_OVERRIDES[name] ?? slugify(name);

export const CITY_PAGES: CityPage[] = PRICE_CITIES.map((c) => ({ name: c.name, slug: citySlug(c.name) }));

export const cityBySlug = (slug: string) => CITY_PAGES.find((c) => c.slug === slug) ?? null;
export const cityHref = (name: string) => `/ceni-po-gradove/${citySlug(name)}`;

// "в София", but "във Враца", "във Видин", "във Велико Търново".
export const inCity = (name: string) => (/^[вф]/i.test(name) ? `във ${name}` : `в ${name}`);

// The newest stories whose headline names the city ("Пловдив", "пловдивските").
export const getCityNews = cache(async (city: string, take = 6) => {
  const forms = [city, ...(ADJECTIVES[city] ?? [])];
  return prisma.article.findMany({
    where: { ...live(), OR: forms.map((f) => ({ title: { contains: f, mode: "insensitive" as const } })) },
    select: { slug: true, title: true, publishedAt: true, category: { select: { name: true } } },
    orderBy: { publishedAt: "desc" },
    take,
  });
});
