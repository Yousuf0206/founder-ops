# The production proof walk — four networks, one sitting

**Covers:** 006 Phase 6 (`specs/006-networks/tasks.md`) and 007 Phase 7
(`specs/007-video-networks/tasks.md`) · **Production:** https://lumo-ops.vercel.app

Everything in both milestones is code against a documented API and a stubbed test. **Not
one connector has exchanged a token with a real platform.** That is what this walk is for,
and it needs you at the keyboard: an app, an account, a real post. Nothing here can be
automated, because the thing being proved is that the platforms behave as their
documentation says.

**Scope, 2026-11-28: TikTok is deferred.** This walk now proves **Instagram, YouTube and
X** — and Facebook, which comes with Instagram whether or not you want it, because an
Instagram professional account can only be reached through a Page the connecting user
manages. The TikTok steps are left in place, struck down to `(deferred)`, because they are
the walk you will want when TikTok is picked up and rewriting them later is worse than
skipping them now. Nothing about deferring TikTok needs a code change: with no
`TIKTOK_CLIENT_KEY` set, its row shows "not configured on the server" and no Connect button.

Work top to bottom. Each step says what you should see, and what it means when you see
something else. Tick the boxes as you go; the SC ids are the success criteria in the two
specs, so a ticked box is a milestone claim you can defend.

---

## Before you start — the things that are not optional

These are setup, not code, and each one silently breaks a *later* step if skipped.

- [ ] **YouTube: add yourself as a test user.** Google Cloud → APIs & Services → OAuth
      consent screen → Test users. Until the consent screen is verified, nobody else can
      connect, and an unlisted account gets a Google error that does not mention this.
- [ ] **YouTube: know before you start that your uploads will be private.** A separate gate
      from the one above: an API project that has not passed YouTube's *compliance audit* has
      every upload forced to private, and the API does not say so — it returns 200, a real
      video id and a watch URL only you can open. So in step 4 a private video is a **pass**.
      Do not spend an evening debugging it. `docs/connectors.md` has the detail.
- [ ] **X: settle what a post costs before you get to step 4.** The legacy fixed tiers are
      reported closed to new signups and access is metered per post — roughly $0.015, and
      roughly $0.20 for a post carrying a link, which is most of what this product writes.
      Confirm on X's pricing page. This is the one item on the walk that can end with X
      reverting to copy-only, and it is cheaper to learn now than after T-6.7.
- [ ] ~~**TikTok: verify the domain your media lives on.**~~ *(deferred)* TikTok developer
      portal → your app → URL prefix / domain verification. Add the host your image and video
      URLs will come from. Without this, every TikTok post fails with
      `url_ownership_unverified`. Needed when TikTok is picked up, not before.

While you are in the portals, confirm every redirect URL. One per platform, exactly:

```
https://lumo-ops.vercel.app/api/ops/connections/linkedin/callback
https://lumo-ops.vercel.app/api/ops/connections/facebook/callback
https://lumo-ops.vercel.app/api/ops/connections/instagram/callback
https://lumo-ops.vercel.app/api/ops/connections/x/callback
https://lumo-ops.vercel.app/api/ops/connections/youtube/callback
https://lumo-ops.vercel.app/api/ops/connections/tiktok/callback   # deferred
```

A mismatch here is the single most common failure of the whole walk, and the platforms all
report it differently. Google says `redirect_uri_mismatch`; TikTok and Meta are vaguer.

---

## 1. Set the keys on Production (T-6.1, T-7.1)

On Vercel → Project → Settings → Environment Variables, **Production** scope:

