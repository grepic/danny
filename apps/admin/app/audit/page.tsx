import { listAudit } from '@destin/db';
import { requireUser } from '../../lib/auth';

export default async function Audit() {
  await requireUser('audit.read');
  const rows = await listAudit(300);
  return (
    <>
      <h1>Audit log</h1>
      <p className="muted">Security-relevant and editorial actions (most recent 300). Sensitive values are redacted.</p>
      <table>
        <thead><tr><th>When (UTC)</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{new Date(r.at).toISOString().replace('T', ' ').slice(0, 19)}</td><td>{r.actor_email ?? '—'}</td><td><code>{r.action}</code></td><td>{r.target ?? ''}</td><td><code>{JSON.stringify(r.details)}</code></td></tr>)}</tbody>
      </table>
    </>
  );
}
