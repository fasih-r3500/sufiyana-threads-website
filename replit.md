# Sufiyana Threads

A Pakistani clothing e-commerce site — browse collections, view products, and read details, backed by live product data from Supabase.

## Run & Operate

- `pnpm --filter @workspace/sufiyana run dev` — run the storefront (managed by the `artifacts/sufiyana: web` workflow)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000, currently unused by the storefront)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- Required env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — Supabase project credentials used client-side to read the `Products` table and product images

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: Vite + React (`artifacts/sufiyana`), wouter for routing, Tailwind v4
- Data: Supabase (client-side `@supabase/supabase-js`), no backend/API routes — this app is purely frontend
- API codegen: Orval (from OpenAPI spec) — not used by this app since there are no API routes

## Where things live

- `artifacts/sufiyana/src/pages/` — route-level pages: Home, Shop, Cart, Account, Contact, CollectionDetail, ProductDetail
- `artifacts/sufiyana/src/components/` — Navbar, Footer, Home hero, Collections grid, Suits (product grid), Card
- `artifacts/sufiyana/src/lib/supabase/` — Supabase client + image URL helper
- `artifacts/sufiyana/src/App.tsx` — wouter route definitions

## Architecture decisions

- Migrated from a Next.js App Router import to Vite + React per the pnpm_workspace `react-vite` artifact convention (Next.js is not a supported artifact type here).
- No `api-server` usage — the original app fetched Supabase directly from the client with no custom API routes, so that pattern was preserved as-is (client-side Supabase queries in `useEffect`).
- CSS Modules were copied over largely unchanged (Vite supports `.module.css` natively) to minimize visual regression risk.
- Shop, Cart, Account, and Contact pages are intentionally stub placeholders — this was the pre-existing behavior before migration, not a migration gap.

## Product

- Home page with hero banner, a Collections showcase, and a filterable/paginated product grid ("Our Products").
- Collection detail pages (`/:collection_id`) list products in that collection with category filters and sorting.
- Product detail pages (`/:collection_id/:id`) show images, price, rating, size/quantity selectors, description (Markdown), and reviews.
- Cart, Account, Contact, Shop are placeholder pages pending future build-out.

## User preferences

_None recorded yet._

## Gotchas

- Two collections referenced on the homepage (`AT`, `JN`) currently have zero products in the Supabase `Products` table and will show "Collection not found" — this is a pre-existing data gap, not a bug.
- Product `images` can be `null` in the DB; the UI falls back gracefully but the image will appear broken until images are populated.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
