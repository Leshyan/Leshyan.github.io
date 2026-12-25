# Technical decisions — Nebula Blog v0.4

## Astro + direct Three.js

Astro owns content, static article routes, SEO and client navigation. Three.js owns one persistent scene. There is intentionally no React/R3F layer between the document and render loop.

This keeps article rendering server/static-friendly while allowing the WebGL world to remain a single long-lived imperative runtime.

## Persistent renderer

The spatial metaphor depends on continuity. `UniverseShell` is persisted across Astro navigation, so route changes do not recreate the renderer, camera or galaxy world.

## WebGL first, replaceable simulation systems

The production path targets Three.js `WebGLRenderer`. Particle systems are isolated behind system boundaries so a later WebGPU/compute implementation can replace high-density simulation without changing route or content ownership.

A graphics initialization failure has a content fallback: the site remains navigable as ordinary pages.

## Explicit state machine

The normal interactive path is:

`cover -> collapse -> bigbang -> cosmos -> article -> cosmos`

Normal transitions are validated. Direct-URL restoration and navigation-failure recovery are explicit force operations rather than hidden transition exceptions.

## Deterministic procedural generation

Cover stars, background stars and galaxy layers use seeded PRNGs. There is no `Math.random()` in the universe runtime.

Benefits:

- stable world layout across sessions;
- reproducible visual debugging;
- article navigation does not depend on a particle transition;
- geometry can be statistically regression-tested without a browser.

## Circular cover reservoir instead of viewport sampling

A rectangular viewport must not become the physical boundary of the simulated star field. Cover stars are sampled inside a circular disk whose radius exceeds the screen half-diagonal. The browser sees a crop of that larger field.

Stars outside the visible rectangle can therefore flow inward under pointer gravity, and the collapse carries a circular spatial envelope rather than a screen-shaped one. Resize scales the reservoir uniformly so it never becomes an ellipse.

## Article index instead of free flight

The earlier edition navigated the cosmos in first person: pointer lock for view, WASD for translation, and article entry by centering a star in view. That input model was desktop-keyboard-and-mouse only, left touch devices with a state machine they could enter but never operate, and demanded a learning curve before a single article could be read.

v0.4 replaces free flight with a **server-rendered article index**:

  - the cosmos state presents a twelve-column editorial composition of real `href` links, with image orientation selecting the module shape and each galaxy's hue available as an accent (`THEME_RGB` is the single color source for both DOM and WebGL);
- the index is ordinary markup — crawlable, no-JS safe, and identical on desktop and touch;
- Astro's ClientRouter intercepts card clicks into the same navigation guard, so programmatic entry, Back/Forward and direct links share one state machine;
- the cover ritual (gather → collapse → Big Bang) is retained, while article entry and return use direct document typography transitions;
- the camera holds a deterministic idle sway behind the index so the scene stays alive without any input-driven motion.

The spatial metaphor now answers "where am I" (the galaxies) while the index answers "what can I read" explicitly. `core/navigation.ts` remains as a tested pure module so a future touch-native flight layer can reintroduce camera-relative movement without redesigning it.

The index layout is data-driven. `editorialLayout.ts` generates candidate placements, estimates copy height from title and description metrics, rejects collisions and out-of-bounds boxes, then scores valid pairs for asymmetry, column spread, image weight, stagger, composition direction and compactness before serializing CSS variables on each article link. Native CSS Grid/Subgrid supplies the shared column tracks, and fluid `clamp()` tokens preserve the rhythm across widths. Image-bearing and text-only articles therefore share the same twelve-column system. Portrait and square media receive row budgets derived from their column width and aspect ratio, while copy receives enough rows for its theme, title, description and date. Future content does not add article-specific layout code. Its validator fails the build when article boxes, child boxes, media aspect budgets, or the red mark/media relationship collide. A browser-side audit repeats the check against rendered rectangles after the index becomes visible and reports any CSS-induced escape or overlap in the console.

The document boundary is intentionally split. `UniverseShell.astro` prepares content and renders markup, `universeShellRuntime.ts` assembles route modules, and the individual UI modules own navigation, paper reveal, highlight behavior and rendered-layout audits. Shared sacred-white and editorial accent values live in `styles/tokens.css`, so a palette change does not require editing route logic.

## Galaxy model and orientation

