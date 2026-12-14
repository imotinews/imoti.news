import Link from "next/link";
import ArticleImage from "./ArticleImage";
import { formatArticleDate } from "@/lib/article-helpers";

export type ArticleCardData = {
  slug: string;
  title: string;
  excerpt: string | null;
  imageUrl: string | null;
  publishedAt: Date | null;
  category: { name: string; slug: string } | null;
  readMinutes: number;
};

// Newspaper card: picture on top on wide screens; on a phone the picture
// moves to a small square on the right so the headline leads.
export default function ArticleCard({
  article,
  href,
  showExcerpt = false,
}: {
  article: ArticleCardData;
  href?: string;
  showExcerpt?: boolean;
}) {
  const date = formatArticleDate(article.publishedAt);
  const hasImage = Boolean(article.imageUrl);

  return (
    <Link
      href={href ?? `/statia/${article.slug}`}
      className={`group grid gap-x-4 ${hasImage ? "grid-cols-[minmax(0,1fr)_112px] sm:grid-cols-1" : "grid-cols-1"}`}
    >
      {hasImage && (
        <div className="relative col-start-2 row-span-4 row-start-1 aspect-square overflow-hidden sm:col-start-1 sm:row-span-1 sm:mb-3 sm:aspect-[16/10]">
          <ArticleImage src={article.imageUrl} alt={article.title} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 112px" />
        </div>
      )}
      {article.category && (
        <span className="text-[15px] font-bold leading-none text-primary">{article.category.name}</span>
      )}
      <h3 className="mt-2 font-serif text-[19px] font-semibold leading-snug text-foreground group-hover:text-primary sm:text-[21px]">
        {article.title}
      </h3>
      {(showExcerpt || !hasImage) && article.excerpt && (
        <p className="mt-1.5 hidden text-[15px] leading-relaxed text-muted-foreground sm:line-clamp-4">
          {article.excerpt}
        </p>
      )}
      {date && <span className="mt-1.5 text-sm text-muted-foreground">{date}</span>}
    </Link>
  );
}
