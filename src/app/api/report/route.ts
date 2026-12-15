import { NextResponse } from 'next/server';
import { buildProgressReport } from '../../../lib/report/pdf';
import { loadAccountWorkspace } from '../../../lib/workspace/account-data';
import { getAccountSession } from '../../../lib/workspace/session';

export const runtime = 'nodejs';

/**
 * Downloadable PDF progress report. Premium feature (Premium plan or an
 * unexpired trial): the plan is read from the database on every request,
 * never from the client.
 */
export async function GET() {
  const session = await getAccountSession();
  if (!session) {
    return NextResponse.json({ error: 'Please log in to download your report.' }, { status: 401 });
  }
  const snapshot = await loadAccountWorkspace(session.supabase, { userId: session.userId, email: session.email, fullName: '' });
  if (snapshot.loadError) {
    return NextResponse.json({ error: snapshot.loadError }, { status: 503 });
  }
  // snapshot.plan is read from the database on this request and includes an unexpired
  // trial, so an ended trial is refused here without any scheduled job.
  if (snapshot.plan !== 'premium') {
    return NextResponse.json(
      { error: 'The PDF report is a Premium feature. Start the 3-day free trial or upgrade in your dashboard.' },
      { status: 403 }
    );
  }
  const pdf = await buildProgressReport(snapshot);
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="SAARTHI-Report-${date}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
