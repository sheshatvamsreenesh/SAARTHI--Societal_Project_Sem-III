import type {
  EducationLevel,
  EvidenceMatch,
  ParsedResume,
  ResumeCertificationEntry,
  ResumeEducationEntry,
  ResumeEvidenceSource,
  ResumeExperienceEntry,
  ResumeProjectEntry,
  ResumeSkillEvidence,
  SkillProficiency,
} from '../../types/saarthi';
import { canonicalSkill, findSkillDefinition, findSkillMentions, SKILL_CATEGORY_LABELS, type SkillCategory } from '../skills/taxonomy';

/**
 * Section-aware, rule-based resume parser (V3).
 *
 * It only reports what is literally present in the extracted text and keeps
 * the original lines as evidence. Nothing is invented. Institutions are
 * always attached to a qualification and never become qualifications.
 */

export const RESUME_PARSER_VERSION = 4;

type Section = 'header' | 'summary' | 'education' | 'skills' | 'experience' | 'projects' | 'certifications' | 'other';

const SECTION_HEADINGS: { key: Section; pattern: RegExp }[] = [
  { key: 'education', pattern: /^(education(al)?(\s+(background|qualifications?|details))?|academic(s|\s+(details|qualifications?|background|profile|record))?|(educational\s+)?qualifications?|education\s*(&|and)\s*qualifications?)$/i },
  { key: 'skills', pattern: /^((technical|key|core|professional|relevant|it|computer|soft|interpersonal|other)\s+)?skills?(\s*(&|and)\s*(tools|technologies|competencies|interests|abilities))?(\s+summary)?$|^(technical\s+)?(competencies|proficiencies)$|^(tools|technologies)(\s*(&|and)\s*(technologies|tools))?$|^tech(nical)?\s+stack$/i },
  { key: 'experience', pattern: /^((work|professional|industry|relevant|internship)\s+)?experiences?$|^internships?(\s+experience)?$|^employment(\s+history)?$|^work\s+history$|^experience\s*(&|and)\s*internships?$/i },
  { key: 'projects', pattern: /^((academic|personal|key|major|selected|technical|notable)\s+)?projects?(\s*(&|and)\s*(research|publications))?$/i },
  { key: 'certifications', pattern: /^(certifications?|certificates?|licenses?\s*(&|and)\s*certifications?|courses?\s*(&|and)\s*certifications?|(professional\s+)?certifications?\s*(&|and|,|\/)\s*(courses?|trainings?|achievements?|learning|coursework|workshops?|awards?)|(online\s+)?courses?(\s*(&|and)\s*(trainings?|learning|workshops?))?|trainings?(\s*(&|and)\s*(certifications?|courses?|workshops?|learning))?|(continuous|ongoing|online|additional)\s+learning|learning\s*(&|and)\s*certifications?)$/i },
  { key: 'summary', pattern: /^(summary|profile|professional\s+summary|career\s+objective|objective|about\s+me|profile\s+summary)$/i },
  { key: 'other', pattern: /^((additional|other|general)\s+(information|info|details)|miscellaneous|strengths?|soft\s+skills\s*(&|and)\s*languages|languages\s*(&|and)\s*(interests|hobbies)|(hobbies|interests)\s*(&|and)\s*(languages|interests|hobbies|activities)|(achievements?|activities)\s*(&|and)\s*(activities|achievements?|awards?|leadership)|languages\s+(spoken|proficiency)|achievements?|awards?(\s*(&|and)\s*achievements?)?|extra[-\s]?curricular(\s+activities)?|co[-\s]?curricular(\s+activities)?|hobbies|interests|languages(\s+known)?|declaration|personal\s+(details|information|profile)|positions?\s+of\s+responsibility|leadership|volunteer(ing)?(\s+experience)?|publications?|relevant\s+coursework|coursework|references?|activities)$/i },
];

/** Headings that may carry content on the same line ("Technical Skills: Python, Java"). */
const INLINE_HEADING = /^((?:technical|key|core)\s+skills|skills|certifications?)\s*[:\-–]\s*(.+)$/i;

/** Spoken languages ("Languages: English, Hindi") are personal information, never a skill or a project. */
const SPOKEN_LANGUAGES = /\b(english|hindi|telugu|tamil|kannada|malayalam|marathi|gujarati|bengali|punjabi|odia|assamese|urdu|sanskrit|konkani|french|german|spanish|japanese)\b/i;
const INLINE_OTHER = /^(additional\s+(?:information|details)|hobbies|interests|languages(?:\s+(?:known|spoken))?|strengths?)\s*[:\-–]\s*(.+)$/i;

/** Wording that says a skill is still being learned. "Machine Learning: …" is a skill label, not a cue. */
const LEARNING_CUE =
  /\b(?:currently|presently|actively|now)\s+(?:learning|studying|exploring|pursuing)\b|(?<!\b(?:machine|deep|reinforcement|supervised|transfer|e|online)[\s-])\blearning\s*[:–-]\s|\b(?:started|beginning|keen\s+on|interested\s+in|planning\s+on)\s+learning\b|\blearning\s+(?:the\s+)?(?:basics|fundamentals)\b|\bin[\s-]progress\b|\(\s*(?:learning|ongoing|pursuing|currently\s+learning)\s*\)/i;

export function isLearningText(text: string): boolean {
  return LEARNING_CUE.test(text);
}

const SECTION_LABELS: Record<Section, string> = {
  header: 'Header',
  summary: 'Summary',
  education: 'Education',
  skills: 'Technical Skills',
  experience: 'Work Experience',
  projects: 'Projects',
  certifications: 'Certifications',
  other: 'Other',
};

/* ----------------------------- Patterns ----------------------------- */

