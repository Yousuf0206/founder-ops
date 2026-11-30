# Connecting networks — what each platform needs

**Milestone:** 7.0.0-video-networks · **Production:** https://lumo-ops.vercel.app

All six networks can publish: LinkedIn, Facebook Pages, Instagram, X, TikTok and YouTube.

Three of them cannot publish words on their own, and that is the platforms' rule rather
than this product's: **Instagram** needs an image, **YouTube** needs a video, **TikTok**
needs either. A post missing what its platform requires is refused on screen before you
approve it, with the sentence that says what to add — and Copy still works for every post,
on every network, with nothing connected at all.

Every connector follows the same path — an owner clicks Connect, the platform asks them to
approve, tokens are sealed with AES-256-GCM before they touch the database, and nothing
publishes without a human approval. What differs per platform is what you must set up
*before* the button works.

---

## 0. One thing for all of them

Set `CONNECTOR_TOKEN_KEY` (32 random bytes, base64) on Production, or every connect attempt
fails at the sealing step:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Check what this deployment believes it has:

```bash
curl -s https://lumo-ops.vercel.app/api/health | python -m json.tool
```

`publish.linkedin`, `publish.meta`, `publish.x`, `publish.tiktok` and `publish.youtube`
report whether the keys are **set**. None of them says the platform will accept those keys —
only a real connect does. Two in particular can be set, valid, and still not publish what
you expect: X needs a paid tier, and TikTok keeps an unaudited app's posts private.

---

## 0b. Your own accounts, or your users'

Everything below this line describes connecting **an account you control**. That is what the
production-proof walk needs, and on three of the six platforms it works within an hour of
registering the app.

Letting a **customer** connect their own account is a different product, gated by review
rather than by code. The connectors do not change; the app registrations do, and each gate
runs on someone else's calendar:

| Platform | Gate before a stranger can connect | Shape of it |
|---|---|---|
| Facebook / Instagram | **App Review + Business Verification** | Per-permission screencast, company documents. The long pole: reported 2–6 weeks, and Meta's own estimate has been up to 20 business days *per round*. Rounds happen. |
| TikTok | **Content Posting API audit** | A demo showing the consent UX. Duration unpublished. Until it passes, posts are private, reportedly only to accounts already set to private, and reportedly for only ~5 users in 24 hours. |
| YouTube | **OAuth verification + compliance audit** | Two separate gates. Unverified means test users only; unaudited means every upload is private. |
| X | *None* | No review queue, so it reaches real users fastest — but it is metered per post, and a post with a link costs much more. |
| LinkedIn | Product access per API | `w_member_social` covers the member who connects; Page posting would need Community Management access and is not built. |

Two limits are **per this app**, shared across every customer, and they are the ones that
decide what the product can promise:

- **YouTube's upload quota** is per API project. Every workspace draws on one daily budget.
- **X's per-post billing** is ours. More users means a larger invoice, not a larger allowance.

The other two scale per end user: Instagram allows 100 API posts per account per 24 hours,
and TikTok caps a creator at roughly 15 a day across every Direct Post client they use.

Figures in this section come from third-party 2026 write-ups rather than from the platforms,
and these terms change monthly. Confirm each in the platform's own console before submitting
anything or quoting a limit to a customer.

**What every one of those gates asks for first** is a public privacy policy and terms URL.
They are `/privacy` and `/terms` — outside every session check, so a reviewer with no account
can read them (006 T-7.1). Three details in them are not editorial:

- `/privacy#deletion` is what goes in Meta's **Data Deletion Instructions URL** field. The
  anchor is load-bearing; renaming the section breaks the URL Meta has on file.
- The YouTube Terms link, Google's Privacy Policy link and
  `myaccount.google.com/permissions` are each required of an app using YouTube API Services.
- The contact address must receive mail before anything is submitted. Meta has rejected apps
  over one that bounced.

Both pages read the company name and that address from `lib/legal/entity.ts`. While either is
unfilled, the pages say so in a banner and `/api/health` reports `legal.ready: false` —
submitting with the placeholders showing would put `<registered company name>` in front of a
reviewer.

---

## 0c. Shipping a network before its audit — `PUBLISH_WITHHELD`

Two of these networks cannot be offered to a user before their audit lands, and not because
they are slow: **TikTok and YouTube force an unaudited app's posts private.** TikTok says so
in an error code. YouTube says nothing — the upload returns 200, a real video id and a watch
URL that only the channel owner can open. Ship that to a user and the product reports a
success they cannot find, which is the one thing 006's honest-absence section and the 7.0.0
self-audit both exist to stop.

Deleting the connector would also prevent it, and would be worse: the code is right, its
tests pass, and all of it would have to come back. So publishing is withheld by
configuration instead:

```bash
PUBLISH_WITHHELD=youtube,tiktok
```

What that does, per post:

- The Results card says **"Copy only — awaiting youtube approval"** instead of claiming
  there is no connector, because there is one.
