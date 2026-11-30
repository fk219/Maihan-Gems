import Link from 'next/link';

/**
 * The page's action shape: a soft pill, one 1 px hairline, a 44 px target.
 *
 * No arrow. The page keeps two directional cues that mean something (the
 * search's submit and the closing invitation) and eight more would spend the
 * arrow on decoration. The label says where the link goes; the hairline says
 * it can be pressed.
 *
 * The ink and the hairline come from the section's ground, so the same
 * component sits on paper, gold leaf and obsidian without a tone prop.
 */
export function SectionAction({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <Link href={href} className="mh15-action">
      {children}
    </Link>
  );
}
