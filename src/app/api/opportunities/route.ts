import { NextResponse, type NextRequest } from 'next/server';
import { getJoobleFeed } from '../../../lib/opportunities/jooble';

/**
 * Server-side Jooble India search. The API key never leaves the server.
 * Results are cached (see lib/opportunities/jooble.ts); the response always
 * reports when the listings were fetched so the UI never implies real-time data.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q');
  const l = request.nextUrl.searchParams.get('l');
  const feed = await getJoobleFeed(q, l);
  return NextResponse.json(feed, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
