/**
 * Prints a one-time password reset link — for servers without e-mail (SMTP_URL).
 * Usage: pnpm admin:reset-password -- --email owner@example.com
 */
import { RESET_MINUTES, audit, closePool, createPasswordReset, resetLink } from '../src/index.ts';

const i = process.argv.indexOf('--email');
const email = i > 0 ? process.argv[i + 1] : undefined;
if (!email) {
  console.error('Provide --email');
  process.exit(1);
}
const r = await createPasswordReset(email);
if (r) {
  await audit(null, 'auth.reset.cli', r.user.id);
  console.log(`Open this link within ${RESET_MINUTES} minutes and choose a new password:\n${resetLink(r.token)}`);
} else {
  console.error('No active account has this e-mail.');
  process.exitCode = 1;
}
await closePool();
