import { Fragment } from "react";
import Link from "next/link";
import type { GuideLink } from "@/lib/spravochnik";

// The quiet line under a story about laws or loans (decided 26.12.2026): our
// guide first, then the official sites themselves. No fitting link, no line.
export default function GuideLine({ links }: { links: GuideLink[] }) {
  if (links.length === 0) return null;
  const className = "font-semibold text-primary hover:underline";
  return (
    <p className="mt-7 border-t border-border pt-3.5 text-base leading-[1.7] text-muted-foreground">
      <Link href="/spravochnik" className={className}>
        Справочник
      </Link>
      :{" "}
      {links.map((link, i) => (
        <Fragment key={link.url}>
          {i > 0 && " · "}
          <a href={link.url} target="_blank" rel="noopener" className={className}>
            {link.title}
            <span aria-hidden="true"> ↗</span>
          </a>
        </Fragment>
      ))}
    </p>
  );
}
