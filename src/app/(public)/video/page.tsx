import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";
import { formatArticleDate } from "@/lib/article-helpers";
import { youtubeThumbnail } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Видео",
  description: "Подкасти и видео за имотния пазар: какво се казва, накратко и с минутите.",
  alternates: { canonical: "/video" },
};

// Stories that carry a YouTube video (decided 21.12.2026).
export default async function VideoPage() {
  const videos = await prisma.article.findMany({
    where: { ...live(), youtubeId: { not: null } },
    select: { slug: true, title: true, excerpt: true, sourceName: true, publishedAt: true, youtubeId: true },
    orderBy: { publishedAt: "desc" },
  });

  return (
    <Container>
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <h1 className="font-serif text-[34px] font-bold leading-tight text-foreground sm:text-[44px]">Видео</h1>
        <p className="mt-1 max-w-[640px] text-base text-muted-foreground">
          Подкасти и видео за имотния пазар: какво се казва, накратко и с минутите. Всяко видео се пуска от канала на
          автора в YouTube.
        </p>
      </div>

      {videos.length === 0 ? (
        <p className="py-10 text-base text-muted-foreground">Първите видеа идват скоро.</p>
      ) : (
        <div className="grid gap-x-8 gap-y-10 py-8 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((video) => (
            <Link key={video.slug} href={`/statia/${video.slug}`} className="group block">
              <div className="relative aspect-video overflow-hidden bg-black">
                <ArticleImage
                  src={youtubeThumbnail(video.youtubeId!)}
                  alt={video.title}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                />
                <span className="absolute bottom-3 left-3 flex h-11 w-11 items-center justify-center rounded-full bg-foreground/85 text-background">
                  <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </div>
              <span className="mt-3 block text-[15px] font-bold leading-none text-primary">{video.sourceName}</span>
              <h2 className="mt-2 font-serif text-[20px] font-semibold leading-snug text-foreground group-hover:text-primary">
                {video.title}
              </h2>
              {video.excerpt && (
                <p className="mt-1.5 line-clamp-3 text-[15px] leading-relaxed text-muted-foreground">{video.excerpt}</p>
              )}
              {video.publishedAt && (
                <span className="mt-1.5 block text-sm text-muted-foreground">{formatArticleDate(video.publishedAt)}</span>
              )}
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}