The earlier prototype accidentally built disks in X/Z, while the initial camera primarily looked along -Z; most galaxies were therefore seen close to edge-on and read as long rectangular strips.

The final procedural model is constructed in local X/Y:

- flattened central spheroidal bulge;
- logarithmic-style spiral-disk population;
- sparse soft stellar halo;
- separate diffuse cloud layer with arm-following clumps;
- Z used only as physical thickness.

Each topic receives an explicit 3D quaternion orientation. Offline tests reject configurations that become near edge-on from the initial view and reject distributions with strong rectangular-corner occupancy.

## Big Bang as the true formation origin

Galaxies are not finished objects scaled up from zero. Both galaxy layers receive the actual clicked Big Bang world point.

Because each Points object belongs to an oriented/transformed galaxy group, that world point is converted with the object's complete inverse world transform before being sent to the shader. At formation 0, every layer therefore begins at exactly the same world-space point. Formation then follows staggered curved trajectories toward final particle coordinates.

The galaxy object's world transform remains fixed. Only subtle shader-local drift is applied after particles form; there is no object-level spin that would invalidate article-star positions or move the formation origin.

## Two-layer galaxies

Structural stars/dust and diffuse cloud haze intentionally have separate geometry, attributes, opacity and point-size behavior. They share world transform and formation origin but not rendering implementation.

This avoids turning one shader into an all-purpose material and leaves a clean future replacement point for volumetric noise or compute-driven gas.

## Direct article transition

Article navigation uses the document layer. The article page keeps `#FFFFFC` opaque from its first frame and animates only the top line and article content. The persistent universe is hidden on post routes, so the old nebula and the article surface never compete during a route change.

## Route/visual two-phase commit

Article navigation uses document-level typography transitions. The persistent 3D universe is hidden on post routes, and the return path restores the settled paper layer before the index typography appears.

Cover-to-index typography uses a geometry-based paper coverage milestone. The index begins its fade when the expanding paper circle reaches every viewport corner, while pointer interaction remains disabled until the universe reaches `cosmos`. This keeps visual timing independent from the longer particle formation timeline.

This prevents a temporal mismatch where old article DOM, new home CSS and persistent WebGL state briefly disagree—the root cause of the faint cover-title flash seen in the earlier prototype.

The article CSS entrance animation uses `backwards`, not `both`; return explicitly cancels that animation. This prevents animation fill priority from overriding state-driven opacity during exit.

## Navigation failure recovery

The Astro loader wrapper is treated like a transaction. If the requested document cannot be prepared, the engine restores whichever document remained mounted. A network/load failure therefore cannot strand the camera or star burst in an impossible intermediate state.

## Content ownership

Topic IDs live in `data/themes.ts`; types and the Astro schema derive from them. Article title, description, theme and local galaxy offset live only in Markdown frontmatter. Runtime article-star definitions are derived from the content collection.

## Submission and buffer discipline

Invisible groups are actually marked `visible = false`; setting shader opacity to zero alone would still issue draw calls and execute vertex shaders.

CPU-mutated particle positions use `DynamicDrawUsage`. Galaxy vertex motion during formation happens in the shader. Frustum culling is disabled only while shader-space formation invalidates final CPU bounds and is restored once galaxies reach their final geometry.

## Adaptive layout and the nine-theme ceiling

Two scaling axes are deliberately made adaptive instead of hand-tuned, and one is capped:

- **Galaxy placement** — explicit positions are honored for backward compatibility, but a theme may omit `position`; `galaxyLayout.ts` then slots it deterministically onto fixed camera-reachable rings, checking separation against every already-resolved galaxy. Core tests verify separation for both the real configuration and nine synthetic unpositioned themes, so adding a theme requires no manual spatial bookkeeping.
- **Article stars** — `universe.offset` is optional in frontmatter; omitted stars are placed by a deterministic hash sampler inside the disk with collision retries, tested for determinism and 40-star density.
- **Theme ceiling** — `MAX_THEMES = 9` is a hard architectural limit, not a suggestion. One theme is one galaxy and one legend entry; beyond ~9 the spatial metaphor stops informing navigation. Finer classification belongs to future tags, which are pure text and need no galaxies.

## Reduced motion

Reduced-motion mode lowers particle counts and shortens transition durations. It preserves the spatial information architecture rather than merely disabling CSS animation.
