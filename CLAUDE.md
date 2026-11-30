# CLAUDE.md — piyushverma.dev

> **Status:** direction approved by the owner (2026-11-19). **Phase 1 in progress.**
> This file is the source of truth. If a task conflicts with it, stop and ask. When a decision changes, update this file in the same change.

---

## 1. Context

- **Owner:** Piyush Verma, Product Engineer (UI/UX + frontend + systems thinking).
- **Audience:** startup founders and hiring managers (space-tech, AI, climate-tech, product startups) and freelance clients.
- **Job of the site:** within ~10 seconds a visitor understands what Piyush builds and that he takes work end to end. Then they open a case study. Then they get in touch.
- **Hero line:** "From problem, to production." Engineering-heavy, design-literate, project-centered.
- **Inspiration:** dark, minimal designer-portfolio template (big two-tone tagline, quiet interactive background, "Selected work" rows with Read more). Differences: engineering-first case studies, a particle field instead of the fish, a simple Contact section instead of "letters".
- **Non-goals (v1):** CMS, auth, light theme, i18n, 3D/WebGL, comments, newsletter, contact form.
- **Privacy:** **never show location** anywhere on the site, in metadata or in JSON-LD. It lives in the resume only.

## 2. Decisions log (resolved)

| # | Decision |
| --- | --- |
| D1 | **Static export** (`output: "export"`) on Cloudflare Pages. A Pages Function is added only if the analytics choice (D12) needs a first-party beacon. |
| D2 | **No contact form.** Contact = email (copy button) + calendar link. |
| D3 | Cursor: **gentle attraction from the outer radius + soft repulsion core** (orbit-like halo). |
| D4 | Mobile: **reduced "lite" version** (fewer particles, cheaper connections), not just a static image. Reduced-motion users get a static frame. See section 6. |
| D5 | Nav: **Work, About, Contact, Blogs, Resume**. |
| D6 | Home shows a **Development / Design toggle**. Development: 4 projects. Design: 3 projects. **DRAKON is first in both** (two separate case studies: engineering, and design with full Figma work + the existing UX case study). |
| D7 | Stay on **Next.js 16**. |
| D8 | `NODE_ENV` is **not** set on the owner's system. It is injected into Desktop Commander processes only (see section 3). |
| D9 | The old React + Vite portfolio stays live on `piyushverma.dev` until the new site is finished, then it is replaced (cutover plan in section 8). |
| D10 | No location on the site. |
| D11 | "Work with me" copy is placeholder written by Claude; the owner rewrites it later. All site copy lives in `src/content/site.ts` so it is one file to edit. |
| D12 | **Open:** analytics for case-study opens and email copies (section 7). |
| D14 | **Cluster hues: removed (owner request, 2026-11-27).** Supersedes the 2026-11-24 per-click colour rule. A click's structure keeps the field's own grey/cyan; it reads as *charged* through brightness only: lighter cyan edges at several times an ambient link's opacity, brighter and larger nodes (better-connected nodes run brighter), a pulse that runs out from the centre, and small beads travelling along the edges. Still no glow, no rainbow, no gradients. |
| D15 | **Click structures removed (owner request, 2026-11-29).** Supersedes the per-click generated structures (dendrite, spiral, phyllotaxis, Lissajous, Delaunay, Penrose), the click ripple and the attractive impulse; they were not looking good and the ripple pushed outer particles away. A click now gathers nearby particles into **one connected cluster built by physics and a computed graph, not a drawn shape**, linked to the surrounding web, lit by energy that **travels in from the outside**, and **released back to every particle** (see Hero §3). Stays inside D14: brightness and size only, no hue, no glow, no gradients. |
| D13 | The site only goes live when complete, so placeholder copy and the empty Blogs nav link are intentional until then (nothing is hidden or hardened for launch yet). |

