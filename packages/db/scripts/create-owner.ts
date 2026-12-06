/**
 * Create the first owner account interactively. There is no public registration and no default password.
 * Usage: pnpm admin:create-owner -- --email owner@example.com --name "Owner Name" [--role owner|editor|viewer]
 * The password is read from the ADMIN_NEW_PASSWORD env var (for automation) or prompted without echo.
 */
import { createUser, countUsers, closePool, audit, type Role } from '../src/index.ts';
import { stdin, stdout } from 'node:process';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function promptHidden(q: string): Promise<string> {
  stdout.write(q);
  return new Promise((resolve) => {
    let buf = '';
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const on = (ch: string) => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off('data', on);
        stdout.write('\n');
        resolve(buf);
      } else if (ch === '\u0003') process.exit(1);
      else if (ch === '\u007f') buf = buf.slice(0, -1);
      else buf += ch;
    };
    stdin.on('data', on);
  });
}

const email = arg('email');
const name = arg('name') ?? 'Owner';
const role = (arg('role') ?? 'owner') as Role;
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Provide --email');
  process.exit(1);
}
if (!['owner', 'editor', 'viewer'].includes(role)) {
  console.error('Invalid --role');
  process.exit(1);
}
const existing = await countUsers();
if (existing > 0 && role === 'owner' && !process.argv.includes('--additional-owner')) {
  console.error('Users already exist. Add further users from the admin Users page, or pass --additional-owner.');
  process.exit(1);
}
const password = process.env.ADMIN_NEW_PASSWORD ?? (await promptHidden('Password (min 12 chars): '));
if (password.length < 12) {
  console.error('Password must be at least 12 characters.');
  process.exit(1);
}
const u = await createUser({ email, name, role, password });
await audit({ id: u.id, email: u.email }, 'user.create.cli', u.id, { role });
console.log(`Created ${role} ${u.email}. Sign in to the admin and enrol MFA on first login.`);
await closePool();
