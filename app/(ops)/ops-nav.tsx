"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The Advanced sidebar, with the current screen marked.
 *
 * Fourteen links, none of which indicated where you were: every entry rendered
 * `text-muted`, so an operator four screens deep had nothing on the page saying
 * which of the fourteen they were looking at except the heading. That is the one
 * thing a sidebar of this length exists to tell you.
 *
 * A client component because marking the current entry needs `usePathname`, and
 * the shell is a server component — it resolves the session and the membership
 * gate.
 *
 * P1/SC-06: these are the ADVANCED destinations, not the product's main nav. The
 * two primary ones — Start and Results — live in `app/(growth)/growth-nav.tsx`
 * and nowhere else. Nothing here may be promoted to that list.
 */

const NAV = [
  { href: "/advanced", label: "Overview" },
  { href: "/knowledge", label: "Knowledge" },
  { href: "/analyze", label: "Analyze" },
  { href: "/research", label: "Research" },
  { href: "/strategy", label: "Strategy" },
  { href: "/content", label: "Content" },
  { href: "/approvals", label: "Approvals" },
  { href: "/advanced/publish", label: "Publish" },
  { href: "/insights", label: "Insights" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/leads", label: "Leads" },
  { href: "/audit", label: "Audit" },
  { href: "/settings", label: "Settings" },
  { href: "/help", label: "Help" },
] as const;

/**
 * Whether `href` is the entry the current path belongs to.
 *
 * Longest match wins, which the two Publish-adjacent entries require: on
 * `/advanced/publish` a plain `startsWith` lights up Overview (`/advanced`) as
 * well, so two entries claim to be the current one.
 */
function activeHref(pathname: string): string | null {
  let best: string | null = null;
  for (const item of NAV) {
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
      if (best === null || item.href.length > best.length) best = item.href;
    }
  }
  return best;
}

export function OpsNav() {
  const pathname = usePathname();
  const current = activeHref(pathname);

  return (
    <nav className="w-44 shrink-0" aria-label="Advanced">
      <ul className="flex flex-col gap-0.5 text-sm">
        {NAV.map((item) => {
          const active = item.href === current;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-lg px-3 py-2 transition-colors ${
                  active
                    ? "bg-accent/10 font-medium text-accent"
                    : "text-muted hover:bg-surface hover:text-fg"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
