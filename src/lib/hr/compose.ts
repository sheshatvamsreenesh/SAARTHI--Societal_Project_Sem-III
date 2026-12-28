import { isPastDeadline } from '../dates';
import { PAY_PERIODS, type CompanyOpportunityRow, type OpportunityStatus } from './types';

/**
 * Structured posting fields and the text students read. The readable text
 * ("₹20,000 per month", "2–4 years") stays in the original columns, so
 * postings created before the structured fields keep working unchanged.
 */

/** Digits with optional ₹ / commas / range, e.g. "20000", "₹ 20,000", "3,00,000 - 4,50,000". */
const NUMERIC_AMOUNT = /^(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d+)?(?:\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*[\d,]+(?:\.\d+)?)?$/i;

export function isNumericAmount(amount: string): boolean {
  return NUMERIC_AMOUNT.test(amount.trim()) && /\d/.test(amount);
}

function rupees(part: string): string {
  const value = Number(part.replace(/[^\d.]/g, ''));
  return Number.isFinite(value) ? `₹${value.toLocaleString('en-IN')}` : part.trim();
}

export function composePay(amount: string, period: string): string {
  const clean = amount.trim();
  if (!clean) return '';
  const shown = isNumericAmount(clean) ? clean.split(/\s*(?:-|–|to)\s*/i).filter(Boolean).map(rupees).join(' – ') : clean;
  if (!period) return shown;
  return period === 'one-time' ? `${shown} (one-time)` : `${shown} ${period}`;
}

/** Splits the text of an older posting; wording that does not fit stays whole in the amount. */
export function splitPay(text: string): { amount: string; period: string } {
  const clean = text.trim();
  for (const period of PAY_PERIODS) {
    const match = new RegExp(`^(.*?)\\s*(?:\\(${period}\\)|${period})$`, 'i').exec(clean);
    if (match && match[1].trim()) return { amount: match[1].trim(), period };
  }
  return { amount: clean, period: '' };
}

const plural = (n: number) => `year${n === 1 ? '' : 's'}`;

export function composeExperience(min: number | null, max: number | null): string {
  if (min === null && max === null) return '';
  if ((min ?? 0) === 0 && max === 0) return 'Freshers';
  if (max === null) return min === 0 ? 'Freshers and above' : `${min}+ ${plural(min!)}`;
  if (min === null || min === 0) return `0–${max} years`;
  return min === max ? `${min} ${plural(min)}` : `${min}–${max} years`;
}

export function splitExperience(text: string): { min: number | null; max: number | null } {
  const range = /^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)$/i.exec(text.trim());
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const from = /^(\d+(?:\.\d+)?)\s*\+\s*(?:years?|yrs?)$/i.exec(text.trim());
  if (from) return { min: Number(from[1]), max: null };
  return /^freshers?$/i.test(text.trim()) ? { min: 0, max: 0 } : { min: null, max: null };
}

export type OpportunityDisplayStatus = OpportunityStatus | 'expired';

export const OPPORTUNITY_STATUS_LABELS: Record<OpportunityDisplayStatus, string> = {
  draft: 'Draft', published: 'Published', closed: 'Closed', expired: 'Expired',
};

/** A published role whose deadline has passed is Expired: hidden from students and closed to applications. */
export function displayStatus(row: Pick<CompanyOpportunityRow, 'status' | 'application_deadline'>, now: Date = new Date()): OpportunityDisplayStatus {
  return row.status === 'published' && isPastDeadline(row.application_deadline, now) ? 'expired' : row.status;
}
