import 'server-only';
import { unstable_cache } from 'next/cache';
import { getJoobleEndpoint, isJoobleConfigured } from '../config/jooble-env';
import { extractListingRequirements } from './requirements';
import { assessmentModuleFor, detectCategory } from './catalog';
import type { Opportunity, OpportunityType, WorkMode } from '../../types/saarthi';

/**
 * Jooble India integration (https://in.jooble.org/api/{key}).
 *
 * - Server-only: the key is part of the URL and never reaches the browser.
 * - Results are cached per (keywords, location) for 6 hours in the Next.js
 *   data cache, shared across requests and serverless instances.
 * - A per-instance daily cap and failure back-off protect the 100
 *   requests/day quota. Failures are never cached, so they retry later.
 */
export const JOOBLE_CACHE_SECONDS = 6 * 60 * 60;
const DAILY_UPSTREAM_CAP = 80;
const FAILURE_BACKOFF_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

interface JoobleJob {
  title?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  source?: string;
  type?: string;
  link?: string;
  company?: string;
  updated?: string;
  id?: string | number;
}

interface JoobleSearchResult {
  totalCount: number;
  jobs: JoobleJob[];
  fetchedAt: string;
}

export type JoobleFeedStatus = 'live' | 'not_configured' | 'unavailable' | 'quota_protected';

export interface JoobleFeed {
  status: JoobleFeedStatus;
  opportunities: Opportunity[];
  fetchedAt: string | null;
  totalCount: number;
  keywords: string;
  location: string;
  message: string;
}

// Per-instance guards (best effort; serverless instances do not share memory).
const usage = { day: '', count: 0 };
const failures = new Map<string, number>();

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function consumeQuota(): boolean {
  const day = todayKey();
  if (usage.day !== day) {
    usage.day = day;
    usage.count = 0;
  }
  if (usage.count >= DAILY_UPSTREAM_CAP) return false;
  usage.count += 1;
  return true;
}