const QUALIFICATION_PATTERN =
  /(?<![A-Za-z])(b\.?\s?tech|b\.\s?e\.?|be(?=\s+(?:in|\(|-|–))|m\.?\s?tech|m\.\s?e\.?|bca|mca|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|bba|mba|b\.\s?a\.?|m\.\s?a\.?|b\.?\s?des|m\.?\s?des|b\.?\s?pharm|ll\.?\s?b|bachelor(?:'s|s)?(?:\s+of)?|master(?:'s|s)?(?:\s+of)?|ph\.?\s?d|doctorate|diploma|post[\s-]?graduate|pgdm|pgdba|higher\s+secondary|senior\s+secondary|secondary\s+school\s+certificate|hsc|ssc|sslc|puc|pre[-\s]university|intermediate|matriculation|class\s+(?:x|xii|10|12)(?:th)?|(?:10|12)(?:th)?\s+(?:standard|grade|class|std)|(?:x|xii)(?:th)?\s+(?:standard|class|std)|(?:10|12)th|grade\s+(?:10|12))(?![A-Za-z])/i;

const DISCIPLINE_CONTINUATION =
  /^((?:and\s+)?(?:Engineering|Science|Sciences|Technology|Applications|Communication|Systems|Management|Commerce|Studies|Design|Instrumentation)(?:\s+(?:and|&)\s+[A-Z][a-z]+)*)\b\s*[,|–-]?\s*/;

const INSTITUTION_PATTERN =
  /\b(universit(?:y|ies)|college|institute|institution|iit|nit|iiit|bits|school|vidyalaya|vidyalayam|vidyapeeth|academy|polytechnic|campus|kendriya|public\s+school|high\s+school)\b/i;

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const YEAR = '(?:19[89]\\d|20[0-4]\\d)';
const DATE = `(?:${MONTH}\\s*,?\\s*${YEAR}|\\d{1,2}\\s*/\\s*${YEAR}|${YEAR})`;
const OPEN_END = '(?:present|current(?:ly)?|now|ongoing|till\\s+date|to\\s+date)';
const DATE_RANGE = new RegExp(`(${DATE})\\s*(?:–|-|—|to|until)\\s*(${DATE}|${OPEN_END})`, 'i');
/** "May – July 2026" */
const MONTH_RANGE_ONE_YEAR = new RegExp(`(${MONTH})\\s*(?:–|-|—|to)\\s*(${MONTH})\\s*,?\\s*(${YEAR})`, 'i');
const YEAR_GLOBAL = new RegExp(`(?<![\\d.])${YEAR}(?![\\d.])`, 'g');
const EXPECTED_PATTERN = /\b(expected|pursuing|ongoing|present|current(?:ly)?|anticipated|to\s+be\s+completed)\b/i;

const CGPA_LABEL_FIRST = /\b(?:c\.?\s?g\.?\s?p\.?\s?a|s\.?g\.?p\.?a|gpa|cpi|grade\s+point(?:\s+average)?)\b\s*(?:of|:|-|–|=)?\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:\/\s*(\d{1,2}(?:\.\d{1,2})?)|out\s+of\s+(\d{1,2}(?:\.\d{1,2})?))?/i;
const CGPA_VALUE_FIRST = /(?<![\d.])(\d{1,2}\.\d{1,2})\s*(?:\/\s*(\d{1,2}(?:\.\d{1,2})?))?\s*(?:cgpa|gpa|cpi)\b/i;
const PERCENT_SIGN = /(?<![\d.])(\d{2,3}(?:\.\d{1,2})?)\s*%/;
const PERCENT_LABEL = /\b(?:percentage|aggregate|marks|score)\b\s*(?:of|:|-|–|=)?\s*(\d{2,3}(?:\.\d{1,2})?)\s*(?:%|percent)?/i;

const ROLE_WORDS =
  /\b(intern(?:ship)?|developer|engineer|analyst|designer|manager|associate|trainee|consultant|lead|executive|assistant|specialist|coordinator|volunteer|member|head|fellow|researcher|programmer|architect|administrator|tester|scientist|apprentice|freelancer?|representative|officer|president|secretary|tutor|teaching assistant)\b/i;

const ACTION_START =
  /^(built|developed|designed|created|implemented|improved|collaborated|worked|led|managed|wrote|tested|integrated|optimi[sz]ed|reduced|increased|analy[sz]ed|maintained|assisted|participated|contributed|deployed|configured|automated|migrated|conducted|prepared|handled|supported|used|using|responsible|achieved|delivered|organi[sz]ed|coordinated|researched|trained|mentored|added|enabled|made|helped|performed|documented|engineered|launched|refactored|set up|established|ensured|planned|presented|wrote|a|an|the|this|it|my|our|in|on|for|with)\b/i;

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh',
];

const INDIAN_CITIES = [
  'Bengaluru', 'Bangalore', 'Mumbai', 'Pune', 'Hyderabad', 'Chennai', 'New Delhi', 'Delhi', 'Noida', 'Gurugram', 'Gurgaon',
  'Kolkata', 'Ahmedabad', 'Jaipur', 'Kochi', 'Chandigarh', 'Indore', 'Lucknow', 'Bhopal', 'Nagpur', 'Coimbatore',
  'Visakhapatnam', 'Vijayawada', 'Thiruvananthapuram', 'Mysuru', 'Mysore', 'Surat', 'Vadodara', 'Nashik', 'Patna',
  'Bhubaneswar', 'Guwahati', 'Dehradun', 'Ranchi', 'Raipur', 'Madurai', 'Mangaluru', 'Warangal', 'Tirupati', 'Navi Mumbai', 'Thane',
];

const PLACE_PATTERN = new RegExp(`\\b(${[...INDIAN_CITIES, ...INDIAN_STATES, 'India'].map((p) => p.replace(/\s+/g, '\\s+')).join('|')})\\b`, 'i');

/* ----------------------------- Helpers ------------------------------ */

function clip(line: string, max = 200): string {
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

function tidy(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/^[\s,;:|–—-]+|[\s,;:|–—-]+$/g, '').trim();
}