## 3. Stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16.4.6 App Router, React 19.3, TypeScript strict, static export |
| Styling | Tailwind CSS v4 (CSS-first `@theme`), `@tailwindcss/typography` for MDX prose |
| UI motion | `motion` (`LazyMotion` + `m.*`) — used from Phase 2 |
| Hero field | Custom **Canvas 2D** engine + `simplex-noise`. No WebGL / tsparticles (overkill for ~250 particles, and the click behaviour is bespoke) |
| Case studies | `@next/mdx` + `remark-gfm`, `rehype-slug`, `rehype-pretty-code` + `shiki` (build-time highlighting) |
| Helpers | `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `zod` (reserved) |
| Tooling | ESLint (next), Prettier + tailwind plugin |

`next.config.ts`: `output: "export"`, `images.unoptimized: true` (no optimizer on a static export — pre-optimise images), MDX plugins passed as strings (Turbopack), `cacheComponents` / `partialPrefetching` off. Static export means no `headers()` / `redirects()` in Next config: use `public/_headers` and `public/_redirects` for Cloudflare.

### Environment gotchas (Windows)
- Desktop Commander injects `NODE_ENV=production` into its processes, so npm **skips devDependencies** there. In Desktop Commander always run `npm install --include=dev` or set `$env:NODE_ENV="development"` first. Normal terminals are unaffected.
- Node is v20.18.0; some deps want >=20.19 (EBADENGINE warnings). Upgrade to Node 22 LTS. Set `NODE_VERSION=22` in Cloudflare Pages build settings.
- If Turbopack throws odd "Cannot find module" errors after installs, delete `.next` and rebuild.
- `AGENTS.md` is auto-generated by Next (boilerplate). Owner decides whether to keep or gitignore it.
- `npm audit`: 2 moderate issues via `@tailwindcss/typography` → `postcss-selector-parser` (build-time only; the suggested fix is a downgrade). Ignore for now.

## 4. Information architecture

```
/                 Home: Hero (+ field) → Selected work (toggle) → Contact + Work with me
/work/[slug]      Case study (MDX), 7 pages
/about            Short story, skills, what I'm open to (Phase 4)
/blogs            Writing index (Phase 4; empty state + noindex until the first post)
/resume.pdf       Static PDF in /public (owner supplies the file)
```
- **Nav (left → right):** `Piyush Verma · Product Engineer` | `Work · About · Contact · Blogs · Resume`. Work and Contact are home-page anchors (`/#work`, `/#contact`). Resume opens the PDF in a new tab. Mobile: menu button.
- **Hero:** two-tone H1, one-sentence intro, CTAs "View work" and "Copy email". Field sits behind/right, text left.
- **Selected work:** section label + hairline + minimal **segmented toggle on the right** (Development | Design). Both lists are in the HTML (inactive one `hidden`), so nothing is lost for crawlers or no-JS. ARIA tabs pattern with arrow-key support. Rows: monogram icon, title, period chip, one-line outcome, "Read case study →", cover.
- **Contact:** heading, short line, **Copy email** + **Book a call** (calendar link), GitHub / LinkedIn / Resume links, and a **Work with me** list (4 engagement types).
- **Case-study template (all 7 projects, same headings):** The problem · My role · The approach · The implementation · The result · Architecture · Decisions · Trade-offs. Preceded by title, one-line outcome, meta bar (role, timeframe, stack, links). `drakon-design` additionally embeds the Figma work and the migrated UX case study.
- **Project registry:** `src/content/projects.ts`, order = display order. Entries with `draft: true` are `noindex` and excluded from the sitemap until the case study is written.

## 5. Design system

**Principles:** quiet, typographic, content over chrome, projects first. Dark only.

**Tokens** (`globals.css` `@theme`):
```
--color-bg          #08090B     --color-surface     #0E1013
--color-line        rgb(255 255 255 / .08)
--color-fg          #EDEEF0     (≈ 17:1 on bg)
--color-fg-muted    #8A8F98     (≈ 6:1 on bg, ≈ 5.9:1 on surface)
--color-fg-subtle   #5B6068     (≈ 3.1:1 — DECORATIVE ONLY, never meaningful text)
--color-accent      #62B7C8     (muted cyan, ≈ 8:1 on bg; links, focus ring, field highlights)
```
- **Contrast rule:** any meaningful text must reach **4.5:1** (3:1 only for WCAG large text: ≥24px, or ≥18.66px bold). `fg-subtle` is for decorative elements only (e.g. big placeholder monograms). Check any new color pair before using it.
- Particle palette (Phase 2): resting particles are tiny **grey** and **muted cyan**. A click's cluster stays in that same family and is made to look charged with lightness only (lighter cyan edges, brighter and larger nodes, comets and beads running along links; D14). No hue changes, no rainbow or colour gradients (except the hero's bottom fade mask), no glow (`shadowBlur`, `drop-shadow`, glow shadows banned).
- **Type:** Geist Sans + Geist Mono via `next/font`. Hero `clamp(2.5rem, 6.2vw, 4.75rem)`, weight 600, tracking −0.03em. Mono for chips and periods.
- **Layout:** container max 1120px, 8px grid, section spacing ~128px desktop / 96px mobile.
- **Motion:** `transform` and `opacity` only, 200–400ms, ease `cubic-bezier(.22,1,.36,1)`, reveal once; `MotionConfig reducedMotion="user"`.
- **Accessibility:** WCAG AA, visible `:focus-visible` ring (accent), skip link, landmarks, full keyboard support, canvas `aria-hidden`, nothing meaningful only in the canvas.

