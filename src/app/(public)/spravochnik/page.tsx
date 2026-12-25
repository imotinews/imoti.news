import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { siteUrl } from "@/lib/newsletter/resend-client";
import { GUIDE_TOPICS, type GuideLink } from "@/lib/spravochnik";

export const metadata: Metadata = {
  title: "Справочник: официалните сайтове за имоти",
  description:
    "Кадастрална карта, имотен регистър, нотариуси, търгове, данъци, кредити и закони за имотите: официалните сайтове, подредени по това, което ти предстои.",
  alternates: { canonical: siteUrl("/spravochnik") },
};

function Row({ link }: { link: GuideLink }) {
  const outside = link.url.startsWith("http");
  const className =
    "group block border-b border-border py-3 hover:bg-muted sm:grid sm:grid-cols-[minmax(0,1fr)_210px] sm:items-center sm:gap-x-6";
  const body = (
    <>
      <span className="block">
        <span className="text-[18px] font-bold leading-snug text-primary group-hover:underline">{link.title}</span>
        {link.cost && (
          <span
            className={`ml-2.5 inline-block rounded-[3px] border px-2 text-[13px] font-bold ${
              link.cost === "безплатно" ? "border-up text-up" : "border-muted-foreground text-muted-foreground"
            }`}
          >
            {link.cost}
          </span>
        )}
        <span className="block text-[17px] leading-normal text-[#3d3833]">{link.what}</span>
      </span>
      <span className="mt-1 block text-[15px] text-muted-foreground sm:mt-0 sm:text-right">
        {link.owner}
        {outside && <span aria-hidden="true"> ↗</span>}
      </span>
    </>
  );
  return (
    <li>
      {outside ? (
        <a href={link.url} target="_blank" rel="noopener" className={className}>
          {body}
          <span className="sr-only">(отваря се в нов прозорец)</span>
        </a>
      ) : (
        <Link href={link.url} className={className}>
          {body}
        </Link>
      )}
    </li>
  );
}

export default function GuidePage() {
  return (
    <Container>
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <h1 className="font-serif text-[32px] font-bold leading-tight sm:text-[44px]">Справочник</h1>
        <p className="mt-3 max-w-[720px] text-[18px] leading-relaxed text-[#3d3833]">
          Официалните сайтове, които ти трябват, когато купуваш, строиш или плащаш данък за имот. Избери какво ти предстои.
          Всяка връзка те води право при институцията.
        </p>
      </div>

      <div className="pb-14 pt-4 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-14 lg:pt-6">
        <nav aria-label="Какво ти предстои" className="mb-8 lg:sticky lg:top-5 lg:mb-0 lg:self-start">
          {GUIDE_TOPICS.map((topic) => (
            <a key={topic.id} href={`#${topic.id}`} className="block border-b border-border py-3 text-[17px] font-bold text-primary hover:underline">
              {topic.title}
            </a>
          ))}
        </nav>

        <div>
          {GUIDE_TOPICS.map((topic) => (
            <section key={topic.id} id={topic.id} className="mb-10 scroll-mt-4">
              <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[28px]">{topic.title}</h2>
              <ul className="mt-2 border-t border-foreground">
                {topic.links.map((link) => (
                  <Row key={link.url} link={link} />
                ))}
              </ul>
            </section>
          ))}
          <p className="border-t border-border pt-4 text-[15px] text-muted-foreground">
            Проверяваме връзките всяка седмица. Ако някоя не работи,{" "}
            <Link href="/kontakti" className="font-semibold text-primary hover:underline">
              пиши ни
            </Link>
            .
          </p>
        </div>
      </div>
    </Container>
  );
}
