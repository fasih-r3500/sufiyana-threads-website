<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes: APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Preview before live

`main` is the live branch. Every push to `main` deploys the live shop at
https://sufiyanathreads.com through the Vercel project `sufiyana-threads-website`
in team `sufiyana` (linked to `fasih-r3500/sufiyana-threads-website`).

Each pull request gets its own Vercel preview deployment and preview URL. That
preview is where a change is checked before it goes live. There is no fixed
shared staging link: the `staging` branch and its staging link are retired and
are not part of the flow.

## Flow

1. Branch from `main` and make the change.
2. Push the change branch and open a pull request into `main`. Wait for the pull
   request's Vercel preview deployment to reach READY, then check the change at
   its preview URL on phone and desktop. The preview response carries
   `x-robots-tag: noindex`.
3. Only after the preview check passes, show the merge card for `main`. One merge
   of the pull request into `main` deploys it live.

Do not merge to `main` or push directly to `main` before the preview check; every
website change is checked on its pull request's preview link before it goes live.
Do not push to or reset the `staging` branch.

## What a preview can and cannot do

Preview deployments only read from the live shop: its catalog, its reviews and the
photos, hero words and slide order staff published on the Site images page. A
preview can therefore show other photos and words than the files on its branch.
The cart and checkout store client is disabled when `VERCEL_ENV` is `preview`
(`lib/checkout/store-client.js`), so a preview never creates a live cart, customer
or order. Previews are for checking website changes (layout, copy, collections,
product pages and other storefront code) before they go live.

Previews refuse cart writes: pressing Add to bag on a preview shows a connection
error and creates no cart. To prove an add to the bag, run the storefront locally
against a disposable store (a separate Medusa backend and database). Testing cart
or checkout needs separate infrastructure and is paid, so ask the captain on a
card before creating or connecting one. Never point preview deployments at the
live Medusa store in a way that can write, and never change production environment
variables, the live domains or their DNS records.

Vercel environment changes apply to new deployments only, so push a new commit to
the pull request branch after changing Preview settings.

## Environment and cost

`MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY` and `NEXT_PUBLIC_WHATSAPP_NUMBER`
target both Production and Preview; preview deployments read the live catalog,
reviews and site images through read-only requests. Production values and the live
domains are not part of preview work. Preview has `NEXT_PUBLIC_SITE_URL` set in
Vercel for canonical links, robots and the sitemap; check it is not the retired
staging link.

Pull request preview deployments cost nothing extra on the current Vercel Hobby
plan: they are included and share the team's existing Hobby build and bandwidth
allowances. Preview URLs use the Vercel `vercel.app` domain, so no custom domain
or DNS record is involved.
