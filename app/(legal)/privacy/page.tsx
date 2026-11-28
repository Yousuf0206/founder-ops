import type { Metadata } from "next";
import Link from "next/link";

import {
  aiProviderName,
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
  title: `Privacy policy — ${PRODUCT_NAME}`,
  description: `What ${PRODUCT_NAME} collects, who else processes it, and how to have it deleted.`,
  alternates: { canonical: `${SITE_URL}/privacy` },
};

/**
 * The privacy policy (006 T-7.1).
 *
 * Written from the schema and the code, not from a template. Every claim below
 * was checked against something: the tables in supabase/migrations, the one
 * outbound email path in lib/email/notify.ts, the fetcher's user agent in
 * lib/analyze/fetch.ts, the token sealing in lib/connectors/tokens.ts, and a
 * grep for analytics SDKs that found none.
 *
 * Two things it deliberately admits rather than papers over, because a
 * reviewer who finds the gap themselves trusts nothing else on the page:
 *
 *   1. Lead name, email and message are sent to the model provider for
 *      classification (lib/leads/ingest.ts). That is third-party personal data
 *      leaving for a sub-processor, and it is the most sensitive thing here.
 *   2. There is no delete button. Deletion is a mailbox and a promise, so the
 *      page says exactly that instead of implying a self-serve control.
 *
 * The §11 anchor is load-bearing: `/privacy#deletion` is what goes in Meta's
 * "Data Deletion Instructions URL" field. Do not rename that id.
 *
 * This page prerenders, so the provider name in §5 and §6 is read at build
 * time. That matches how Vercel treats environment variables — changing one
 * needs a redeploy to take effect anyway — but it does mean the policy is only
 * as current as the last deployment.
 */
