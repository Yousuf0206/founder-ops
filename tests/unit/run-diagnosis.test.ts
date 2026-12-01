import { describe, expect, it } from "vitest";

import { redactForDiagnosis } from "@/lib/ai/run";

/**
 * The redaction in front of `ai_run_logs.output_snippet` (0018).
 *
 * Storing a sample of model output is how an unreadable pack stops being
 * diagnosed by guesswork. It is also the one place in the product that copies
 * generated text into a second table, so what it refuses to carry is the whole
 * basis for doing it at all — and that belongs in tests rather than in a
 * comment claiming good intentions.
 *
 * The risk is not the usual one. Most generation actions answer questions about
 * the workspace's own product, and that output is already stored as the
 * workspace's own rows. But `learn` and `campaign` summarise LEAD records, so
 * their output can carry a real person's email or phone number — someone who
 * never agreed to appear in a diagnostic table.
 */

describe("redactForDiagnosis", () => {
  it("removes an email address", () => {
    const out = redactForDiagnosis('{"lead":"ama.boateng@school.edu.gh wants a trial"}');
    expect(out).not.toContain("ama.boateng@school.edu.gh");
    expect(out).toContain("[email]");
  });

  it("removes a phone number, in the shapes people write them", () => {
    for (const phone of [
      "+233 24 123 4567",
      "0241234567",
      "+1 (415) 555-2671",
      "00233 24 123 4567",
    ]) {
      const out = redactForDiagnosis(`call ${phone} tomorrow`);
      expect(out, `${phone} survived`).toContain("[phone]");
      expect(out, `${phone} survived`).not.toContain(phone);
    }
  });

  it("leaves numbers that are not phone numbers alone", () => {
    // The sample is for seeing where a document went wrong. A redaction that
    // eats years, counts and character limits out of a post is useless.
    const text = '{"topic":"9 formats, 2026 intake, 280 characters, 95% pass"}';
    expect(redactForDiagnosis(text)).toBe(text);
  });

  it("removes anything presented as a credential", () => {
    for (const secret of [
      "Bearer sk-abcdef123456",
      "api_key: sk-live-9f8e7d",
      "token=eyJhbGciOi",
      "secret abcdef",
    ]) {
      const out = redactForDiagnosis(`provider said ${secret} oops`);
      expect(out, `${secret} survived`).toContain("[redacted]");
    }
  });

  it("keeps the document the shape it was, so the cut is still visible", () => {
    // Replacing rather than deleting matters: the point of the sample is WHERE
    // the JSON stopped, and dropping characters moves everything after them.
    const out = redactForDiagnosis('{"posts":[{"hook":"Write to me at a@b.com","script":"cut');
    expect(out.startsWith('{"posts":[{"hook":')).toBe(true);
    expect(out.endsWith('"script":"cut')).toBe(true);
  });

  it("caps the sample at the length the column will accept", () => {
    // The column has a CHECK for 2000. If this cap and that one ever disagree,
    // the write fails on a path that is already failing.
    const out = redactForDiagnosis("x".repeat(5000));
    expect(out).toHaveLength(2000);
  });

  it("is safe on an empty response", () => {
    expect(redactForDiagnosis("")).toBe("");
  });
});
