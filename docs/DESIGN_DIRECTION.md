# DESIGN DIRECTION — "Light Through Stone"

Status: PROPOSED for the storefront rebuild. Authority: `Design.md` (palette,
type) extended by this document (concept, motion, interaction).
Nothing here overrides the accessibility or bundle-budget rules.

---

## 1. The concept

A gemstone is not a coloured object. It is a **light path**: light enters,
refracts, splits, and leaves changed. Every motion in the storefront derives
from that single behaviour.

This is the difference between decoration and direction. A dark section with a
gold line is a palette. A page where light physically moves through the product
and hands over to the next section is a concept.

**Rule:** if an animation cannot be explained as light entering, bending,
passing through, or leaving, it does not belong.

---

## 2. Art direction

| Element | Decision |
|---|---|
| Palette | Obsidian `#08121E` / `#0D1B2A`, gold `#C9A84C`, ivory `#FAFAF8`. Gold is **light**, never a fill: hairlines, specular edges, sweep gradients |
| Surfaces | No filled cards. Depth comes from light falloff, not borders |
| Photography | Single-stone, dark chase, raking light, no lifestyle stock |
| Type | Cormorant Garamond for display; a neutral sans for data. Display type is treated as an object: it can be clipped, revealed, and optically scaled |
| Colour | Stone colour is the only saturated colour on the page. Chrome stays neutral |
| Density | Generous. One idea per viewport |

### Amendment A1 (2026-11-30, client brief v15): gold is also a material

The table above was written when gold was cast strictly as light: hairlines,
specular edges, sweep gradients, never a fill. The client's v15 brief reverses
that for the storefront homepage:

> "Use the MAIHAN BRAND COLOUR AS A GRADIENT: gold, visible and generous, not
> just hairlines." and "use ROUNDED CORNERS throughout: Apple-like softness,
> not the current square editorial plates."

So for the homepage the rules above are amended, not replaced:

| Was | Now |
|---|---|
| Gold is light, never a fill | Gold is light **and** metal: gradient grounds on three sections (obsidian lit, gold leaf, obsidian rising), gradient hairlines on every card, two gradient words, one gradient CTA. Still one light source, still no gold fill on body text or on a control that is not the primary action. |
| Surfaces are square editorial plates | Section plates are 28 px, cards 20 px, images inside them 16 px, buttons and the search field are pills. The rounding is the "polished" half of the concept, not a trend: a cut stone has no hard corner. |
| No filled cards; depth comes from falloff | Cards exist, in a 4 px mount, with a masked gold hairline and a soft lift on hover. Depth still comes from the section's own light; the card does not add a second one. |

What did **not** change: one light source, one gradient per section at most, no
glow, no glass except the hero field that floats on a photograph, no gradient
on body copy, and every gradient stop checked against its real ground
(`docs/design-shots/v15/contrast.json`).

---

## 3. Motion system

Three primitives only. Everything is composed from them.

1. **Enter** — content arrives along the light path (opacity + 8–16px travel +
   slight blur decay). 420–620 ms, `cubic-bezier(.16,1,.3,1)`.
2. **Pass** — a light sweep crosses a surface, revealing what is beneath.
   Used for section handover and image reveal.
3. **Hold** — after entrance, a slow ambient drift (2–6% scale, 6–12 s) so the
   page is never fully static.

**Forbidden:** bounce, elastic, spin, generic fade-up on everything, parallax
without a light reason.

**Reduced motion:** `prefers-reduced-motion: reduce` removes Enter travel and
Hold drift entirely; Pass becomes an instant state change. No information is
ever conveyed by motion alone.

---

## 4. Signature interactions

1. **Hero — refracted scroll.** A single stone, lit from a moving angle. Scroll
   changes the angle, which shifts the spectrum and the shadow. Built with CSS
   layered gradients first; a shader only if the budget allows (ADR required).
2. **Loupe cursor.** A custom cursor that magnifies the stone beneath it and
   exposes inclusions. Disabled on touch and under reduced motion.
3. **Card light-pass.** Hover sends one sweep across the stone; the image does
   not swap, it is *lit*.
4. **Faceted page transition.** Route change masked by a faceted polygon wipe,
   timed to the light sweep.
5. **Kinetic display type.** Headlines reveal word-by-word with a clip mask,
   staggered 40–60 ms, never letter-by-letter (illegible).
