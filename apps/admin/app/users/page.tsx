import { listUsers } from '@destin/db';
import { requireUser } from '../../lib/auth';
import { ActionForm } from '../forms';
import { createUserAction, updateUserAction } from '../actions';

export default async function Users() {
  const me = await requireUser('users.manage');
  const users = await listUsers();
  return (
    <>
      <h1>Users</h1>
      <p className="muted">Roles: <b>owner</b> publishes, approves media rights, manages users and sign-offs · <b>editor</b> drafts content, uploads media, handles inquiries · <b>viewer</b> read-only content.</p>
      <table>
        <thead><tr><th>User</th><th>MFA</th><th>Last login</th><th>Role / status</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}<br /><span className="muted">{u.email}</span></td>
              <td>{u.totp_enabled ? <span className="pill pill--ok">on</span> : <span className="pill pill--warn">pending</span>}</td>
              <td>{u.last_login_at ? new Date(u.last_login_at).toISOString().slice(0, 16) : '—'}</td>
              <td>
                {u.id === me.id ? <span className="muted">{u.role} (you)</span> : (
                  <form action={updateUserAction} className="row">
                    <input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} aria-label={`Role for ${u.email}`}><option>owner</option><option>editor</option><option>viewer</option></select>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" name="disabled" defaultChecked={u.disabled} /> Disabled</label>
                    <button className="btn btn--ghost">Save</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="card">
        <h2>Add user</h2>
        <ActionForm action={createUserAction}>
          <div className="row">
            <label>Name<input name="name" /></label>
            <label>Email<input name="email" type="email" required /></label>
            <label>Role<select name="role" defaultValue="editor"><option>editor</option><option>viewer</option><option>owner</option></select></label>
            <label>Temporary password (≥12)<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
            <button className="btn">Create</button>
          </div>
        </ActionForm>
      </div>
    </>
  );
}
