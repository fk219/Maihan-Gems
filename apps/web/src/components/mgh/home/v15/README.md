# components/mgh/home/v15

The homepage sections for the current design (v15, "cut and polished"). All are
Server Components except the hero's search, which is the existing client
component in the parent folder. The page composes them in the brief's order;
each section owns its own composition, its own ground and exactly one action.

## Files

- `HeroSection.tsx` — full-viewport hero: one photograph, the centred slogan, the catalogue search and one quiet link. Composition frozen; only the search's skin changed.
- `VarietyBand.tsx` — all eight stone varieties with photographs in 20 px trays; snap rail on a phone, marquee from the desktop breakpoint. One action after the band.
- `CollectionSection.tsx` — three loose-stone records as a staggered tray on gold leaf. One action.
- `JewellerySection.tsx` — two atelier records as ledger cards plus the mounting line, with the lead piece's own photograph in a mount. One action.
- `AboutSection.tsx` — one statement, one paragraph, one mounted plate, one action.
- `DesignYourOwnSection.tsx` — the three real commission stages as panels, with the page's one gradient word. One action.
- `GemologistSection.tsx` — one question as the headline and one way into the concierge. One action.
- `TryOnSection.tsx` — the phone-frame device with a stone photograph and one wash of bench light. One action.
- `CertificateSection.tsx` — one record's evidence plate printed as a dossier card. One action.
- `ClosingSection.tsx` — one line in gold gradient and the page's only filled gold button.
- `SectionAction.tsx` — the shared action pill (44 px target, one 1 px hairline, no arrow).

## Notes

- Styles live in `styles/home-v15.css` (sections and footer) and
  `styles/home-hero.css` (hero and the search). The hero file is the v14 hero
  declarations with the selector prefix changed, so the composition cannot
  drift; the search skin is new.
- Every section carries `data-ground` (`photo`, `obsidian`, `obsidian-top`,
  `obsidian-side`, `obsidian-rising`, `gold-leaf`, `paper`). The ground sets the
  ink, the surface and the focus ring for everything inside it, so no component
  carries a tone of its own.
- Each section is a 28 px plate inside the page gutter; cards are 20 px with a
  16 px image inside and a masked gold gradient hairline; buttons are pills.
- The footer lives in `components/mgh/shell/StorefrontFooter.tsx` because every
  storefront route renders it. Its markup is unchanged; its styles moved to
  `mh15-` in `styles/home-v15.css`, so the whole storefront closes with the
  same plate.
- No component here adds client JavaScript. The only client code on the page is
  `../HomeSearch`.
- Sections read their records from the page; nothing fetches inside a section.
