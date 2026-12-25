import { siteUrl } from "@/lib/newsletter/resend-client";
import { SEARCH_PHRASES, SITE_DESCRIPTION } from "@/lib/seo";

// /llms.txt (25.12.2026): a plain description of the site for ChatGPT, Claude
// and other AI readers. Write here only what the site really does.
export function GET() {
  const u = siteUrl;
  const text = `# imoti.news

> ${SITE_DESCRIPTION}

imoti.news е български сайт с имотни новини (новини за имоти), с най-много внимание към Пловдив. Пише за имотния пазар, цените на жилищата и апартаментите, сделките с имоти, наемите, жилищните и ипотечните кредити, новото строителство и законите за недвижимите имоти в България. Новините от други медии са преразказ с посочен източник и линк; собствените анализи и данни са отбелязани.

Търсят ни с думите: ${SEARCH_PHRASES.join(", ")}.

## Раздели

- [Пазар на имоти](${u("/kategoriya/pazar-na-imoti")}): цени на жилищата, сделки, наеми
- [Жилищни кредити и финансиране](${u("/kategoriya/ipoteki-finansirane")}): лихви, БНБ, банки
- [Строителство](${u("/kategoriya/stroitelstvo")}): ново строителство, строителният бранш
- [Регулации и закони](${u("/kategoriya/regulatsii-zakoni")}): кадастър, планове, данъци
- [Инвестиции](${u("/kategoriya/investitsii")}): инвестиции в имоти
- [Международни пазари](${u("/kategoriya/mezhdunarodni-pazari")}): имотните пазари по света
- [Бранш](${u("/kategoriya/bransh")}): фирми, асоциации, награди
- [Събития](${u("/sabitiya")}): изложения, конференции, форуми
- [Видео](${u("/video")}): подкасти и видео за имотния пазар

## Данни

- [Цени на жилищата по градове](${u("/ceni-po-gradove")}): средна цена на кв. м по обявите в 27-те областни града, всяка седмица, история от 2013 г.
- [Цени на имотите в Пловдив](${u("/ceni-po-gradove/plovdiv")}): цени, райони, цени по сделки (НСИ), брой продажби (Агенция по вписванията)
- [Как смятаме](${u("/kak-smyatame")}): какво значи всяко число и как се изчислява
- [Източници и лицензи](${u("/iztochnitsi")}): откъде са данните и новините

## Други

- [Справочник](${u("/spravochnik")}): официалните сайтове за имоти в България (кадастър, имотен регистър, нотариуси, данъци, закони), подредени по въпрос
- [За нас](${u("/za-nas")})
- [Контакти](${u("/kontakti")})
- [Карта на сайта](${u("/sitemap.xml")})
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
