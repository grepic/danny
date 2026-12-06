import { writeFile, mkdir } from 'node:fs/promises';
import { exportBackup, closePool } from '../src/index.ts';
const data = await exportBackup();
await mkdir('backups', { recursive: true });
const file = `backups/destin-content-${data.created_at.replace(/[:.]/g, '-')}.json`;
await writeFile(file, JSON.stringify(data, null, 1), { mode: 0o600 });
console.log(`Wrote ${file}`);
await closePool();
