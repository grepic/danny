import { requireUser } from '../../lib/auth';
import { ActionForm } from '../forms';
import { changeOwnPassword } from '../actions';

export default async function Account() {
  const u = await requireUser();
  return (
    <>
      <h1>Account</h1>
      <div className="card">
        <p>{u.name} · {u.email} · role <b>{u.role}</b> · MFA {u.totp_enabled ? <span className="pill pill--ok">on</span> : <span className="pill pill--bad">off</span>}</p>
      </div>
      <div className="card">
        <h2>Change password</h2>
        <ActionForm action={changeOwnPassword}>
          <div className="row">
            <label>New password (min 12)<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
            <label>Confirm<input name="confirm" type="password" autoComplete="new-password" required /></label>
            <button className="btn">Change &amp; sign out everywhere</button>
          </div>
        </ActionForm>
      </div>
    </>
  );
}
