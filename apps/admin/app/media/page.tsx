import { photoSourceShortlist, slotsFor, type BrandId } from '@destin/core';
import { can, listAssets, query } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { ActionForm } from '../forms';
import { assignMediaSlot, removeMedia, setMediaRights, updateMediaMeta, uploadMedia } from '../actions';

const OWNERS: Record<BrandId, string[]> = {
  aloha: ['Aloha Pontoon Rentals', 'Marina Cafe'],
  'rent-boats': ['Rent Boats Destin FL', 'Aloha Pontoon Rentals', 'Double Fun Watersports', 'Black Diamond Fishing Charters', 'Marina Cafe'],
};

export default async function Media({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const u = await requireUser('media.upload');
  const brand: BrandId = (await searchParams).brand === 'rent-boats' ? 'rent-boats' : 'aloha';
  const assets = await listAssets(brand);
  const assigned = Object.fromEntries((await query<{ slot: string; asset_id: string }>('SELECT slot, asset_id FROM media_slot_assignments')).rows.map((r) => [r.slot, r.asset_id]));
  const approver = can(u.role, 'media.approve');
  const approved = assets.filter((a) => a.rights_status === 'approved');
  return (
    <>
      <h1>Media library</h1>
      <p className="muted">Only genuine photos of the named operator’s own boats, dock or partner service — with written usage permission. No AI, stock, competitor or screenshot imagery. Originals are preserved privately; the sites serve stripped, resized AVIF/WebP/JPEG variants only after rights approval.</p>
      <div className="tabs">{(['aloha', 'rent-boats'] as const).map((b) => <a key={b} href={`/media?brand=${b}`} aria-current={b === brand ? 'page' : undefined}>{b}</a>)}</div>

      <div className="card">
        <h2>Upload</h2>
        <ActionForm action={uploadMedia} encType="multipart/form-data">
          <input type="hidden" name="brand" value={brand} />
          <div className="row">
            <label>Image (JPEG/PNG/WebP, ≥800 px, ≤15 MB)<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></label>
            <label>Shows boats/place of<select name="subjectOwner">{OWNERS[brand].map((o) => <option key={o}>{o}</option>)}</select></label>
            <label>Photographer / credit<input name="ownerCredit" required /></label>
          </div>
          <div className="row">
            <label>Source &amp; permission (who supplied it)<input name="sourceDescription" required /></label>
            <label>Date taken (if verified)<input type="date" name="capturedOn" /></label>
            <label>Location<input name="location" placeholder="e.g. Destin Harbor dock" /></label>
          </div>
          <label>Alt text (describe what is visible)<input name="alt" maxLength={250} /></label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" name="own" value="yes" /> I confirm this is an original photo of the named business’s own boat or location — not AI-generated, stock or a competitor’s image.</label>
          <p><button className="btn">Upload</button></p>
        </ActionForm>
      </div>

      <h2>Library ({assets.length})</h2>
      {assets.length === 0 && <p className="muted">No assets yet. The sites show clearly labelled placeholders until approved originals are uploaded.</p>}
      {assets.map((a) => {
        const thumb = a.variants.find((v) => v.format === 'jpg');
        return (
          <div className="card" key={a.id}>
            <div className="row" style={{ alignItems: 'start' }}>
              {thumb && <img className="thumb" src={`/asset/${a.id}/${thumb.file}`} alt={a.alt || 'Uploaded image (no alt text yet)'} />}
              <div style={{ flex: 1 }}>
                <p><b>{a.original_filename}</b> · {a.width}×{a.height} · {(a.bytes / 1024).toFixed(0)} KB · <span className={`pill ${a.rights_status === 'approved' ? 'pill--ok' : a.rights_status === 'rejected' ? 'pill--bad' : 'pill--warn'}`}>{a.rights_status}</span></p>
                <p className="muted">Subject: {a.subject_owner} · Credit: {a.owner_credit} · Source: {a.source_description}{a.rights_evidence ? ` · Evidence: ${a.rights_evidence}` : ''}</p>
                <form action={updateMediaMeta} className="row">
                  <input type="hidden" name="id" value={a.id} />
                  <label>Alt text<input name="alt" defaultValue={a.alt} /></label>
                  <label>Focal X (0–1)<input name="focalX" type="number" step="0.05" min="0" max="1" defaultValue={a.focal_x} /></label>
                  <label>Focal Y (0–1)<input name="focalY" type="number" step="0.05" min="0" max="1" defaultValue={a.focal_y} /></label>
                  <label>Location<input name="location" defaultValue={a.location ?? ''} /></label>
                  <label>Date<input name="capturedOn" type="date" defaultValue={a.captured_on ?? ''} /></label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" name="socialApproved" defaultChecked={a.social_approved} /> Approved for social/OG use</label>
                  <button className="btn btn--ghost">Save details</button>
                </form>
                {approver && (
                  <ActionForm action={setMediaRights} className="row">
                    <input type="hidden" name="id" value={a.id} />
                    <label>Rights evidence (licence, email date, signed release)<input name="evidence" defaultValue={a.rights_evidence ?? ''} /></label>
                    <label>Status<select name="status" defaultValue={a.rights_status}><option>pending</option><option>approved</option><option>rejected</option></select></label>
                    <button className="btn">Update rights</button>
                  </ActionForm>
                )}
                {approver && <form action={removeMedia}><input type="hidden" name="id" value={a.id} /><button className="btn btn--danger">Delete asset</button></form>}
              </div>
            </div>
          </div>
        );
      })}

      {approver && (
        <>
          <h2>Page image slots</h2>
          <p className="muted">Each slot accepts only approved images of its eligible owner(s).</p>
          <table>
            <thead><tr><th>Slot</th><th>Eligible</th><th>Assigned</th></tr></thead>
            <tbody>
              {slotsFor(brand).map((s) => (
                <tr key={s.slot}>
                  <td><code>{s.slot}</code><br /><span className="muted">{s.category}</span></td>
                  <td>{s.eligible_owners.join(', ')}</td>
                  <td>
                    <ActionForm action={assignMediaSlot} className="row">
                      <input type="hidden" name="slot" value={s.slot} />
                      <select name="assetId" defaultValue={assigned[s.slot] ?? ''} aria-label={`Image for ${s.slot}`}>
                        <option value="">— placeholder —</option>
                        {approved.filter((a) => s.eligible_owners.includes(a.subject_owner)).map((a) => <option key={a.id} value={a.id}>{a.original_filename}</option>)}
                      </select>
                      <button className="btn btn--ghost">Set</button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>Photos to request from owners</h2>
      <p className="muted">Discovery links from the v0.21 audit. Do not download or reuse — ask the business/photographer for originals and permission.</p>
      <table>
        <thead><tr><th>Source</th><th>Status</th></tr></thead>
        <tbody>
          {photoSourceShortlist.filter((p) => p.brand === brand).map((p) => (
            <tr key={p.title + p.source_url}><td><a href={p.source_url} rel="noopener noreferrer" target="_blank">{p.title}</a></td><td className="muted">{p.status}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
