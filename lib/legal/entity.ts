/**
 * The facts a public legal page has to state, in one place (006 T-7.1).
 *
 * `/privacy` and `/terms` exist because four app reviews need them before they
 * will look at anything else: Meta App Review, TikTok's Content Posting audit,
 * Google's OAuth verification, and X's developer application. Each one fetches
 * the URL and reads it, so these strings are not decoration — a reviewer
 * compares them against what the app actually does.
 *
 * They live here rather than inline in the pages because the entity name and
 * the contact address appear in both documents and in Meta's separate "Data
 * Deletion Instructions URL" field. Three copies of a company name drift; one
 * does not.
 *
 * Deliberately NOT environment variables. These are content, not
 * configuration: they are the same on every deployment, they are not secret,
 * and a change to them is a change a reviewer may re-read, so it belongs in
 * the commit history next to the sentence it changed.
 */

export const PRODUCT_NAME = "Lumo Grow";

/** Where the running copy lives. Used for the canonical links in both pages. */
export const SITE_URL = "https://lumo-ops.vercel.app";

/**
 * The entity accountable for the data — the "data controller", in the words
 * Meta's and Google's forms use.
 *
 * If this ever becomes a placeholder again, `legalGaps()` reports it and the
 * pages say so out loud rather than quietly showing a blank.
 */
export const LEGAL_ENTITY = "PanjatanTech";

/**
 * The public contact for privacy questions, data requests and deletion.
 *
 * This must be a mailbox that actually receives mail before any review is
 * submitted. Meta has rejected apps over a contact address that bounced, and
 * it is also the address a user with a deletion request has to reach.
 */
export const LEGAL_CONTACT = "muhammad.yousuf@panjatantech.com";

/**
 * The company's postal address, rendered under the contact section of both
 * pages.
 *
 * Optional by design — empty means the pages simply omit it, which is why it is
 * not in `REQUIRED` and never raises a gap. Filled because a controller with a
 * findable address reads as a real company to a reviewer, and several privacy
 * regimes expect one in the policy.
 *
 * Line breaks are meaningful: both pages render it with `whitespace-pre-line`,
 * so it reads as a postal address rather than one long sentence. A phone number
 * deliberately has no slot here; no review asks for one, and publishing it
 * attracts callers rather than reviewers.
 */
export const LEGAL_ADDRESS = [
  "House # A-201, 2nd Floor,",
  "KDA Officers Housing Society,",
  "Near National Stadium,",
  "Karachi, Pakistan",
].join("\n");

/** Governing law for the terms, and the courts that hear a dispute. */
export const JURISDICTION = "Pakistan";

/** The date both documents carry. Bump it when their substance changes. */
export const EFFECTIVE_DATE = "29 November 2026";

/**
 * The model provider is a deployment setting (`AI_PROVIDER`, see
 * lib/ai/provider.ts), so the policy reads it rather than naming one in prose
 * that a later deployment would quietly falsify.
 *
 * The value is a provider name like "openrouter" — not a secret, and exactly
 * what a user is entitled to know about where their text goes.
 */
export function aiProviderName(env: Record<string, string | undefined> = process.env): string | null {
  const name = (env.AI_PROVIDER ?? "").trim();
  return name.length > 0 ? name : null;
}

export type LegalGap = {
  /** The export that is still a placeholder. */
  readonly field: string;
  /** What has to be true before a review is submitted. */
  readonly needed: string;
};

/** A value still written as `<something>` has not been filled in. */
export function isPlaceholder(value: string): boolean {
  return /^<.*>$/.test(value.trim());
}

/** What each required fact is for, said once. */
const REQUIRED: readonly { field: "LEGAL_ENTITY" | "LEGAL_CONTACT"; needed: string }[] = [
  {
    field: "LEGAL_ENTITY",
    needed: "the registered company name to name as data controller",
  },
  {
    field: "LEGAL_CONTACT",
    needed: "a contact address that receives mail, for privacy and deletion requests",
  },
];

/**
 * Which required facts are still unfilled.
 *
 * Read by the pages, which show a banner instead of presenting an unfinished
 * document as a finished one, and by `/api/health`, so this is visible without
 * opening a browser. Empty is the shipping state.
 *
 * Takes the values as an argument, defaulting to this module's, for the same
 * reason `publishWithheldPlatforms(env)` does: a test that could only observe
 * today's constants would have to assert "two gaps", and would then fail on the
 * day someone fills them in — rewarding the fix with a red suite.
 */
export function legalGaps(
  values: { LEGAL_ENTITY: string; LEGAL_CONTACT: string } = { LEGAL_ENTITY, LEGAL_CONTACT },
): readonly LegalGap[] {
  return REQUIRED.filter((required) => isPlaceholder(values[required.field]));
}

/** True when both documents are ready to put in front of a reviewer. */
export function legalPagesReady(values?: { LEGAL_ENTITY: string; LEGAL_CONTACT: string }): boolean {
  return legalGaps(values).length === 0;
}
