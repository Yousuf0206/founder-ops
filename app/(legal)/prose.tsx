import { legalGaps } from "@/lib/legal/entity";

/**
 * The handful of text shapes the two legal pages need.
 *
 * Shared rather than repeated because `/privacy` and `/terms` are read side by
 * side by the same reviewer, and two pages that drifted into two typographic
 * styles read as two documents from two sources. There is no prose plugin in
 * this project, so the classes are explicit.
 */

/** A numbered, linkable section. The id is the anchor a reviewer may be given. */
export function Section({
  id,
  n,
  title,
  children,
}: {
  id: string;
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-10 scroll-mt-8">
      <h2 className="text-base font-semibold tracking-tight">
        <span className="text-muted">{n}. </span>
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

/** A sub-heading inside a section, for the parts a reviewer looks up directly. */
export function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="mt-2 flex flex-col gap-3 text-sm leading-relaxed">{children}</div>
    </div>
  );
}

export function Bullets({ items }: { items: readonly React.ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-2 text-sm leading-relaxed">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2">
          <span aria-hidden="true" className="text-muted">
            ·
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** An external link, marked as leaving the site. */
export function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline decoration-line underline-offset-2 hover:decoration-ink"
    >
      {children}
    </a>
  );
}

/**
 * Says out loud that the document is unfinished, when it is.
 *
 * The alternative was to render the placeholders silently, which would put a
 * document naming `<registered company name>` in front of a reviewer as though
 * it were the real thing. The whole point of these pages is that a reader can
 * trust what they say, so an unfilled one admits it. It disappears when
 * `lib/legal/entity.ts` is filled in — see `legalGaps()`.
 */
export function DraftBanner() {
  const gaps = legalGaps();
  if (gaps.length === 0) return null;

  return (
    <div
      role="status"
      className="mt-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <p className="font-medium">This document is not finished.</p>
      <p className="mt-1">
        It is published so it can be read and corrected, but it is still missing{" "}
        {gaps.length === 1 ? "one detail" : `${gaps.length} details`}, so do not rely on it
        yet:
      </p>
      <ul className="mt-2 flex flex-col gap-1">
        {gaps.map((gap) => (
          <li key={gap.field}>· {gap.needed}.</li>
        ))}
      </ul>
    </div>
  );
}
