import Link from "next/link";
import ArticleImage from "./ArticleImage";
import type { ArticleCardData } from "./ArticleCard";
import { formatArticleDate } from "@/lib/article-helpers";

export default function ArticleListRow({
  article,
  href,
  showCategory = true,
}: {
  article: ArticleCardData;
  href?: string;
  showCategory?: boolean;
}) {
  const date = formatArticleDate(article.publishedAt);

  return (
    <Link href={href ?? `/statia/${article.slug}`} className="group flex items-start gap-5 py-5">
      <div className="min-w-0 flex-1">
        {showCategory && article.category && (
          <span className="text-[15px] font-bold leading-none text-primary">{article.category.name}</span>
        )}
        <h3 className="mt-1.5 font-serif text-xl font-semibold leading-snug text-foreground group-hover:text-primary sm:text-[23px]">
          {article.title}
        </h3>
        {article.excerpt && (
          <p className="mt-2 line-clamp-2 text-base leading-relaxed text-muted-foreground">{article.excerpt}</p>
        )}
        {date && <div className="mt-2 text-sm text-muted-foreground">{date}</div>}
      </div>

      {article.imageUrl && (
        <div className="relative h-24 w-24 shrink-0 overflow-hidden sm:h-32 sm:w-48">
          <ArticleImage src={article.imageUrl} alt={article.title} sizes="192px" />
        </div>
      )}
    </Link>
  );
}
