import 'server-only';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { storageRoot } from '@destin/db';

/** Seconds after which visitors and search engines should try again. */
export const RETRY_AFTER = '900';

/** Switched by deploy/maintenance.sh with an empty file in the media folder, which all three apps share. No restart needed. */
export async function inMaintenance(): Promise<boolean> {
  return stat(/*turbopackIgnore: true*/ join(storageRoot(), 'maintenance')).then(() => true, () => false);
}
