// Facebook, Viber, Telegram and X (DESIGN.md; Telegram added 21.12.2026). Plain links, no scripts or
// trackers from the networks: each one just opens the network's own
// share screen with the article's address filled in.

const ICONS = {
  facebook: (
    <path d="M13.5 21v-7.5h2.5l.4-3H13.5V8.5c0-.87.24-1.46 1.49-1.46H16.5V4.36c-.26-.03-1.14-.11-2.17-.11-2.15 0-3.62 1.31-3.62 3.72V10.5H8.2v3h2.51V21h2.79Z" />
  ),
  viber: (
    <path d="M12.1 3.5c-4.6 0-8.3 3.3-8.3 7.7 0 2.5 1.2 4.8 3.2 6.3l-.5 3.1a.4.4 0 0 0 .6.5l3.3-1.7c.5.1 1.1.1 1.7.1 4.6 0 8.3-3.3 8.3-7.7s-3.7-8.3-8.3-8.3Zm4.2 10.6c-.2.5-1.1 1-1.5 1-.4 0-.9-.2-2.9-1.2-2.4-1.2-3.9-3.6-4-3.8-.1-.2-1-1.3-1-2.4 0-1.2.6-1.7.8-2 .2-.2.5-.3.6-.3h.5c.2 0 .4 0 .5.4l.7 1.9c.1.2 0 .4-.1.5l-.4.4c-.1.1-.2.3-.1.5.2.3.7 1.1 1.5 1.8.9.8 1.7 1.1 1.9 1.2.2.1.4.1.5-.1l.5-.6c.2-.2.4-.2.6-.1l1.7.9c.2.1.4.2.4.4 0 .2 0 .8-.2 1.3Z" />
  ),
  telegram: (
    <path d="M20.7 4.3 2.9 11.2c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 1.8 5.4c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.2c.3-1.2-.5-1.8-1.6-1.3ZM8 13.8l9.9-6.2c.5-.3.9-.1.5.2l-8.5 7.7-.3 3.6L8 13.8Z" />
  ),
  x: <path d="M4 4l7.2 9.4L4.4 20H7l5-5.6L16.5 20H20l-7.6-9.9L19.2 4H16.6l-4.6 5.1L8 4H4Zm3.1 1.6h1.9l8 10.8h-1.9l-8-10.8Z" />,
};

function shareLinks(url: string, title: string) {
  const u = encodeURIComponent(url);
  return [
    {
      key: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      className: "bg-[#1877f2] text-white",
    },
    {
      key: "viber",
      label: "Viber",
      href: `viber://forward?text=${encodeURIComponent(`${title} ${url}`)}`,
      className: "bg-[#7360f2] text-white",
    },
    {
      key: "telegram",
      label: "Telegram",
      href: `https://t.me/share/url?url=${u}&text=${encodeURIComponent(title)}`,
      className: "bg-[#229ed9] text-white",
    },
    {
      key: "x",
      label: "X",
      href: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(title)}`,
      className: "bg-black text-white",
    },
  ] as const;
}

// Small round icons for the line under the headline.
export function ShareIcons({ url, title }: { url: string; title: string }) {
  return (
    <span className="flex gap-2">
      {shareLinks(url, title).map((link) => (
        <a
          key={link.key}
          href={link.href}
          target={link.key === "viber" ? undefined : "_blank"}
          rel="noopener noreferrer"
          aria-label={`Сподели ${link.key === "facebook" || link.key === "viber" ? "във" : "в"} ${link.label}`}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border hover:border-foreground"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            {ICONS[link.key]}
          </svg>
        </a>
      ))}
    </span>
  );
}

export default function ShareButtons({ url, title }: { url: string; title: string }) {
  const links = shareLinks(url, title);

  return (
    <div className="mt-8 border-t border-border pt-6">
      <p className="text-base font-bold text-foreground">Сподели новината</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {links.map((link) => (
          <a
            key={link.key}
            href={link.href}
            target={link.key === "viber" ? undefined : "_blank"}
            rel="noopener noreferrer"
            aria-label={`Сподели ${link.key === "facebook" || link.key === "viber" ? "във" : "в"} ${link.label}`}
            className={`inline-flex min-h-12 items-center gap-2 rounded-[3px] px-5 text-base font-bold transition-opacity hover:opacity-90 ${link.className}`}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
              {ICONS[link.key]}
            </svg>
            {link.label}
          </a>
        ))}
      </div>
    </div>
  );
}