6. **Configurator lighting.** Metal change alters reflection; stone change
   alters refraction. One lighting model across 3D, AR, and static imagery, so
   the product looks like the same object everywhere.

---

## 5. Craft rules

- One exceptional section beats five average ones. Build the hero to final
  quality before touching the next section.
- Every interactive element has a visible focus ring and a keyboard path.
- Contrast checked against the real rendered background, not the token.
- No animation longer than 700 ms on interaction; ambient loops are exempt but
  must pause when off-screen.
- Images: explicit dimensions, `sizes`, modern formats, LCP preloaded.
- Text is never inside an image.

---

## 6. Guardrails (non-negotiable)

| Rule | Limit |
|---|---|
| Initial JS, category | ≤ 170 KB gzip |
| Initial JS, product | ≤ 190 KB gzip |
| LCP p75 | < 2.5 s |
| Accessibility | WCAG 2.2 AA, axe-clean |
| New dependency (three, GSAP, Lenis) | ADR first |
| Motion | `prefers-reduced-motion` honoured everywhere |

---

## 7. Implementation order

1. Design tokens for light (angle, falloff, sweep) — not just colour.
2. Hero: refracted scroll, reduced-motion variant, LCP measured.
3. Display typography system (kinetic reveal).
4. Product card light-pass.
5. Section handover (Pass primitive).
6. Page transition (faceted wipe).
7. Loupe cursor (pointer-capable devices only).
8. Configurator lighting parity.
9. Cross-page audit: one motion vocabulary, no leftovers.

Each step ships with a screenshot at 1440/768/390 and a budget check.

---

## 8. Anti-slop audit

A design reads as AI-generated when it is composed of generic superlatives,
uniform section rhythm, and decoration standing in for information. This is the
gate every surface must pass before it is considered finished.

### 8.1 The five-second brand test

Remove the logo. Can a stranger still name the brand from typography, spacing,
photography and copy? If not, the page is generic and is not done.

### 8.2 Prohibited copy

| Banned | Replace with |
|---|---|
| Timeless elegance, crafted with passion, elevate your style | A fact: carat, origin, treatment, certificate, metal |
| "Not just a gemstone, but a story" | Delete |
| 10,000+ happy clients | A measured number, or nothing |
| Explore / Discover / Unlock / Learn more | See the certificate / View 12 pairs / Request a viewing |
| 100% natural, 100% verified | The evidence label and the certificate reference |

Rule: every marketing line carries a fact or is removed. `INV-07` already
forbids rendering unverified fields as truth; this extends it to adjectives.

### 8.3 Prohibited patterns

1. **Fake social proof** - named testimonials without an attributed, dated
   source, and hardcoded demo products presented as inventory.
2. **Gradient everywhere** - one light source, not a gradient per component.
   (Amended by A1: three gradient grounds and one gradient per component family
   is the ceiling; a gradient on every section is still a defect.)
3. **Uniform rhythm** - eyebrow + heading + 3-card grid on every section.
4. **Icon clutter** - an icon per feature. Icons only on actions.
5. **Eyebrow inflation** - more than one uppercase tracked label per page.
6. **Glassmorphism cards** - translucent blur panels as a substitute for layout.
7. **Motion on everything** - hover scale, tilt, magnetic buttons.
8. **Decorative numbers** - counts that do not come from data.
9. **Placeholder imagery** - one SVG or gradient used for every product.
10. **Demo badges in production** - a demo label means the content is not real.

### 8.4 Required qualities

- Asymmetry with intent: one full-bleed section, one text-only section, one
  split, in the same page.
- Typography discipline: five sizes, two weights, one display and one text
  family. Hierarchy from size and space, not colour.
- Negative space as the primary layout tool.
- Every surface answers: what is this, what does it cost, what is the evidence.
- Numbers only when measured. Empty states speak plainly rather than filling.

### 8.5 Gate

Before a page ships:

1. Logo removed - brand still recognisable.
2. Grep the copy for the banned list. Zero hits.
3. No demo/sample data rendered without an explicit, visible reason.
4. At most one gradient, one eyebrow, no decorative icons.
5. Screenshot at 1440/768/390 compared against the previous version; if the only
   change is decoration, it does not count as progress.

