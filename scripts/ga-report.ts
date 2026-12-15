// Prints the Google Analytics summary for the last N days (default 7),
// the same numbers as admin → Статистика. Never prints the key.
//   npx tsx --env-file=.env scripts/ga-report.ts 30
import { getAnalyticsSummary, isAnalyticsConfigured } from "../src/lib/analytics/ga4-client";

async function main() {
  if (!isAnalyticsConfigured()) {
    console.log("Google Analytics не е свързан: липсва ключ (secrets/google-analytics.json) или GOOGLE_ANALYTICS_PROPERTY_ID.");
    return;
  }
  const days = Number(process.argv[2]) || 7;
  const s = await getAnalyticsSummary(days);
  if (!s) return;
  console.log(`Последни ${days} дни: ${s.totalUsers} посетители, ${s.totalPageViews} прегледа.`);
  console.log("\nПо дни:", s.dailyViews.map((d) => `${d.date.slice(6)}.${d.date.slice(4, 6)}: ${d.views}`).join(", "));
  console.log("\nНай-четени:");
  for (const p of s.topPages) console.log(`  ${p.views}  ${p.path}`);
  console.log("\nОткъде идват:");
  for (const c of s.channels) console.log(`  ${c.sessions}  ${c.channel}`);
}

main().catch((e) => console.log("Грешка:", (e as Error).message.slice(0, 300)));
