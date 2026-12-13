import Link from "next/link";
import ArticleImage from "./ArticleImage";
import { formatArticleDate } from "@/lib/article-helpers";
import { isMeaningfulImage } from "@/lib/images/meaningful";

export type ArticleCardData = {
  slug: string;
  title: string;
  excerpt: string | null;
  imageUrl: string | null;
  publishedAt: Date | null;
  category: { name: string; slug: string } | null;
  readMinutes: number;
};

export default function ArticleCard({
  article,
  href,
}: {
  article: ArticleCardData;
  href?: string;
}) {
  const hasImage = isMeaningfulImage(article.imageUrl);
  const date = formatArticleDate(article.publishedAt);

  return (
    <Link href={href ?? `/statia/${article.slug}`} className="group flex flex-col">
      {hasImage && (
        <div className="relative mb-3 aspect-[4/3] w-full overflow-hidden rounded-md">
          <ArticleImage
            src={article.imageUrl}
            alt={article.title}
            className="transition-opacity group-hover:opacity-80"
          />
        </div>
      )}

      {article.category && (
        <span className="text-sm font-semibold uppercase tracking-wide text-primary">
          {article.category.name}
        </span>
      )}
      <h3 className="mt-1.5 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
        {article.title}
      </h3>
      {!hasImage && article.excerpt && (
        <p className="mt-2 line-clamp-3 text-base leading-relaxed text-muted-foreground">
          {article.excerpt}
        </p>
      )}
      {date && <span className="mt-2 text-sm text-muted-foreground">{date}</span>}
    </Link>
  );
}
