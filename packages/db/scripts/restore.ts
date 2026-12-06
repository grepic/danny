import { readFile } from 'node:fs/promises';
import { restoreBackup, closePool } from '../src/index.ts';
const file = process.argv[2];
if (!file) {
  console.error('Usage: pnpm db:restore <backup.json>');
  process.exit(1);
}
const counts = await restoreBackup(JSON.parse(await readFile(file, 'utf8')));
console.log('Restored', counts);
await closePool();