export default function PrivacyPage() {
  const provider = aiProviderName();

  return (
    <article>
      <h1 className="text-2xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-2 text-sm text-muted">
        Effective {EFFECTIVE_DATE}. This is the whole policy — there is no separate cookie
        policy or data appendix.
      </p>

      <DraftBanner />

      <div className="mt-6 rounded-md border border-line bg-surface px-4 py-4">
        <h2 className="text-sm font-medium">The short version</h2>
        <div className="mt-3">
          <Bullets
            items={[
              "We store what you put into the product: your email, your workspace, the pages we fetch for you, and the posts we draft.",
              "We publish only to accounts you connected yourself, only the words you approved.",
              "There is no analytics, no advertising, no tracking cookie, and nothing is sold or shared for marketing.",
              <>
                Text you work on — including a lead&apos;s name, email and message — is sent to a
                model provider to be processed. <Link href="#ai" className="underline">Section 6</Link>{" "}
                says exactly what and when.
              </>,
              <>
                There is no delete button yet. Email us and we delete everything within 30 days —{" "}
                <Link href="#deletion" className="underline">
                  section 11
                </Link>
                .
              </>,
            ]}
          />
        </div>
      </div>

      <Section id="who" n={1} title="Who we are">
        <p>
          {PRODUCT_NAME} is a growth-content tool operated by {LEGAL_ENTITY}, based in{" "}
          {JURISDICTION}. We are the data controller for everything described here, except
          where section 7 says a network you connect is acting on its own behalf.
        </p>
        <p>
          You can reach a person about any of this at {LEGAL_CONTACT}. That address is read by
          us, not by a ticketing bot, and it is the right address for an access request, a
          correction, a deletion, or a complaint.
        </p>
      </Section>

      <Section id="data" n={2} title="What we collect">
        <p>
          Everything in this section is something you gave us or something the product produced
          while you used it. We do not buy data, enrich it from third parties, or scrape
          strangers.
        </p>

        <Sub title="Your account">
          <p>
            Your email address, a display name if you give one, and the time you signed up. If
            you sign in with Google, Google tells us your email address, your name, and an
            account identifier — nothing else, and we ask for nothing else.
          </p>
          <p>
            If you set a password, it is hashed by our authentication provider before it is
            stored. We never see or hold the password itself and cannot recover it for you.
          </p>
        </Sub>

        <Sub title="Your workspace and team">
          <p>
            The workspace name, your role in it, and the email address of anyone you invite —
            which we store so the invitation can be matched when they accept.
          </p>
        </Sub>

        <Sub title="What you work on">
          <p>
            The product URL you submit; the title and readable text of the pages we fetch from
            it; the product facts, claims and knowledge notes built from them or written by you;
            research reports, campaign ideas and strategy notes; the drafts and content packs we
            generate; and your approvals and edits.
          </p>
        </Sub>

        <Sub title="Networks you connect">
          <p>
            For each account you connect: which network it is, that account&apos;s identifier and
            display name on the network, the permissions you granted, and the access and refresh
            tokens the network issued. Tokens are encrypted before they are stored — see section
            9.
          </p>
          <p>
            For each publish: a snapshot of the text and media you approved, the time it was
            sent, the identifier and link the network returned, and any error it gave back.
          </p>
        </Sub>

        <Sub title="Leads — other people's data">
          <p>
            If you point an inbound form or webhook at us, we store what it sends: a name if
            present, an email address, the message, the raw payload as received, and a
            classification we generate from your own approved claims. We also count repeat
            arrivals from the same address, so you can see that someone asked twice.
          </p>
          <p>
            We never contact a lead. There is no code path from a lead record to an outbound
            email: the one email function in the product takes no recipient list and sends only
            to an address already in your workspace. If someone&apos;s details reached us this way
            and they want them gone, section 11 applies to them too, and they do not need an
            account to use it.
          </p>
        </Sub>

        <Sub title="Records of what the product did">
          <p>
            An audit entry for every publish, approval and permission change — who did it, when,
            and to what. A run record for every AI call: the action, the model, token counts,
            cost and any error. The run record does not contain the prompt or the generated text;
            it is a meter and an error log, not a transcript.
          </p>
          <p>
            Our host also keeps ordinary request logs — IP address, URL, status, timing — for a
            short period, in the normal way of any web server. We read them to diagnose faults.
          </p>
        </Sub>
      </Section>

      <Section id="never" n={3} title="What we do not do">
        <Bullets
          items={[
            "No analytics or product-telemetry service. There is no Google Analytics, no Segment, no PostHog, no session recorder, and no tracking pixel anywhere in the app.",
            "No advertising, no ad network, no audience list, no retargeting.",
            "We do not sell, rent or trade your data, and we do not share it with anyone for their own marketing.",
            "We do not email your leads, and we do not let you bulk-message strangers through us.",
            "We do not post anything to an account you have not connected, and nothing is published that you have not approved unless you yourself turned on automatic publishing within rules you set.",
          ]}
        />
      </Section>

      <Section id="cookies" n={4} title="Cookies">
        <p>
          One kind, set by our authentication provider after you sign in, holding your session so
          each page knows who you are. It is cleared when you sign out. Without it the product
          cannot work, so there is nothing to consent to and no banner to dismiss.
        </p>
        <p>
          There are no analytics, advertising or cross-site cookies, and no third-party scripts
          that could set one.
        </p>
      </Section>

      <Section id="processors" n={5} title="Who else processes it">
        <p>
          We run on other companies&apos; infrastructure. Each one below gets only what it needs
          to do its job, and none of them may use your data for their own purposes under our
          agreements with them.
        </p>
        <Bullets
          items={[
            <>
              <strong className="font-medium">Supabase</strong> — the database and the
              authentication system. Nearly everything in section 2 is stored here, encrypted at
              rest.
            </>,
            <>
              <strong className="font-medium">Vercel</strong> — hosting. Every request passes
              through it, and it keeps the request logs described above.
            </>,
            <>
              <strong className="font-medium">
                {provider ? `Our model provider (${provider})` : "Our model provider"}
              </strong>{" "}
              — receives the text described in section 6 whenever something is generated or
              classified.
            </>,
            <>
              <strong className="font-medium">Resend</strong> — sends the product&apos;s few
              emails: a lead alert to your own team address, and password resets. It sees the
              recipient address and the message.
            </>,
            <>
              <strong className="font-medium">The networks you connect</strong> — section 7.
            </>,
          ]}
        />
      </Section>

      <Section id="ai" n={6} title="What we send to the model provider">
        <p>
          The product drafts and classifies with a large language model, which runs on{" "}
          {provider ? `${provider}` : "a provider we configure"} rather than on our own
          hardware. All calls are made from our server; no model key or prompt ever reaches your
          browser. These are the four things that leave:
        </p>
        <Bullets
          items={[
            "The readable text of the pages we fetched from the URL you gave us, when we analyse your product.",
            "Your approved claims and knowledge notes, which are included as context so that what is written stays inside what you have said is true.",
            "Draft content, when you ask for a rewrite or a variation.",
            "A lead's name, email address and message, when we classify an inbound lead's intent and segment.",
          ]}
        />
        <p>
          The fourth is the one worth reading twice: classifying a lead sends that person&apos;s
          name, email address and message to our model provider. Classification happens only
          when a lead arrives and only when your workspace has approved claims to classify it
          against. We tell you this rather than bury it, because it is someone else&apos;s data
          and you are the one who promised them something when you collected it.
        </p>
        <p>
          Once text reaches the provider, how long it is kept and whether it trains a model are
          governed by that provider&apos;s own terms, not by this policy. We name the provider
          above so you can read them, and we will update this page if we change providers.
        </p>
      </Section>

      <Section id="networks" n={7} title="The networks you connect">
        <p>
          Connecting a network sends you to that network&apos;s own sign-in, where you decide
          what to grant. We never see your password there. We ask for the narrowest permissions
          that let us do two things: read the account&apos;s name so you can tell which account
          you are looking at, and publish the content you approved.
        </p>
        <p>
          What you publish goes to that network and becomes subject to its own privacy policy and
          terms, not ours. We cannot delete or edit a post once a network has accepted it — do
          that on the network.
        </p>
        <p>
          Publishing to a network may be switched off here while that network&apos;s review of
          this app is outstanding. When it is, the app says so on the post itself rather than
          pretending to publish.
        </p>

        <Sub title="YouTube">
          <p>
            {PRODUCT_NAME} uses YouTube API Services. By connecting a channel you also agree to
            the <Out href="https://www.youtube.com/t/terms">YouTube Terms of Service</Out>, and{" "}
            <Out href="https://policies.google.com/privacy">Google&apos;s Privacy Policy</Out>{" "}
            applies to what Google does with your data.
          </p>
          <p>
            We store your channel&apos;s identifier and name, and we upload the videos you
            approve. We request read access only to name the channel and we keep nothing else
            from it — not your watch history, not your subscriptions, not your viewers&apos;
            data.
          </p>
          <p>
            You can revoke this app&apos;s access to your Google account at any time at{" "}
            <Out href="https://myaccount.google.com/permissions">
              myaccount.google.com/permissions
            </Out>
            . You can also disconnect inside {PRODUCT_NAME}, which deletes our copy of the
            tokens.
          </p>
        </Sub>

        <Sub title="Facebook and Instagram">
          <p>
            We store the Page or professional account&apos;s identifier and name, and we publish
            the posts you approve. Instagram publishing requires a professional account linked to
            a Page, which is Meta&apos;s rule, not ours. Revoke access under{" "}
            <Out href="https://www.facebook.com/settings?tab=applications">
              Facebook Settings → Apps and Websites
            </Out>
            .
          </p>
        </Sub>

        <Sub title="X, LinkedIn and TikTok">
          <p>
            The same shape: the account identifier and name, plus the posts you approve. Revoke
            access in{" "}
            <Out href="https://x.com/settings/connected_apps">X&apos;s connected apps settings</Out>
            , in{" "}
            <Out href="https://www.linkedin.com/psettings/permitted-services">
              LinkedIn&apos;s permitted services
            </Out>
            , or in your TikTok account&apos;s security and permissions settings.
          </p>
        </Sub>

        <Sub title="What disconnecting does, and does not do">
          <p>
            Disconnecting inside {PRODUCT_NAME} deletes the stored tokens immediately and blocks
            anything still queued for that account. It does not tell the network to forget the
            app, because we do not call the networks&apos; revocation endpoints. If you want the
            app gone from the network as well, revoke it there too, using the links above.
          </p>
        </Sub>
      </Section>

      <Section id="fetching" n={8} title="Pages we fetch for you">
        <p>
          When you give us a product URL we fetch that page from our server to read it. We
          identify ourselves honestly as <code className="text-xs">LumoGrowBot/1.0</code>, and we
          read the site&apos;s <code className="text-xs">robots.txt</code> before requesting
          anything — if it disallows the path, we do not fetch it and we tell you that is why.
        </p>
        <p>
          We fetch only the URL you submit and pages it points to for that purpose. We keep the
          page title, the extracted text, and the byte count.
        </p>
      </Section>

      <Section id="security" n={9} title="How it is protected">
        <Bullets
          items={[
            "Every table carries a workspace identifier, and the database itself enforces that you can only read rows belonging to a workspace you are a member of. Isolation is a database rule, not a filter the app remembers to apply.",
            "OAuth tokens are encrypted with AES-256-GCM before they are written, bound to the workspace and account they belong to, with a key held only in our server environment. A stolen copy of the database does not yield a usable token.",
            "Database admin keys and model provider keys are read only on the server and never sent to the browser, which is checked automatically on every build.",
            "All traffic is over HTTPS.",
          ]}
        />
        <p>
          None of that makes a system perfectly secure, and we will not pretend otherwise. If we
          discover a breach affecting your data, we will email the address on your account and
          tell you what happened and what we are doing about it, without waiting to be asked.
        </p>
      </Section>

      <Section id="retention" n={10} title="How long it is kept">
        <p>
          While your account exists, we keep what section 2 describes. Nothing expires on a
          timer. Audit and run records are kept for as long as the workspace exists because their
          whole purpose is to show what the product did and when.
        </p>
        <p>
          Deleting a workspace deletes everything attached to it — its content, its connected
          accounts, its leads, its logs — in the same operation. Disconnecting a single network
          deletes that account&apos;s tokens straight away.
        </p>
      </Section>

      <Section id="deletion" n={11} title="Deleting your data">
        <p>
          There is no delete button in the product yet. Rather than imply otherwise, here is
          exactly how it works:
        </p>
        <Bullets
          items={[
            <>
              Email {LEGAL_CONTACT} from the address on your account, saying what you want
              deleted — one workspace, or the account and everything in it.
            </>,
            "We delete it within 30 days and reply to confirm. In practice it is usually the same week.",
            "That removes your account, the workspaces you alone own, and all content, connected accounts, leads and logs in them.",
            "Posts already published to a network stay on that network. We cannot reach them — delete them where they were published.",
            "Deleting here does not revoke the app on a network. Use the links in section 7 for that.",
          ]}
        />
        <p>
          If you are not a {PRODUCT_NAME} user but your name or email reached us as a lead in
          someone&apos;s workspace, email the same address and say so. We will remove your
          details from our database and tell the workspace owner that we did. You do not need an
          account, and we will not ask you to create one.
        </p>
      </Section>

      <Section id="rights" n={12} title="Your rights">
        <p>
          Wherever you live, you can ask us for a copy of what we hold about you, ask us to
          correct it, ask us to delete it, or object to how we are using it. Depending on your
          country you may have these rights by law — in the UK and the EEA, for instance, under
          the GDPR — and we honour them regardless.
        </p>
        <p>
          Email {LEGAL_CONTACT}. We will not charge you, and we will not ask for more
          identification than it takes to show you control the account&apos;s email address. We
          aim to answer within 30 days. If you think we have handled your data badly, you can
          also complain to the data protection authority where you live.
        </p>
        <p>
          We process your data to provide the product you asked for, and to keep the records that
          show what it did on your behalf. Where you connected a network, you can withdraw that
          at any time by disconnecting it.
        </p>
      </Section>

      <Section id="transfers" n={13} title="Where it is processed">
        <p>
          We are based in {JURISDICTION}, and the companies in section 5 run in the United States
          and Europe. Your data will therefore be processed outside your own country, including
          outside {JURISDICTION}. We rely on those providers&apos; standard contractual terms for
          these transfers.
        </p>
      </Section>

      <Section id="children" n={14} title="Children">
        <p>
          This is a business tool and it is not for children. You must be 18 or older to use it.
          We do not knowingly collect anything from a child; if you believe we have, email us and
          we will delete it.
        </p>
      </Section>

      <Section id="changes" n={15} title="Changes to this policy">
        <p>
          When we change this page we change the effective date at the top. If a change
          materially affects what we do with your data — a new processor, a new category of data,
          a new purpose — we will email the address on your account before it takes effect, not
          after.
        </p>
      </Section>

      <Section id="contact" n={16} title="Contact">
        <p>
          {LEGAL_ENTITY}, {JURISDICTION} — {LEGAL_CONTACT}.
        </p>
        {LEGAL_ADDRESS.length > 0 && <p className="whitespace-pre-line">{LEGAL_ADDRESS}</p>}
        <p className="text-muted">
          See also the{" "}
          <Link href="/terms" className="underline">
            terms of service
          </Link>
          , which cover what you and we each agree to.
        </p>
      </Section>
    </article>
  );
}
