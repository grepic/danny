import { adminUrl, hasDatabase, mailMode } from '@destin/db';
import { ActionForm } from '../../forms';
import { requestReset } from '../../actions';

export default function Forgot() {
  const ready = hasDatabase() && mailMode() !== 'none' && adminUrl() !== null;
  return (
    <div className="card login">
      <h1>Forgotten password</h1>
      {ready ? (
        <>
          <p className="muted">Enter the email you sign in with. We will send you a link to choose a new password.</p>
          <ActionForm action={requestReset}>
            <label>Email<input name="email" type="email" autoComplete="username" required /></label>
            <p><button className="btn">Send the link</button></p>
          </ActionForm>
        </>
      ) : (
        <p>E-mail is not set up on this server, so no link can be sent. The person who manages the server can create one with <code>pnpm admin:reset-password -- --email you@example.com</code>, or turn e-mail on with <code>SMTP_URL</code> and <code>ADMIN_PUBLIC_URL</code>.</p>
      )}
      <p><a href="/login">← Back to sign in</a></p>
    </div>
  );
}
