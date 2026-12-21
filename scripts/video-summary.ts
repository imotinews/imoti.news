/**
 * Какво се казва в един публичен YouTube клип (проба, 21.12.2026). Gemini гледа клипа
 * по линк (официална функция на Google, само публични клипове) и връща резюме по теми
 * с минутите. Резултатът е суров материал за чернова: имената и числата се проверяват.
 *
 *   npx tsx --env-file=.env scripts/video-summary.ts <youtube линк> [файл за резултата]
 */
import { writeFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";

const [url, outFile] = process.argv.slice(2);
if (!url) throw new Error("Дай линк към клипа.");

const PROMPT = `Това е епизод от български подкаст за недвижими имоти. Напиши на български:

1. Кой говори: водещи и гости, с име и длъжност/фирма, точно както се представят в клипа.
2. Теми по ред, всяка на нов ред във вида "MM:SS – тема в едно изречение". Между 6 и 15 теми.
3. Конкретните факти и числа, които се казват (цени, проценти, суми, срокове, места), всеки с минутата и кой го казва.
4. Най-много три кратки дословни цитата (до 25 думи), с минутата и кой го казва.

Само каквото наистина се казва в клипа. Нищо не добавяй от себе си. Ако нещо не се чува ясно (име, число), напиши "[неясно]".`;

async function main() {
const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const started = Date.now();
const response = await client.models.generateContent({
  model: "gemini-3.5-flash",
  contents: [{ role: "user", parts: [{ fileData: { fileUri: url } }, { text: PROMPT }] }],
});
const text = response.text ?? "";
const usage = response.usageMetadata;
const report = `${text}\n\n---\nклип: ${url}\nвреме: ${Math.round((Date.now() - started) / 1000)} сек.; токени: ${usage?.promptTokenCount ?? "?"} вход, ${usage?.candidatesTokenCount ?? "?"} изход`;
if (outFile) writeFileSync(outFile, report, "utf8");
else console.log(report);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exitCode = 1;
});
