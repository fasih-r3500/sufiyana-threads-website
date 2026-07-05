---
name: Next.js App Router migration
description: Why the standard frontend-copy script doesn't work for Next.js App Router imports, and what to do instead.
---

`fullstack_copy_frontend.sh` (migrate-to-multi-artifact skill) auto-detects the client dir by checking for `client/src` or `src/{components,pages,App.tsx,main.tsx}`. A Next.js App Router project (`app/` directory with `page.js`/`layout.js` files, no `src/`) matches neither pattern, so the script exits with "Could not find client directory" or copies nothing useful even with `--client-dir app` (it still expects an `app/src` subfolder).

**Why:** the script assumes the source is already Vite/CRA-shaped (already using React Router-style file layout). Next.js file-based routing (folder-per-route, `page.js`, colocated `*.module.css`) has a structurally different tree that the script's copy logic doesn't map to routes.

**How to apply:** for Next.js App Router imports, skip the copy script and convert manually: recreate each route folder as a page component under `src/pages/`, copy `*.module.css` files as-is (Vite supports CSS Modules natively, no transform needed), replace `next/image`→`<img>`, `next/link`→wouter `Link`, `next/font`/`--font-*` CSS vars → Google Fonts `<link>` tags + matching `:root` CSS var definitions, and rewrite server-side Supabase/data calls as client-side `useEffect` fetches. For a small app (~8 pages, handful of components) this is faster and more reliable than fighting the script.
