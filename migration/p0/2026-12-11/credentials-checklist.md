# Credentials checklist — one message, one line each

Paste the values in one message and P0 can start. Every line says where it is created,
the minimum scope, and what it unlocks. Anything not on this list is not needed.

## Must have to boot

| # | Credential | Created at | Minimum scope | Unlocks |
|---|---|---|---|---|
| 1 | `DATABASE_URL` | Neon console → project → *Connect* → "Connection string" (pooled) | Role with full rights on that one database only; not an org-wide key | Postgres for Medusa (orders, products, inventory) |
| 2 | `REDIS_URL` | Upstash console (or Fly `fly redis create` in `lhr`) → *Details* → "Connect" | `rediss://` URL, one database, no admin | Workflow engine, cache, event bus |
| 3 | Fly token: `FLY_API_TOKEN` | `fly tokens create org <org-slug>` (or dashboard → *Tokens*) | **Deploy** token scoped to the app, not an org-admin token | `fly deploy`, `fly secrets set`, logs |
| 4 | `JWT_SECRET` | Generated, not downloaded — `openssl rand -hex 32` | Random 32-byte hex; never reuse across apps | Admin/store user sessions |
| 5 | `COOKIE_SECRET` | Same: `openssl rand -hex 32` (a *different* value) | Random 32-byte hex | Signed cookies |

## Must have before the first real order

| # | Credential | Created at | Minimum scope | Unlocks |
|---|---|---|---|---|
| 6 | `STRIPE_SECRET_KEY` | Stripe dashboard → *Developers* → *API keys* → secret key | **Test mode (`sk_test_…`) first**, restricted key with write access to PaymentIntents/Checkout only is enough | Card payments |
| 7 | `STRIPE_WEBHOOK_SECRET` | Stripe → *Developers* → *Webhooks* → add endpoint → *Signing secret* | One endpoint (`/hooks/payment/stripe_stripe`); copied after deploy | Order state moving to `captured` |
| 8 | `STRIPE_PUBLISHABLE_KEY` | Same page as #6, publishable key | Public by design — still keep per-environment | Storefront Payment Element |

## Must have to show product photos

| # | Credential | Created at | Minimum scope | Unlocks |
|---|---|---|---|---|
| 9 | `R2_ACCOUNT_ID` | Cloudflare dashboard → *R2*; account ID is in the URL / *R2 → Overview* | Read-only value, no scope | Building the S3 endpoint URL |
| 10 | `R2_ACCESS_KEY_ID` + `R2_SECRET_ACCESS_KEY` | Cloudflare → *R2* → *Manage R2 API Tokens* → *Create API token* → **Object Read & Write** | Scoped to **one bucket** only, no account-wide admin | Uploading/serving product media from R2 |
| 11 | `R2_BUCKET` name | Same page — bucket you created | — | Where media goes |
| 12 | `R2_PUBLIC_URL` | R2 bucket → *Settings* → *Public access* (custom domain or `r2.dev` URL) | — | Public image URLs in Medusa |

## Must have for email receipts

| # | Credential | Created at | Minimum scope | Unlocks |
|---|---|---|---|---|
| 13 | `BREVO_API_KEY` | Brevo → *SMTP & API* → *API keys* → *Generate a new API key* | **Transactional/API key only** (v3 API), no marketing or account-admin key; sender domain verified under *Senders & IPs* | Order confirmations, password resets |

## Needed for the real catalogue (not to boot)

| # | Credential | Created at | Minimum scope | Unlocks |
|---|---|---|---|---|
| 14 | Supabase: project URL + **service_role** key | Supabase dashboard → *Project settings* → *API* | Service role on this project only; used once for a read-only export | Authenticated export of the ~47 hidden SC26 rows and the 69 visible ones |
| 15 | Supabase **read-only SQL** alternative | Supabase → *SQL editor* (or a `read_only` role you create) | `SELECT` on `products` only | Same export with less blast radius — preferred if you want to run it yourself |
| 16 | Replit app env (read-only view) | Replit → the sufiyana app → *Secrets* pane, screenshot or share | Read-only; needed only if #14/#15 cannot be exported | Confirming which Supabase project the live API actually reads |

## Notes

- #14/#15/#16 are the only ones P0 needs *from the old stack*. Everything else is new.
- If you would rather not hand over #3, deploy from your own machine with `fly auth login`
  and the rest still works.
- Never paste these into the repo, an issue, or a PR: the deploy README shows how they are
  set as encrypted secrets instead. `.env.example` in the same directory lists the *names*
  only.
- Two values are not credentials and P0 will invent them if you skip them: `JWT_SECRET`
  and `COOKIE_SECRET` (#4, #5) — `openssl rand -hex 32` twice.