---

## 6. Hero particle field (centerpiece)

**Concept:** scattered information → temporary order. The loop: **01 Ambient** (scattered particles drifting independently) → **02 Cursor influence** (particles gather and circulate around the pointer) → **03 Click** (nearby particles connect into one cluster, energy flows in from the web around it and lights it up) → **04 Release** (the charge spreads back to every particle). Premium, not gimmicky. Idle is quiet. **Nothing persists.**

### Visual rules
- Dark field. Tiny particles: ~70% grey, ~30% muted cyan. Idle alpha 0.20–0.50 (`ALPHA` in config, shared by layout, poster and tests). Connection alpha `(1 − d/170)² × 0.16`, max 2 links per particle. No shadows, glow or blur.
- Mix: ~50% dots (r 1–2px), ~30% squares (3–5px, slow rotation), ~15% line ticks (6–10px), ~5% plus fragments.
- **Quiet zone:** alpha ×0.3 behind the headline, intro and CTAs. Each of the three elements carries its own `data-field-quiet` and is `w-fit`, so the zone hugs the text (a 60rem wrapper left a dead rectangle beside the headline). Particle spread is even across the whole box (best-candidate sampling in `layout.ts`, no side weighting) and the poster has no side mask; only the quiet zone itself dims; bottom edge fades out via CSS `mask-image` so the field never bleeds into "Selected work".
- Scoped to the **hero section only**. Clicks on `a, button, input, [data-no-field]` are ignored.

### Behaviour
1. **Ambient:** slow simplex flow field (4–12 px/s), per-particle depth factor 0.4–1, soft-edge wrap.
2. **Cursor halo** (`outer = 200px`, `core = 84px`): outer band = gentle magnetic **attraction**; core = soft **repulsion**, so particles settle into an orbit-like ring ~60–65px out rather than collapsing. Add a small tangential (swirl) force with a random ±1 direction per particle so particles circulate and keep **exchanging positions** (swirl 90: ≈44 px/s, one lap ≈9s, ~50% of particle pairs swap angular order every 2s). Independent noise stays on (particles never lock). Strength ramps in/out over ~500ms on pointer enter/leave. Links within the halo get a smooth brightness boost (×2 at most).
3. **Click (D15):** no ripple, no impulse, no drawn pattern, nothing is pushed. The nearest 85–100% of `clusterMax` idle particles (≤ 56 desktop, ≤ 16 lite, within 260px) become **members** (`field/cluster.ts`). Targets are an **even blue-noise disc** (best-candidate sampling, a spreading pass, denser in the middle; radius `max(√members·17.5, 0.8·capture radius)` ≤ 175px), **not the members' own directions**, so the shape never depends on how earlier clicks left the field; members are matched to slots by least total travel (Hungarian assignment) and ordered from the middle out. Each member is driven to its slot by a critically damped spring; targets are pre-relaxed to a **17px minimum gap** and the live positions are corrected pairwise every frame, so **members never overlap, at any moment of the pull**. **Links** are computed from the layout: a tree to the middle (always connected) plus nearest-neighbour mesh (≤ 78px), plus up to 14 **bridges** from the outer members to free particles just outside ("feeders"), so the cluster hangs off the surrounding web instead of floating in a gap. **The cluster is a whole disc:** its centre is kept ≥ 120px from the field edge (so it can sit slightly off a click near an edge) and its radius never reaches past the edge, instead of gathering a lopsided half; bridges never start at a particle within 90px of an edge, and a link stretched past 280px (a node that wrapped to the opposite edge) is never drawn. Free particles are **kept out of the cluster's footprint** (a gentle outward nudge, ≤ 70px/s, only at the boundary), the cursor halo's pull fades out inside it, and ambient links never run behind it, so nothing floats under the cluster; particles outside are never shoved.
   **Energy (no hue, D14):** links exist from the click at a faint opacity and draw on from the middle outwards. Free particles in a 170px ring around the cluster flash from the outside in (~0.5s), the feeders hand the energy to the bridges, and it runs along every link as a **comet** (bright head, three-step fading tail, 2px) at 560px/s: arrival time at each node is the shortest path from the feeders, so the cluster lights from the rim inwards and each link stays lit behind its comet. A node is lit (brighter, ~+35–70% larger, overlay held) the moment the energy reaches it; the middle runs brighter than the rim. When the last node is lit the **whole cluster ignites** (every member pulses at once, ≈1s after the click). While the press is held, small beads keep streaming inwards along the links and the nodes re-pulse every 0.9s, rim first. Links near the headline/CTAs are dimmed by the same quiet-zone factor as particles (three tiers).
