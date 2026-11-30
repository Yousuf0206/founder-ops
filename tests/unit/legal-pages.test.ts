import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  aiProviderName,
  isPlaceholder,
  legalGaps,
  legalPagesReady,
  LEGAL_CONTACT,
  LEGAL_ENTITY,
} from "@/lib/legal/entity";

/**
 * 006 T-7.1 — /privacy and /terms, and the things four app reviews require of them.
 *
 * Two kinds of test here, and the second needs justifying.
 *
 * The first is ordinary: `legalGaps()` decides whether the documents are
 * finished, and both pages and /api/health read it.
 *
 * The second reads the page files as TEXT and asserts that specific links and
 * one anchor are present. That is unusual, and it is here because these are
 * not stylistic choices — they are conditions of the platforms' own developer
 * policies:
 *
 *   - `id="deletion"` is the target of `/privacy#deletion`, which is what goes
 *     in Meta's "Data Deletion Instructions URL" field. Rename it and the URL
 *     Meta has on file lands on a page with no such section.
 *   - The YouTube Terms link, the Google Privacy Policy link and the
 *     myaccount.google.com/permissions revocation link are each required of an
 *     app using YouTube API Services. Deleting one is a policy violation that
 *     nothing else in this repo would notice.
 *
 * Rendering the components instead would need a React test renderer this
 * project does not have, and would test the same strings less directly. The
 * failure mode these guard against is a tidy-up that removes a link because it
 * looked like boilerplate.
 */

const ROOT = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const PRIVACY = "app/(legal)/privacy/page.tsx";
const TERMS = "app/(legal)/terms/page.tsx";
const LAYOUT = "app/(legal)/layout.tsx";
const LOGIN = "app/(auth)/login/page.tsx";
const AUTH_SHELL = "app/(auth)/auth-shell.tsx";

describe("legalGaps — is the document finished", () => {
  it("reports a field that is still a placeholder", () => {
    const gaps = legalGaps({
      LEGAL_ENTITY: "<registered company name>",
      LEGAL_CONTACT: "privacy@example.org",
    });
    expect(gaps.map((gap) => gap.field)).toEqual(["LEGAL_ENTITY"]);
    // The gap has to say what is needed, because it is rendered to the reader.
    expect(gaps[0]?.needed).toMatch(/company name/i);
  });

  it("reports both when neither is filled", () => {
    const gaps = legalGaps({
      LEGAL_ENTITY: "<registered company name>",
      LEGAL_CONTACT: "<privacy contact address>",
    });
    expect(gaps.map((gap) => gap.field)).toEqual(["LEGAL_ENTITY", "LEGAL_CONTACT"]);
    expect(legalPagesReady({ LEGAL_ENTITY: "<a>", LEGAL_CONTACT: "<b>" })).toBe(false);
  });

  it("is empty once both are filled in", () => {
    const values = { LEGAL_ENTITY: "Lumo Technologies (Pvt) Ltd", LEGAL_CONTACT: "privacy@lumo.example" };
    expect(legalGaps(values)).toEqual([]);
    expect(legalPagesReady(values)).toBe(true);
  });

  it("treats only angle-bracket text as a placeholder, not an address or a name", () => {
    expect(isPlaceholder("<company>")).toBe(true);
    expect(isPlaceholder("  <company>  ")).toBe(true);
    expect(isPlaceholder("privacy@lumo.example")).toBe(false);
    expect(isPlaceholder("Lumo Technologies (Pvt) Ltd")).toBe(false);
    // A name containing a bracket mid-string is a name, not a placeholder.
    expect(isPlaceholder("Lumo <in transition> Ltd")).toBe(false);
  });

  it("agrees with its own constants, whatever they currently are", () => {
    // Deliberately not asserting "two gaps" or "none": this file must not fail
    // on the day the real company name is filled in. The invariant is that the
    // report matches the values.
    const expected = [
      ...(isPlaceholder(LEGAL_ENTITY) ? ["LEGAL_ENTITY"] : []),
      ...(isPlaceholder(LEGAL_CONTACT) ? ["LEGAL_CONTACT"] : []),
    ];
    expect(legalGaps().map((gap) => gap.field)).toEqual(expected);
  });
});

describe("aiProviderName — the policy names the provider it is actually using", () => {
  it("reads the deployment's provider", () => {
    expect(aiProviderName({ AI_PROVIDER: "openrouter" })).toBe("openrouter");
  });

  it("is null when unset, so the page falls back to a sentence that stays true", () => {
    expect(aiProviderName({})).toBeNull();
    expect(aiProviderName({ AI_PROVIDER: "   " })).toBeNull();
  });
});

describe("the privacy policy keeps what the platforms require of it", () => {
  const source = read(PRIVACY);

  it("keeps the deletion anchor Meta is given as a URL", () => {
    // /privacy#deletion goes in Meta's Data Deletion Instructions URL field.
    expect(source).toContain('id="deletion"');
  });

  it("carries the three links an app using YouTube API Services must show", () => {
    expect(source).toContain("https://www.youtube.com/t/terms");
    expect(source).toContain("https://policies.google.com/privacy");
    expect(source).toContain("https://myaccount.google.com/permissions");
  });

  it("says that lead data reaches the model provider", () => {
    // The most sensitive disclosure on the page, and the easiest to lose in an
    // edit that shortens section 6.
    expect(source).toMatch(/lead(&apos;|')s name, email/i);
  });

  it("says that disconnecting does not revoke the app at the network", () => {
    expect(source).toMatch(/revocation endpoints|revoke it there/i);
  });
});

describe("the terms keep what the platforms require of them", () => {
  const source = read(TERMS);

  it("binds a connecting user to the YouTube Terms of Service", () => {
    expect(source).toContain("https://www.youtube.com/t/terms");
  });

  it("states a governing law", () => {
    expect(source).toMatch(/governed by the laws of/i);
  });
});

describe("both pages are reachable by a reviewer with no account", () => {
  it("has no session check anywhere in the (legal) group", () => {
    // The whole point: the reader is usually a reviewer at Meta, Google,
    // TikTok or X who has no account. A session check here would send them to
    // /login and fail the review.
    //
    // Asserted on the imports rather than on a call, because a session check
    // cannot happen without one of these modules — and because the first
    // version of this test grepped for the word `requireSession` and failed on
    // the layout's own comment explaining that it deliberately has none.
    for (const path of [LAYOUT, PRIVACY, TERMS, "app/(legal)/prose.tsx"]) {
      expect(read(path), path).not.toMatch(/^import .*@\/lib\/(auth|db|knowledge)/m);
    }
  });

  it("turns indexing back on, against the app-wide noindex", () => {
    expect(read(LAYOUT)).toMatch(/robots:\s*\{\s*index:\s*true/);
  });

  it("is linked from every screen a signed-out visitor can reach", () => {
    // The links live in the shell rather than in /login itself, because
    // /forgot-password and /reset-password are public too and a reviewer can
    // land on any of them. Asserting on the shell also means the three pages
    // cannot drift apart.
    const shell = read(AUTH_SHELL);
    expect(shell).toContain('href="/privacy"');
    expect(shell).toContain('href="/terms"');

    for (const path of [LOGIN, "app/(auth)/forgot-password/page.tsx"]) {
      expect(read(path), path).toMatch(/<AuthShell>/);
    }
  });
});
