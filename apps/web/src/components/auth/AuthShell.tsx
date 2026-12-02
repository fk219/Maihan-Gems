/**
 * apps/web/src/components/auth/AuthShell.tsx
 *
 * The one sign-in frame. `/account/login`, `/account/register`,
 * `/admin/login` and `/vendor/login` render this component and nothing else
 * that looks like an auth page.
 *
 * Above 900 px it is a 50/50 split: the left half is the photographic plate
 * (wordmark, one editorial line, one quiet caption), the right half is the
 * form on paper inside a 28 px plate. At 900 px and below the photographic
 * half collapses above the form rather than disappearing, so the house is
 * still the first thing a phone meets.
 *
 * The shell owns the frame, the landmark and the demo slot's placement. A page
 * supplies the surface label, the card's eyebrow, title and copy, its form, an
 * optional cross-link and, when the server flag is on, the demo affordance.
 *
 * Server-compatible: no state, no handlers, no client-only imports. It renders
 * `<main>` only on a route that is not already inside the storefront
 * template's `<main>` (`main` prop), so the document never carries two.
 */
import type { ReactNode } from 'react';

export interface AuthShellProps {
  /** The surface this door opens, e.g. "Client access". Names the plate. */
  readonly surface: string;
  /** The card's single eyebrow. */
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  /** The plate's one editorial line. Shared by every door by default. */
  readonly line?: ReactNode;
  /** The quiet caption under the line. Defaults to the surface and the house. */
  readonly caption?: string;
  readonly children: ReactNode;
  /** Cross-link under the form (register from sign-in, sign-in from register). */
  readonly footer?: ReactNode;
  /**
   * The demo affordance, passed only when the server flag is on. The shell
   * renders the divider and the slot in the same place on every door, so the
   * control's placement cannot drift between surfaces.
   */
  readonly demo?: ReactNode;
  readonly back?: { readonly href: string; readonly label: string };
  /** True on a route without the storefront template's `<main>` landmark. */
  readonly main?: boolean;
}

const HOUSE_LINE = (
  <>
    The stone comes first.
    <br />
    The record follows.
  </>
);

export function AuthShell({
  surface,
  eyebrow,
  title,
  description,
  line,
  caption,
  children,
  footer,
  demo,
  back,
  main = false,
}: AuthShellProps): React.JSX.Element {
  const body = (
    <>
      <aside className="mh-auth__aside" aria-label={`${surface}, Maihan Gems`}>
        <div className="mh-auth__media" aria-hidden="true">
          <img
            src="/mgh/images/gems/sapphire-gem.jpg"
            alt=""
            width={1200}
            height={1800}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <div className="mh-auth__veil" aria-hidden="true" />
        <div className="mh-auth__light" aria-hidden="true" />

        <p className="mh-auth__brand">Maihan Gems</p>

        <div className="mh-auth__aside-body">
          <p className="mh-auth__quote">{line ?? HOUSE_LINE}</p>
          <p className="mh-auth__caption">{caption ?? `${surface} · 608 Fifth Avenue, New York`}</p>
        </div>
      </aside>

      <section className="mh-auth__panel" aria-labelledby="auth-title">
        <div className="mh-auth__card">
          <p className="mh-auth__eyebrow">{eyebrow}</p>
          <h1 className="mh-auth__title" id="auth-title">
            {title}
          </h1>
          <p className="mh-auth__note">{description}</p>

          {children}

          {demo === undefined ? null : (
            <>
              <p className="mh-auth__divider" aria-hidden="true">
                or
              </p>
              {demo}
            </>
          )}

          {footer === undefined ? null : <div className="mh-auth__footer">{footer}</div>}

          {back === undefined ? null : (
            <a className="mh-auth__back" href={back.href}>
              {back.label}
            </a>
          )}
        </div>
      </section>
    </>
  );

  if (main) {
    return (
      <main className="mh-auth" id="main-content">
        {body}
      </main>
    );
  }

  return <div className="mh-auth">{body}</div>;
}
