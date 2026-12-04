# BenchSift product direction

## Users

BenchSift serves developers, technical decision-makers, and AI practitioners who need to narrow a large model catalogue and make an evidence-based choice. They scan rankings quickly, filter by capability or provider, then compare a small shortlist in depth across desktop and mobile contexts.

## Product Purpose

BenchSift brings real model benchmarks, speed, latency, pricing, context, modality, availability, and provider data into one dependable decision surface. Success means a user can find relevant models, understand trade-offs, and share or revisit an exact comparison without fighting the interface or doubting the data.

## Brand Personality

Precise, restrained, pragmatic. The product should feel like a trustworthy technical instrument: calm enough for dense reading, direct in its language, and responsive at every interaction.

## Anti-references

- A wholesale visual redesign that replaces BenchSift's existing warm-neutral, monochrome identity.
- Generic AI SaaS marketing aesthetics, decorative gradients, neon accents, or gratuitous glass effects.
- Fake, seeded, or hard-coded operational data that makes the catalogue look more complete than it is.
- Decorative motion or delayed navigation that makes the product feel slower than the underlying action.
- Desktop-only density that hides core comparison actions behind hover or produces cramped mobile layouts.

## Design Principles

1. **Evidence before decoration.** Make real metrics, provenance, and data gaps easy to understand.
2. **The URL is a durable state.** Filters and comparisons that users may revisit or share must navigate predictably and preserve their exact selection.
3. **Dense, then progressively disclosed.** Desktop can show breadth; smaller viewports keep the same information architecture while revealing detail in focused layers.
4. **Immediate interaction feedback.** Selection, navigation, loading, and removal states must respond within a human-perceptible instant.
5. **One visual language.** Reuse the existing semantic tokens, restrained surfaces, Geist typography, and familiar controls across every route and theme. Warm cream paper and near-black ink in light mode, near-black and chalk in dark mode; the only decorative colours are the sky-to-navy blue ramp of the 3D scenes (`components/diorama/`), the colours of the organisation behind a benchmark on its page, and a creator's colour on its creator and model pages. Each page has one scene: a small toy set on a floating tile, built from soft-edged blocks and lit by one sun, whose shadows are sharp at the foot of things and soften away from them, with BenchSift's cat in it. A scene shows objects from the page's subject, never decoration for its own sake, and is painted with CSS custom properties (`--ink-*`), so the theme, a benchmark's source and a creator's colour reach it like any other element. Motion is playful but never in the way: a scene assembles itself when it comes into view, plays its own short story in a loop and rests a few seconds in between; it turns a little towards the pointer, can be grabbed and spun, and the cat answers a click. A story holds together frame by frame, from any side: a paw comes down on the key it presses, a claw closes on the crown it lifts, and nothing passes through anything on its way. The footer's wordmark is made of cubes that turn over under the pointer. The page is put together the way its scenes are. A title drops in letter by letter, then each block of the page is set down in its turn: lists are dealt row by row, tiles land and settle, and a page themed after a source arrives the way that source's site moves. Whatever is below the fold waits until it is scrolled to, a row that changes rank after a sort or a filter glides to its new place, an item's logo and name travel from a list to its page, a model picked for comparison flies to where the selection is kept, and the highlight of the bottom tabs slides to the new tab. Every control gives under the press and springs back, an arrow leans the way it points, and whatever opens unfolds from what opened it, then goes back the way it came. No page asks for any of this: the stylesheet finds what moves by its markup (`src/styles/globals.css`, "Motion"), and `lib/motion.ts` only decides when, with the browser's own animation API and no animation library. Navigation never waits for an animation, a scene draws nothing while it is off screen and falls asleep when nobody is there, a machine that would struggle with the finer picture is given a plainer one, and reduced motion shows every scene finished and still.

## Accessibility & Inclusion

Target WCAG 2.2 AA. All core workflows must be keyboard-operable, retain visible focus, meet contrast requirements, expose clear names and states to assistive technology, provide at least 44-by-44-pixel touch targets on coarse pointers, and respect reduced-motion preferences without removing functionality.
