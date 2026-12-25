import { INQUIRY_TOPIC_LABELS } from '@destin/core';
import { can, listInquiries, listOutbox, mailMode, RESET_SUBJECT, type InquiryStatus } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { deleteInquiryAction, updateInquiryAction } from '../actions';

export default async function Inquiries({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const u = await requireUser('inquiries.read');
  const st = (await searchParams).status;
  const status = ['new', 'in-progress', 'closed', 'spam'].includes(st ?? '') ? (st as InquiryStatus) : undefined;
  const rows = await listInquiries('all', status);
  const outbox = mailMode() === 'sink' ? (await listOutbox(10)).filter((m) => u.role === 'owner' || m.subject !== RESET_SUBJECT) : [];
  return (
    <>
      <h1>Inquiries</h1>
      <p className="muted">Personal data: reply from your mailbox, keep notes factual, and delete per the retention policy. Contents are never sent to analytics or logs.</p>
      <div className="tabs">
        <a href="/inquiries" aria-current={!status ? 'page' : undefined}>All</a>
        {(['new', 'in-progress', 'closed', 'spam'] as const).map((s) => <a key={s} href={`/inquiries?status=${s}`} aria-current={status === s ? 'page' : undefined}>{s}</a>)}
      </div>
      {rows.length === 0 && <p className="card">No inquiries.</p>}
      {rows.map((r) => (
        <div className="card" key={r.id}>
          <p>
            <span className="pill">{r.brand}</span> <b>{r.name}</b> · <a href={`mailto:${r.email}`}>{r.email}</a>{r.phone ? ` · ${r.phone}` : ''} · {new Date(r.created_at).toLocaleString('en-US', { timeZone: 'America/Chicago' })} CT
            {' '}<span className={`pill ${r.delivery_status === 'failed' ? 'pill--bad' : ''}`}>notify: {r.delivery_status}</span>
          </p>
          <p className="muted">{INQUIRY_TOPIC_LABELS[r.topic as keyof typeof INQUIRY_TOPIC_LABELS] ?? r.topic}{r.service_id ? ` · ${r.service_id}` : ''}{r.preferred_date ? ` · ${r.preferred_date}` : ''}{r.guests ? ` · ${r.guests} people` : ''}</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
          <form action={updateInquiryAction} className="row">
            <input type="hidden" name="id" value={r.id} />
            <label>Status<select name="status" defaultValue={r.status}><option>new</option><option>in-progress</option><option>closed</option><option>spam</option></select></label>
            <label>Internal note<input name="note" defaultValue={r.internal_note ?? ''} /></label>
            <button className="btn">Update</button>
          </form>
          {can(u.role, 'inquiries.delete') && <form action={deleteInquiryAction}><input type="hidden" name="id" value={r.id} /><button className="btn btn--danger">Delete permanently</button></form>}
        </div>
      ))}
      {outbox.length > 0 && (
        <>
          <h2>Local mail sink (development only)</h2>
          <table><thead><tr><th>When</th><th>To</th><th>Subject</th><th>Body</th></tr></thead>
            <tbody>{outbox.map((m) => <tr key={m.id}><td>{new Date(m.created_at).toISOString()}</td><td>{m.recipient}</td><td>{m.subject}</td><td><pre>{m.body}</pre></td></tr>)}</tbody>
          </table>
        </>
      )}
    </>
  );
}
