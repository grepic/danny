import { hasDatabase } from '@destin/db';
import { ActionForm } from '../forms';
import { loginAction } from '../actions';

export default function Login() {
  if (!hasDatabase()) {
    return (
      <div className="card login">
        <h1>Admin unavailable</h1>
        <p>DATABASE_URL is not configured. See README → “Local setup”. The admin never runs without a database and has no default account.</p>
      </div>
    );
  }
  return (
    <div className="card login">
      <h1>Sign in</h1>
      <p className="muted">Private owner/editor access. There is no public registration.</p>
      <ActionForm action={loginAction}>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <p><button className="btn">Sign in</button></p>
      </ActionForm>
    </div>
  );
}
