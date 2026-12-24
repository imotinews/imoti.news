import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import ArticleListRow from "@/components/articles/ArticleListRow";
import AdSlotContainer from "@/components/ads/AdSlotContainer";
import { prisma } from "@/lib/prisma";
import { getPublishedByCategorySlug } from "@/lib/queries";
import { siteUrl } from "@/lib/newsletter/resend-client";
import { estimateReadMinutes } from "@/lib/article-helpers";
import { categoryDescription } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.category.findUnique({ where: { slug } });

  if (!category) {
    return { title: "Категорията не е намерена" };
  }

  return {
    title: category.name,
    description: categoryDescription(category.slug, category.name),
    alternates: { canonical: siteUrl(`/kategoriya/${category.slug}`) },
    openGraph: { title: category.name, type: "website" },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await prisma.category.findUnique({ where: { slug } });

  if (!category) {
    notFound();
  }

  const articles = await getPublishedByCategorySlug(slug);

  return (
    <Container>
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <h1 className="font-serif text-[34px] font-bold leading-tight text-foreground sm:text-[44px]">
          {category.name}
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          {articles.length} {articles.length === 1 ? "новина" : "новини"}
        </p>
      </div>

      <div className="max-w-[900px] pb-10 pt-2">
        {articles.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Все още няма новини в тази категория.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {articles.map((article) => (
              <ArticleListRow
                key={article.id}
                article={{ ...article, readMinutes: estimateReadMinutes(article.rewrittenContent) }}
                showCategory={false}
              />
            ))}
          </div>
        )}

        <div className="mt-8">
          <AdSlotContainer position="in_article" />
        </div>
      </div>
    </Container>
  );
}
