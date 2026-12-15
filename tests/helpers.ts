import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { assertReadableText, extractPdfText } from '../src/lib/resume/extract';
import { normaliseResumeText, parseResumeText } from '../src/lib/resume/parse';
import type { Opportunity, ParsedResume } from '../src/types/saarthi';

/** Fixed reference date so "expected" years and "Present" durations are deterministic. */
export const NOW = new Date('2026-12-15T00:00:00Z');

export function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))));
}

/** The same pipeline as the upload route: extract → normalise → reject unreadable → parse. */
export async function parsePdf(bytes: Uint8Array): Promise<{ text: string; parsed: ParsedResume }> {
  const extracted = await extractPdfText(bytes);
  const text = normaliseResumeText(extracted.text);
  assertReadableText(text);
  return { text, parsed: parseResumeText(text, { now: NOW }) };
}

/** Builds a simple text PDF; each string is one line, '' adds a gap. */
export async function textPdf(lines: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  let y = 800;
  for (const line of lines) {
    if (line) page.drawText(line, { x: 40, y, size: 10, font });
    y -= 14;
  }
  return doc.save();
}

/** A blank page: a PDF with no text layer. */
export async function blankPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  return doc.save();
}

// 2×2 grey PNG, standing in for a scanned page image.
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAAAAABX3VL4AAAADklEQVR4nGNoaGBoaAAABgYCASzBUNcAAAAASUVORK5CYII=';

/** An image-only page, like a scanned resume. */
export async function scannedPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const image = await doc.embedPng(Buffer.from(PNG_BASE64, 'base64'));
  const page = doc.addPage([595, 842]);
  page.drawImage(image, { x: 0, y: 0, width: 595, height: 842 });
  return doc.save();
}

export function opportunity(partial: Partial<Opportunity>): Opportunity {
  return {
    id: 'test-opportunity',
    title: 'Test Role',
    company: 'Test Company',
    companyInitials: 'TC',
    companySector: 'Software',
    companyAccent: '#0788F9',
    type: 'Internship',
    category: 'Software Development',
    location: 'India',
    workMode: 'Remote',
    tabGroup: 'recent',
    postedLabel: 'Test',
    deadlineLabel: 'Test',
    stipendOrCtc: 'Test',
    summary: '',
    responsibilities: [],
    mandatorySkills: [],
    preferredSkills: [],
    eligibilityCriteria: [],
    applicationInstructions: [],
    assessmentModuleId: '',
    source: 'sample',
    ...partial,
  };
}

/** A live-listing (Jooble-style) opportunity: requirements come from the description text only. */
export function liveListing(title: string, summary: string): Opportunity {
  return opportunity({ id: `jooble-test-${title.length}`, title, summary, source: 'jooble' });
}
