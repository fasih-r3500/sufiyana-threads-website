<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes: APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Staging before live

`main` is the live branch. Every push to `main` deploys the live shop at
https://sufiyanathreads.com through the Vercel project `sufiyana-threads-website`
in team `sufiyana` (linked to `fasih-r3500/sufiyana-threads-website`).

A push to the `staging` branch deploys a Vercel Preview to the fixed staging link:

https://sufiyana-threads-website-git-staging-sufiyana.vercel.app/

The link is Vercel's branch alias for `staging`, so it always serves the latest
`staging` deployment. It uses the Vercel `vercel.app` domain, so no custom domain
or DNS record is involved. Each pull request also gets its own preview URL; use
the `staging` link as the stable staging URL.

## Flow

1. Branch from `main` and make the change.
2. Put the change on `staging`: open a pull request into `staging` and merge it, or
   merge the change branch into `staging` locally and push.
3. Wait for the Vercel deployment for `staging` to reach READY, then check the
   change at the staging link. The preview response carries `x-robots-tag: noindex`.
4. Only after the staging check passes, merge the change into `main` through a pull
   request to deploy it live.
5. After promoting, move `staging` back to `main` so the next change starts from
   live: `git fetch origin && git push --force-with-lease origin origin/main:staging`.

Do not merge to `main` or push directly to `main` before the staging check; that
deploys live without staging. Every website change goes through `staging` before
live.

## What staging can and cannot do

Preview deployments, including the `staging` branch, read the live catalog and
reviews only. The cart and checkout store client is disabled when `VERCEL_ENV` is
`preview` (`lib/checkout/store-client.js`), so staging never creates a live cart,
customer or order. Staging is for checking website changes (layout, copy,
collections, product pages and other storefront code) before they go live.

Testing cart or checkout behavior on staging needs a separate Medusa backend and
database. That is separate infrastructure and paid, so ask the captain on a card
before creating or connecting one. Never point preview deployments at the live
Medusa store in a way that can write, and never change production environment
variables, the live domains or their DNS records for staging.

Vercel environment changes apply to new deployments only, so push a new commit to
`staging` after changing Preview settings.

## Environment and cost

Preview has `NEXT_PUBLIC_SITE_URL` set to the staging link so canonical links,
robots and the sitemap stay on staging. `MEDUSA_BACKEND_URL`,
`MEDUSA_PUBLISHABLE_KEY` and `NEXT_PUBLIC_WHATSAPP_NUMBER` target both Production
and Preview; staging reads the live catalog through the existing read-only store
client. Production values and the live domains are not part of staging work.

Staging costs nothing extra on the current Vercel Hobby plan: branch preview
deployments and the branch alias are included, and they share the team's existing
Hobby build and bandwidth allowances. A custom subdomain such as
`staging.sufiyanathreads.com` would also be free on Vercel, but it needs a DNS
record, which staging setup deliberately avoids.