- The Publish screen offers **no Approve and no Publish button**, and prints the reason —
  the private-upload trap, named — on the post itself.
- `executePublishJob()` refuses the platform before spending a token, so a job enqueued
  earlier, an auto-mode rule or a scheduled post whose cron run lands after the flag flips
  cannot slip through. The screens are the courtesy; this is the guarantee.
- Connecting still works. The row says *publishing withheld* and offers **Connect anyway**,
  so an account is in place for the day the audit clears and the connector stays testable
  with your own account.
- `/api/health` reports `publish.withheld: ["youtube","tiktok"]`. Needed, because
  `publish.youtube: true` and withheld are both true at once — keys set, deliberately off.

**Leave it unset while you run the proof walk.** The walk has to publish to prove anything,
and you can recognise a private post for what it is. Set it before a stranger touches an
unaudited network. Clearing one name is then the whole release for that network.

---

## LinkedIn (live since 002)

- App with **Sign In with LinkedIn using OpenID Connect** and **Share on LinkedIn**.
- Redirect URL: `<site>/api/ops/connections/linkedin/callback`
- Env: `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_API_VERSION` (an *active*
  version, `YYYYMM` — LinkedIn retires them, and a retired one fails every post).
- Posts as the member who connects. Page posting would need `w_organization_social` and
  Community Management access, and is not built.

## Facebook Pages (006)

- One Meta app serves Facebook **and** Instagram. Add the **Facebook Login** product.
- Redirect URL: `<site>/api/ops/connections/facebook/callback`
- Env: `META_APP_ID`, `META_APP_SECRET`
- Scopes requested: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
  `instagram_basic`, `instagram_content_publish`, `business_management`.
- **App Review is the long pole.** In development mode the scopes work only for people with
  a role on the app, which is enough to test with your own Page. Publishing on behalf of
  anyone else needs Review plus Business Verification.
- The person connecting must manage at least one Page. The first Page is connected; its
  name appears in the confirmation so they can see which one.
- A post with an image URL becomes a photo post; without one, a text post. Both carry the
  approved words unchanged.

## Instagram (006)

Everything above, plus:

- The Instagram account must be **professional** (Business or Creator) and **linked to the
  Facebook Page** in Meta Business settings. Personal accounts cannot publish through any
  API, and the connector says so by name rather than failing vaguely.
- Redirect URL: `<site>/api/ops/connections/instagram/callback`
- **Every Instagram post needs an image.** There is no caption-only post in the Content
  Publishing API — not a limitation of this app. Posts for Instagram show a "Needs an image
  to publish" badge and an Image URL field; the URL must be public, because Meta fetches it
  from their own servers. Without one, Copy still works and the caption is complete.

## X (006)

- OAuth 2.0 **confidential client with PKCE**, in the X developer portal.
- Redirect URL: `<site>/api/ops/connections/x/callback`
- Env: `X_CLIENT_ID`, `X_CLIENT_SECRET`
- Scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`. The last one is what
  buys a refresh token — without it the connection dies after about two hours and every
  scheduled post afterwards fails.
- **Posting requires paid access, and it is now metered per post.** The free tier
  authenticates perfectly and then refuses `POST /2/tweets` with a 403; the connector reports
  that in those words rather than as a generic refusal, because it is otherwise a day of
  debugging.
- **A link post costs about 13× a plain one.** Confirmed 2026-11-29 against X's own
  documentation at `docs.x.com/x-api/getting-started/pricing`, which no longer lists any
  subscription tier: *"The X API uses pay-per-usage pricing. No subscriptions — pay only for
  what you use."* Its write table gives:

  | Operation | Price |
  |---|---|
  | Post: Create | **$0.015** per request |
  | Post: Create (with URL) | **$0.200** per request |
  | Posts: Read | $0.005 per resource |

  A growth tool posts links, so the common case is the expensive one — and the bill is ours,
  not the customer's. Roughly 100 link posts is $20.

  Three things that follow, and matter more than the rate itself:

  - **There is no free allowance to fall back on.** The docs offer a one-off *"$20 in free X
    API credits"* after a first card and credit purchase. That is a promotion, not a tier.
    Third-party write-ups say the old write-only free tier (~500 posts a month) closed to new
    developers on 2026-02-06; X's own pages do not say so either way.
  - **Set a spending cap in the Developer Console.** The docs describe a per-billing-cycle
    maximum that blocks requests once reached, and auto-recharge that tops up from a saved
    card. Without a cap, a publish loop is an open invoice.
  - **The docs do not say how a URL is detected**, so assume any post carrying one is billed
    at $0.200 rather than hoping a shortener or a trailing link is treated differently.

  `developer.x.com/en/products/x-api` returned HTTP 402 and could not be read, so whether any
  fixed tier still exists for existing customers is unconfirmed. Prices are stated as subject
  to change; the Console is the authority.
- One post per publish, never a thread: a thread would be several writes where the cap
  reserved one, and a half-sent thread when the second call fails.

## TikTok (007)

- A TikTok developer app with **Login Kit** and the **Content Posting API** product added.
- Redirect URL: `<site>/api/ops/connections/tiktok/callback`
- Env: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` — note TikTok calls it a client *key*.
- Scopes: `user.info.basic`, `video.publish`. `video.publish` is the one that posts; it
  covers photo posts as well as video.
