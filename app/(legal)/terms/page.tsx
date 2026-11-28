import type { Metadata } from "next";
import Link from "next/link";

import {
  EFFECTIVE_DATE,
  JURISDICTION,
  LEGAL_ADDRESS,
  LEGAL_CONTACT,
  LEGAL_ENTITY,
  PRODUCT_NAME,
  SITE_URL,
} from "@/lib/legal/entity";

import { Bullets, DraftBanner, Out, Section, Sub } from "../prose";

export const metadata: Metadata = {
  title: `Terms of service — ${PRODUCT_NAME}`,
  description: `The agreement for using ${PRODUCT_NAME}: what you may publish through it, and what it does not promise.`,
  alternates: { canonical: `${SITE_URL}/terms` },
};

/**
 * The terms of service (006 T-7.1).
 *
 * Section 5 is not boilerplate — it is the constitution's own limits written
 * for the person on the other side: no publishing to accounts you do not own
 * (principle III and the connector design), no bulk unsolicited messaging
 * (principle VI), no invented certifications or guaranteed outcomes (the
 * generation-time rules). If a line here ever disagrees with
 * .specify/memory/constitution.md, the constitution is the one that is right
 * and this page is the bug.
 *
 * Section 7 exists because every network's review asks, in one form or
 * another, who is responsible for what gets posted. The answer this product is
 * built around is "the human who approved it", and saying so here matches what
 * the code enforces: approve-then-publish is the default mode, and
 * auto-within-rules still runs the claim check and the daily cap.
 */
