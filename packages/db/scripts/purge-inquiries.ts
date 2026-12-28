/**
 * Deletes enquiries older than INQUIRY_RETENTION_DAYS (run daily by deploy/daily.sh). Without that value nothing is deleted:
 * how long personal data is kept is the owner's decision (the draft privacy text proposes 12 months = 365).
 * Usage: pnpm inquiries:purge [-- --dry-run]
 */
import { closePool, countOldInquiries, purgeOldInquiries } from '../src/index.ts';

const raw = process.env.INQUIRY_RETENTION_DAYS?.trim();
if (!raw) {
  console.log('INQUIRY_RETENTION_DAYS is not set — no enquiries deleted.');
} else if (!/^\d{1,5}$/.test(raw) || Number(raw) < 30) {
  console.error('INQUIRY_RETENTION_DAYS must be a whole number of days, at least 30. Nothing was deleted.');
  process.exitCode = 1;
} else {
  const n = process.argv.includes('--dry-run') ? await countOldInquiries(Number(raw)) : await purgeOldInquiries(Number(raw));
  console.log(`${process.argv.includes('--dry-run') ? 'Would delete' : 'Deleted'} ${n} enquiries older than ${raw} days.`);
}
await closePool();
