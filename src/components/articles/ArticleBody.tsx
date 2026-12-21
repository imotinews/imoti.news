import type { ReactNode } from "react";

// The article text is stored as plain lines. A run of lines that start with
// "|" is a small table (first line = column names), the way the writer
// lays out prices by city:
//   | Град | Евро/кв. м | Промяна |
//   | Пловдив | 1700 | +2,2% |
// Everything else is one paragraph per line. A paragraph may carry a link
// written as [text](https://...), e.g. "Абонамент: [тук](https://...)".

export type ArticleBlock = { kind: "p"; text: string } | { kind: "table"; rows: string[][] };

export function parseArticleBlocks(content: string): ArticleBlock[] {
  const lines = content.split("\n").map((line) => line.trim()).filter(Boolean);
  const blocks: ArticleBlock[] = [];

  for (const line of lines) {
    if (line.startsWith("|")) {
      // A markdown separator row (| --- | --- |) carries no data.
      if (/^\|[\s:|-]+\|?$/.test(line)) continue;
      const cells = line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
      const last = blocks[blocks.length - 1];
      if (last?.kind === "table") last.rows.push(cells);
      else blocks.push({ kind: "table", rows: [cells] });
    } else {
      blocks.push({ kind: "p", text: line });
    }
  }

  // A single "|" line is not a table, just text that happens to start so.
  return blocks.map((block) =>
    block.kind === "table" && block.rows.length < 2
      ? { kind: "p", text: `| ${block.rows[0].join(" | ")} |` }
      : block
  );
}

// Right-align a column when it is mostly numbers, so they line up.
function isNumericColumn(rows: string[][], col: number) {
  const values = rows.slice(1).map((row) => row[col] ?? "");
  const numeric = values.filter((v) => /^[-+−]?[\d\s.,]+\s*(%|на сто|лв\.?|евро|€)?$/.test(v));
  return values.length > 0 && numeric.length >= values.length / 2;
}

// Only https links; anything else stays plain text.
const LINK = /\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g;

function withLinks(text: string) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <a
        key={m.index}
        href={m[2]}
        target="_blank"
        rel="noopener"
        className="text-primary underline underline-offset-4 hover:no-underline"
      >
        {m[1]}
      </a>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export default function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div className="space-y-6 font-serif text-[19px] leading-[1.7] text-foreground sm:text-[20px]">
      {blocks.map((block, i) =>
        block.kind === "p" ? (
          <p key={i}>{withLinks(block.text)}</p>
        ) : (
          <div key={i} className="overflow-x-auto">
            <table className="w-full border-collapse font-sans text-[17px]">
              <thead>
                <tr className="border-b-2 border-foreground">
                  {block.rows[0].map((cell, c) => (
                    <th
                      key={c}
                      scope="col"
                      className={`px-3 py-2 font-bold first:pl-0 ${
                        isNumericColumn(block.rows, c) ? "text-right" : "text-left"
                      }`}
                    >
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.slice(1).map((row, r) => (
                  <tr key={r} className="border-b border-border">
                    {block.rows[0].map((_, c) => (
                      <td
                        key={c}
                        className={`px-3 py-2 first:pl-0 ${
                          isNumericColumn(block.rows, c) ? "text-right tabular-nums" : "text-left"
                        }`}
                      >
                        {row[c] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
