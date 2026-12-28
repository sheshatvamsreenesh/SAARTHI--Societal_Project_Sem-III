import Link from 'next/link';
import { ArrowLeft, CheckCircle2, HelpCircle, MinusCircle, XCircle } from 'lucide-react';
import { Card, EligibilityBadge, formatDate } from '../../../../../components/hr/hrUi';
import { ReviewPanel } from '../../../../../components/hr/ReviewPanel';
import { EmptyState } from '../../../../../components/ui/States';
import { StatusBadge } from '../../../../../components/ui/StatusBadge';
import { loadCandidateDetail } from '../../../../../lib/hr/data';
import { MIN_QUESTIONS_PER_SKILL, formatDuration, isUnusuallyShort } from '../../../../../lib/assessment/policy';
import { displayStatus, OPPORTUNITY_STATUS_LABELS } from '../../../../../lib/hr/compose';
import { classifySkillEvidence, recruiterWording } from '../../../../../lib/hr/evidence';
import { alternativeSkills, canonicalSkill, definitionFor } from '../../../../../lib/skills/taxonomy';
import { requireApprovedHr } from '../../../../../lib/hr/session';
import type { RequirementCheck } from '../../../../../types/saarthi';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Unavailable({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-[#65717D] italic">{children}</p>;
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-[#65717D]">{label}</dt>
      <dd className="text-sm text-[#101820] break-words">{value && value.trim() ? value : <span className="text-[#65717D] italic">Not provided</span>}</dd>
    </div>
  );
}

function RequirementList({ items, clarifications }: { items: RequirementCheck[]; clarifications: Record<string, string> }) {
  if (!items.length) return <Unavailable>None stated for this role.</Unavailable>;
  return (
    <ul className="space-y-2">
      {items.map((r) => (
        <li key={r.id} className="border border-[#E6EDF4] rounded-lg p-3">
          <div className="flex items-start justify-between gap-3">
            <span className="text-sm font-medium text-[#101820]">{r.requirement}</span>
            <StatusBadge label={r.status === 'Missing' && !r.blocking ? 'Not Shown' : r.status} tone={r.status === 'Missing' && !r.blocking ? 'neutral' : r.status === 'Met' ? 'green' : r.status === 'Missing' ? 'red' : 'amber'} />
          </div>
          {r.evidence && <p className="text-xs text-[#65717D] mt-1">Resume evidence: “{r.evidence}”</p>}
          <p className="text-xs text-[#65717D] mt-1">{recruiterWording(r.reason)}</p>
          {clarifications[r.id] && <p className="text-xs text-[#92400E] mt-1">Candidate’s self-declared clarification: “{clarifications[r.id]}”</p>}
        </li>
      ))}
    </ul>
  );
}

export default async function HrCandidateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const state = await requireApprovedHr();
  const { id } = await params;
  const detail = UUID.test(id) ? await loadCandidateDetail(state.supabase, id) : null;

  if (!detail) {
    return (
      <EmptyState title="Candidate not found" description="This application does not exist or does not belong to one of your company’s opportunities." />
    );
  }

  const { candidate, opportunity, eligibility, resume, assessments, application, review } = detail;
  const reqs = eligibility?.requirements ?? [];
  const mandatory = reqs.filter((r) => r.kind === 'mandatory');
  const preferred = reqs.filter((r) => r.kind === 'preferred');
  const criteria = reqs.filter((r) => r.kind === 'criterion');
  const missingMandatory = mandatory.filter((r) => r.status === 'Missing').map((r) => r.requirement);
  const evidence = classifySkillEvidence([...opportunity.mandatorySkills, ...opportunity.preferredSkills], resume?.parsed, assessments, reqs);
  const listedNames = new Set(evidence.flatMap((e) => (alternativeSkills(e.skill) ?? definitionFor(e.skill).allOf ?? [e.skill]).map((s) => canonicalSkill(s))));
  const otherResumeSkills = (resume?.parsed.skills ?? []).filter((s) => !listedNames.has(canonicalSkill(s.skill)));
  const learningSkills = resume?.parsed.learningSkills ?? [];
  const education = [...(resume?.parsed.education ?? [])].sort((a, b) => Number(b.graduationYear || 0) - Number(a.graduationYear || 0))[0];
  const location = [candidate.city, candidate.state].filter(Boolean).join(', ');

  return (
    <div className="space-y-6">
      <Link href="/hr/candidates/" className="inline-flex items-center gap-2 text-sm font-medium text-[#65717D] hover:text-[#101820]">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Candidates
      </Link>

      <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820]">{candidate.fullName}</h1>
          <p className="text-sm text-[#65717D]">Applied for <span className="font-medium text-[#101820]">{opportunity.title}</span> on {formatDate(application.appliedAt)}</p>
          <p className="text-xs text-[#65717D]">
            {application.legacy
              ? 'Recorded before SAARTHI asked candidates to confirm a submission. Details are those stored at that time.'
              : 'The resume, eligibility result and assessment below are the ones the candidate submitted. Later changes are not included.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <EligibilityBadge overall={eligibility?.overall} />
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-1">Eligibility result (automated by SAARTHI)</h2>
            <p className="text-xs text-[#65717D] mb-4">Computed from the candidate’s resume against this role’s requirements. Recruitment decisions do not change it.</p>
            {!eligibility ? (
              <Unavailable>Not available: the candidate has not run the SAARTHI eligibility check for this role yet.</Unavailable>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-4 text-sm">
                  <span><strong className="tabular-nums">{eligibility.metCount}</strong> met</span>
                  <span><strong className="tabular-nums">{eligibility.missingCount}</strong> missing</span>
                  <span><strong className="tabular-nums">{eligibility.unclearCount}</strong> unclear</span>
                  <span className="text-[#65717D]">Checked {formatDate(eligibility.checkedAt, true)}</span>
                </div>
                {missingMandatory.length > 0 && (
                  <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">Missing mandatory skills: {missingMandatory.join(', ')}</p>
                )}
                <div className="space-y-2"><h3 className="text-sm font-semibold text-[#101820]">Mandatory requirements</h3><RequirementList items={mandatory} clarifications={eligibility.clarifications ?? {}} /></div>
                <div className="space-y-2"><h3 className="text-sm font-semibold text-[#101820]">Preferred skills</h3><RequirementList items={preferred} clarifications={eligibility.clarifications ?? {}} /></div>
                <div className="space-y-2"><h3 className="text-sm font-semibold text-[#101820]">Qualification & other criteria</h3><RequirementList items={criteria} clarifications={eligibility.clarifications ?? {}} /></div>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-1">Skill evidence</h2>
            <p className="text-xs text-[#65717D] mb-4">Kept apart: claimed in the resume, supported by a project, work experience or certificate, and shown in a SAARTHI assessment. The candidate’s own report uses the same rules.</p>
            {evidence.length === 0 ? (
              <Unavailable>This role lists no skills.</Unavailable>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[560px]">
                  <thead className="text-left text-xs text-[#65717D]">
                    <tr><th className="py-2 pr-3 font-medium">Skill</th><th className="py-2 pr-3 font-medium">1. Claimed in resume</th><th className="py-2 pr-3 font-medium">2. Project / work evidence</th><th className="py-2 font-medium">3. Assessment</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EDF4]">
                    {evidence.map((e) => (
                      <tr key={e.skill} className="align-top">
                        <td className="py-2.5 pr-3 font-medium text-[#101820]">
                          {e.skill}
                          <span className="block text-[11px] font-normal text-[#65717D]">{opportunity.mandatorySkills.some((s) => s.toLowerCase() === e.skill.toLowerCase()) ? 'Mandatory' : 'Preferred'}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {e.claimed ? <span className="text-[#15803D] inline-flex gap-1"><CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />{e.claimed.evidence ? `“${e.claimed.evidence}”` : 'Listed'}</span> : e.learning ? <span className="text-[#B45309] inline-flex gap-1"><HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />Learning / in progress: “{e.learning.evidence}”</span> : <span className="text-[#65717D] inline-flex gap-1"><MinusCircle className="w-3.5 h-3.5" />Not found</span>}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {[...e.supported, ...e.certifications].length > 0 ? (
                            <ul className="space-y-1.5">
                              {[...e.supported, ...e.certifications].map((item) => (
                                <li key={item.evidence} className="text-[#15803D] flex gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span><span className="font-semibold">{item.label}:</span> “{item.evidence}”</span>
                                </li>
                              ))}
                            </ul>
                          ) : e.mentioned.length > 0 ? (
                            <span className="text-[#65717D]">Mentioned only in {e.mentioned[0].label}: “{e.mentioned[0].evidence}”</span>
                          ) : <span className="text-[#65717D] inline-flex gap-1"><MinusCircle className="w-3.5 h-3.5" />Not found</span>}
                        </td>
                        <td className="py-2.5 text-xs">
                          <span className={`inline-flex gap-1 ${e.assessment.level === 'Demonstrated' ? 'text-[#15803D]' : e.assessment.level === 'Needs Improvement' ? 'text-[#B45309]' : 'text-[#65717D]'}`}>
                            {e.assessment.level === 'Demonstrated' ? <CheckCircle2 className="w-3.5 h-3.5" /> : e.assessment.level === 'Needs Improvement' ? <XCircle className="w-3.5 h-3.5" /> : <HelpCircle className="w-3.5 h-3.5" />}
                            {e.assessment.level}{e.assessment.answered > 0 ? ` (${e.assessment.correct}/${e.assessment.answered})` : ''}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!resume && <p className="text-xs text-[#65717D] mt-3 italic">Resume details are unavailable: the candidate has not checked a resume against this role.</p>}
            {otherResumeSkills.length > 0 && (
              <p className="text-xs text-[#65717D] mt-4">Other skills claimed in the resume: {otherResumeSkills.map((s) => s.skill).join(', ')}</p>
            )}
            {learningSkills.length > 0 && (
              <p className="text-xs text-[#65717D] mt-2">Being learned (not counted as skills): {learningSkills.map((s) => s.skill).join(', ')}</p>
            )}
            {evidence.some((e) => e.assessment.level === 'Limited Evidence') && (
              <p className="text-xs text-[#65717D] mt-2">Limited Evidence: fewer than {MIN_QUESTIONS_PER_SKILL} questions were answered on the skill, so no level is shown.</p>
            )}
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Relevant resume information</h2>
            {!resume ? (
              <Unavailable>Not available for this role.</Unavailable>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#65717D]">From “{resume.fileName}” (uploaded {formatDate(resume.uploadedAt)}). Extracted text only; the resume file itself is not shared.</p>
                <div><h3 className="text-sm font-semibold text-[#101820] mb-1.5">Projects</h3>
                  {resume.parsed.projects?.length ? <ul className="list-disc pl-5 space-y-1 text-sm text-[#101820]">{resume.parsed.projects.map((p, i) => <li key={i}>{p}</li>)}</ul> : <Unavailable>No projects found in the resume.</Unavailable>}
                </div>
                <div><h3 className="text-sm font-semibold text-[#101820] mb-1.5">Experience</h3>
                  {resume.parsed.experience?.length ? <ul className="list-disc pl-5 space-y-1 text-sm text-[#101820]">{resume.parsed.experience.map((p, i) => <li key={i}>{p}</li>)}</ul> : <Unavailable>No work experience found in the resume.</Unavailable>}
                </div>
                <div><h3 className="text-sm font-semibold text-[#101820] mb-1.5">Education (from resume)</h3>
                  {resume.parsed.education?.length ? <ul className="list-disc pl-5 space-y-1 text-sm text-[#101820]">{resume.parsed.education.map((e, i) => <li key={i}>{[e.degree, e.institution, e.graduationYear, e.cgpaOrGrade].filter(Boolean).join(' · ') || e.evidence}</li>)}</ul> : <Unavailable>No education entries found in the resume.</Unavailable>}
                </div>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Assessment results</h2>
            {assessments.length === 0 ? (
              <Unavailable>Not available: no completed SAARTHI assessment for this role.</Unavailable>
            ) : (
              <ul className="space-y-3">
                {assessments.map((a, i) => (
                  <li key={`${a.moduleId}-${i}`} className="border border-[#E6EDF4] rounded-lg p-3 space-y-1.5">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-sm font-medium text-[#101820]">{a.moduleTitle ?? a.moduleId}</span>
                      <span className="text-sm font-semibold tabular-nums">{a.score}/{a.total} ({Math.round(Number(a.percentage ?? 0))}%)</span>
                    </div>
                    <p className="text-xs text-[#65717D]">
                      Taken {formatDate(a.submittedAt, true)} · Time taken {formatDuration(a.durationSeconds)} · Attempt {a.attemptNumber ?? 1}
                      {a.autoSubmitted ? ' · auto-submitted (time limit or repeated interruptions)' : ''}
                      {a.violationCount ? ` · ${a.violationCount} fullscreen interruption${a.violationCount === 1 ? '' : 's'}` : ''}
                    </p>
                    {isUnusuallyShort(a.durationSeconds, a.total) && (
                      <p className="text-xs text-[#92400E]">Short completion time for {a.total} questions. This can have many reasons; you may want to discuss it in an interview.</p>
                    )}
                    {a.skillResults && (
                      <p className="text-xs text-[#65717D]">{Object.entries(a.skillResults).map(([k, v]) => `${k}: ${v.correct}/${v.total}`).join(' · ')}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-[96px]">
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Recruitment decision</h2>
            <ReviewPanel applicationId={application.id} initial={review} />
          </Card>
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Application details</h2>
            <dl className="grid grid-cols-1 gap-3">
              <Field label="Applied on" value={formatDate(application.appliedAt, true)} />
              <Field label="Candidate progress" value={application.stage} />
              <Field label="Assessment status" value={application.assessmentStatus} />
              <Field label="Role status" value={OPPORTUNITY_STATUS_LABELS[displayStatus({ status: opportunity.status, application_deadline: opportunity.applicationDeadline ?? null })]} />
            </dl>
          </Card>
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-1">Candidate profile</h2>
            <p className="text-xs text-[#65717D] mb-4">Entered by the candidate in their SAARTHI account.</p>
            <dl className="grid grid-cols-1 gap-3">
              <Field label="Email" value={candidate.email} />
              <Field label="Phone" value={candidate.phone} />
              <Field label="Location" value={location} />
              <Field label="Degree" value={[candidate.degree, candidate.branch].filter(Boolean).join(', ')} />
              <Field label="Institution" value={candidate.institution} />
              <Field label="Graduation year" value={candidate.graduationYear} />
              <Field label="CGPA (self-reported)" value={candidate.cgpa} />
              <Field label="LinkedIn" value={candidate.linkedinUrl} />
              <Field label="GitHub" value={candidate.githubUrl} />
            </dl>
          </Card>
          {resume && (
            <Card>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-base font-semibold text-[#101820]">Resume details</h2>
                <StatusBadge label="From Resume" tone="blue" showIcon={false} />
              </div>
              <p className="text-xs text-[#65717D] mb-4">Read automatically from the submitted resume. Not verified, and kept separate from the account profile.</p>
              <dl className="grid grid-cols-1 gap-3" data-testid="from-resume">
                <Field label="Degree" value={education?.degree} />
                <Field label="Institution" value={education?.institution} />
                <Field label="Graduation year" value={education?.graduationYear} />
                <Field label="CGPA / grade" value={education?.cgpaOrGrade} />
                <Field label="LinkedIn" value={resume.parsed.linkedinUrl} />
                <Field label="GitHub" value={resume.parsed.githubUrl} />
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