4. **Release:** the cluster lets go when the pointer comes up (`pointerup` / cancel / window blur anywhere), but not before it has ignited plus a 0.5s settle, so even a quick click plays the whole sequence; a press never let go releases by itself 4.5s after ignition. On release every member pulses fully and gets a small outward kick (faded out towards a field edge, so no member is thrown across it), and a **surge** runs out from the click at 950px/s: every particle it passes pulses (1.0 near the cluster, falling to 0.28 far away; it only lights, it never pushes), so the charge spreads back to **all** particles; links go out from the middle, flaring as the surge passes. Independent motion ramps back over ~1s and node brightness decays (0.12s in, ~0.32s out). **Resting state ≤ 3.5s after a quick click.** Dev-only assertion: 4.2s after the last event (click or release) no particle is in a non-idle state.
5. **Charge pulses (ambient):** every particle pulses at random, once every 5–20s (first pulse spread over the first 20s so nothing starts in sync). A pulse jumps to full intensity and decays over ~0.5s: the particle gets brighter, ~1.8× larger and a brighter cyan overlay, and its links brighten. 35% of pulses hop to a linked neighbour ~0.16s later, so a signal sometimes travels along a link. Brightness and size only, no glow. Pulses use their own RNG stream, are not "activity" (they never block the rest state); cluster members stay out of ambient pulses until the energy has been through.
6. Max 2 concurrent clusters; a new click releases the oldest. Members ignore the cursor halo while held.

### Modes
| Mode | When | Behaviour |
| --- | --- | --- |
| **full** | fine pointer, width ≥ 768px | N = `clamp(area / 2000, 140, 560)` (≈560 at 1920×700; ≈441 at 1520×580; the hero is capped at 580px tall. A previous max of 280 silently overrode the density setting), cursor halo, click cluster, 30fps idle / 60fps interacting |
| **lite** | coarse pointer or width < 768px | N ≈ 60–80, no hover halo, **tap** = small cluster (≤ 16 members), same sequence, links recomputed every 3rd frame, 30fps cap, DPR cap 1.5 |
| **static** | `prefers-reduced-motion: reduce` (any device) | the server-rendered poster only. **The engine is never downloaded**, no RAF, no interaction |

The **poster** (`field-poster.tsx`, server component, 72 shapes + a few faint links) is rendered in the same box as the canvas: it is the whole experience with no JS or reduced motion, and the first frame for everyone else. It uses the same seeded layout as the engine (`layout.ts` is prefix-stable), so the canvas cross-fades in over identical positions. Rotation is dropped in the poster to keep the HTML small. Keep the home HTML under ~14 KB gzipped (first network round trip); measured 11.7 KB.

