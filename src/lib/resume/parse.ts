import type { ParsedResume, ResumeEducationEntry } from '../../types/saarthi';
import { extractSkills } from '../skills/taxonomy';

/**
 * Rule-based resume parser. It only reports what is literally present in the
 * extracted text, and keeps the source line as evidence. Nothing is invented.
 */

const SECTION_HEADINGS: { key: Section; pattern: RegExp }[] = [
  { key: 'education', pattern: /^(education(al)?( background| qualifications?| details)?|academic( details| qualifications?| background| profile)?|qualifications?)\s*:?$/i },
  { key: 'skills', pattern: /^((technical|key|core|professional)\s+)?skills?( (and|&) (tools|technologies|competencies))?( summary)?\s*:?$|^(technical\s+)?competencies\s*:?$|^tools( (and|&) technologies)?\s*:?$/i },
  { key: 'experience', pattern: /^((work|professional|industry|relevant)\s+)?experience\s*:?$|^internships?( experience)?\s*:?$|^employment( history)?\s*:?$|^work history\s*:?$/i },
  { key: 'projects', pattern: /^((academic|personal|key|major|selected)\s+)?projects?\s*:?$/i },
  { key: 'other', pattern: /^(certifications?|achievements?|awards?|extra[- ]?curricular( activities)?|hobbies|interests|languages?|declaration|personal (details|information)|summary|profile|objective|career objective|about me|positions? of responsibility|publications?|courses?|coursework|references?)\s*:?$/i },
];

type Section = 'header' | 'education' | 'skills' | 'experience' | 'projects' | 'other';

const DEGREE_PATTERN =
  /\b(b\.?\s?tech|b\.?\s?e\.?(?=[\s,(]|$)|m\.?\s?tech|m\.?\s?e\.?(?=[\s,(]|$)|bca|mca|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|bba|mba|b\.?\s?a\.?(?=[\s,(]|$)|m\.?\s?a\.?(?=[\s,(]|$)|bachelor(?:'s)?(?: of)?|master(?:'s)?(?: of)?|ph\.?\s?d|diploma|post[\s-]?graduate|pgdm|higher secondary|senior secondary|hsc|ssc|class (?:x|xii|10|12)(?:th)?|(?:10|12)th|intermediate|cbse|icse)\b/i;
const INSTITUTION_PATTERN = /\b(universit(y|ies)|college|institute|iit|nit|iiit|bits|school|vidyalaya|academy|polytechnic)\b/i;
const YEAR_PATTERN = /\b(19[89]\d|20[0-4]\d)\b/g;
const GRADE_PATTERN = /\b(?:cgpa|gpa|cpi|sgpa)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(\d{1,2}))?|\b(\d{2}(?:\.\d{1,2})?)\s?%/i;

const INDIAN_CITIES = [
  'Bengaluru', 'Bangalore', 'Mumbai', 'Pune', 'Hyderabad', 'Chennai', 'New Delhi', 'Delhi', 'Noida', 'Gurugram', 'Gurgaon',
  'Kolkata', 'Ahmedabad', 'Jaipur', 'Kochi', 'Chandigarh', 'Indore', 'Lucknow', 'Bhopal', 'Nagpur', 'Coimbatore',
  'Visakhapatnam', 'Vijayawada', 'Thiruvananthapuram', 'Mysuru', 'Mysore', 'Surat', 'Vadodara', 'Nashik', 'Patna',
  'Bhubaneswar', 'Guwahati', 'Dehradun', 'Ranchi', 'Raipur', 'Madurai', 'Mangaluru', 'Warangal', 'Tirupati', 'Navi Mumbai', 'Thane',
];

function clip(line: string, max = 180): string {
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/** Normalises raw PDF text: removes control characters and collapses spacing inside lines. */
export function normaliseResumeText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[\t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function toLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^[\s•▪●◦·\-–*]+/, '').trim())
    .filter(Boolean);
}

function splitSections(lines: string[]): Record<Section, string[]> {
  const sections: Record<Section, string[]> = { header: [], education: [], skills: [], experience: [], projects: [], other: [] };
  let current: Section = 'header';
  for (const line of lines) {
    const heading = line.length <= 48 ? SECTION_HEADINGS.find((h) => h.pattern.test(line.replace(/[|:]+$/, '').trim())) : undefined;
    if (heading) {
      current = heading.key;
      continue;
    }
    sections[current].push(line);
  }
  return sections;
}

function findName(headerLines: string[]): string {
  for (const line of headerLines.slice(0, 6)) {
    if (/@|\d{3}|resume|curriculum|vitae|http|linkedin|github/i.test(line)) continue;
    const words = line.split(/\s+/);
    if (words.length >= 2 && words.length <= 5 && words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w))) {
      return line;
    }
  }
  return '';
}

