import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { deleteEvent, toggleEventPublished } from "@/lib/actions/events";
import { formatEventDates, sofiaToday } from "@/lib/events";

export const dynamic = "force-dynamic";

// The calendar of industry events (decided 22.12.2026): upcoming first, then past.
export default async function AdminEventsPage() {
  const events = await prisma.event.findMany({
    orderBy: { startsOn: "asc" },
    include: { coverageArticle: { select: { slug: true, title: true } } },
  });
  const today = sofiaToday();
  const isPast = (e: { startsOn: Date; endsOn: Date | null }) => (e.endsOn ?? e.startsOn) < today;
  const upcoming = events.filter((e) => !isPast(e));
  const past = events.filter(isPast).reverse();

  const table = (rows: typeof events, emptyText: string) => (
    <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-background">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Кога</th>
            <th className="px-4 py-3 font-medium">Събитие</th>
            <th className="px-4 py-3 font-medium">Къде</th>
            <th className="px-4 py-3 font-medium">На сайта</th>
            <th className="px-4 py-3 font-medium"></th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                {emptyText}
              </td>
            </tr>
          )}
          {rows.map((event) => (
            <tr key={event.id} className="border-b border-border align-top last:border-0">
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                {formatEventDates(event.startsOn, event.endsOn)}
              </td>
              <td className="px-4 py-3 text-foreground">
                {event.title}
                {event.promoted && <span className="ml-2 text-xs font-bold text-primary">ПРЕПОРЪЧАНО</span>}
                {event.organizer && <div className="text-xs text-muted-foreground">{event.organizer}</div>}
                {event.coverageArticle && (
                  <div className="mt-1 text-xs">
                    Как мина:{" "}
                    <Link href={`/statia/${event.coverageArticle.slug}`} className="text-primary hover:underline">
                      {event.coverageArticle.title}
                    </Link>
                  </div>
                )}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{[event.city, event.venue].filter(Boolean).join(", ")}</td>
              <td className="px-4 py-3">
                <form action={toggleEventPublished.bind(null, event.id)}>
                  <button type="submit" className={event.published ? "text-green-700 hover:underline" : "text-muted-foreground hover:underline"}>
                    {event.published ? "Да" : "Не (чернова)"}
                  </button>
                </form>
              </td>
              <td className="px-4 py-3 text-right">
                <div className="flex justify-end gap-3">
                  <Link href={`/admin/sabitiya/${event.id}/edit`} className="text-primary hover:underline">
                    Редакция
                  </Link>
                  <form action={deleteEvent.bind(null, event.id)}>
                    <button type="submit" className="text-red-600 hover:underline">
                      Изтрий
                    </button>
                  </form>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Събития</h1>
        <Link
          href="/admin/sabitiya/new"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Ново събитие
        </Link>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Календарът на сайта (/sabitiya) показва само предстоящите, които са „на сайта“. След края събитието изчезва
        оттам; новината как е минало е в категория „Бранш“ и се свързва тук.
      </p>
      <h2 className="mt-8 text-lg font-bold text-foreground">Предстоящи</h2>
      {table(upcoming, "Няма предстоящи събития.")}
      <h2 className="mt-8 text-lg font-bold text-foreground">Минали</h2>
      {table(past, "Няма минали събития.")}
    </div>
  );
}