### Performance rules
- Struct-of-arrays in `Float32Array`; **zero per-frame allocation**.
- **Spatial hash grid** (cell = link distance) for neighbour queries: O(n), never O(n²).
- Batch draws: quantise alpha into ~6 buckets, one path per bucket. No `shadowBlur`, no filters.
- **DPR cap 2** (1.5 in lite, 1.5 above 2560px). Canvas sized to the hero only. `dt` clamped to 1/30.
- **Hidden tab:** fully pause (cancel RAF) on `visibilitychange`; resume without a time jump. Also pause when the hero is off-screen (IntersectionObserver).
- Adaptive quality: average **step + draw time** > 8ms over 60 frames (after 90 warm-up frames) → cut N by 25% and disable ambient links; max twice, never scales back up in the session. (Work time, not frame interval, so the 30fps idle cap does not trigger it.) Measured work time: ~0.2ms in lite mode.
- Load after first paint: `HeroField` (client) does a dynamic `import()` of the engine from an effect, triggered by `requestIdleCallback` (fallback `setTimeout`); the canvas cross-fades in over 500ms via a `data-live` attribute and Tailwind `group-data-[live=true]`. **LCP must be the headline text, never the canvas.** Engine ≤ 15KB gzipped incl. `simplex-noise`.
- Debug: `?debug=field` draws an overlay (mode, N, fps, clusters, DPR, work time) and exposes `window.__field` (the simulation) for inspection. Not linked anywhere.

### Engine layout
`src/components/hero/`: `hero-backdrop.tsx` (server: wrapper, masks, poster + canvas) · `field-poster.tsx` (server) · `hero-field.tsx` (client: mode, idle-load, owns the canvas).
`src/components/hero/field/`: `config.ts` (all tunables) · `rng.ts` · `layout.ts` (seeded, evenly spread, shared by poster and engine) · `particles.ts` (SoA store) · `grid.ts` (spatial hash + nearest neighbours) · `cluster.ts` (capture, radial pull, no-overlap correction, link graph, arrival times, release) · **`simulation.ts` (pure, no DOM: all behaviour)** · `render.ts` (batched canvas drawing) · `engine.ts` (DOM glue: sizing, DPR cap, pointer events, rAF loop, pause/resume, adaptive quality) · `use-field-mode.ts`.
Tests (`npm test`, Vitest): layout determinism, prefix stability and even spread, grid vs brute force, and the simulation (halo gathers particles with a soft core; a click builds one connected cluster with bridges to the web around it; members never overlap during the pull; nothing floats under the cluster and particles outside are not displaced; energy reaches feeders before the rim before the middle, then ignites every member; a held press stays charged and releases after it ends or after the max hold; on release every particle receives the charge and the field is at rest within 3.5s; cluster cap; lite limits).

---

## 7. SEO and analytics

**SEO**
- All pages statically generated; every word of content is in server HTML.
- `metadataBase = https://piyushverma.dev`, title template `%s — Piyush Verma`, unique title/description and **per-page canonical** (never set a canonical in the root layout), Open Graph. Twitter large-image card and per-case-study OG images (`next/og`) arrive with Phase 5.
- One `<h1>` per page. Home H1 = tagline; the intro line carries role and keywords.
- JSON-LD: `Person` + `WebSite` (site-wide), `TechArticle` + `BreadcrumbList` (case studies, once published). **No address/location fields.**
- `sitemap.ts` lists only non-draft pages; `robots.ts` allows all and points to the sitemap. Draft case studies, `/about` and `/blogs` stubs are `noindex` until real content exists.
- Content strategy: concrete technical language (stack, constraints, numbers), not keyword stuffing. Themes: product engineer portfolio, freelance Next.js/React/TypeScript developer, plus project-specific terms.
- Images: descriptive `alt`, explicit dimensions, AVIF/WebP pre-optimised.
- Internal links: home → case studies; each case study → next/prev + contact.

**Measurement (be precise about what measures what)**
- **Search Console / Bing Webmaster** = search performance only (impressions, clicks, queries, indexing). It cannot see case-study opens or email copies.
- **Cloudflare Web Analytics** = cookieless page views, referrers, Core Web Vitals. No custom events.
- **Case-study opens and email copies need event analytics, which is a separate implementation (D12).** Options: (a) Umami or Plausible (ready-made dashboard, tiny async script, custom events); (b) first-party beacon → Cloudflare Pages Function → Workers Analytics Engine (no third party, but you build the reporting). Recommendation: (a) for v1. Events to define: `case_study_open{slug,discipline}`, `email_copy`, `calendar_click`, `resume_open`, `work_toggle{view}`. Decide before Phase 5; the code calls a single `track()` wrapper so the vendor can change.