export default function TermsPage() {
  return (
    <article>
      <h1 className="text-2xl font-semibold tracking-tight">Terms of service</h1>
      <p className="mt-2 text-sm text-muted">Effective {EFFECTIVE_DATE}.</p>

      <DraftBanner />

      <Section id="agreement" n={1} title="This agreement">
        <p>
          These terms are between you and {LEGAL_ENTITY} ({JURISDICTION}), and they govern your
          use of {PRODUCT_NAME}. By creating an account or using the product you accept them. If
          you do not, do not use it.
        </p>
        <p>
          The{" "}
          <Link href="/privacy" className="underline">
            privacy policy
          </Link>{" "}
          is part of this agreement and describes what we do with data.
        </p>
      </Section>

      <Section id="eligibility" n={2} title="Who can use it">
        <Bullets
          items={[
            "You must be 18 or older.",
            "If you are using it for a company, you confirm you are allowed to accept these terms for that company, and \"you\" then means both of you.",
            "Give us an email address that reaches you. Account notices, including anything about security, go there.",
            "Your sign-in credentials are yours to look after. Anything done through your account is treated as done by you, so tell us promptly if you think someone else has access.",
          ]}
        />
      </Section>

      <Section id="your-content" n={3} title="Your content stays yours">
        <p>
          You keep ownership of everything you put in and everything the product drafts for you.
          We claim no rights over your product, your copy or your audience.
        </p>
        <p>
          To run the product we need permission to handle that material: you grant us a
          non-exclusive licence to store, process and transmit it for the purpose of providing{" "}
          {PRODUCT_NAME} to you — including sending it to the model provider and to the networks
          you chose, as the privacy policy describes. That licence exists to operate the service
          and for nothing else. We do not use your content to market to anyone, and we will not
          publish it anywhere you did not direct.
        </p>
        <p>
          You are responsible for having the right to use what you give us — text, images, video,
          and anything you tell us is true about your product.
        </p>
      </Section>

      <Section id="accounts" n={4} title="The accounts you connect">
        <p>By connecting a social or video account, you confirm that:</p>
        <Bullets
          items={[
            "You own that account, or you are authorised by its owner to publish to it on their behalf.",
            "You will follow that network's own terms and policies, which apply to everything published through us.",
            "The content you publish through us is yours to publish, and you have the rights to any media it carries.",
          ]}
        />
        <p>
          On the second point specifically: connecting a YouTube channel means you also agree to
          the <Out href="https://www.youtube.com/t/terms">YouTube Terms of Service</Out>, and each
          other network&apos;s terms apply in the same way to posts sent there.
        </p>
        <p>
          Networks make their own decisions. One can reject a post, rate-limit us, require its
          own review before publishing works at all, or suspend your account — none of which is
          in our control, and none of which we can appeal for you. Where a network has not yet
          approved this app for publishing, we switch publishing off for it here and tell you so
          on the post, so you can copy it out and post it yourself.
        </p>
      </Section>

      <Section id="acceptable-use" n={5} title="What you must not do">
        <p>
          These are the limits the product is built around, not a list we hope you ignore. Some
          of them are enforced in code; all of them are grounds to suspend an account.
        </p>
        <Bullets
          items={[
            "Do not publish to an account you do not own or are not authorised to act for.",
            "Do not use it for bulk unsolicited messaging, cold outreach to people who did not ask to hear from you, or anything built on scraping strangers' contact details.",
            "Do not publish content that is unlawful, deceptive, hateful, harassing, or that infringes someone else's rights.",
            "Do not claim certifications, rankings, endorsements or guaranteed results that are not true. The product refuses to write them; do not add them afterwards.",
            "Do not misrepresent who is speaking — do not publish as a person or organisation you are not.",
            "Do not try to break the product's limits: no circumventing approval modes, daily caps or the claim check, no probing other workspaces' data, no automated scraping of the app, and no reselling access.",
            "Do not upload malware, or use the product to attack anyone.",
          ]}
        />
        <p>
          You are also responsible for the laws that apply to your own marketing — advertising
          standards, disclosure rules for sponsored content, and the privacy law covering any
          lead whose details you send us.
        </p>
      </Section>

      <Section id="publishing" n={6} title="How publishing works, and who is responsible">
        <p>
          Every workspace runs in one publish mode, which an owner sets and can see:
          draft-only, approve-then-publish, or auto-within-rules. New workspaces start at
          approve-then-publish, which means nothing reaches a network until a person says the
          words are right.
        </p>
        <p>
          If you switch a workspace to auto-within-rules, posts can publish without a person
          looking at each one. The claim check and the daily cap still apply — there is no path
          that skips them — but the decision to run that way is yours, and so is what gets
          published under it.
        </p>
        <p>
          In every mode, you are the author and publisher of what goes out. We are the tool that
          sends it. Where a draft was generated, approving it is what makes it yours.
        </p>
      </Section>

      <Section id="ai" n={7} title="What the AI output is, and is not">
        <p>
          The product uses a large language model to draft and classify. Model output is a draft.
          It can be wrong, out of date, awkward, or confidently mistaken about your own product,
          and it may resemble something someone else has written.
        </p>
        <Bullets
          items={[
            "Read every draft before you approve it. That is the single thing the product is designed around.",
            "We do not warrant that generated text is accurate, original, or fit for any particular use.",
            "Nothing it produces is legal, financial, medical or professional advice.",
            "We do not promise growth, rankings, traffic, leads or revenue. Anyone who does is guessing. The product gives you a read of your pages and posts to answer it — what the market does with them is not ours to guarantee.",
          ]}
        />
      </Section>

      <Section id="availability" n={8} title="Availability, changes and price">
        <p>
          {PRODUCT_NAME} is early software, developed in the open and changing often. Features
          arrive, change and occasionally go away. We may add usage limits to keep costs sane,
          and some networks may be unavailable while their reviews are outstanding.
        </p>
        <p>
          There is no uptime commitment and no service level agreement. We will take reasonable
          care with your data and reasonable steps to keep the product up, but it can be
          unavailable, and planned work may interrupt it.
        </p>
        <p>
          The product is free to use at the moment. If that changes, we will tell the address on
          your account before you are ever charged, and you will be able to stop using it
          instead.
        </p>
      </Section>

      <Section id="termination" n={9} title="Suspension and ending it">
        <p>
          You can stop at any time; ask us to delete your account and we will, as the{" "}
          <Link href="/privacy#deletion" className="underline">
            privacy policy
          </Link>{" "}
          sets out.
        </p>
        <p>
          We may suspend or close an account that breaks section 5, that puts the service or
          another user at risk, or where we are required to. Where it is a judgement call rather
          than an emergency, we will tell you why and give you a chance to put it right. If we
          close the product down altogether, we will give you reasonable notice and time to take
          your content with you.
        </p>
      </Section>

      <Section id="disclaimer" n={10} title="Disclaimers">
        <p>
          The product is provided as it is and as it is available. To the extent the law allows,
          we exclude all implied warranties — including fitness for a particular purpose,
          merchantability, and non-infringement — and we do not warrant that the product will be
          uninterrupted, error-free, or that it will produce any particular result.
        </p>
        <p>
          We are not responsible for a network&apos;s own behaviour: its outages, its policy
          changes, its decision to reject or remove a post, or its suspension of your account
          there.
        </p>
      </Section>

      <Section id="liability" n={11} title="Limitation of liability">
        <p>
          Nothing here limits liability that cannot lawfully be limited — including for death or
          personal injury caused by negligence, or for fraud.
        </p>
        <p>
          Otherwise, and to the extent the law allows: we are not liable for lost profits, lost
          revenue, lost or damaged data, loss of goodwill, or any indirect or consequential loss,
          however it arises. Our total liability for all claims in any twelve-month period is
          limited to the greater of what you paid us in that period, or one hundred US dollars.
        </p>
        <p>
          This reflects what the product is: an early tool, offered free, that drafts words a
          human then approves.
        </p>
      </Section>

      <Section id="indemnity" n={12} title="If someone sues us over your content">
        <p>
          If a claim is brought against us because of what you published through the product,
          because you used an account you were not entitled to use, or because you broke section
          5, you will cover our reasonable costs and losses in dealing with it. We will tell you
          promptly about any such claim and let you take part in handling it.
        </p>
      </Section>

      <Section id="general" n={13} title="General">
        <Sub title="Governing law">
          <p>
            These terms are governed by the laws of {JURISDICTION}, and disputes go to the courts
            of {JURISDICTION}. If you are a consumer somewhere whose law gives you the right to
            bring a claim locally, this does not take that away.
          </p>
        </Sub>
        <Sub title="The rest">
          <p>
            If part of these terms turns out to be unenforceable, the rest still stands. If we do
            not enforce something straight away, we have not given up the right to. You may not
            transfer this agreement without our consent; we may transfer it to a company that
            takes over the product, on notice to you. These terms and the privacy policy are the
            whole agreement between us about {PRODUCT_NAME}.
          </p>
        </Sub>
        <Sub title="Changes to these terms">
          <p>
            We will change the effective date at the top when we change this page. For a change
            that materially affects your rights or what you are allowed to do, we will email the
            address on your account before it takes effect. Continuing to use the product after
            that means you accept the new version.
          </p>
        </Sub>
      </Section>

      <Section id="contact" n={14} title="Contact">
        <p>
          {LEGAL_ENTITY}, {JURISDICTION} — {LEGAL_CONTACT}.
        </p>
        {LEGAL_ADDRESS.length > 0 && <p className="whitespace-pre-line">{LEGAL_ADDRESS}</p>}
      </Section>
    </article>
  );
}
