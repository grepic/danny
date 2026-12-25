import { hasDatabase, isPasswordResetValid } from '@destin/db';
import { ActionForm } from '../../forms';
import { finishReset } from '../../actions';

/** Opening the link changes nothing (mail scanners open links); it is used up only when the form is sent. */
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const raw = (await searchParams).token;
  const token = typeof raw === 'string' ? raw : '';
  const valid = hasDatabase() && (await isPasswordResetValid(token));
  return (
    <div className="card login">
      <h1>New password</h1>
      {valid ? (
        <ActionForm action={finishReset}>
          <input type="hidden" name="token" value={token} />
          <label>New password (min 12)<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required /></label>
          <p><label>Confirm<input name="confirm" type="password" autoComplete="new-password" required /></label></p>
          <p><button className="btn">Set the password</button></p>
        </ActionForm>
      ) : (
        <p>This link has expired or was already used. <a href="/login/forgot">Ask for a new one</a>.</p>
      )}
    </div>
  );
}
