import { NextResponse } from 'next/server';
import { loadPublishedCompanyOpportunities } from '../../../../lib/hr/public';

/**
 * Opportunities published on SAARTHI by manually approved companies.
 * Listing fields and the company's public name only; no applicant data.
 */
export async function GET() {
  const opportunities = await loadPublishedCompanyOpportunities();
  return NextResponse.json({ opportunities }, { headers: { 'Cache-Control': 'private, no-store' } });
}
