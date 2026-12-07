import { evaluateReleaseGate, REQUIRED_SIGNOFFS, type BrandId } from '@destin/core';
import { approvedMediaCounts, demoAssetCount, can, getPublishedOverrides, getSignoffs, listSignoffs } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { signoffAction } from '../actions';

export default async function Signoffs() {
  const u = await requireUser();
  const [media, signoffs, list, aloha, rb] = await Promise.all([approvedMediaCounts(), getSignoffs(), listSignoffs(), getPublishedOverrides('aloha'), getPublishedOverrides('rent-boats')]);
  const gate = evaluateReleaseGate({ overrides: { aloha, 'rent-boats': rb }, approvedMediaCount: media as Partial<Record<BrandId, number>>, demoAssetCount: await demoAssetCount(), env: process.env, signoffs });
  const byKey = Object.fromEntries(list.map((s) => [s.key, s]));
  return (
    <>
      <h1>Release gate</h1>
      <p>Status: {gate.releaseReady ? <span className="pill pill--ok">READY</span> : <span className="pill pill--bad">BLOCKED</span>} — public launch and indexing stay disabled while any item fails.</p>
      <h2>Owner sign-offs</h2>
      <table>
        <thead><tr><th>Item</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          {REQUIRED_SIGNOFFS.map((k) => (
            <tr key={k}>
              <td><code>{k}</code></td>
              <td>{byKey[k] ? <>Signed {new Date(byKey[k].signed_at).toISOString().slice(0, 10)} by {byKey[k].email}<br /><span className="muted">{byKey[k].note}</span></> : <span className="pill pill--warn">missing</span>}</td>
              <td>
                {can(u.role, 'signoff.record') && (
                  <form action={signoffAction} className="row">
                    <input type="hidden" name="key" value={k} />
                    {byKey[k] ? <button className="btn btn--ghost" name="revoke" value="1">Revoke</button> : <><label>Evidence / note<input name="note" required /></label><button className="btn">Record sign-off</button></>}
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>All checks</h2>
      <table>
        <thead><tr><th>Check</th><th>Requirement</th><th>Result</th></tr></thead>
        <tbody>{gate.checks.map((c) => <tr key={c.id}><td><code>{c.id}</code></td><td>{c.requirement}</td><td><span className={`pill ${c.passed ? 'pill--ok' : 'pill--bad'}`}>{c.passed ? 'pass' : 'blocked'}</span> <span className="muted">{c.evidence}</span></td></tr>)}</tbody>
      </table>
    </>
  );
}
