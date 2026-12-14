import Link from "next/link";

// Hatched divider with the section name in the middle, as in a newspaper.
export default function SectionRule({ title, href }: { title: string; href?: string }) {
  const label = <span className="text-sm font-bold uppercase tracking-[0.14em]">{title}</span>;
  return (
    <div className="section-rule mb-6 mt-3">
      {href ? (
        <Link href={href} className="hover:text-primary">
          {label}
        </Link>
      ) : (
        label
      )}
    </div>
  );
}
