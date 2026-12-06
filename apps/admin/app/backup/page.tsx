import { requireUser } from '../../lib/auth';
import { ActionForm } from '../forms';
import { restoreAction } from '../actions';

export default async function Backup() {
  await requireUser('backup.run');
  return (
    <>
      <h1>Backup &amp; restore</h1>
      <div className="card">
        <h2>Export editorial data</h2>
        <p className="muted">Content overrides and history, media metadata, slot assignments and sign-offs (JSON). Media files live in MEDIA_STORAGE_DIR and users/inquiries in the database — back those up with the documented pg_dump + file sync procedure (docs/OPERATIONS.md).</p>
        <a className="btn" href="/backup/export">Download backup</a>
      </div>
      <div className="card">
        <h2>Restore</h2>
        <ActionForm action={restoreAction} encType="multipart/form-data">
          <div className="row">
            <label>Backup file<input type="file" name="file" accept="application/json" required /></label>
            <label>Type RESTORE to confirm<input name="confirm" autoComplete="off" required /></label>
            <button className="btn btn--danger">Replace editorial data</button>
          </div>
        </ActionForm>
      </div>
    </>
  );
}
