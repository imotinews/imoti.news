// Helpers for the share pictures (Viber, Facebook, Telegram, X).

// Satori (behind next/og) needs TTF/OTF, not the woff2 the site uses. Google
// Fonts hands out TTF to a plain server fetch; `text` keeps the file to the
// letters actually drawn.
export async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer> {
  const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!src) throw new Error(`Шрифтът ${family} ${weight} не се зареди`);
  return (await fetch(src[1])).arrayBuffer();
}

export const OG_SIZE = { width: 1200, height: 630 };