export function normaliseSearch(value: string | null | undefined, max: number): string {
  return (value ?? '')
    .replace(/[\u0000-\u001f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .toLowerCase();
}

class QuotaProtectedError extends Error {}

async function requestJooble(keywords: string, location: string): Promise<JoobleSearchResult> {
  if (!consumeQuota()) throw new QuotaProtectedError('Daily Jooble request budget reached on this server.');
  const response = await fetch(getJoobleEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keywords, location, page: '1', ResultOnPage: '30' }),
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Jooble responded with HTTP ${response.status}`);
  const data = (await response.json()) as { totalCount?: number; jobs?: JoobleJob[] };
  return {
    totalCount: Number(data.totalCount) || 0,
    jobs: Array.isArray(data.jobs) ? data.jobs.slice(0, 50) : [],
    fetchedAt: new Date().toISOString(),
  };
}

const cachedJoobleSearch = unstable_cache(
  async (keywords: string, location: string) => requestJooble(keywords, location),
  ['jooble-india-search-v1'],
  { revalidate: JOOBLE_CACHE_SECONDS, tags: ['jooble'] }
);

/* ---------------------------- normalisation ---------------------------- */

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function cleanText(html: string | undefined): string {
  return (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#?\w+);/g, (m, code: string) => {
      if (ENTITIES[code]) return ENTITIES[code];
      if (code.startsWith('#')) {
        const n = Number(code.slice(1));
        return Number.isFinite(n) && n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : ' ';
      }
      return m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Like cleanText, but keeps the listing's paragraphs, line breaks and bullets. */
export function cleanDescription(html: string | undefined): string {
  return (html ?? '')
    .replace(/\r\n?/g, '\n')
    // A line break in the middle of a sentence is only wrapping, not structure.
    .replace(/([^\n.:;!?>])\n(?=[a-z])/g, '$1 ')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|ul|ol|h[1-6]|tr)>/gi, '\n')
    .split('\n')
    .map((line) => cleanText(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(^|\n)(• [^\n]*)\n+(?=• )/g, '$1$2\n')
    .trim();
}

const ACCENTS = ['#0788F9', '#0B6BCB', '#0E7490', '#2563EB', '#1D4ED8', '#0369A1', '#4F46E5', '#0F766E'];

function initials(company: string): string {
  const words = company.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const picked = words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return picked || 'JB';
}

function accentFor(text: string): string {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return ACCENTS[hash % ACCENTS.length];
}

function detectType(title: string, type: string): OpportunityType {
  const t = `${title} ${type}`;
  if (/apprentic/i.test(t)) return 'Apprenticeship';
  if (/intern/i.test(t)) return 'Internship';
  if (/trainee|graduate|fresher/i.test(t)) return 'Graduate Trainee';
  return 'Full-Time';
}

function detectWorkMode(text: string): WorkMode {
  if (/hybrid/i.test(text)) return 'Hybrid';
  if (/remote|work from home|\bwfh\b/i.test(text)) return 'Remote';
  if (/on[\s-]?site|in[\s-]?office|work from office|\bwfo\b/i.test(text)) return 'On-Site';
  return 'Not Specified';
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

function safeUrl(link: string | undefined): string | undefined {
  if (!link) return undefined;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Requirements stated in the listing description, classified by the listing's
 * own wording. The job title is never used: a "Frontend Engineer" title does
 * not mean React or TypeScript are required.
 */
function listingRequirements(summary: string) {
  const reqs = extractListingRequirements(summary);
  const skills = (level: 'mandatory' | 'preferred' | 'unclear') =>
    reqs.filter((r) => r.category === 'skill' && r.level === level).map((r) => r.requirement).slice(0, 15);
  const criteria = Array.from(new Set(reqs.filter((r) => r.category !== 'skill').map((r) => r.evidence))).slice(0, 8);
  return { mandatory: skills('mandatory'), preferred: skills('preferred'), mentioned: skills('unclear'), criteria };
}

export function normaliseJoobleJob(job: JoobleJob, ctx: { fetchedAt: string; keywords: string; location: string }): Opportunity | null {
  const title = cleanText(job.title);
  const rawId = String(job.id ?? '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (!title || !rawId) return null;
  const company = cleanText(job.company) || 'Company not disclosed';
  const summary = cleanDescription(job.snippet) || 'No description was provided in the listing. Open the original listing for full details.';
  const location = cleanText(job.location) || 'India';
  const category = detectCategory(title, summary);
  const salary = cleanText(job.salary);
  const updated = job.updated && !Number.isNaN(new Date(job.updated).getTime()) ? new Date(job.updated).toISOString() : undefined;
  const sourceName = cleanText(job.source) || 'Jooble';
  const stated = listingRequirements(cleanDescription(job.snippet));

  return {
    id: `jooble-${rawId}`,
    title,
    company,
    companyInitials: initials(company),
    companySector: 'Not stated in listing',
    companyAccent: accentFor(company),
    type: detectType(title, cleanText(job.type)),
    category,
    location,
    workMode: detectWorkMode(`${title} ${location} ${summary} ${job.type ?? ''}`),
    tabGroup: 'recent',
    postedLabel: updated ? `Jooble · Updated ${formatDate(updated)}` : 'Jooble listing',
    deadlineLabel: 'Deadline not stated',
    stipendOrCtc: salary || 'Salary not disclosed',
    summary,
    responsibilities: [],
    mandatorySkills: stated.mandatory,
    preferredSkills: stated.preferred,
    mentionedSkills: stated.mentioned,
    eligibilityCriteria: stated.criteria,
    applicationInstructions: [
      'Read the full listing on the original website before applying.',
      'Check your resume eligibility and take the skill assessment on SAARTHI.',
      'Apply only through the official employer or job-board link. Never pay to apply.',
    ],
    assessmentModuleId: assessmentModuleFor(title, category),
    source: 'jooble',
    sourceName,
    originalUrl: safeUrl(job.link),
    postedAt: updated,
    fetchedAt: ctx.fetchedAt,
    searchKeywords: ctx.keywords,
    searchLocation: ctx.location,
  };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Removes duplicates and listings unrelated to the search keywords. */
export function dedupeAndFilter(items: Opportunity[], keywords: string): Opportunity[] {
  const seen = new Set<string>();
  const tokens = norm(keywords).split(' ').filter((t) => t.length >= 3);
  const out: Opportunity[] = [];
  for (const item of items) {
    const keys = [item.id, norm(`${item.title}|${item.company}|${item.location}`), item.originalUrl ?? ''].filter(Boolean);
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    if (tokens.length) {
      const haystack = norm(`${item.title} ${item.summary} ${item.company}`);
      if (!tokens.some((t) => haystack.includes(t))) continue;
    }
    out.push(item);
  }
  return out;
}

export const DEFAULT_JOOBLE_KEYWORDS = 'internship';
export const DEFAULT_JOOBLE_LOCATION = 'india';

export async function getJoobleFeed(rawKeywords?: string | null, rawLocation?: string | null): Promise<JoobleFeed> {
  const keywords = normaliseSearch(rawKeywords, 80) || DEFAULT_JOOBLE_KEYWORDS;
  const location = normaliseSearch(rawLocation, 60) || DEFAULT_JOOBLE_LOCATION;
  const base = { keywords, location, opportunities: [] as Opportunity[], fetchedAt: null, totalCount: 0 };

  if (!isJoobleConfigured()) {
    return { ...base, status: 'not_configured', message: 'Live listings are not configured. Showing sample listings.' };
  }
  const key = `${keywords}|${location}`;
  const failedAt = failures.get(key);
  if (failedAt && Date.now() - failedAt < FAILURE_BACKOFF_MS) {
    return { ...base, status: 'unavailable', message: 'Live listings are temporarily unavailable. Showing sample listings.' };
  }

  try {
    const result = await cachedJoobleSearch(keywords, location);
    const ctx = { fetchedAt: result.fetchedAt, keywords, location };
    const normalised = result.jobs.map((job) => normaliseJoobleJob(job, ctx)).filter((o): o is Opportunity => o !== null);
    const opportunities = dedupeAndFilter(normalised, keywords === DEFAULT_JOOBLE_KEYWORDS ? '' : keywords);
    failures.delete(key);
    return {
      ...base,
      status: 'live',
      opportunities,
      fetchedAt: result.fetchedAt,
      totalCount: result.totalCount,
      message: opportunities.length ? '' : 'No live listings matched this search.',
    };
  } catch (error) {
    failures.set(key, Date.now());
    if (error instanceof QuotaProtectedError) {
      return { ...base, status: 'quota_protected', message: 'Live search limit reached for today. Showing sample listings.' };
    }
    return { ...base, status: 'unavailable', message: 'Live listings are temporarily unavailable. Showing sample listings.' };
  }
}

/** Finds a Jooble listing again from the (cached) search it came from. */
export async function findJoobleOpportunity(id: string, keywords?: string | null, location?: string | null): Promise<Opportunity | undefined> {
  const searches: [string | null | undefined, string | null | undefined][] = [[keywords, location]];
  if (keywords || location) searches.push([null, null]);
  for (const [k, l] of searches) {
    const feed = await getJoobleFeed(k, l);
    const match = feed.opportunities.find((o) => o.id === id);
    if (match) return match;
  }
  return undefined;
}