| Variable | From |
|---|---|
| `CONNECTOR_TOKEN_KEY` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `META_APP_ID`, `META_APP_SECRET` | Meta app → Settings → Basic |
| `X_CLIENT_ID`, `X_CLIENT_SECRET` | X developer portal → your app → Keys and tokens → OAuth 2.0 |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` | Google Cloud → Credentials → OAuth 2.0 Client ID (Web application) |
| ~~`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`~~ | *(deferred)* TikTok developer portal → your app (a client **key**) |

Redeploy — environment variables do not apply to an existing build — then:

- [ ] **Check what the deployment believes it has.**

```bash
curl -s https://lumo-ops.vercel.app/api/health | python -m json.tool
```

Every key under `publish` should be `true` **except `publish.tiktok`, which is expected to be
`false`** while TikTok is deferred — that is the deferral, visible. And
`supabase.migrations.applied` must be `true`. These say the keys are **set**, never that a
platform accepts them. If `ok` is `false`, read `migrations` before anything else: an
unapplied migration breaks the loop just as surely as a missing key.

---

## 2. Connect the four logins (SC 006-01…03, 007-02)

Sign in as the workspace owner and go to **Settings → Connected accounts**. Each row says
what it needs before you click. Connect them in this order — it puts the two that need the
most setup last, so an early failure is cheap:

- [ ] **LinkedIn.** Confirmation names you. *(already proved in 002, worth re-checking)*
- [ ] **Facebook** — T-6.2 / SC-01. The confirmation must name **the Page**, not you. If it
      names you, the app is reading the user token instead of the Page token.
- [ ] **Instagram** — T-6.3 / SC-02. The same Facebook login, a different asset. Refusals
      here are specific on purpose: "no Pages at all" and "no Instagram professional account
      linked to that Page" are both named, and both are fixed in Meta Business settings, not
      here.
- [ ] **X** — T-6.4 / SC-03. PKCE end to end. A failure that mentions a verifier means the
      state cookie did not survive the round trip.
- [ ] **YouTube** — T-7.3 / SC-02. The confirmation must name **the channel**. If you are
      told the Google account has no channel, it genuinely has none — create one on YouTube
      and connect again.
- [ ] ~~**TikTok** — T-7.2 / SC-01.~~ *(deferred)* Its row will say "not configured on the
      server" and offer no button. That is the deferral working, not a fault.

Each connection should appear in the Accounts list with its platform and an expiry where
the platform gives one. **No token is ever shown**; if you can see one, stop and report it.

---

## 3. Make a pack to publish from

- [ ] **Run the loop.** Start → paste a product URL → Results. The pack writes for all six
      networks regardless of what is connected, so you should see LinkedIn, Facebook,
      Instagram, X, TikTok and YouTube posts in one pack (SC-12). **The TikTok post is
      expected and correct** — the pack's job there is the script, and a deferred connector
      does not stop it being written.
- [ ] **Check the badges before touching anything.** The Instagram post should say it needs
      an image, the YouTube post that it needs a video, the TikTok post that it needs either.
      That is SC 007-05 and 007-07 proved on screen — *before* approval, which is the whole
      point of the check.

Now give two posts their media. Edit each card on Results and paste a public URL:

- [ ] an image on the Instagram post
- [ ] a video on the YouTube post (**128 MB or smaller**, and the URL must report a size)
- [ ] ~~a video **or** an image on the TikTok post~~ *(deferred)*

The badge should disappear as soon as you save. If it does not, the URL did not save: check
you pressed Save on that card rather than navigating away.

---

## 4. Send one post per network

Go to **Publish**. Each post offers a button only when its own platform is connected and its
media requirement is met. Approve, then publish, one at a time — and open the permalink each
time before moving on.

- [ ] **Facebook** — T-6.5 / SC-04. Permalink opens the post on the Page.
- [ ] **Instagram** — T-6.6 / SC-05. Publishes with the image. Then confirm the *refusal*:
      an Instagram post with no image must offer no Publish button and say why.
- [ ] **X** — T-6.7 / SC-06. Permalink opens the post. A 403 here naming a paid tier is the
      connector working correctly: posting needs paid X API access. Note that this post costs
      money, and more if it carries a link — see step 0.
- [ ] **YouTube** — T-7.5 / SC-06. The upload takes as long as the video takes to stream.
      The permalink is a `watch?v=` URL; open it. **If the video is private, that is a pass**
      — the API project has not passed YouTube's compliance audit, the privacy we asked for
      was silently overridden, and the connector did its job. The only failure here is no
      video at all.
- [ ] **Each post on its own account** — T-6.9 / SC 007-08. With four networks connected,
      confirm each post landed on its own network. Four proves this as well as six. This is
      the one mistake that is public and unrecoverable, so check it rather than assume it.
- [ ] ~~**TikTok** — T-7.4 / SC-03 or SC-04.~~ *(deferred)* Expect one of two outcomes, both
      correct: a receipt with a link, or a receipt with a platform id and no link because
      TikTok was still processing. Pre-audit the post will be private.

---

## 5. The two things only time can prove

- [ ] **A scheduled post survives a dead token** — T-6.8 / SC 007-09. In **Advanced →
      Publish**, schedule an X post and a YouTube post **more than two hours out**, then come
      back after the cron run (08:00 UTC, `vercel.json`) or trigger the runner by hand. Both
      platforms' access tokens expire within two hours, so this proves the refresh path — the
      one behaviour no unit test can prove, because the test would have to wait. *(The TikTok
      half of this step is deferred.)*
- [ ] **A rotated refresh token was stored.** After that scheduled run, publish to X a second
      time. X rotates its refresh token on every use, so a second success means the new one
      was written back. A failure saying "reconnect the account" means it was not, and the
      server log will carry the words *Could not store the refreshed … token*. YouTube is the
      opposite case and also worth seeing: Google often returns **no** new refresh token on a
      refresh, which the connector treats as "keep the one you have" rather than as an
      error.

---

## 6. Carried over from 005, still open

These are not about connectors and are still unticked:

- [ ] **NFR-01** — walk the simple path on a real phone.
- [ ] **R3** — a non-engineer reaching a copied post unaided, with no guidance from you.
- [ ] **D-1 follow-up** — watch whether `UnparseablePackError` recurs now the pack reader is
      lenient, and what `reason` it reports if it does.

And one added on 2026-11-28, because the number it settles is a promise to customers:

- [ ] **T-7.11 — read YouTube's real upload quota** from Google Cloud → APIs & Services →
      YouTube Data API v3 → Quotas, and write the number down. This repo has asserted 100
      uploads a day; the long-standing documented cost of 1,600 units against a 10,000-unit
      pool says about 6. It is **per API project**, shared by every workspace, so it is the
      ceiling on what scheduled video can ever promise.

---

## When something fails

The job's error names one kind from `lib/connectors/errors.ts`. Read it literally:

| Kind | Means | What to do |
|---|---|---|
| `token_revoked` | the platform rejected the credential | reconnect; the row is marked expired automatically |
| `rate_limited` | nothing was posted | wait, then retry — retry is safe |
| `rejected` | the platform refused this content or request | read the message; it names the fix |
| `outcome_unknown` | the request may have landed | **check the account before retrying** |
| `unavailable` | the platform failed before accepting anything | retry |
| `misconfigured` | our side: a missing key or version | fix the env var, redeploy |

The three refusals you are most likely to meet on this walk, and what each really means:

- *"Posting requires a paid X API tier"* — true, and not fixable here. See step 0 for what
  paid access now costs per post.
- *"YouTube has no way to publish text"* — the post has no `video_url`. Add one on Results.
- *"TikTok will only fetch media from a domain you have verified"* — you should not see this
  while TikTok is deferred. If you do, `TIKTOK_CLIENT_KEY` is still set somewhere.

And one that is **not** an error and reports nothing at all: a YouTube upload that succeeds
and lands private. That is the compliance audit, not a fault. Step 0 says why.

And the one to take seriously: **`outcome_unknown` never means failed.** It means a request
may have reached the platform before the connection broke. Check the account before you
retry, or you will post twice in public.

---

## What a finished walk entitles you to say

With every box above ticked: **four** networks connect and publish — Facebook, Instagram, X
and YouTube — each post goes to its own network, scheduled posts survive their tokens, and a
post that cannot be published says so before it is approved. Until then — and this is the
standard both milestones set for themselves — these connectors are **code, not capability**.

What a finished walk does **not** entitle you to say, and the distinction matters because it
is the whole gap between this and a product for users:

- **TikTok is unproven.** Deferred, not working. 007 Phase 7 stays open.
- **Nothing here proves a stranger can connect.** Every platform above lets you reach your
  own account long before it lets you reach a customer's. Instagram needs App Review and
  Business Verification, YouTube needs OAuth verification *and* the compliance audit, TikTok
  needs its audit. `docs/connectors.md` § 0b has the gates and who holds them.
- **YouTube's capacity is unmeasured** until T-7.11 above is done, and it is shared across
  every workspace.
