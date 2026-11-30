import type { GemstoneItem } from '@/lib/mgh/fixtures';

import { SectionAction } from './SectionAction';

/**
 * Certificate intelligence: one record, printed as a dossier.
 *
 * The fields are the record's own evidence plate. A field the record does not
 * carry prints as "Not recorded" rather than as a plausible value (INV-07).
 * Nothing is inferred from a neighbouring stone, and no verification state is
 * claimed beyond what the record returns.
 *
 * On a phone the dossier prints the five fields that answer "what is this and
 * where is it from" in a two-column sheet; the report date and the dimensions
 * join them from the tablet breakpoint, where the sheet has room. The full set
 * is always on the record's own page.
 *
 * The sheet is a 20 px card with the metal rule across its head: the page's
 * document composition, in the same material as everything else.
 */
function value(raw: string | null | undefined): string {
  const text = raw?.trim();
  return text !== undefined && text.length > 0 ? text : 'Not recorded';
}

interface Field {
  label: string;
  value: string;
  optional?: boolean;
  wide?: boolean;
}

export function CertificateSection({
  record,
}: {
  record: GemstoneItem | null;
}): React.JSX.Element | null {
  if (record === null) return null;
  const report = record.evidence.reportNumber?.trim() ?? '';
  if (report.length === 0) return null;

  const fields: Field[] = [
    { label: 'Laboratory', value: value(record.evidence.laboratory) },
    { label: 'Origin', value: value(record.evidence.miningDistrict) },
    { label: 'Refractive index', value: value(record.evidence.refractiveIndex) },
    { label: 'Specific gravity', value: value(record.evidence.specificGravity) },
    { label: 'Treatment', value: value(record.treatmentDisclosed), wide: true },
    { label: 'Report date', value: value(record.evidence.reportDate), optional: true },
    { label: 'Dimensions', value: value(record.evidence.dimensionsMm), optional: true },
  ];

  return (
    <section
      className="mh15-plate mh15-certificate"
      data-section="certificate"
      data-ground="paper"
      aria-labelledby="mh15-certificate-title"
    >
      <div className="mh15-wrap mh15-certificate__grid">
        <div className="mh15-certificate__head">
          <h2 id="mh15-certificate-title" className="mh15-h2">
            Every field the laboratory returned.
          </h2>
          <p className="mh15-lede">
            One record, opened. A field the record does not carry prints as not recorded.
          </p>
          <SectionAction href={`/products/${record.slug}`}>Open the record</SectionAction>
        </div>

        <article className="mh15-dossier mh15-hairline" aria-label={`Certificate fields for ${record.name}`}>
          <header className="mh15-dossier__head">
            <h3 className="mh15-dossier__specimen">{record.name}</h3>
            <p className="mh15-dossier__number">{report}</p>
          </header>

          <dl className="mh15-dossier__fields">
            {fields.map((field) => (
              <div
                className={[
                  'mh15-dossier__row',
                  field.optional === true ? 'mh15-dossier__row--optional' : '',
                  field.wide === true ? 'mh15-dossier__row--wide' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                key={field.label}
              >
                <dt className="mh15-dossier__term">{field.label}</dt>
                <dd className="mh15-dossier__value">{field.value}</dd>
              </div>
            ))}
          </dl>
        </article>
      </div>
    </section>
  );
}
