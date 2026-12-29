import { NextResponse } from 'next/server';
import { createCandidateResumeUrl } from '../../../../../lib/hr/data';
import { getHrState } from '../../../../../lib/hr/session';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Opens a candidate's resume PDF for an approved recruiter of the company they applied to. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { 'Cache-Control': 'no-store' };
  const state = await getHrState();
  if (state.kind === 'signed_out') return NextResponse.json({ error: 'Please log in.' }, { status: 401, headers });
  if (state.kind !== 'account' || !state.status.approved) return NextResponse.json({ error: 'Not allowed.' }, { status: 403, headers });
  const { id } = await params;
  const url = UUID.test(id) ? await createCandidateResumeUrl(state.supabase, id) : null;
  // Same answer for a missing file and another company's candidate.
  if (!url) return NextResponse.json({ error: 'Resume not available.' }, { status: 404, headers });
  return NextResponse.redirect(url, { status: 302, headers });
}
