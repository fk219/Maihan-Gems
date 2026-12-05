/**
 * apps/web/src/lib/mgh/illustrative.ts
 *
 * The committed illustrative photographs, keyed by the taxonomy slug they
 * stand for. One place, so the homepage, a family page and a colour page can
 * never disagree about which photograph represents which variety.
 *
 * These are photographs of the variety, not of any pictured record, and every
 * surface that uses them must say so. A slug with no plate returns undefined;
 * the caller then shows the record's own image or an honest no-image state,
 * never another variety's photograph.
 *
 * Credits: docs/IMAGE_CREDITS.md.
 */

/** The eight stone varieties the catalogue taxonomy carries. */
export const VARIETY_PLATE: Readonly<Record<string, string>> = {
  tanzanite: '/media/stone-tanzanite.jpg',
  sapphire: '/media/stone-sapphire.jpg',
  emerald: '/media/stone-emerald.jpg',
  ruby: '/media/stock/ruby.jpg',
  spinel: '/media/stone-spinel-pink.jpg',
  tourmaline: '/media/stone-rubellite.jpg',
  alexandrite: '/media/stone-alexandrite.jpg',
  tsavorite: '/media/stone-tsavorite.jpg',
};

/** The six spectral hues the catalogue files stones under. */
export const COLOUR_PLATE: Readonly<Record<string, string>> = {
  blue: '/media/stone-sapphire.jpg',
  green: '/media/stone-emerald.jpg',
  'pink-orange': '/media/stone-padparadscha.jpg',
  red: '/media/stone-ruby.jpg',
  teal: '/media/stone-paraiba.jpg',
  'violet-blue': '/media/stone-tanzanite.jpg',
};
