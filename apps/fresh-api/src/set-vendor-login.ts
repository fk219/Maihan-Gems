/**
 * Configure a vendor's email/password login.
 *
 * The password is read from VENDOR_PASSWORD and hashed with the same scrypt
 * format used by vendorLogin. It is never stored, logged or committed in
 * plaintext.
 *
 * Usage:
 *   VENDOR_PASSWORD='...' tsx src/set-vendor-login.ts \
 *     --code V-TH-001 --email admin@starlanka.com \
 *     --website https://www.starlanka.com --apply
 */
import pg from 'pg';
import { audit } from './db.js';
import { hashPassword, vendorLogin, verifyPassword } from './vendor-auth.js';

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  throw new Error(message);
}

async function main(): Promise<void> {
  const code = (arg('--code') ?? '').toUpperCase();
  const email = (arg('--email') ?? '').trim().toLowerCase();
  const website = arg('--website') ?? null;
  const password = process.env['VENDOR_PASSWORD'] ?? '';
  const apply = process.argv.includes('--apply');

  if (!/^V-[A-Z]{2}-\d{3}$/.test(code)) fail('--code must look like V-TH-001');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('--email is not a valid address');
  if (password.length < 8) fail('VENDOR_PASSWORD must be at least 8 characters');

  const client = new pg.Client({ connectionString: process.env['DATABASE_URL'] });
  await client.connect();
  try {
    const found = await client.query(
      `SELECT v.id, v.code, v.name, v.status, vo.email, vo.status AS onboarding_status,
              vo.contact_name, vo.website, vo.password_set_at, vo.note
         FROM fresh.vendors v
         JOIN fresh.vendor_onboarding vo ON vo.vendor_id = v.id
        WHERE v.code = $1`,
      [code],
    );
    const vendor = found.rows[0] as
      | { id: string; code: string; name: string; status: string; email: string | null; onboarding_status: string; contact_name: string | null; website: string | null; password_set_at: string | null; note: string | null }
      | undefined;
    if (!vendor) fail(`vendor ${code} not found`);

    console.log(JSON.stringify({
      mode: apply ? 'apply' : 'check',
      vendor: { code: vendor.code, name: vendor.name, status: vendor.status, onboarding_status: vendor.onboarding_status },
      current_email: vendor.email,
      new_email: email,
      current_website: vendor.website,
      new_website: website,
      password_set: Boolean(vendor.password_set_at),
    }, null, 2));

    if (!apply) return;

    await client.query('BEGIN');
    try {
      const hash = hashPassword(password);
      const updated = await client.query(
        `UPDATE fresh.vendor_onboarding
            SET email = $2,
                password_hash = $3,
                password_set_at = now(),
                contact_name = CASE WHEN contact_name IS NULL OR contact_name = 'Bulk Import' THEN 'Vendor Admin' ELSE contact_name END,
                website = COALESCE($4, website),
                note = 'Admin login configured 2026-12-05; phone/tax details pending vendor confirmation.',
                reviewed_by = 'admin',
                reviewed_at = now()
          WHERE vendor_id = $1
          RETURNING vendor_id, email, password_hash`,
        [Number(vendor.id), email, hash, website],
      );
      if (!updated.rowCount) fail('vendor onboarding row not updated');

      if (!verifyPassword(password, String(updated.rows[0]!.password_hash))) {
        fail('password hash verification failed');
      }

      await audit(client as never, 'VENDOR_LOGIN_CONFIGURED', 'vendor', Number(vendor.id), {
        code: vendor.code,
        email,
        website,
        password_set: true,
      }, 'admin');

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }

    // Prove the actual login path works, then revoke the verification session.
    const loginClient = client as unknown as Parameters<typeof vendorLogin>[0];
    const session = await vendorLogin(loginClient, email, password, 'setup-verification');
    await client.query(
      `UPDATE fresh.vendor_sessions SET revoked_at = now()
        WHERE vendor_id = $1 AND user_agent = 'setup-verification' AND revoked_at IS NULL`,
      [Number(vendor.id)],
    );

    console.log(JSON.stringify({
      committed: true,
      vendor: session.vendor,
      email,
      login_verified: true,
      test_session_revoked: true,
    }, null, 2));
  } finally {
    await client.end().catch(() => {});
  }
}

await main();
