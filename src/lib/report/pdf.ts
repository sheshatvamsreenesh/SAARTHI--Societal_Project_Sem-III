import 'server-only';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { AccountWorkspaceSnapshot } from '../../types/saarthi';
import { OVERALL_LABELS, requiredSkillMatch } from '../eligibility/engine';
import { accountSkillReport, formatDateTime } from '../workspace/derive';
import { SAMPLE_LEARNING_RESOURCES } from '../../data/demoData';

const BLUE = rgb(0.027, 0.533, 0.976);
const INK = rgb(0.063, 0.094, 0.125);
const MUTED = rgb(0.396, 0.443, 0.49);

/** Standard PDF fonts only support WinAnsi characters; replace anything else. */
function ascii(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/₹/g, 'Rs.')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7E]/g, '');
}

class Writer {
  private page: PDFPage;
  private y = 0;
  constructor(private doc: PDFDocument, private font: PDFFont, private bold: PDFFont) {
    this.page = this.newPage();
  }
  private newPage() {
    const page = this.doc.addPage([595.28, 841.89]);
    this.y = 800;
    this.page = page;
    return page;
  }
  private ensure(height: number) {
    if (this.y - height < 48) this.newPage();
  }
  private wrap(text: string, size: number, width: number, font: PDFFont) {
    const words = ascii(text).split(/\s+/);
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  text(text: string, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) {
    const size = opts.size ?? 10;
    const font = opts.bold ? this.bold : this.font;
    const x = 48 + (opts.indent ?? 0);
    for (const line of this.wrap(text, size, 595.28 - x - 48, font)) {
      this.ensure(size + 4);
      this.page.drawText(line, { x, y: this.y, size, font, color: opts.color ?? INK });
      this.y -= size + 4;
    }
    this.y -= opts.gap ?? 2;
  }
  heading(text: string) {
    this.ensure(40);
    this.y -= 8;
    this.text(text, { size: 13, bold: true, color: BLUE, gap: 4 });
  }
  rule() {
    this.ensure(10);
    this.page.drawLine({ start: { x: 48, y: this.y }, end: { x: 547, y: this.y }, thickness: 0.6, color: rgb(0.9, 0.93, 0.96) });
    this.y -= 10;
  }
}

export async function buildProgressReport(snapshot: AccountWorkspaceSnapshot): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('SAARTHI Skill & Eligibility Report');
  doc.setProducer('SAARTHI');
  const w = new Writer(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
  const p = snapshot.profile;

  w.text('SAARTHI', { size: 20, bold: true, color: BLUE, gap: 0 });
  w.text('Skill Verification & Eligibility Report', { size: 14, bold: true, gap: 6 });
  w.text(`Student: ${p.fullName || 'Not provided'}  |  Email: ${p.email}`, { color: MUTED });
  w.text(`Education: ${[p.degree, p.branch, p.institution].filter(Boolean).join(', ') || 'Not provided'}`, { color: MUTED });
  w.text(`Generated: ${formatDateTime(new Date().toISOString())} IST  |  Plan: ${snapshot.planAccess?.source === 'trial' ? 'Premium trial' : snapshot.plan === 'premium' ? 'Premium (demo)' : 'Free'}`, { color: MUTED, gap: 6 });
  w.text(
    'This report summarises resume-based eligibility checks and SAARTHI assessment results. It is not an employer decision and does not guarantee shortlisting.',
    { size: 9, color: MUTED }
  );
  w.rule();

  // Eligibility
  w.heading('Eligibility checks');
  if (!snapshot.eligibility.length) w.text('No eligibility checks yet.', { color: MUTED });
  for (const e of snapshot.eligibility.slice(0, 12)) {
    const match = requiredSkillMatch(e.requirements);
    w.text(`${e.opportunity?.title ?? 'Opportunity'} - ${e.opportunity?.company ?? ''}`, { bold: true, gap: 0 });
    w.text(
      `${OVERALL_LABELS[e.overall]}  |  ${e.metCount} found, ${e.missingCount} missing, ${e.unclearCount} unclear  |  ${formatDateTime(e.updatedAt)}${
        e.opportunity?.source === 'jooble' ? '  |  Live listing via Jooble' : e.opportunity?.source === 'company' ? '  |  Posted on SAARTHI by the company' : '  |  Sample listing'
      }`,
      { size: 9, color: MUTED, gap: 1 }
    );
    if (match.percent !== null) {
      w.text(`Required skills matched: ${match.matched.length} of ${match.total} (${match.percent}%)${match.missing.length ? `. Not found: ${match.missing.join(', ')}` : ''}`, { size: 9, bold: true, gap: 1 });
    }
    for (const r of e.requirements.filter((r) => r.kind !== 'criterion' || r.blocking).slice(0, 10)) {
      const clarified = e.clarifications[r.id] ? ` (clarified by student: ${e.clarifications[r.id]})` : '';
      w.text(`${r.status.toUpperCase()}: ${r.requirement}${r.evidence ? ` - evidence: "${r.evidence}"` : ''}${clarified}`, { size: 8.5, indent: 12, gap: 0 });
    }
    w.text('', { gap: 4 });
  }

  // Assessments
  w.heading('Assessment attempts');
  const submitted = snapshot.attempts.filter((a) => a.status === 'submitted');
  if (!submitted.length) w.text('No assessments submitted yet.', { color: MUTED });
  for (const a of submitted.slice(0, 20)) {
    w.text(
      `${formatDateTime(a.submittedAt)}  |  ${a.moduleTitle}  |  ${a.score}/${a.total} (${Math.round(a.percentage ?? 0)}%)${a.autoSubmitted ? '  |  auto-submitted at time limit' : ''}`,
      { size: 9, gap: 1 }
    );
  }

  // Skills
  const skills = accountSkillReport(snapshot);
  const demonstrated = skills.filter((s) => s.demonstrationLevel === 'Demonstrated');
  const improve = skills.filter((s) => s.demonstrationLevel === 'Needs Improvement');
  w.heading('Demonstrated skills');
  w.text(demonstrated.length ? demonstrated.map((s) => `${s.skill} (${s.observedAccuracyLabel})`).join('; ') : 'None yet.', { size: 9.5 });
  w.heading('Improvement areas');
  if (!improve.length) w.text('None identified from submitted assessments.', { size: 9.5 });
  for (const s of improve) {
    const resources = SAMPLE_LEARNING_RESOURCES.filter((r) => r.targetSkills.some((t) => t.toLowerCase() === s.skill.toLowerCase())).slice(0, 2);
    w.text(`${s.skill}: ${s.observedAccuracyLabel}. ${resources.length ? `Suggested: ${resources.map((r) => `${r.title} (${r.referenceUrl})`).join('; ')}` : 'Suggested: NPTEL (nptel.ac.in) or SWAYAM (swayam.gov.in) courses.'}`, { size: 9 });
  }
  const notAssessed = skills.filter((s) => s.demonstrationLevel === 'Not Assessed');
  if (notAssessed.length) {
    w.heading('Listed in resume, not yet assessed');
    w.text(notAssessed.map((s) => s.skill).join(', '), { size: 9.5 });
  }

  w.rule();
  w.text('Report job fraud at cybercrime.gov.in or call 1930. Never pay a fee to apply for a job.', { size: 8.5, color: MUTED });
  return doc.save();
}
