import Link from "next/link";
import type { Metadata } from "next";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { todaysDraftsWhere } from "@/lib/admin/article-list";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "/admin", label: "Табло" },
  { href: "/admin/articles", label: "Новини", badge: true },
  { href: "/admin/reklami", label: "Реклами" },
  { href: "/admin/sources", label: "Източници" },
  { href: "/admin/radar", label: "Радар" },
  { href: "/admin/sabitiya", label: "Събития" },
  { href: "/admin/kalendar", label: "Календар" },
  { href: "/admin/byuletin", label: "Бюлетин" },
  { href: "/admin/stranitsi", label: "Страници" },
  { href: "/admin/kategorii", label: "Категории" },
  { href: "/admin/market-watch", label: "Market Watch" },
  { href: "/admin/stock-photos", label: "Stock снимки" },
  { href: "/admin/snimki", label: "Снимки на сайта" },
  { href: "/admin/statistika", label: "Статистика" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session) {
    return <div className="min-h-screen bg-muted">{children}</div>;
  }

  // The badge counts only today's new drafts, so it lights up when there is something to review.
  const draftCount = await prisma.article.count({ where: todaysDraftsWhere() });

  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b border-border bg-background">
        {/* Phone: name and Изход on top, the menu below as one row you swipe sideways.
            Wide screens: everything on one line, the menu wraps if it must. */}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 lg:py-3">
          <Link href="/admin" className="text-base font-bold tracking-tight text-primary lg:text-sm">
            imoti.news · Admin
          </Link>

          <div className="ml-auto flex items-center gap-4 lg:order-last">
            <span className="hidden text-xs text-muted-foreground xl:inline">{session.user?.email}</span>
            <Link href="/admin/parola" className="text-sm text-muted-foreground hover:text-primary">
              Парола
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/admin/login" });
              }}
            >
              <button
                type="submit"
                className="text-sm font-medium text-muted-foreground hover:text-primary"
              >
                Изход
              </button>
            </form>
          </div>

          <nav className="-mx-4 flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto px-4 pb-1 text-[15px] [scrollbar-width:none] lg:mx-0 lg:w-auto lg:flex-1 lg:flex-wrap lg:gap-x-4 lg:gap-y-1 lg:overflow-visible lg:px-0 lg:pb-0 lg:text-sm">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-foreground/80 hover:bg-muted hover:text-primary lg:px-0 lg:py-0 lg:hover:bg-transparent"
              >
                {item.label}
                {item.badge && draftCount > 0 && (
                  <span className="rounded-full bg-accent px-1.5 py-0.5 text-xs font-semibold leading-none text-white">
                    {draftCount}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 lg:py-8">{children}</main>
    </div>
  );
}
