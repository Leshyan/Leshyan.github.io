# Nebula Blog

A spatial, persistent 3D blog built with Astro, TypeScript and direct Three.js.

The home page begins as a circular off-screen star reservoir viewed through the rectangular browser viewport. Stars respond to the pointer with a softened inverse-square attraction. Clicking collapses the field into the selected point and triggers a Big Bang that forms the topic galaxies. Once the universe settles, the article index appears as a Swiss editorial composition: one twelve-column system with intentional empty cells, cross-column image modules, and orientation-aware media. Every entry has equal status, while portrait, landscape, and square images create different rhythms inside the same alignment framework. Opening an article uses a direct document transition into the sacred-white reading surface. Returning fades the reading typography back into the index.

## Interaction

- Cover: move the pointer to attract the star field; click to collapse and trigger the Big Bang. On touch devices, tapping the field does the same.
- Index: after the Big Bang, the editorial grid is directly readable and every entry is a real link — no flight controls, no pointer lock, identical behavior on desktop and mobile.
- Hover/focus a log entry and its article star ignites in the galaxy behind the index.
- Article entry: click a card to open the sacred-white reading surface through a direct document transition.
- Return / browser Back: keep the sacred field in place while the article typography fades back into the index.

## Run

Requirements: Node.js 22.12+.

```bash
npm install
npm run dev
```

Production verification:

```bash
npm run verify
```

`verify` runs the dependency-free audit and behavior tests, then `astro check` and a production `astro build`.

When package installation is unavailable, the offline portion is still repeatable:

```bash
npm run verify:offline
```

## Content workflow

Article metadata has one source of truth: the Markdown file itself. Post files are intentionally flat (`src/content/posts/*.md`) because the current route contract is a single `[slug]` segment.

```yaml
---
title: Building a Stateful Sky
description: A rendering architecture for persistent interactive worlds.
theme: engineering
published: 2026-09-08
universe:
  offset: [1.8, 0.5, -0.18]
---
```

`universe.offset` is optional: omit it and the article star is auto-placed deterministically inside its galaxy (slug-hashed, collision-aware). When written explicitly, X/Y live in the galaxy disk and Z is its thickness. `media` is also optional. When present, it supplies a local image path, alt text, and one of three orientation modules: `portrait`, `landscape`, or `square`.

Topics are capped at `MAX_THEMES = 9` (one theme = one galaxy; readers track roughly 7±2). The offline audit and core tests reject a tenth theme — use tags for finer classification instead. Galaxy `position` is likewise optional: themes without one are auto-placed on deterministic layout rings with enforced separation.

`UniverseShell.astro` derives runtime article-star definitions from the Astro content collection. Topic IDs come from `src/data/themes.ts`; topic spatial definitions come from `src/data/universe.ts`.

## Structure

```text
src/
├─ components/UniverseShell.astro      persistent canvas, article index markup, WebGL fallback
├─ content/posts/*.md                  article source of truth
├─ data/
│  ├─ themes.ts                        single source for topic IDs and accent colors
│  └─ universe.ts                      topic-galaxy spatial configuration
├─ layouts/BaseLayout.astro            document shell + Astro ClientRouter
├─ lib/universe/
│  ├─ UniverseEngine.ts                high-level orchestration only
│  ├─ core/                            state, config, math, sampling, movement basis
│  ├─ generation/GalaxyDistribution.ts deterministic galaxy geometry model
│  ├─ render/                          shaders and material factories
│  ├─ systems/                         independent simulation/render systems
│  └─ ui/                              DOM adapters, route modules, layout planner and runtime audit
├─ styles/                             shared tokens, cover, index and article surfaces
└─ pages/                              home + flat article routes
```

## Current visual model

- **Cover field:** deterministic circular disk larger than the viewport, so off-screen stars participate in attraction and collapse. Resize uses one uniform scale to preserve the circle.
- **Galaxies:** local X/Y spiral disks with Z thickness, central bulge, sparse stellar halo and a separate diffuse cloud layer. Each topic receives an explicit 3D orientation; the disk is not accidentally viewed edge-on because of an X/Z construction plane.
- **Formation:** both galaxy layers start at the actual clicked Big Bang world point. Each Points object converts that world origin through its own inverse transform before the shader migrates particles toward final local coordinates.
- **Article transition:** the article page owns its opaque sacred-white surface. Only the reading typography animates during entry and return, while the persistent universe remains hidden on article routes.
- **Article index:** the cosmos state is a server-rendered chronological Swiss grid over the raw nebula — shared alignment anchors, intentional blank cells, cross-column media, and orientation-aware modules. Native CSS Grid/Subgrid and fluid tokens keep the system responsive, while a red gutter marker and repeated article number make each image-copy pair legible. The camera holds a deterministic idle sway behind it.

## Robustness

- The persistent WebGL canvas is retained across Astro navigation.
- Browser Back/Forward uses the same home/post transition guard as programmatic navigation.
- Article routes keep the persistent universe hidden and hand off through a document-level white surface, preventing cover/article flashes.
- If page preparation fails, the engine restores the route that remained mounted instead of leaving a half-completed transition.
- If WebGL initialization fails, the site falls back to a static cover plus normal article links rather than a blank screen.
- WebGL context loss pauses rendering and restarts after restoration.
- Hidden particle systems are removed from draw submission with object visibility, not only zero opacity.
- Dynamic particle position buffers use `DynamicDrawUsage` where CPU updates occur every frame.
- Forming galaxies disable CPU frustum culling; once fully formed, final-shape bounding spheres safely restore it.

See `ARCHITECTURE.md` for ownership rules, `TECHNICAL_DECISIONS.md` for design rationale, and `VERIFICATION.md` for the current validation record.
