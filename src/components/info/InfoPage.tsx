import Link from "next/link";
import Container from "@/components/layout/Container";

// The plain reading pages ("Как смятаме", "Източници и лицензи"): a title, an
// introduction, sections with a serif heading, and links to each other.
export function InfoPage({ kicker, title, intro, children }: { kicker: string; title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <Container>
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <span className="text-[15px] font-bold text-primary">{kicker}</span>
        <h1 className="mt-1 font-serif text-[32px] font-bold leading-tight sm:text-[44px]">{title}</h1>
        <p className="mt-3 max-w-[780px] text-[18px] leading-relaxed text-[#3d3833]">{intro}</p>
      </div>
      <div className="max-w-[780px] pb-12">{children}</div>
      <nav className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pb-12 pt-5 text-[15px] font-bold text-primary">
        <Link href="/kak-smyatame" className="hover:underline">Как смятаме</Link>
        <Link href="/iztochnitsi" className="hover:underline">Източници и лицензи</Link>
        <Link href="/ceni-po-gradove" className="hover:underline">Цени по градове</Link>
        <Link href="/spravochnik" className="hover:underline">Справочник</Link>
        <Link href="/kontakti" className="hover:underline">Контакти</Link>
      </nav>
    </Container>
  );
}

export function InfoSection({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-border pt-6 first:border-t-0">
      <h2 className="font-serif text-[24px] font-bold leading-tight sm:text-[28px]">{title}</h2>
      <div className="mt-3 space-y-3 pb-6 text-[17px] leading-relaxed text-[#3d3833] [&_a]:font-semibold [&_a]:text-primary [&_a:hover]:underline">
        {children}
      </div>
    </section>
  );
}