/** Normalises raw PDF text: control characters, ligatures, odd spaces and bullets. */
export function normaliseResumeText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[  -   　]/g, ' ')
    .replace(/[​-‍﻿]/g, '')
    .replace(/ﬀ/g, 'ff')
    .replace(/ﬁ/g, 'fi')
    .replace(/ﬂ/g, 'fl')
    .replace(/ﬃ/g, 'ffi')
    .replace(/ﬄ/g, 'ffl')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑−]/g, '-')
    .split('\n')
    .map((line) => line.replace(/[\t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const BULLET = /^[\s•▪●◦·‣∙○■□➢➤►▸\-–*]+/;
const CONTACT_START = /^(?:e-?mail\b|[\w.+-]+@|https?:|www\.|linkedin\.com|github\.com)/i;
const DANGLING_END = /(?:\b(?:and|of|in|&|with|for|the|to|at|on|using)|[,&/(–-])$/i;

/** Splits into trimmed lines and re-joins lines that were wrapped by the PDF layout. */
function toLines(text: string): string[] {
  const raw = text
    .split('\n')
    .map((l) => l.replace(BULLET, '').trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const line of raw) {
    const prev = out[out.length - 1];
    // A contact line ("asha@gmail.com | …") is never the rest of the line above, which is often the name.
    if (prev !== undefined && !isHeadingLine(prev) && !isHeadingLine(line) && !CONTACT_START.test(line)) {
      // "develop-" + "ment"  → "development"
      if (/[a-z]-$/.test(prev) && /^[a-z]/.test(line)) {
        out[out.length - 1] = prev.slice(0, -1) + line;
        continue;
      }
      // A line ending mid-phrase, or a continuation starting in lower case.
      if (DANGLING_END.test(prev) || (/^[a-z(]/.test(line) && !/[.:;!?]$/.test(prev))) {
        out[out.length - 1] = `${prev} ${line}`;
        continue;
      }
    }
    out.push(line);
  }
  return out;
}

function headingKey(line: string): Section | undefined {
  const cleaned = line.replace(/[|:]+$/, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length > 48) return undefined;
  return SECTION_HEADINGS.find((h) => h.pattern.test(cleaned))?.key;
}

function isHeadingLine(line: string): boolean {
  return Boolean(headingKey(line)) || INLINE_HEADING.test(line);
}

function splitSections(lines: string[]): { sections: Record<Section, string[]>; found: Section[] } {
  const sections: Record<Section, string[]> = {
    header: [], summary: [], education: [], skills: [], experience: [], projects: [], certifications: [], other: [],
  };
  const found: Section[] = [];
  let current: Section = 'header';
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const key = headingKey(line);
    if (key && current === 'skills' && /^languages$/i.test(line.replace(/[|:]+$/, '').trim()) && !SPOKEN_LANGUAGES.test(lines[i + 1] ?? '')) {
      continue; // "Languages" as a group label inside the skills section
    }
    if (key) {
      current = key;
      if (!found.includes(key)) found.push(key);
      continue;
    }
    const personal = line.match(INLINE_OTHER);
    if (personal && (!/^languages/i.test(personal[1]) || SPOKEN_LANGUAGES.test(personal[2]))) {
      sections.other.push(line);
      if (current === 'projects' || current === 'experience' || current === 'certifications') current = 'other';
      continue;
    }
    const inline = line.match(INLINE_HEADING);
    if (inline && (/certif/i.test(inline[1]) || (current !== 'projects' && current !== 'experience'))) {
      current = /certif/i.test(inline[1]) ? 'certifications' : 'skills';
      if (!found.includes(current)) found.push(current);
      sections[current].push(inline[2].trim());
      continue;
    }
    sections[current].push(line);
  }
  return { sections, found };
}

/* --------------------------- Personal details -------------------------- */

function findName(headerLines: string[]): string {
  for (const line of headerLines.slice(0, 8)) {
    const candidate = line.split(/\s*[|•]\s*/)[0].trim();
    if (/@|\d{3}|resume|curriculum|vitae|http|linkedin|github|www\./i.test(candidate)) continue;
    const words = candidate.split(/\s+/);
    if (words.length >= 2 && words.length <= 5 && words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w)) && !PLACE_PATTERN.test(candidate) && !headingKey(candidate)) {
      return candidate;
    }
  }
  return '';
}

function findLocation(lines: string[], headerLines: string[]): string {
  for (const line of lines) {
    const labelled = line.match(/^(?:location|address|city|current\s+location)\s*[:\-–]\s*(.{2,80})$/i);
    if (labelled) return clip(tidy(labelled[1]), 80);
  }
  for (const line of headerLines.slice(0, 10)) {
    for (const part of line.split(/\s*[|•·]\s*|\s{3,}/)) {
      if (/@|\d{4,}|http|www\.|\.com|linkedin|github/i.test(part)) continue;
      if (PLACE_PATTERN.test(part) && part.length <= 80) return tidy(part);
    }
  }
  return '';
}

function findUrl(text: string, host: RegExp): string {
  const m = text.match(host);
  return m ? m[0].replace(/[).,;]+$/, '') : '';
}

function findPortfolio(text: string): string {
  const candidates = text.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:dev|me|io|app|tech|site|in|com|net|org|xyz|page)(?:\/[^\s|,;]*)?/gi) ?? [];
  for (const raw of candidates) {
    const url = raw.replace(/[).,;]+$/, '');
    if (/linkedin\.com|github\.com|gmail\.com|yahoo\.|outlook\.|hotmail\.|rediffmail\./i.test(url)) continue;
    if (/^[bm]\.tech$/i.test(url)) continue; // the degree, not a .tech site
    const index = text.indexOf(raw);
    if (index > 0 && text[index - 1] === '@') continue; // part of an email address
    if (/^(?:https?:\/\/|www\.)/i.test(url) || /\.(?:dev|me|io|app|tech|site|page)\b/i.test(url) || /(?:vercel\.app|netlify\.app|github\.io)/i.test(url)) {
      return url;
    }
  }
  return '';
}

/* ------------------------------ Education ------------------------------ */

function levelOf(text: string): EducationLevel {
  if (/ph\.?\s?d|doctorate/i.test(text)) return 'doctorate';
  if (/(?<![a-z])(m\.?\s?tech|m\.\s?e\.?|mca|m\.?\s?sc|m\.?\s?com|mba|m\.\s?a\.?|m\.?\s?des|master|post[\s-]?graduate|pgdm|pgdba)(?![a-z])/i.test(text)) return 'postgraduate';
  if (/(?<![a-z])(b\.?\s?tech|b\.\s?e\.?|be|bca|b\.?\s?sc|b\.?\s?com|bba|b\.\s?a\.?|b\.?\s?des|b\.?\s?pharm|ll\.?\s?b|bachelor)(?![a-z])/i.test(text)) return 'undergraduate';
  if (/diploma|polytechnic/i.test(text)) return 'diploma';
  if (/xii|12(?:th)?|higher\s+secondary|senior\s+secondary|hsc|puc|pre[-\s]university|intermediate/i.test(text)) return 'class_xii';
  if (/(?<![a-z])(x|10(?:th)?)(?![a-z0-9])|secondary\s+school\s+certificate|ssc|sslc|matriculation/i.test(text)) return 'class_x';
  return 'other';
}

