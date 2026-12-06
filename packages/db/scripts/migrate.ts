import { migrate, closePool } from '../src/index.ts';
const applied = await migrate((s) => console.log(s));
console.log(applied.length ? `Applied ${applied.length} migration(s).` : 'Database is up to date.');
await closePool();