- **Verify the domain your media is on.** TikTok downloads the video or image itself, and
  only from a domain or URL prefix verified in your app's settings. An unverified host fails
  with `url_ownership_unverified`, which the connector reports as exactly that step.
- **Until the app passes TikTok's audit, every post it makes is private.** The post is real
  and the publish succeeded; nobody but the account holder can see it. There is no way
  around this from the code, which is why it is said on the connections page before anyone
  connects.
- A post with a video URL publishes as a video. A post with only an image publishes as a
  photo post. A post with both publishes the video.
- TikTok publishes **asynchronously**: it answers with a publish id and fetches your media
  afterwards. The connector waits a few seconds to see the post go live and give you a link;
  if TikTok is still working, the receipt holds the publish id and no link, and the post
  appears on its own. That is recorded as published, because TikTok accepted it.
- Access tokens last about two hours and the refresh token **rotates on every use**, so the
  connector stores the new one before each publish.

## YouTube (007)

- A Google Cloud project with the **YouTube Data API v3** enabled, and an **OAuth 2.0 Web
  application** client.
- Redirect URI: `<site>/api/ops/connections/youtube/callback`
- Env: `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`
- Scopes: `youtube.upload` (publishes) and `youtube.readonly` (reads the channel name for
  the confirmation).
- **YouTube has no API for a text post.** The Data API has no community-post endpoint at
  all — `commentThreads` writes a comment and `channelBanners` uploads a banner, and neither
  is a post. So a YouTube post here is a **video upload**, and a post without a video URL is
  refused before any API call with that reason stated.
- The video URL must be public, must report a `content-length`, and must be **128 MB or
  smaller**. That cap is ours, not YouTube's: the upload streams through a serverless
  function that stops after 60 seconds, and a refusal naming the size is worth more than a
  timeout halfway through. Raising it means raising `maxDuration` on
  `app/api/ops/cron/publish-due/route.ts` first.
- The pack's YouTube title is used as the video title (YouTube allows 100 characters), the
  approved body becomes the description, and hashtags become tags.
- **Quota: per *project*, not per user — so every workspace shares one daily budget.** With
  one customer that is invisible; with fifty it is the binding constraint on the product, and
  it is the number to check before promising scheduled video to anyone.
- **The size of that budget is genuinely unsettled, so read it from the Cloud Console rather
  than from here.** The long-standing documented figure is 10,000 units a day with
  `videos.insert` costing 1,600, which is **about 6 uploads a day**. Several 2026 write-ups say
  uploads moved into a separate bucket of **100 calls a day**. Both numbers are in circulation
  and this file previously asserted the second as fact. Google's quota page for the project is
  the only authority. A quota refusal is reported as a project quota rather than as a rejected
  video.
- Until the OAuth consent screen is **verified**, only the test users listed on the app can
  connect. Google's access token lasts an hour, so the connector always asks for offline
  access and forces the consent screen, which is what guarantees a refresh token.
- **Until the API project passes YouTube's compliance audit, every upload is forced to
  private.** This is a second, separate gate from OAuth verification, and it applies to API
  projects created after 28 July 2020 — which is all of them now. The connector asks for
  `public`; an unaudited project gets private anyway, and **YouTube does not tell you**: the
  upload returns 200 with a real video id and a working watch URL that only the channel owner
  can open. TikTok has the same rule and at least names it in an error code; YouTube's is
  silent, which makes it read as a bug in this product. The audit is requested through the
  YouTube API Services quota-extension / compliance form, takes weeks, and can be refused.
- The video's privacy is `public` and its category is *People & Blogs*. Nothing in a growth
  pack describes a category, so that is a stated default rather than a guess dressed up as
  data. `selfDeclaredMadeForKids` is deliberately not set: it is a legal declaration about
  the audience that belongs to you, so YouTube applies the channel's own setting.

---

## When a publish fails

Every connector maps its failures onto one taxonomy
(`lib/connectors/errors.ts`), and the job's error says which:

| Kind | Means | What to do |
|---|---|---|
| `token_revoked` | the platform rejected the credential | reconnect the account; the row is marked expired automatically |
| `rate_limited` | nothing was posted | wait; retry is safe |
| `rejected` | the platform refused this content or request | read the message — over-length, missing image, wrong tier |
| `outcome_unknown` | the request may have landed | **check the account before retrying** |
| `unavailable` | the platform failed before accepting | retry |
| `misconfigured` | our side: a missing key or version | fix the env var, redeploy |

`outcome_unknown` is the one that matters: it exists so that a lost connection never turns
into a duplicate public post.
