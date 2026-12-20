import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionRule from "./SectionRule";
import { prisma } from "@/lib/prisma";
import { formatArticleDate } from "@/lib/article-helpers";
import { live } from "@/lib/live";

// The owner's own analyses (marked "Original" in the admin). Hidden until
// the first one is published, rather than showing a placeholder to readers.
export default async function OriginalsSection() {
  const originals = await prisma.article.findMany({
    where: { ...live(), isOriginal: true },
    orderBy: { publishedAt: "desc" },
    take: 3,
  });

  if (originals.length === 0) {
    return null;
  }

  const [main, ...rest] = originals;

  return (
    <section className="pb-10">
      <Container>
        <SectionRule title="Анализ" />
        <div className="border-t-[3px] border-primary bg-muted p-6 sm:p-7">
          <Link href={`/statia/${main.slug}`} className="group block">
            <span className="text-[15px] font-bold text-accent">Анализ · imoti.news</span>
            <h2 className="mt-2 font-serif text-[26px] font-bold leading-tight group-hover:text-primary sm:text-[34px]">
              {main.title}
            </h2>
            {main.excerpt && <p className="mt-2 max-w-3xl text-muted-foreground">{main.excerpt}</p>}
            <span className="mt-2 block text-sm text-muted-foreground">{formatArticleDate(main.publishedAt)}</span>
          </Link>
          {rest.length > 0 && (
            <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              {rest.map((article) => (
                <Link key={article.id} href={`/statia/${article.slug}`} className="group block">
                  <h3 className="font-serif text-lg font-semibold leading-snug group-hover:text-primary">{article.title}</h3>
                  <span className="mt-1 block text-sm text-muted-foreground">{formatArticleDate(article.publishedAt)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
