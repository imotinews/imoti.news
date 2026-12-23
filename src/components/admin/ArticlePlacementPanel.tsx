import { setArticleLead, updateArticlePlacement } from "@/lib/actions/articles";
import { LEAD_DAYS, LEAD_STATS, isActiveLead, leadUntil } from "@/lib/leads";

function when(date: Date) {
  return date.toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ArticlePlacementPanel({
  articleId,
  isPublished,
  heroSince,
  isOriginal,
  firstHand,
  statsCount,
}: {
  articleId: string;
  isPublished: boolean;
  heroSince: Date | null;
  isOriginal: boolean;
  firstHand: boolean;
  statsCount: number;
}) {
  const active = isActiveLead(heroSince);

  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <h2 className="text-sm font-semibold text-foreground">Начална страница</h2>

      <div className="mt-3 rounded-md bg-muted/50 p-3">
        <p className="text-sm font-medium text-foreground">Водеща новина (горе, сменят се 3)</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {active && heroSince
            ? `Водеща е до ${when(leadUntil(heroSince))}.`
            : `Отива на първо място за ${LEAD_DAYS} дни; другите се местят надолу.`}
        </p>
        {statsCount < LEAD_STATS ? (
          <p className="mt-2 text-xs text-amber-700">
            За водеща трябват {LEAD_STATS} числа върху снимката (сега: {statsCount}). Добави ги в „Числа върху снимката“.
          </p>
        ) : isPublished ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <form action={setArticleLead.bind(null, articleId, true)}>
              <button
                type="submit"
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                {active ? "Сложи я пак първа" : "Направи водеща"}
              </button>
            </form>
            {active && (
              <form action={setArticleLead.bind(null, articleId, false)}>
                <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  Махни от водещите
                </button>
              </form>
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Първо я публикувай.</p>
        )}
      </div>

      <form action={updateArticlePlacement.bind(null, articleId)} className="mt-3 space-y-2">
        <label className="flex items-start gap-2 text-sm text-foreground">
          <input type="checkbox" name="isOriginal" defaultChecked={isOriginal} className="mt-0.5 h-4 w-4" />
          <span>
            Наша новина или анализ (imoti.news)
            <span className="block text-xs text-muted-foreground">
              Само за наши, не за преразказ: тогава не пише „по данни на …“. Тези са първи за водещите.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm text-foreground">
          <input type="checkbox" name="firstHand" defaultChecked={firstHand || isOriginal} className="mt-0.5 h-4 w-4" />
          <span>
            За Google News: първоизточник
            <span className="block text-xs text-muted-foreground">
              Писана направо от източника (наш анализ, доклад, прессъобщение до нас, официален сайт), не от друга медия.
              Слага се сама; махни я, ако е грешно.
            </span>
          </span>
        </label>
        <button
          type="submit"
          className="w-full rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Запази
        </button>
      </form>
    </div>
  );
}
