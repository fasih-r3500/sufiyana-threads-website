---
name: next/image fill migration
description: Why images silently fail to render after converting Next.js next/image (fill mode) to plain <img> tags in a Vite migration.
---

Next.js's `<Image fill>` prop implicitly injects `position: absolute; inset: 0; width: 100%; height: 100%` via inline styles/internal CSS — the parent is expected to be `position: relative` with an explicit size, and the image itself needs no explicit box because Next.js supplies it.

**Why:** when manually converting `<Image fill className={styles.image} />` to a plain `<img className={styles.image} />` during a Next.js → Vite migration, only the *authored* CSS (usually just `object-fit`/`object-position`) carries over. The implicit absolute-fill sizing Next.js added for you does not exist in the CSS Module, so the `<img>` has no defined box in a relatively-positioned container and either collapses to 0 size or renders with wrong intrinsic dimensions — this can look like "images are broken/not showing" even though the `src` and network request are fine.

**How to apply:** whenever converting a `next/image` usage with the `fill` prop, explicitly add `position: absolute; inset: 0; width: 100%; height: 100%;` to that image's CSS class alongside the existing `object-fit`/`object-position`. Grep the codebase for CSS classes that pair `object-fit: cover|contain` with a sibling `position: relative` container — those are the ones that need this fix. Non-`fill` `next/image` usages (fixed `width`/`height` props) don't have this issue since those translate to a normal `<img width height>` with intrinsic sizing.
