"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The two primary destinations, with the current one marked.
 *
 * A client component for one reason: `usePathname`. The shell is a server
 * component (it reads the session), and there were two links with no indication
 * of which one you were looking at — on a two-screen product that is most of
 * the navigational information there is to give.
 *
 * The underline is drawn with a border on the link rather than
 * `text-decoration`, so it sits clear of the descenders and lines up with the
 * header rule below it.
 *
 * prefetch={false} is load-bearing (005 D-2). With prefetching on, Next fetches
 * /results when Start renders — before the analysis the founder is about to run
 * exists — and the redirect that follows the run can be served from that cached
 * payload, showing the PREVIOUS run's problems under the URL just submitted.
 * There are two screens here and they are one click apart; prefetching buys
 * almost nothing and costs correctness at the exact moment the user is looking.
 */

const NAV = [
  { href: "/start", label: "Start" },
  { href: "/results", label: "Results" },
] as const;

export function GrowthNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 text-sm">
      {NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
              active ? "bg-accent/10 text-accent" : "text-muted hover:bg-ground hover:text-fg"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
