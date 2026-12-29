import Link from 'next/link';
import { ArrowLeft, CheckCircle2, HelpCircle, MinusCircle, XCircle } from 'lucide-react';
import { Card, EligibilityBadge, formatDate } from '../../../../../components/hr/hrUi';
import { ReviewPanel } from '../../../../../components/hr/ReviewPanel';
import { EmptyState } from '../../../../../components/ui/States';
import { StatusBadge } from '../../../../../components/ui/StatusBadge';
import { createCandidateResumeUrl, loadCandidateDetail } from '../../../../../lib/hr/data';
import { classifySkillEvidence } from '../../../../../lib/hr/evidence';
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
            <StatusBadge label={r.status} tone={r.status === 'Met' ? 'green' : r.status === 'Missing' ? 'red' : 'amber'} />
          </div>
          {r.evidence && <p className="text-xs text-[#65717D] mt-1">Resume evidence: “{r.evidence}”</p>}
          <p className="text-xs text-[#65717D] mt-1">{r.reason}</p>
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
  const canOpenResume = resume ? Boolean(await createCandidateResumeUrl(state.supabase, id)) : false;
  const reqs = eligibility?.requirements ?? [];
  const mandatory = reqs.filter((r) => r.kind === 'mandatory');
  const preferred = reqs.filter((r) => r.kind === 'preferred');
  const criteria = reqs.filter((r) => r.kind === 'criterion');
  const missingMandatory = mandatory.filter((r) => r.status === 'Missing').map((r) => r.requirement);
  const evidence = classifySkillEvidence([...opportunity.mandatorySkills, ...opportunity.preferredSkills], resume?.parsed, assessments);
  const otherResumeSkills = (resume?.parsed.skills ?? []).filter(
    (s) => !evidence.some((e) => e.skill.toLowerCase() === s.skill.toLowerCase())
  );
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
            <p className="text-xs text-[#65717D] mb-4">Three separate kinds of evidence, kept apart: claimed in the resume, supported by a project or experience entry, and demonstrated in a SAARTHI assessment.</p>
            {evidence.length === 0 ? (
              <Unavailable>This role lists no skills.</Unavailable>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[560px]">
                  <thead className="text-left text-xs text-[#65717D]">
                    <tr><th className="py-2 pr-3 font-medium">Skill</th><th className="py-2 pr-3 font-medium">1. Claimed in resume</th><th className="py-2 pr-3 font-medium">2. Project / experience evidence</th><th className="py-2 font-medium">3. Assessment</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EDF4]">
                    {evidence.map((e) => (
                      <tr key={e.skill} className="align-top">
                        <td className="py-2.5 pr-3 font-medium text-[#101820]">
                          {e.skill}
                          <span className="block text-[11px] font-normal text-[#65717D]">{opportunity.mandatorySkills.some((s) => s.toLowerCase() === e.skill.toLowerCase()) ? 'Mandatory' : 'Preferred'}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {e.claimed ? <span className="text-[#15803D] inline-flex gap-1"><CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />{e.claimed.evidence ? `“${e.claimed.evidence}”` : 'Listed'}</span> : <span className="text-[#65717D] inline-flex gap-1"><MinusCircle className="w-3.5 h-3.5" />Not found</span>}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {e.supported ? <span className="text-[#15803D] inline-flex gap-1"><CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />“{e.supported.evidence}”</span> : <span className="text-[#65717D] inline-flex gap-1"><MinusCircle className="w-3.5 h-3.5" />Not found</span>}
                        </td>
                        <td className="py-2.5 text-xs">
                          {e.demonstrated ? (
                            <span className={`inline-flex gap-1 ${e.demonstrated.level === 'Demonstrated' ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                              {e.demonstrated.level === 'Demonstrated' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              {e.demonstrated.level} ({e.demonstrated.correct}/{e.demonstrated.total})
                            </span>
                          ) : <span className="text-[#65717D] inline-flex gap-1"><HelpCircle className="w-3.5 h-3.5" />Not assessed</span>}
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
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Relevant resume information</h2>
            {!resume ? (
              <Unavailable>Not available for this role.</Unavailable>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#65717D]">From “{resume.fileName}” (uploaded {formatDate(resume.uploadedAt)}). {canOpenResume ? '' : 'Extracted text only; the resume file itself is not shared.'}</p>
                {canOpenResume && (
                  <a href={`/api/hr/resume/${id}/`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-3 py-2 text-xs font-semibold rounded-lg border border-[#E6EDF4] text-[#0788F9] hover:border-[#0788F9]">
                    Open Resume (PDF)
                  </a>
                )}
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
                    <p className="text-xs text-[#65717D]">Submitted {formatDate(a.submittedAt, true)}{a.autoSubmitted ? ' · auto-submitted when time ran out' : ''}</p>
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
              <Field label="Role status" value={opportunity.status} />
            </dl>
          </Card>
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Candidate profile</h2>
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
        </div>
      </div>
    </div>
  );
}
