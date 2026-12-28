'use client';

import React from 'react';
import { CheckCircle2, MinusCircle } from 'lucide-react';
import { SKILL_CATEGORY_LABELS } from '../../lib/skills/taxonomy';
import type { ParsedResume, ResumeEducationEntry } from '../../types/saarthi';

// Stored JSON does not keep key order, so categories are shown in a fixed order.
const CATEGORY_ORDER = [...Object.values(SKILL_CATEGORY_LABELS), 'Other skills'];
const categoryRank = (label: string) => (CATEGORY_ORDER.indexOf(label) === -1 ? CATEGORY_ORDER.length : CATEGORY_ORDER.indexOf(label));

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-xs font-semibold text-[#65717D] tracking-wide">{children}</h3>
);

function years(e: ResumeEducationEntry): string {
  if (!e.graduationYear && !e.startYear) return 'Year not stated';
  const range = e.startYear && e.graduationYear && e.startYear !== e.graduationYear ? `${e.startYear} – ${e.graduationYear}` : e.graduationYear || e.startYear || '';
  return `${range}${e.expected ? ' (expected)' : ''}`;
}

function grade(e: ResumeEducationEntry): string {
  if (e.cgpa) return `CGPA ${e.cgpa}`;
  if (e.percentage) return e.percentage;
  return e.cgpaOrGrade || 'Grade not stated';
}

/**
 * What SAARTHI read from the student's resume. Contact values are not
 * repeated on screen (only whether they were found) to avoid exposing
 * personal details unnecessarily.
 */