function findLocation(lines: string[]): string {
  for (const line of lines) {
    const labelled = line.match(/^(?:location|address|city|current location)\s*[:\-]\s*(.{2,80})$/i);
    if (labelled) return clip(labelled[1], 80);
  }
  for (const line of lines.slice(0, 15)) {
    for (const city of INDIAN_CITIES) {
      const re = new RegExp(`\\b${city.replace(/\s+/g, '\\s+')}\\b(?:\\s*,\\s*[A-Z][A-Za-z ]{2,30})?`, 'i');
      const m = line.match(re);
      if (m) return m[0].trim();
    }
  }
  return '';
}

function parseEducation(sectionLines: string[], allLines: string[]): ResumeEducationEntry[] {
  const source = sectionLines.length ? sectionLines : allLines;
  const entries: ResumeEducationEntry[] = [];
  for (let i = 0; i < source.length && entries.length < 6; i += 1) {
    const line = source[i];
    if (!DEGREE_PATTERN.test(line)) continue;
    const window = [source[i - 1] ?? '', line, source[i + 1] ?? '', source[i + 2] ?? ''];
    const institutionLine = [line, window[2], window[0], window[3]].find((l) => INSTITUTION_PATTERN.test(l)) ?? '';
    const years = [line, window[2], window[3]].join(' ').match(YEAR_PATTERN) ?? [];
    const gradeSource = [line, window[2], window[3]].find((l) => GRADE_PATTERN.test(l)) ?? '';
    const grade = gradeSource.match(GRADE_PATTERN);
    entries.push({
      degree: clip(line, 120),
      institution: institutionLine && institutionLine !== line ? clip(institutionLine, 120) : INSTITUTION_PATTERN.test(line) ? clip(line, 120) : '',
      graduationYear: years.length ? years.sort().at(-1)! : '',
      cgpaOrGrade: grade ? (grade[1] ? `${grade[1]}${grade[2] ? ` / ${grade[2]}` : ''} CGPA` : `${grade[3]}%`) : '',
      evidence: clip([line, window[2]].filter(Boolean).join(' · ')),
    });
    // Skip lines already consumed as institution/grade context.
    if (window[2] && (INSTITUTION_PATTERN.test(window[2]) || GRADE_PATTERN.test(window[2])) && !DEGREE_PATTERN.test(window[2])) i += 1;
  }
  return entries;
}

function bulletItems(lines: string[], max: number): string[] {
  return lines
    .filter((l) => l.length >= 12)
    .slice(0, max)
    .map((l) => clip(l, 200));
}

export function parseResumeText(rawText: string): ParsedResume {
  const text = normaliseResumeText(rawText);
  const lines = toLines(text);
  const sections = splitSections(lines);
  const letters = (text.match(/[A-Za-z]/g) ?? []).length;
  const textQuality: ParsedResume['textQuality'] = text.length >= 150 && letters / Math.max(text.length, 1) > 0.45 ? 'good' : 'low';

  const email = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? '';
  const phone =
    text.match(/(?:\+91[\s-]?)?(?:\(?0\)?[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/)?.[0]?.trim() ??
    text.match(/\+\d{1,3}[\s-]?\d{3,5}[\s-]?\d{3,5}[\s-]?\d{0,5}/)?.[0]?.trim() ??
    '';

  return {
    candidateName: findName(sections.header.length ? sections.header : lines),
    email,
    phone,
    location: findLocation(lines),
    education: parseEducation(sections.education, lines),
    skills: extractSkills(text),
    experience: bulletItems(sections.experience, 8),
    projects: bulletItems(sections.projects, 8),
    textQuality,
    characterCount: text.length,
  };
}