## 8. Deployment and cutover

- Cloudflare Pages, build command `npm run build`, output directory `out`, `NODE_VERSION=22`.
- **Build the new site in a separate Pages project** (`*.pages.dev`) so the old portfolio keeps serving `piyushverma.dev`. Add `X-Robots-Tag: noindex` for `*.pages.dev` in `public/_headers` so the preview is never indexed.
- `public/_headers`: security headers, `Cache-Control: public, max-age=31536000, immutable` for `/_next/static/*`. `public/_redirects`: www → apex, old paths → new (the old Vite site is likely a SPA with few routes; list any real URLs first).
- **Cutover (Phase 5):** verify preview (Lighthouse, a11y, links, sitemap) → note old project's custom-domain settings → move `piyushverma.dev` + `www` to the new project → confirm HTTPS, redirects, sitemap, Search Console → keep the old project (not deleted) for a few weeks as rollback.

## 9. Performance

- **Budgets** (mobile, throttled 4G, 4× CPU): LCP ≤ 1.5s · CLS ≤ 0.02 · INP ≤ 150ms · Lighthouse Performance ≥ 95; Accessibility / SEO / Best Practices 100.
- First-load JS (modern browsers, excluding the `noModule` polyfill chunk): the React 19 + Next 16 floor is ~115 KB gz (react-dom ≈70, Next client ≈45), so the 90 KB budget I first wrote was unrealistic. **Measured after Phase 1: ≈148 KB gz** (app code ≈33). **After Phase 2: still ≈148 KB** (the field adds a separate lazy engine chunk of **6.8 KB gz**, loaded after idle; CSS 6.9 KB). **Budget: ≤ 160 KB gz, ratchet only, never regress.** The async field chunk adds ≤ 15 KB. CSS ≤ 15 KB gz (now 7.8). Total page weight ≤ 500 KB with images. Re-measure after every phase (script: gzip each `<script src>` in `out/index.html`).
- Server Components first; client components only where needed (`Header`, `WorkSwitcher`, `CopyEmailButton`, hero field). `LazyMotion` + `domAnimation`; no layout animations; `content-visibility: auto` below the fold; no third-party scripts except analytics (loaded after interaction/idle). Fonts: Geist, latin subset, `display: swap`, two families max.
- Verify with `@next/bundle-analyzer` on demand and a throttled Chrome Performance run of the field.

---

## 10. File and folder architecture

```
src/
  app/
    layout.tsx  globals.css  page.tsx  not-found.tsx  sitemap.ts  robots.ts
    about/page.tsx  blogs/page.tsx
    work/[slug]/page.tsx        generateStaticParams, generateMetadata, dynamic MDX import
  components/
    layout/   Header (client), Footer, Container, SkipLink
    home/     Hero, SelectedWork, WorkSwitcher (client), ProjectRow, Contact, CopyEmailButton (client)
    hero/     HeroField (client wrapper) + field/ engine (Phase 2)
    ui/       buttonVariants, Chip, SectionLabel
    seo/      JsonLd
  content/
    site.ts                 name, role, URLs, nav, hero + contact + work-with-me copy (single place to edit)
    projects.ts             typed registry (order = display order, `draft` flag)
    case-studies/<slug>.mdx 8 template headings each
  lib/  cn.ts  seo.ts
  mdx-components.tsx
public/  resume.pdf (owner supplies), project covers, _headers, _redirects (Phase 5)
```
Rules: Server Components by default; no barrel files; `@/` alias; case-study MDX loaded with ``await import(`@/content/case-studies/${slug}.mdx`)`` + `generateStaticParams` + `dynamicParams = false` (no runtime filesystem access).

## 11. Conventions

- TypeScript strict, no `any`. Tailwind with tokens only (no arbitrary hex). `cn()` for class merging.
- Files ≤ ~250 lines; comments explain *why*. Placeholder content is marked `TODO(owner)`.
- No `setInterval` animation, no `shadowBlur`; always clean up listeners and observers.
- No new dependency without asking.
- Done = `npm run lint`, `npm test` and `npm run build` pass.
- Test reduced-motion, lite mode and keyboard access for anything interactive.

## 12. Roadmap (stop for owner review after each phase)