export const ResumeDetails: React.FC<{ parsed: ParsedResume; meta?: string }> = ({ parsed, meta }) => {
  const contacts: { label: string; found: boolean }[] = [
    { label: 'Email', found: Boolean(parsed.email) },
    { label: 'Phone', found: Boolean(parsed.phone) },
    { label: 'LinkedIn', found: Boolean(parsed.linkedinUrl) },
    { label: 'GitHub', found: Boolean(parsed.githubUrl) },
    { label: 'Portfolio', found: Boolean(parsed.portfolioUrl) },
  ];
  const byCategory = parsed.skillsByCategory && Object.keys(parsed.skillsByCategory).length ? parsed.skillsByCategory : null;
  const experience = parsed.experienceEntries ?? [];
  const projects = parsed.projectEntries ?? [];
  const certifications = parsed.certifications ?? [];
  const learning = parsed.learningSkills ?? [];
  const skillsOutsideSection = byCategory
    ? parsed.skills.filter((s) => !Object.values(byCategory).some((list) => list.some((item) => item === s.skill || item.startsWith(`${s.skill} (`))))
    : [];

  return (
    <div className="space-y-5">
      <div className="space-y-2 text-sm border-b border-[#E6EDF4] pb-4">
        <p className="font-semibold text-[#101820]">{parsed.candidateName || 'Name not found in resume'}</p>
        <p className="text-[#65717D]">{parsed.location || 'Location not found'}</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Contact details found in the resume">
          {contacts.map((c) => (
            <span key={c.label} className={`inline-flex items-center gap-1 text-xs ${c.found ? 'text-[#15803D]' : 'text-[#94A3B8]'}`}>
              {c.found ? <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> : <MinusCircle className="w-3 h-3" aria-hidden="true" />}
              {c.label} {c.found ? 'found' : 'not found'}
            </span>
          ))}
        </div>
        {meta && <p className="text-xs text-[#65717D]">{meta}</p>}
      </div>

      <div className="space-y-2.5">
        <Heading>Education</Heading>
        {parsed.education.length === 0 && <p className="text-xs text-[#65717D]">No education details were found in the resume text.</p>}
        {parsed.education.map((edu, index) => (
          <div key={`${edu.degree}-${edu.institution}-${index}`} className="p-3 rounded-lg bg-[#F8FBFF] border border-[#E6EDF4] space-y-0.5" data-testid="education-entry">
            <p className="text-sm font-medium text-[#101820]">{edu.degree || 'Qualification not stated'}</p>
            <p className="text-xs text-[#65717D]">
              {edu.institution || 'Institution not stated'}
              {edu.location ? `, ${edu.location}` : ''}
            </p>
            <p className="text-xs font-[family-name:var(--font-mono)] text-[#0788F9] tabular-nums">
              {years(edu)} · {grade(edu)}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Heading>Technical skills</Heading>
        {parsed.skills.length === 0 && <p className="text-xs text-[#65717D]">No recognised skills were found in the resume text.</p>}
        {byCategory ? (
          <dl className="space-y-1.5">
            {Object.entries(byCategory)
              .sort(([a], [b]) => categoryRank(a) - categoryRank(b))
              .map(([category, list]) => (
              <div key={category}>
                <dt className="text-[11px] font-semibold text-[#65717D]">{category}</dt>
                <dd className="flex flex-wrap gap-1.5 mt-0.5">
                  {list.map((skill) => (
                    <span key={skill} className="px-2 py-0.5 text-xs font-medium bg-[#F1F9FF] text-[#101820] border border-[#D8ECFF] rounded">
                      {skill}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
            {skillsOutsideSection.length > 0 && (
              <div>
                <dt className="text-[11px] font-semibold text-[#65717D]">Shown in projects, experience or certifications</dt>
                <dd className="flex flex-wrap gap-1.5 mt-0.5">
                  {skillsOutsideSection.map((s) => (
                    <span key={s.skill} title={`Found in: ${s.evidence}`} className="px-2 py-0.5 text-xs font-medium bg-white text-[#101820] border border-[#D8ECFF] rounded">
                      {s.skill}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <div className="flex flex-wrap gap-2">
            {parsed.skills.map((s) => (
              <span key={s.skill} title={s.evidence ? `Found in: ${s.evidence}` : undefined} className="px-2.5 py-1 text-xs font-medium bg-[#F1F9FF] text-[#101820] border border-[#D8ECFF] rounded">
                {s.skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {learning.length > 0 && (
        <div className="space-y-1.5" data-testid="learning-skills">
          <Heading>Learning / in progress</Heading>
          <div className="flex flex-wrap gap-1.5">
            {learning.map((s) => (
              <span key={s.skill} title={`Found in: ${s.evidence}`} className="px-2 py-0.5 text-xs font-medium bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] rounded">
                {s.skill}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-[#65717D]">Your resume says you are still learning these, so they do not count as proven skills.</p>
        </div>
      )}

      {experience.length > 0 && (
        <div className="space-y-2">
          <Heading>Work experience</Heading>
          {experience.map((x, i) => (
            <div key={`${x.title}-${i}`} className="text-xs text-[#4B5865] space-y-0.5">
              <p className="text-sm font-medium text-[#101820]">{x.title || 'Role not stated'}</p>
              <p>
                {[x.company, x.location].filter(Boolean).join(', ') || 'Organisation not stated'}
                {x.duration ? ` · ${x.duration}` : ''}
                {x.months ? ` (${x.months} month${x.months === 1 ? '' : 's'})` : ''}
              </p>
              {x.technologies.length > 0 && <p>Technologies: {x.technologies.join(', ')}</p>}
            </div>
          ))}
        </div>
      )}

      {projects.length > 0 && (
        <div className="space-y-2">
          <Heading>Projects</Heading>
          {projects.map((p, i) => (
            <div key={`${p.title}-${i}`} className="text-xs text-[#4B5865] space-y-0.5">
              <p className="text-sm font-medium text-[#101820]">{p.title}</p>
              {p.technologies.length > 0 && <p>Technologies: {p.technologies.join(', ')}</p>}
              {p.demonstratedSkills.length > 0 && <p>Also mentions: {p.demonstratedSkills.join(', ')}</p>}
            </div>
          ))}
          <p className="text-[11px] text-[#65717D]">Project technologies count as skill evidence, not as work experience.</p>
        </div>
      )}

      {certifications.length > 0 && (
        <div className="space-y-1.5">
          <Heading>Certifications</Heading>
          <ul className="text-xs text-[#4B5865] space-y-1">
            {certifications.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="font-medium text-[#101820]">{c.name}</span>
                {c.issuer ? ` — ${c.issuer}` : ''}
                {c.year ? ` (${c.year})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!parsed.parserVersion && (parsed.experience.length > 0 || parsed.projects.length > 0) && (
        <div className="space-y-2">
          <Heading>Experience &amp; projects</Heading>
          <ul className="space-y-1.5 text-xs text-[#4B5865] leading-relaxed">
            {[...parsed.experience, ...parsed.projects].slice(0, 6).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
