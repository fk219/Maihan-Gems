/**
 * apps/web/src/components/editorial/ArticleSections.tsx
 *
 * Renders a content record's numbered sections inside the shared `Prose`
 * style: one h2 and one paragraph per section, plus the section's own fact
 * list on the shared definition list. The text is the record's text; this
 * component adds no sentence of its own.
 *
 * A null fact value renders the project's honesty convention ("Not evidenced")
 * rather than an empty cell.
 *
 * Server-compatible.
 */
export interface ArticleSection {
  readonly heading: string;
  readonly body: string;
  readonly facts?: readonly { readonly label: string; readonly value: string | null }[];
}

export function ArticleSections({ sections }: { sections: readonly ArticleSection[] }): React.JSX.Element {
  return (
    <>
      {sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          <p>{section.body}</p>

          {section.facts === undefined || section.facts.length === 0 ? null : (
            <dl className="mp-deflist mp-prose__facts">
              {section.facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value ?? 'Not evidenced'}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </>
  );
}
