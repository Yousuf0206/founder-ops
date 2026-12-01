import { Card, PageHeader } from "@/app/ui";

import { StartForm } from "./start-form";

/**
 * Start — destination 1 of 2 (FR-GI-S-001..004).
 *
 * Deliberately has no workspace picker, no claim prompt, and no setup checklist:
 * a signed-in user sees one field. Everything else happens underneath them.
 *
 * The one field now sits on a card. It used to float directly on `ground`,
 * which meant the only bordered thing on the first screen of the product was
 * the input itself — the same failure the signed-out screens had before they
 * were fixed, and on the screen that follows them. The three steps beneath the
 * card are the other half of that: a founder is about to hand over a URL and
 * wait up to two minutes, and nothing told them what they were waiting for.
 */

export const metadata = {
  title: "Start — Lumo Grow",
};

const STEPS = [
  {
    title: "We read your page",
    detail: "Just the public page, the way any visitor would, and we respect robots.txt.",
  },
  {
    title: "You see what's holding growth back",
    detail: "A short list of specific problems, each with the evidence from your own page.",
  },
  {
    title: "We write posts you can publish",
    detail: "Copy them straight out, or connect a channel and send them from here.",
  },
] as const;

export default function StartPage() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Paste your product link"
        lead={
          <>
            We&rsquo;ll read your public page, show you what&rsquo;s holding growth back, and
            write content you can publish.
          </>
        }
      />

      <Card>
        <StartForm />
      </Card>

      <ol className="mt-8 flex flex-col gap-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-semibold text-muted"
            >
              {index + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{step.title}</p>
              <p className="mt-0.5 text-sm text-muted">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