/** Removes date, grade and "(Expected)" text, leaving the descriptive part of a line. */
function stripDatesAndGrades(line: string): string {
  return tidy(
    line
      .replace(DATE_RANGE, ' ')
      .replace(MONTH_RANGE_ONE_YEAR, ' ')
      .replace(CGPA_LABEL_FIRST, ' ')
      .replace(CGPA_VALUE_FIRST, ' ')
      .replace(PERCENT_LABEL, ' ')
      .replace(PERCENT_SIGN, ' ')
      .replace(new RegExp(`\\(?\\b(?:${MONTH}\\s*)?${YEAR}\\b\\)?`, 'gi'), ' ')
      .replace(/\(\s*(?:expected|pursuing|ongoing|present)\s*\)|\b(?:expected|pursuing)\b/gi, ' ')
      .replace(/\(\s*\)/g, ' ')
      .replace(/\s*\|\s*$/, '')
  );
}

/** A line that names an institution but no qualification (after the institution's own name is set aside). */
function splitInstitution(line: string): { institution: string; rest: string } | null {
  if (!INSTITUTION_PATTERN.test(line)) return null;
  const parts = line.split(/\s*,\s*|\s+\|\s+|\s+[–—]\s+|\s+-\s+/);
  const index = parts.findIndex((p) => INSTITUTION_PATTERN.test(p));
  if (index < 0) return null;
  return {
    institution: tidy(stripDatesAndGrades(parts[index])),
    rest: parts.filter((_, i) => i !== index).join(', '),
  };
}

function isQualificationLine(line: string): boolean {
  const inst = splitInstitution(line);
  const remainder = inst ? inst.rest : line;
  return QUALIFICATION_PATTERN.test(remainder);
}

function readGrades(text: string): { cgpa: string; percentage: string } {
  let cgpa = '';
  const labelled = text.match(CGPA_LABEL_FIRST);
  const valueFirst = text.match(CGPA_VALUE_FIRST);
  if (labelled) {
    const scale = labelled[2] ?? labelled[3];
    if (Number(labelled[1]) <= Number(scale ?? 10)) cgpa = scale ? `${labelled[1]}/${scale}` : labelled[1];
  } else if (valueFirst) {
    cgpa = valueFirst[2] ? `${valueFirst[1]}/${valueFirst[2]}` : valueFirst[1];
  }
  let percentage = '';
  const label = text.match(PERCENT_LABEL);
  const sign = text.match(PERCENT_SIGN);
  const value = label?.[1] ?? sign?.[1];
  if (value && Number(value) <= 100 && !/^(19|20)\d\d$/.test(value)) percentage = `${value}%`;
  return { cgpa, percentage };
}

function readYears(text: string, now: Date): { start: string; end: string; expected: boolean } {
  const withoutGrades = text.replace(CGPA_LABEL_FIRST, ' ').replace(CGPA_VALUE_FIRST, ' ').replace(PERCENT_LABEL, ' ').replace(PERCENT_SIGN, ' ');
  const years = (withoutGrades.match(YEAR_GLOBAL) ?? []).map(Number);
  const openEnded = new RegExp(`${YEAR}\\s*(?:–|-|—|to)\\s*${OPEN_END}`, 'i').test(withoutGrades);
  if (!years.length) return { start: '', end: '', expected: EXPECTED_PATTERN.test(text) };
  const start = years.length > 1 || openEnded ? String(Math.min(...years)) : '';
  const end = openEnded && years.length === 1 ? '' : String(Math.max(...years));
  const expected = EXPECTED_PATTERN.test(withoutGrades) || (end !== '' && Number(end) > now.getFullYear());
  return { start, end, expected };
}

function splitDegree(text: string): { qualification: string; specialization: string } {
  const cleaned = tidy(text.replace(/\s*\|\s*/g, ' '));
  const paren = cleaned.match(/^(.*?)\s*\(([^)]{2,80})\)\s*(.*)$/);
  if (paren && QUALIFICATION_PATTERN.test(paren[1]) && !/cbse|icse|state\s+board/i.test(paren[2])) {
    return { qualification: tidy(paren[1]), specialization: tidy(`${paren[2]} ${paren[3]}`) };
  }
  const m = cleaned.match(/^(.*?)\s+(?:in|[–—:]|-|,)\s+(.+)$/i);
  if (m && QUALIFICATION_PATTERN.test(m[1])) return { qualification: tidy(m[1]), specialization: tidy(m[2]) };
  return { qualification: cleaned, specialization: '' };
}

