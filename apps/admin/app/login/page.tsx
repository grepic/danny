import { hasDatabase } from '@destin/db';
import { ActionForm } from '../forms';
import { loginAction } from '../actions';

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const reset = (await searchParams).reset === '1';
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
      {reset && <p className="msg msg--ok" role="status">Your new password is set. Sign in with it.</p>}
      <ActionForm action={loginAction}>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <p><button className="btn">Sign in</button></p>
      </ActionForm>
      <p><a href="/login/forgot">Forgot your password?</a></p>
    </div>
  );
}
