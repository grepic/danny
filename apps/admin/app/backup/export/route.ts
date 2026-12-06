import { NextResponse } from 'next/server';
import { audit, exportBackup } from '@destin/db';
import { actor, requireUser } from '../../../lib/auth';

export async function GET() {
  const u = await requireUser('backup.run');
  const data = await exportBackup();
  await audit(actor(u), 'backup.export', null);
  return new NextResponse(JSON.stringify(data, null, 1), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="destin-content-${data.created_at.slice(0, 10)}.json"`, 'Cache-Control': 'no-store' },
  });
}
