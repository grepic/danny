import { evaluateReleaseGate, type BrandId } from '@destin/core';
import { approvedMediaCounts, canTakeInquiries, demoAssetCount, getPublishedOverrides, getSignoffs, listInquiries, mailMode, query } from '@destin/db';
import { requireUser, publicUrl } from '../lib/auth';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const u = await requireUser();
  const { denied } = await searchParams;
  const [media, signoffs, aloha, rb] = await Promise.all([approvedMediaCounts(), getSignoffs(), getPublishedOverrides('aloha'), getPublishedOverrides('rent-boats')]);
  const gate = evaluateReleaseGate({ overrides: { aloha, 'rent-boats': rb }, approvedMediaCount: media as Partial<Record<BrandId, number>>, demoAssetCount: await demoAssetCount(), env: process.env, signoffs });
  const newInq = (await listInquiries('all', 'new')).length;
  const failed = Number((await query<{ n: string }>("SELECT count(*) n FROM inquiries WHERE delivery_status='failed'")).rows[0]!.n);
  const passed = gate.checks.filter((c) => c.passed).length;
  return (
    <>
      <h1>Dashboard</h1>
      {denied && <p className="msg msg--err">Your role ({u.role}) does not allow that action.</p>}
      {failed > 0 && <p className="msg msg--err" role="alert">{failed} enquiry notification{failed === 1 ? ' was' : 's were'} not delivered by e-mail. <a href="/inquiries">Read the enquiries here</a> and check SMTP_URL and the recipients on the server.</p>}
      {process.env.DEPLOY_ENV === 'production' && !(canTakeInquiries('aloha') && canTakeInquiries('rent-boats')) && <p className="msg msg--err">The contact form is switched off on at least one site: SMTP_URL or its recipient (INQUIRY_RECIPIENT_…) is missing on the server.</p>}
      <div className="grid">
        <div className="card stat"><span className="muted">Release gate</span><b>{gate.releaseReady ? 'READY' : 'BLOCKED'}</b><span className="muted">{passed} / {gate.checks.length} checks pass</span></div>
        <div className="card stat"><span className="muted">New inquiries</span><b>{newInq}</b></div>
        <div className="card stat"><span className="muted">Approved photos</span><b>{(media.aloha ?? 0) + (media['rent-boats'] ?? 0)}</b><span className="muted">Aloha {media.aloha ?? 0} · Rent Boats {media['rent-boats'] ?? 0}</span></div>
        <div className="card stat"><span className="muted">Email delivery</span><b>{mailMode().toUpperCase()}</b><span className="muted">{mailMode() === 'sink' ? 'Local test capture only' : mailMode() === 'none' ? 'Not configured' : 'SMTP'}</span></div>
      </div>
      <h2>Sites</h2>
      <div className="card">
        <p>Aloha: <a href={publicUrl('aloha')}>{publicUrl('aloha')}</a> · Rent Boats: <a href={publicUrl('rent-boats')}>{publicUrl('rent-boats')}</a></p>
        <p className="muted">Production indexing stays disabled until every release-gate check passes and INDEXING_APPROVED=true is set by the owner.</p>
      </div>
      <h2>Blocking items</h2>
      <table>
        <thead><tr><th>Check</th><th>Requirement</th><th>Evidence</th></tr></thead>
        <tbody>
          {gate.checks.filter((c) => !c.passed).map((c) => <tr key={c.id}><td><code>{c.id}</code></td><td>{c.requirement}</td><td>{c.evidence}</td></tr>)}
        </tbody>
      </table>
    </>
  );
}
