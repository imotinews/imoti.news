import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import ArticleListRow from "@/components/articles/ArticleListRow";
import { searchPublished } from "@/lib/queries";
import { estimateReadMinutes } from "@/lib/article-helpers";

export const metadata: Metadata = {
  title: "Търсене",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const results = await searchPublished(q);

  return (
    <Container>
      <div className="py-8">
        <h1 className="font-serif text-[34px] font-bold leading-tight text-foreground sm:text-[44px]">
          Търсене
        </h1>

        <form method="get" className="mt-4 flex max-w-xl gap-2">
          <label htmlFor="q" className="sr-only">
            Ключова дума
          </label>
          <input
            id="q"
            name="q"
            type="text"
            defaultValue={q}
            placeholder="Търси по ключова дума..."
            className="w-full rounded-[3px] border border-foreground/40 bg-white px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            className="shrink-0 rounded-[3px] bg-foreground px-6 py-3 text-base font-bold text-background hover:opacity-90"
          >
            Търси
          </button>
        </form>
      </div>

      <div className="border-t border-border py-8">
        {q.trim() === "" ? (
          <p className="text-sm text-muted-foreground">
            Въведи ключова дума, за да намериш новини.
          </p>
        ) : results.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Няма намерени резултати за &quot;{q}&quot;.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {results.length} {results.length === 1 ? "резултат" : "резултата"} за &quot;
              {q}&quot;
            </p>
            <div className="mt-2 max-w-[900px] divide-y divide-border">
              {results.map((article) => (
                <ArticleListRow
                  key={article.id}
                  article={{ ...article, readMinutes: estimateReadMinutes(article.rewrittenContent) }}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </Container>
  );
}
