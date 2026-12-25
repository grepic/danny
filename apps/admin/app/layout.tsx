import '@fontsource-variable/manrope';
import './admin.css';
import { headers } from 'next/headers';
import { currentSession } from '../lib/auth';
import { logoutAction } from './actions';
import { can } from '@destin/db';

export const metadata = { title: 'Destin admin', robots: { index: false, follow: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  await headers();
  const s = await currentSession().catch(() => null);
  const u = s && (s.mfaPassed || !s.user.totp_enabled) ? s.user : null;
  const links: [string, string, boolean][] = u
    ? [
        ['/', 'Dashboard', true],
        ['/pages', 'Pages', can(u.role, 'content.read')],
        ['/site', 'Menu & labels', can(u.role, 'content.read')],
        ['/content', 'Content', can(u.role, 'content.read')],
        ['/pricing', 'Pricing', can(u.role, 'content.read')],
        ['/media', 'Media', can(u.role, 'media.upload')],
        ['/inquiries', 'Inquiries', can(u.role, 'inquiries.read')],
        ['/signoffs', 'Release gate', true],
        ['/design-review', 'Design review', true],
        ['/users', 'Users', can(u.role, 'users.manage')],
        ['/audit', 'Audit log', can(u.role, 'audit.read')],
        ['/backup', 'Backup', can(u.role, 'backup.run')],
        ['/account', 'Account', true],
      ]
    : [];
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <strong>Destin admin</strong>
          <span className="env">{(process.env.DEPLOY_ENV || 'development').toUpperCase()} · private</span>
          {u && (
            <form action={logoutAction}>
              <span className="who">{u.email} ({u.role})</span> <button className="btn btn--ghost">Sign out</button>
            </form>
          )}
        </header>
        <div className="shell">
          {u && (
            <nav aria-label="Admin">
              <ul>{links.filter((l) => l[2]).map(([h, l]) => <li key={h}><a href={h}>{l}</a></li>)}</ul>
            </nav>
          )}
          <main id="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