function parseEducation(lines: string[], now: Date): ResumeEducationEntry[] {
  type Group = { qLine: string; extra: string[]; institution: string; instLocation: string; instLine: string };
  const groups: Group[] = [];
  const pendingInstitutions: { name: string; rest: string; line: string }[] = [];
  const preDetails: string[] = [];

  for (const line of lines) {
    if (isQualificationLine(line)) {
      const inst = splitInstitution(line);
      const group: Group = { qLine: inst ? inst.rest : line, extra: [], institution: inst?.institution ?? '', instLocation: '', instLine: inst ? line : '' };
      if (!group.institution && pendingInstitutions.length) {
        const p = pendingInstitutions.shift()!;
        group.institution = p.name;
        group.instLocation = p.rest;
        group.instLine = p.line;
      }
      if (!groups.length && preDetails.length) group.extra.push(...preDetails.splice(0));
      groups.push(group);
      continue;
    }
    const inst = splitInstitution(line);
    const open = groups[groups.length - 1];
    if (inst) {
      if (open && !open.institution) {
        open.institution = inst.institution;
        open.instLocation = inst.rest;
        open.instLine = line;
      } else {
        pendingInstitutions.push({ name: inst.institution, rest: inst.rest, line });
      }
      continue;
    }
    if (open) open.extra.push(line);
    else preDetails.push(line);
  }
  // Institutions that never met a qualification keep their information without pretending to be one.
  for (const p of pendingInstitutions) {
    groups.push({ qLine: '', extra: [], institution: p.name, instLocation: p.rest, instLine: p.line });
  }

  // A discipline wrapped onto the next line ("B.Tech in Electronics and Communication" / "Engineering, 2021 - 2025").
  for (const g of groups) {
    const next = g.extra[0];
    const wrap = next?.match(DISCIPLINE_CONTINUATION);
    if (g.qLine && wrap && /\b(?:in|of)\s+[A-Z]/.test(g.qLine) && !new RegExp(`${wrap[1]}\\s*$`, 'i').test(g.qLine)) {
      g.qLine = `${g.qLine} ${wrap[1]}`;
      g.extra[0] = next.slice(wrap[0].length);
    }
  }

  const entries: ResumeEducationEntry[] = [];
  for (const g of groups) {
    // Lines after the qualification that carry only dates/grades/board belong to it; longer prose is ignored.
    const details = g.extra.filter((l) => l.length <= 120).slice(0, 3);
    const block = [g.qLine, g.instLine, ...details].filter(Boolean).join(' | ');
    const { cgpa, percentage } = readGrades(block);
    const { start, end, expected } = readYears(block, now);
    const degreeText = stripDatesAndGrades(g.qLine).replace(/\b(?:cgpa|gpa|percentage|cpi)\s*[:\-–]?\s*$/i, '').trim();
    const { qualification, specialization } = splitDegree(degreeText);
    const location = tidy(stripDatesAndGrades(g.instLocation).replace(/\b(?:cgpa|gpa|percentage|cpi|marks|aggregate)\b\s*[:\-–]?/gi, ' '));
    entries.push({
      degree: degreeText,
      qualification,
      specialization,
      level: levelOf(degreeText || g.institution),
      institution: g.institution,
      location: PLACE_PATTERN.test(location) || location.split(/\s+/).length <= 4 ? location : '',
      startYear: start,
      graduationYear: end,
      expected,
      cgpa,
      percentage,
      cgpaOrGrade: cgpa ? `CGPA ${cgpa}` : percentage,
      evidence: clip([g.qLine && g.instLine !== g.qLine ? g.qLine : '', g.instLine, ...details.filter((d) => /\d/.test(d))].filter(Boolean).join(' · ')),
    });
  }

  // Remove duplicates (same qualification and institution).
  const seen = new Set<string>();
  return entries.filter((e) => {
    const key = `${e.degree.toLowerCase().replace(/[^a-z0-9]/g, '')}|${e.institution.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 8);
}

/* ----------------------------- Date ranges ----------------------------- */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function parseDatePoint(text: string, now: Date): { year: number; month: number | null } | null {
  const t = text.trim().toLowerCase();
  if (new RegExp(`^${OPEN_END}$`, 'i').test(t)) return { year: now.getFullYear(), month: now.getMonth() };
  const slash = t.match(/^(\d{1,2})\s*\/\s*(\d{4})$/);
  if (slash) return { year: Number(slash[2]), month: Math.min(Math.max(Number(slash[1]) - 1, 0), 11) };
  const mm = t.match(new RegExp(`^(${MONTH})\\s*,?\\s*(${YEAR})$`, 'i'));
  if (mm) return { year: Number(mm[2]), month: MONTHS.indexOf(mm[1].slice(0, 3).toLowerCase()) };
  const y = t.match(new RegExp(`^(${YEAR})$`));
  if (y) return { year: Number(y[1]), month: null };
  return null;
}

function readDuration(line: string, now: Date): { text: string; months: number | null } | null {
  const oneYear = line.match(MONTH_RANGE_ONE_YEAR);
  if (oneYear) {
    const a = MONTHS.indexOf(oneYear[1].slice(0, 3).toLowerCase());
    const b = MONTHS.indexOf(oneYear[2].slice(0, 3).toLowerCase());
    return { text: tidy(oneYear[0]), months: b >= a ? b - a + 1 : null };
  }
  const range = line.match(DATE_RANGE);
  if (!range) return null;
  const from = parseDatePoint(range[1], now);
  const to = parseDatePoint(range[2], now);
  let months: number | null = null;
  if (from && to && from.month !== null && to.month !== null) {
    const diff = (to.year - from.year) * 12 + (to.month - from.month) + 1;
    months = diff > 0 && diff < 600 ? diff : null;
  }
  return { text: tidy(range[0]), months };
}

/* ------------------------ Experience & projects ------------------------ */

function looksLikeHeading(line: string): boolean {
  if (line.length > 110 || /[.!?]$/.test(line)) return false;
  if (!/^[A-Z0-9"']/.test(line)) return false;
  if (ACTION_START.test(line)) return false;
  return line.split(/\s+/).length <= 16;
}

/** Splits a section into entries: each starts at a heading-like line (or a line with dates). */
function splitEntries(lines: string[], now: Date): { header: string[]; body: string[] }[] {
  const entries: { header: string[]; body: string[] }[] = [];
  let current: { header: string[]; body: string[] } | null = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const hasDates = Boolean(readDuration(line, now));
    const heading = looksLikeHeading(line) || (hasDates && line.length <= 140);
    if (heading && current && current.body.length === 0 && current.header.length < 3 && !(hasDates && current.header.some((h) => readDuration(h, now)))) {
      current.header.push(line);
      continue;
    }
    if (heading && (!current || current.body.length > 0 || current.header.length >= 3 || hasDates || /\s[–—|-]\s/.test(line))) {
      current = { header: [line], body: [] };
      entries.push(current);
      continue;
    }
    if (!current) {
      current = { header: [], body: [] };
      entries.push(current);
    }
    current.body.push(line);
  }
  return entries.filter((e) => e.header.length || e.body.length);
}

function skillsIn(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) for (const m of findSkillMentions(line)) if (!out.includes(m.skill)) out.push(m.skill);
  return out;
}

function parseExperience(lines: string[], now: Date): ResumeExperienceEntry[] {
  const entries: ResumeExperienceEntry[] = [];
  for (const e of splitEntries(lines, now)) {
    if (!e.header.length) continue;
    let duration = '';
    let months: number | null = null;
    const parts: string[] = [];
    for (const h of e.header) {
      const d = readDuration(h, now);
      if (d && !duration) {
        duration = d.text;
        months = d.months;
      }
      const rest = stripDatesAndGrades(h);
      if (rest) parts.push(...rest.split(/\s+\|\s+|\s+[–—]\s+|\s+-\s+|\s+at\s+|\s+@\s+/i).map(tidy).filter(Boolean));
    }
    let title = parts.find((p) => ROLE_WORDS.test(p)) ?? '';
    const others = parts.filter((p) => p !== title);
    let companyPart = others[0] ?? '';
    if (!title && parts.length) {
      title = parts[0];
      companyPart = parts[1] ?? '';
    }
    // "Acme Software Pvt Ltd, Pune" → company + location.
    const companyBits = companyPart.split(/\s*,\s*/);
    const company = tidy(companyBits[0] ?? '');
    const location = tidy(companyBits.slice(1).join(', ')) || tidy(others.slice(1).find((p) => PLACE_PATTERN.test(p)) ?? '');
    const techLines = [...e.header, ...e.body];
    entries.push({
      title: clip(title, 100),
      company: clip(company, 100),
      location: clip(location, 80),
      duration,
      months,
      responsibilities: e.body.map((l) => clip(l)).slice(0, 8),
      technologies: skillsIn(techLines),
      evidence: clip(e.header.join(' · ')),
    });
  }
  return entries.slice(0, 10);
}

/** Reads an explicit technology list: "Tech Stack: …", "(React, Node.js)", or a trailing "React, JavaScript, CSS". */
function explicitTechList(line: string): { techs: string[]; rest: string } | null {
  const labelled = line.match(/^(.*?)\b(?:tech(?:nology|nologies)?\s*stack|technologies(?:\s+used)?|tools(?:\s+used)?|built\s+with|stack|tech)\s*[:\-–]\s*(.+)$/i);
  if (labelled) return { techs: listSkills(labelled[2]), rest: tidy(labelled[1]) };
  const paren = line.match(/^(.*)\(([^)]+)\)\s*$/);
  if (paren) {
    const techs = listSkills(paren[2]);
    if (techs.length >= 1 && techs.length >= paren[2].split(/[,|/]/).length - 1) return { techs, rest: tidy(paren[1]) };
  }
  const pipe = line.split(/\s+\|\s+/);
  if (pipe.length >= 2) {
    const techs = listSkills(pipe[pipe.length - 1]);
    if (techs.length >= 1) return { techs, rest: tidy(pipe.slice(0, -1).join(' | ')) };
  }
  const items = line.split(/\s*,\s*/);
  if (items.length >= 2 && items.slice(1).every((item) => isSkillItem(item))) {
    const words = items[0].split(/\s+/);
    for (let n = Math.min(3, words.length - 1); n >= 1; n -= 1) {
      const tail = words.slice(-n).join(' ');
      if (isSkillItem(tail)) {
        return { techs: [tail, ...items.slice(1)].map((t) => canonicalSkill(t)), rest: tidy(words.slice(0, -n).join(' ')) };
      }
    }
  }
  return null;
}

function isSkillItem(item: string): boolean {
  return Boolean(findSkillDefinition(item.trim().replace(/[.;]+$/, '')));
}

function listSkills(text: string): string[] {
  const out: string[] = [];
  for (const item of text.split(/\s*[,|;/]\s*|\s+and\s+/)) {
    const cleaned = item.trim().replace(/[.;]+$/, '');
    if (!cleaned) continue;
    const name = isSkillItem(cleaned) ? canonicalSkill(cleaned) : findSkillMentions(cleaned)[0]?.skill;
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

function parseProjects(lines: string[], now: Date): ResumeProjectEntry[] {
  const projects: ResumeProjectEntry[] = [];
  for (const e of splitEntries(lines, now)) {
    const [first, ...moreHeader] = e.header.length ? e.header : [e.body[0] ?? ''];
    if (!first) continue;
    const body = e.header.length ? e.body : e.body.slice(1);
    let technologies: string[] = [];
    let titleLine = stripDatesAndGrades(first) || first;
    const tech = explicitTechList(titleLine);
    if (tech) {
      technologies = tech.techs;
      titleLine = tech.rest;
    }
    for (const l of [...moreHeader, ...body]) {
      const t = /^(?:tech(?:nology|nologies)?\s*stack|technologies(?:\s+used)?|tools(?:\s+used)?|built\s+with|stack)\s*[:\-–]/i.test(l) ? explicitTechList(l) : null;
      if (t) for (const s of t.techs) if (!technologies.includes(s)) technologies.push(s);
    }
    const [title, ...subtitle] = titleLine.split(/\s+[–—|:]\s+|\s+-\s+/);
    const descriptionLines = [subtitle.join(' – '), ...moreHeader.filter((l) => !explicitTechList(l)), ...body.filter((l) => !/^(?:tech(?:nology|nologies)?\s*stack|technologies(?:\s+used)?|tools(?:\s+used)?|built\s+with)\s*[:\-–]/i.test(l))]
      .map(tidy)
      .filter(Boolean);
    const demonstrated = skillsIn(descriptionLines).filter((s) => !technologies.includes(s));
    projects.push({
      title: clip(tidy(title) || 'Untitled project', 100),
      description: clip(descriptionLines.map((l, i) => (i < descriptionLines.length - 1 && !/[.!?:;]$/.test(l) ? `${l}.` : l)).join(' '), 400),
      technologies,
      demonstratedSkills: demonstrated,
      evidence: clip(first),
    });
  }
  return projects.slice(0, 10);
}

/* ---------------------------- Certifications --------------------------- */

function parseCertifications(lines: string[]): ResumeCertificationEntry[] {
  const out: ResumeCertificationEntry[] = [];
  for (const line of lines) {
    if (line.length < 4 || isLearningText(line)) continue;
    const year = line.match(new RegExp(`\\b${YEAR}\\b`))?.[0] ?? '';
    const withoutYear = tidy(line.replace(new RegExp(`\\(?\\b(?:${MONTH}\\s*)?${YEAR}\\b\\)?`, 'gi'), ' '));
    const byMatch = withoutYear.match(/^(.*?)\s+(?:by|from|issued\s+by)\s+(.+)$/i);
    const parts = byMatch ? [byMatch[1], byMatch[2]] : withoutYear.split(/\s+[–—|]\s+|\s+-\s+|\s*,\s*(?=[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}\s*$)/);
    out.push({
      name: clip(tidy(parts[0] ?? withoutYear), 140),
      issuer: clip(tidy(parts.slice(1).join(' ')), 80),
      year,
      evidence: clip(line),
    });
  }
  return out.slice(0, 12);
}

/* ------------------------------- Skills -------------------------------- */

const CATEGORY_LABEL_RULES: { pattern: RegExp; category: SkillCategory }[] = [
  { pattern: /language/i, category: 'languages' },
  { pattern: /front[\s-]?end|web\s+tech|ui/i, category: 'frontend' },
  { pattern: /back[\s-]?end|server/i, category: 'backend' },
  { pattern: /framework|librar/i, category: 'frameworks' },
  { pattern: /database|\bdb\b|data\s*stores?/i, category: 'databases' },
  { pattern: /tool|platform|software|ide|version\s+control|devops/i, category: 'tools' },
  { pattern: /concept|core|fundamental|coursework|subjects|cs\b/i, category: 'concepts' },
  { pattern: /cloud/i, category: 'cloud' },
];

/** Group labels that PDF tables put in front of the skills without a colon ("Visualisation Matplotlib"). */
const LABEL_WORDS =
  /^(?:(?:programming|scripting|markup)\s+languages?|languages?|(?:data\s+)?visuali[sz]ations?(?:\s+(?:tools?|libraries))?|(?:(?:developer|development|design|other|bi)\s+)?tools?(?:\s*(?:&|and|\/)\s*(?:platforms?|technologies|software|libraries))?|librar(?:y|ies)|(?:web\s+)?frameworks?(?:\s*(?:&|and|\/)\s*librar(?:y|ies))?|databases?|platforms?|technologies|software|front[\s-]?end|back[\s-]?end|web\s+(?:technologies|development)|cloud(?:\s+platforms?)?|version\s+control|operating\s+systems?|core\s+(?:concepts?|subjects?)|concepts?|ides?|others?)$/i;

/** Splits "Tools Jupyter Notebook" into its label and "Jupyter Notebook"; the label must be followed by a known skill. */
function splitJoinedLabel(line: string): { label: string; rest: string } | null {
  const first = line.split(/\s*[,|;•]\s*/)[0].trim();
  if (isSkillItem(first)) return null;
  const words = first.split(/\s+/);
  for (let n = Math.min(4, words.length - 1); n >= 1; n -= 1) {
    const label = words.slice(0, n).join(' ');
    const skill = words.slice(n).join(' ');
    if (LABEL_WORDS.test(label) && isSkillItem(skill)) return { label, rest: line.trim().slice(label.length).trim() };
  }
  return null;
}

function categoryFromLabel(label: string): SkillCategory | undefined {
  return CATEGORY_LABEL_RULES.find((r) => r.pattern.test(label))?.category;
}

interface SkillScanResult {
  evidence: ResumeSkillEvidence[];
  byCategory: Record<string, string[]>;
}

function scanSkillsSection(lines: string[]): SkillScanResult {
  const evidence: ResumeSkillEvidence[] = [];
  const byCategory: Record<string, string[]> = {};
  for (const line of lines) {
    const labelled = line.match(/^([A-Za-z][A-Za-z /&-]{1,40}?)\s*[:\-–]\s+(.+)$/);
    const joined = labelled ? null : splitJoinedLabel(line);
    const label = labelled?.[1] ?? joined?.label;
    const labelCategory = label ? categoryFromLabel(label) : undefined;
    const content = labelled ? (splitJoinedLabel(labelled[2])?.rest ?? labelled[2]) : joined ? joined.rest : line;
    // "Learning: Docker" / "Currently learning Docker and React" covers the whole line.
    const lineLearning = isLearningText(line) && !/\(\s*(?:learning|ongoing|pursuing|in[\s-]progress|currently\s+learning)\s*\)/i.test(line);
    const seenInLine = new Set<string>();
    const items = content.split(/\s*[,|;•]\s*/).map((s) => s.trim().replace(/[.]+$/, '')).filter(Boolean);
    for (const raw of items) {
      const item = splitJoinedLabel(raw)?.rest ?? raw;
      if (LABEL_WORDS.test(item) && !isSkillItem(item)) continue; // a label on its own is not a skill
      const learning = lineLearning || isLearningText(item);
      const mentions = isSkillItem(item)
        ? [{ skill: canonicalSkill(item), category: findSkillDefinition(item)!.category, matchedText: item }]
        : findSkillMentions(item);
      const qualified = /^(basic|beginner|basics of|fundamentals of|familiar with|working knowledge of)\b/i.test(item);
      for (const m of mentions) {
        if (seenInLine.has(m.skill)) continue;
        seenInLine.add(m.skill);
        const category = labelCategory ?? m.category;
        evidence.push({
          skill: m.skill,
          category,
          source: 'skills',
          sourceLabel: 'Technical Skills',
          evidence: clip(line),
          matchedText: qualified ? item : m.matchedText,
          proficiency: learning ? 'learning' : 'claimed',
        });
        if (learning) continue;
        const label = SKILL_CATEGORY_LABELS[category as SkillCategory] ?? category;
        byCategory[label] = byCategory[label] ?? [];
        const display = qualified ? `${m.skill} (${item.split(/\s+/)[0].toLowerCase()})` : m.skill;
        if (!byCategory[label].includes(display)) byCategory[label].push(display);
      }
      // Unknown but plausible skill items (short, listed in the skills section) are kept as written.
      if (!mentions.length && !learning && item.length >= 2 && item.length <= 40 && item.split(/\s+/).length <= 4 && /[A-Za-z]/.test(item) && !/\d{4}/.test(item)) {
        const name = item.replace(/\s+/g, ' ');
        evidence.push({ skill: name, category: labelCategory ?? 'other', source: 'skills', sourceLabel: 'Technical Skills', evidence: clip(line), matchedText: item, proficiency: 'claimed' });
        const label = labelCategory ? SKILL_CATEGORY_LABELS[labelCategory] : 'Other skills';
        byCategory[label] = byCategory[label] ?? [];
        if (!byCategory[label].includes(name)) byCategory[label].push(name);
      }
    }
  }
  return { evidence, byCategory };
}

const DEMONSTRATED_SOURCES = new Set<ResumeEvidenceSource>(['project', 'experience', 'certification']);

function scanLines(lines: string[], source: ResumeEvidenceSource, sourceLabel: string): ResumeSkillEvidence[] {
  const out: ResumeSkillEvidence[] = [];
  for (const line of lines) {
    for (const m of findSkillMentions(line)) {
      const proficiency: SkillProficiency = isLearningText(line) ? 'learning' : DEMONSTRATED_SOURCES.has(source) ? 'demonstrated' : 'claimed';
      if (out.some((o) => o.skill === m.skill && (o.proficiency !== 'learning' || proficiency === 'learning'))) continue;
      out.push({ skill: m.skill, category: m.category, source, sourceLabel, evidence: clip(line), matchedText: m.matchedText, proficiency });
    }
  }
  return out;
}

/* -------------------------------- Main --------------------------------- */

export interface ParseOptions {
  /** Reference date for "Present" and expected-year checks (defaults to now). */
  now?: Date;
}

/** Number of letters in the text; image-only PDFs have almost none. */
export function letterCount(text: string): number {
  return (text.match(/[A-Za-z]/g) ?? []).length;
}

export function parseResumeText(rawText: string, options: ParseOptions = {}): ParsedResume {
  const now = options.now ?? new Date();
  const text = normaliseResumeText(rawText);
  const lines = toLines(text);
  const { sections, found } = splitSections(lines);
  const letters = letterCount(text);
  const textQuality: ParsedResume['textQuality'] = text.length >= 150 && letters / Math.max(text.length, 1) > 0.45 ? 'good' : 'low';

  const email = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? '';
  const phone =
    text.match(/(?:\+91[\s-]?)?(?:\(?0\)?[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/)?.[0]?.trim() ??
    text.match(/\+\d{1,3}[\s-]?\d{3,5}[\s-]?\d{3,5}[\s-]?\d{0,5}/)?.[0]?.trim() ??
    '';

  // Education: from the education section; without one, from qualification lines outside work/projects.
  const educationLines = sections.education.length
    ? sections.education
    : [...sections.header, ...sections.other, ...sections.summary].filter((l) => isQualificationLine(l) || INSTITUTION_PATTERN.test(l));
  const education = parseEducation(educationLines, now);

  const experienceEntries = parseExperience(sections.experience, now);
  const projectEntries = parseProjects(sections.projects, now);
  const certifications = parseCertifications(sections.certifications);

  // Skill evidence with its source.
  const skillScan = scanSkillsSection(sections.skills);
  const skillEvidence: ResumeSkillEvidence[] = [...skillScan.evidence];
  for (const p of projectEntries) {
    const pLines = sections.projects.length ? [p.evidence, p.description] : [];
    for (const s of p.technologies) {
      skillEvidence.push({ skill: s, category: findSkillDefinition(s)?.category ?? 'other', source: 'project', sourceLabel: `Project: ${p.title}`, evidence: p.evidence, matchedText: s, proficiency: 'demonstrated' });
    }
    skillEvidence.push(...scanLines(pLines, 'project', `Project: ${p.title}`).filter((e) => !p.technologies.includes(e.skill)));
  }
  for (const x of experienceEntries) {
    const label = `Work Experience: ${[x.title, x.company].filter(Boolean).join(', ') || 'entry'}`;
    skillEvidence.push(...scanLines([x.evidence, ...x.responsibilities], 'experience', label));
  }
  for (const c of certifications) skillEvidence.push(...scanLines([c.evidence], 'certification', `Certification: ${c.name}`));
  skillEvidence.push(...scanLines(sections.certifications.filter(isLearningText), 'certification', 'Learning in progress'));
  skillEvidence.push(...scanLines(sections.education, 'education', 'Education'));
  skillEvidence.push(...scanLines([...sections.summary, ...sections.other, ...sections.header], 'other', 'Summary / other sections'));
  // Resumes without recognisable headings: the whole text is the only evidence available.
  if (found.length === 0) skillEvidence.push(...scanLines(lines, 'other', 'Resume text (no sections recognised)'));

  // Claimed skills: from the skills section, projects, experience and certifications.
  const skills: EvidenceMatch[] = [];
  const learningSkills: EvidenceMatch[] = [];
  for (const e of skillEvidence) {
    if (e.proficiency === 'learning') continue;
    if (!['skills', 'project', 'experience', 'certification'].includes(e.source) && found.length > 0) continue;
    if (!skills.some((s) => s.skill === e.skill)) skills.push({ skill: e.skill, evidence: e.evidence });
  }

  for (const e of skillEvidence) {
    if (e.proficiency === 'learning' && ![...skills, ...learningSkills].some((s) => s.skill === e.skill)) learningSkills.push({ skill: e.skill, evidence: e.evidence });
  }

  return {
    parserVersion: RESUME_PARSER_VERSION,
    candidateName: findName(sections.header.length ? sections.header : lines),
    email,
    phone,
    location: findLocation(lines, sections.header.length ? sections.header : lines),
    linkedinUrl: findUrl(text, /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/i),
    githubUrl: findUrl(text, /(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)?/i),
    portfolioUrl: findPortfolio(text),
    education,
    skills,
    learningSkills,
    skillsByCategory: skillScan.byCategory,
    skillEvidence: skillEvidence.slice(0, 300),
    experience: experienceEntries.map((x) => clip([x.title, x.company, x.duration].filter(Boolean).join(' · '))),
    projects: projectEntries.map((p) => clip(p.technologies.length ? `${p.title} (${p.technologies.join(', ')})` : p.title)),
    experienceEntries,
    projectEntries,
    certifications,
    sectionsFound: found.map((s) => SECTION_LABELS[s]),
    textQuality,
    characterCount: text.length,
  };
}

export interface ResumeSection {
  source: ResumeEvidenceSource;
  label: string;
  lines: string[];
}

const SECTION_SOURCES: Record<Section, ResumeEvidenceSource> = {
  header: 'other', summary: 'other', other: 'other', education: 'education', skills: 'skills', experience: 'experience', projects: 'project', certifications: 'certification',
};

/** Resume lines grouped by section, for literal matching of skills outside the taxonomy. */
export function resumeSections(rawText: string): ResumeSection[] {
  const { sections } = splitSections(toLines(normaliseResumeText(rawText)));
  return (Object.keys(sections) as Section[])
    .filter((key) => sections[key].length)
    .map((key) => ({ source: SECTION_SOURCES[key], label: key === 'header' || key === 'summary' || key === 'other' ? 'Summary / other sections' : SECTION_LABELS[key], lines: sections[key] }));
}

/** Parsed data for a stored resume: re-parses from the stored text when it was parsed by an older version. */
export function currentParse(parsed: Partial<ParsedResume> | null | undefined, extractedText: string | null | undefined): ParsedResume | null {
  if (parsed && parsed.parserVersion === RESUME_PARSER_VERSION) return parsed as ParsedResume;
  if (extractedText && extractedText.trim()) return parseResumeText(extractedText);
  return null;
}
