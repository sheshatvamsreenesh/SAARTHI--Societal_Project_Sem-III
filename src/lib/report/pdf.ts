import 'server-only';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { AccountWorkspaceSnapshot } from '../../types/saarthi';
import { OVERALL_LABELS } from '../eligibility/engine';
import { accountSkillReport, formatDateTime, isEligibilityOutdated, latestChecks } from '../workspace/derive';
import { MIN_QUESTIONS_PER_SKILL } from '../assessment/policy';
import { isDemoListing } from '../opportunities/catalog';
import { RESUME_EVIDENCE_LABELS, SKILL_LEVELS } from '../skills/labels';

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
  /** Starts a new page when a block of this height would be split. */
  keepTogether(height: number) {
    this.ensure(height);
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
  const checks = latestChecks(snapshot);
  if (!checks.length) w.text('No eligibility checks yet.', { color: MUTED });
  for (const e of checks.slice(0, 12)) {
    w.text(`${e.opportunity?.title ?? 'Opportunity'} - ${e.opportunity?.company ?? ''}`, { bold: true, gap: 0 });
    w.text(
      `${OVERALL_LABELS[e.overall]}  |  ${e.metCount} found, ${e.missingCount} missing, ${e.unclearCount} unclear  |  ${formatDateTime(e.updatedAt)}${
        e.opportunity?.source === 'jooble' ? '  |  Live listing via Jooble' : isDemoListing(e.opportunity) ? '  |  Demo listing' : '  |  Posted on SAARTHI'
      }${isEligibilityOutdated(e, snapshot.resumes[0]?.id) ? '  |  Outdated: made with an earlier resume or older rules' : ''}`,
      { size: 9, color: MUTED, gap: 1 }
    );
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
      `${formatDateTime(a.submittedAt)}  |  ${a.moduleTitle}  |  ${a.score}/${a.total} (${Math.round(a.percentage ?? 0)}%)${a.autoSubmitted ? '  |  auto-submitted (time limit or interruptions)' : ''}`,
      { size: 9, gap: 1 }
    );
  }

  // Skills: the same list, order and statuses as the Skill Verification Report page.
  const skills = accountSkillReport(snapshot);
  w.heading('Skill report');
  w.text(
    SKILL_LEVELS.map((level) => `${level}: ${skills.filter((s) => s.demonstrationLevel === level).length}`).join('  |  '),
    { size: 9.5, bold: true }
  );
  w.text(`A skill needs at least ${MIN_QUESTIONS_PER_SKILL} answered questions before it gets a level; below that it shows Limited Evidence.`, { size: 8.5, color: MUTED });
  if (!skills.length) w.text('No skills yet. Upload a resume or take an assessment.', { color: MUTED });
  for (const level of SKILL_LEVELS) {
    for (const s of skills.filter((entry) => entry.demonstrationLevel === level)) {
      w.keepTogether(64);
      w.text(s.skill, { size: 10.5, bold: true, gap: 0 });
      w.text(`Status: ${s.demonstrationLevel}`, { size: 9, indent: 12, gap: 0 });
      w.text(`Resume evidence: ${RESUME_EVIDENCE_LABELS[s.resumeEvidence ?? 'none']}`, { size: 9, indent: 12, gap: 0 });
      w.text(`Questions attempted: ${s.questionsAttempted ?? 0}  |  Correct answers: ${s.correctAnswers ?? 0}`, { size: 9, indent: 12, gap: 0 });
      w.text(`Recommendation: ${s.recommendation ?? s.notes}`, { size: 9, indent: 12, gap: 5 });
    }
  }

  w.rule();
  w.text('Report job fraud at cybercrime.gov.in or call 1930. Never pay a fee to apply for a job.', { size: 8.5, color: MUTED });
  return doc.save();
}
