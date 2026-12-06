import { ActionForm } from '../../forms';
import { mfaAction } from '../../actions';

export default function Mfa() {
  return (
    <div className="card login">
      <h1>Two-step verification</h1>
      <ActionForm action={mfaAction}>
        <label>6-digit code from your authenticator app<input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required /></label>
        <p><button className="btn">Verify</button></p>
      </ActionForm>
    </div>
  );
}
