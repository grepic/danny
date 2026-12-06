import QRCode from 'qrcode';
import { decryptSecret, query, totpUri } from '@destin/db';
import { requireUser } from '../../../lib/auth';
import { ActionForm } from '../../forms';
import { confirmMfaEnrolment, startMfaEnrolment } from '../../actions';

export default async function MfaSetup({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const u = await requireUser(undefined, { allowMfaSetup: true });
  const { step } = await searchParams;
  if (u.totp_enabled) return <div className="card"><h1>Two-step verification</h1><p><span className="pill pill--ok">Enabled</span></p></div>;
  if (step !== 'verify') {
    return (
      <div className="card login">
        <h1>Set up two-step verification</h1>
        <p>An authenticator app (e.g. 1Password, Google Authenticator, Authy) is required before you can use the admin.</p>
        <form action={startMfaEnrolment}><button className="btn">Generate my secret</button></form>
      </div>
    );
  }
  const row = (await query<{ totp_secret: string | null }>('SELECT totp_secret FROM users WHERE id=$1', [u.id])).rows[0];
  if (!row?.totp_secret) return <p>Start again.</p>;
  const secret = decryptSecret(row.totp_secret);
  const uri = totpUri(secret, u.email);
  const svg = await QRCode.toString(uri, { type: 'svg', margin: 1, width: 200 });
  return (
    <div className="card login">
      <h1>Scan and confirm</h1>
      <div style={{ width: 200 }} role="img" aria-label="QR code for authenticator app" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="muted">Or enter this key manually: <code>{secret.replace(/(.{4})/g, '$1 ').trim()}</code></p>
      <ActionForm action={confirmMfaEnrolment}>
        <label>Code from the app<input name="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" required /></label>
        <p><button className="btn">Enable</button></p>
      </ActionForm>
    </div>
  );
}