- **P0 Scaffold** ✅
- **P1 Foundations** ✅ done, awaiting owner review: tokens, header/footer, home (hero, Development/Design toggle with 4 + 3 rows, contact + work with me), `/work/[slug]` with 8-heading stubs for all 7 projects, `/about` and `/blogs` stubs, SEO baseline (metadata, per-page canonical, noindex on drafts, sitemap, robots, Person/WebSite JSON-LD). Lint + build pass; verified in the exported HTML. Not yet reviewed in a browser by Claude (no screenshot tool): owner reviews visually with `npm run dev`.
- **P2 Particle field** ✅ done, awaiting owner review: server poster, pure simulation + tests, renderer, engine, full / lite / static modes, quiet zone, pause on hidden tab or off-screen, adaptive quality, `?debug=field`. Verified in headless Chromium (idle, hover halo, click ripple/cluster/dissolve, buttons ignored, pause/resume, reduced motion, mobile lite, no JS, 60fps, no console errors) and by reading screenshots.
  - **P2.1 (owner feedback, 2026-11-24):** denser, brighter field (the `max` clamp was hiding the density setting; resting alpha and link alpha raised), quiet zones tightened to the text, charge pulses, per-click cluster hues (D14, since removed). Checked headlessly (real simulation + renderer on a node canvas) and by unit tests; **not yet seen in a real browser.**
  - **P2.5 (owner feedback, 2026-11-29):** two glitches from real use, both fixed. (1) Vertical lines across the field while the cluster fades: released nodes crossed the field edge, wrapped to the opposite edge, and their still-fading links stretched across the whole field. (2) Clusters from clicks near an edge were lopsided (eccentricity up to 2.1, centroid up to 75px off) because the capture disc was half outside the field. Fixes above; regression tests cover edge clicks (shape, bridge placement, no stretched link live or during the fade).
  - **P2.6 (owner feedback, 2026-11-30):** only the first click made a good cluster. Members kept their own direction from the click, so after a click had bunched particles up and left holes, later clusters came out hollow, clumped or lopsided (measured on repeated clicks: hollow middle up to 83px, elongation up to 2.0, spacing unevenness up to 0.64). Targets are now an even blue-noise disc with minimum-travel assignment (above); the same measures are 25px, 1.4 and 0.3, and a regression test clicks six times in a row and checks the sixth is as round and evenly spaced as the first.
  - **P2.2 (owner feedback, 2026-11-27):** the field had about 3x the particles on the right as on the left (right-weighted layout plus a left mask on the poster); it is now evenly spread. Every click builds a different generated structure, it turns slowly, and the hue is gone in favour of a charged look (D14).
  - **P2.3 (owner feedback, 2026-11-27):** the owner kept the dendrite and the logarithmic spiral and asked for parametric / mathematical structures instead of generic layouts. Mesh, orbital, hub, lattice and constellation are gone; phyllotaxis, Lissajous, Delaunay lens and Penrose are in. A Maurer/rose kind was tried and dropped: at ~50 nodes it collapses into a five-point star or a scribble. Edges now carry a per-edge weight (backbone vs facet) and a build/dissolve stagger. Checked on a node canvas by reading frames of every kind, and by unit tests; **not yet seen in a real browser.**
  - **P2.4 (owner feedback, 2026-11-29, D15):** all click patterns, the ripple and the attractive impulse removed (`pattern.ts` and its tests deleted). The click is now one physics-built connected cluster with bridges to the surrounding web, no overlap, nothing under it, energy that travels in from the outside and ignites it, press-and-hold, and a release that spreads the charge to every particle. Checked on a node canvas by reading frames of the pull, the inbound energy, ignition, hold and release, and by unit tests; **not yet seen in a real browser.**
- **P3 Case-study system:** MDX components (Callout, Figure, Diagram, Decision, Metric), DRAKON (engineering) first, then DRAKON (design) with Figma + UX case study, then the rest.
- **P4 About, Blogs, Resume.**
- **P5 Analytics (D12), OG images, a11y audit, Lighthouse, deploy, cutover.**

## 13. Placeholders the owner must replace (all in `src/content/site.ts` unless noted)

Email address · calendar URL · GitHub URL · LinkedIn URL · `public/resume.pdf` · project copy, periods and covers (`projects.ts`) · the "Work with me" copy.
