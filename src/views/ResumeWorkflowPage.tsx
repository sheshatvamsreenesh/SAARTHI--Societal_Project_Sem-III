'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Info,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatusBadge, type StatusTone } from '../components/ui/StatusBadge';
import { deleteResume, getResumeFileUrl, runEligibilityCheck, saveClarification } from '../app/dashboard/actions';
import { usePremiumGate } from '../components/premium/PremiumGate';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { SAMPLE_EXTRACTED_RESUME, SAMPLE_OPPORTUNITIES } from '../data/demoData';
import { analyseEligibility, isCurrentEligibility, OVERALL_LABELS, summarise } from '../lib/eligibility/engine';
import { assessmentReadiness } from '../lib/eligibility/threshold';
import { EligibilityReport } from '../components/eligibility/EligibilityReport';
import { ResumeDetails } from '../components/eligibility/ResumeDetails';
import { withOpportunityContext } from '../lib/opportunities/catalog';
import { buildOpportunityOptions } from '../lib/opportunities/options';
import { formatFileSize, formatDateTime, latestChecks, resumeFileDetails } from '../lib/workspace/derive';
import {
  EligibilityOverall,
  EligibilityResult,
  ExtractedResumeData,
  Opportunity,
  ResumeFileDetails,
  ResumeRecord,
} from '../types/saarthi';

interface ResumeWorkflowPageProps {
  initialOpportunityId?: string;
  /** Opportunity from the URL, resolved on the server (may be a live Jooble listing). */
  initialOpportunity?: Opportunity | null;
  resumeFile: ResumeFileDetails | null;
  onUpdateResumeFile: (file: ResumeFileDetails | null) => void;
  onNavigate: (path: string) => void;
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const OVERALL_TONES: Record<EligibilityOverall, StatusTone> = {
  eligible: 'green',
  partially_eligible: 'red',
  needs_clarification: 'amber',
  not_eligible: 'red',
};

export const ResumeWorkflowPage: React.FC<ResumeWorkflowPageProps> = ({
  initialOpportunityId,
  initialOpportunity,
  resumeFile,
  onUpdateResumeFile,
  onNavigate,
}) => {
  const { mode, account, demoUpload, setDemoUpload, refreshAccount } = useSaarthiWorkspace();
  const isAccount = mode === 'account';
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The listing the student arrived with is kept for the life of the page, so moving to
  // /dashboard/resume/ (e.g. via the sidebar) before its check finishes does not drop it.
  const [keptOpportunity, setKeptOpportunity] = useState<Opportunity | null>(initialOpportunity ?? null);
  useEffect(() => {
    if (initialOpportunity) setKeptOpportunity(initialOpportunity);
  }, [initialOpportunity]);

  // Opportunities that can be compared: the one from the URL, samples, and the student's own tracked listings.
  const opportunityOptions = useMemo(
    () =>
      buildOpportunityOptions([initialOpportunity, keptOpportunity], SAMPLE_OPPORTUNITIES, [
        ...(account?.saved.map((s) => s.opportunity) ?? []),
        ...(account?.applications.map((a) => a.opportunity) ?? []),
        ...(account?.eligibility.map((e) => e.opportunity) ?? []),
      ]),
    [initialOpportunity, keptOpportunity, account]
  );

  // Without a role in the URL, continue with the role checked last instead of checking an unrelated one.
  const [selectedOppId, setSelectedOppId] = useState(
    initialOpportunity?.id ||
      (initialOpportunityId && opportunityOptions.some((o) => o.id === initialOpportunityId)
        ? initialOpportunityId
        : (account && latestChecks(account)[0]?.opportunityId) || SAMPLE_OPPORTUNITIES[0].id)
  );
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(resumeFile ? 100 : 0);
  const [uploadError, setUploadError] = useState('');
  const [activeView, setActiveView] = useState<'upload' | 'analysis'>(
    resumeFile ? 'analysis' : 'upload'
  );

  const selectedOpportunity = useMemo(
    () => opportunityOptions.find((o) => o.id === selectedOppId) || opportunityOptions[0],
    [selectedOppId, opportunityOptions]
  );

  /** The real resume in use, if any: the student's latest stored resume, or a PDF analysed in the demo workspace. */
  const [justUploaded, setJustUploaded] = useState<ResumeRecord | null>(null);
  const realResume: ResumeRecord | null = isAccount
    ? justUploaded && !account?.resumes.some((r) => r.id === justUploaded.id)
      ? justUploaded
      : account?.resumes[0] ?? null
    : demoUpload?.resume ?? null;
  const usingSampleResume = !realResume && !isAccount && Boolean(resumeFile?.isSample);

  const extractedData: ExtractedResumeData | null = useMemo(() => {
    if (realResume) {
      const p = realResume.parsed;
      return {
        candidateName: p.candidateName || 'Name not found in resume',
        email: p.email || 'Email not found',
        phone: p.phone || 'Phone not found',
        location: p.location || 'Location not found',
        education: p.education.map((e) => ({
          degree: e.degree,
          institution: e.institution || 'Institution not stated',
          graduationYear: e.graduationYear || 'Year not stated',
          cgpaOrGrade: e.cgpaOrGrade || 'Grade not stated',
        })),
        identifiedSkills: p.skills.map((s) => s.skill),
        projectHighlights: p.projects,
      };
    }
    return usingSampleResume ? SAMPLE_EXTRACTED_RESUME : null;
  }, [realResume, usingSampleResume]);

  /* ---------------------- Sample (demo) comparison ----------------------- */
  const eligibilityComparison = useMemo(() => {
    const resumeSkillSet = new Set(
      (usingSampleResume ? SAMPLE_EXTRACTED_RESUME.identifiedSkills : []).map((s) => s.toLowerCase())
    );
    const matchedMandatory = selectedOpportunity.mandatorySkills.filter((s) =>
      resumeSkillSet.has(s.toLowerCase())
    );
    const missingMandatory = selectedOpportunity.mandatorySkills.filter(
      (s) => !resumeSkillSet.has(s.toLowerCase())
    );
    const matchedPreferred = selectedOpportunity.preferredSkills.filter((s) =>
      resumeSkillSet.has(s.toLowerCase())
    );
    const missingPreferred = selectedOpportunity.preferredSkills.filter(
      (s) => !resumeSkillSet.has(s.toLowerCase())
    );

    const eligible = missingMandatory.length === 0;
    return {
      matchedMandatory,
      missingMandatory,
      matchedPreferred,
      missingPreferred,
      eligible,
    };
  }, [usingSampleResume, selectedOpportunity]);

  /* ---------------------- Real evidence-based analysis -------------------- */
  const [demoClarifications, setDemoClarifications] = useState<Record<string, Record<string, string>>>({});
  const [serverResult, setServerResult] = useState<EligibilityResult | null>(null);
  const [analysisState, setAnalysisState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [analysisError, setAnalysisError] = useState('');
  const [analysisLimited, setAnalysisLimited] = useState(false);
  const { openUpgrade } = usePremiumGate();

  // Results stored by an older version of the matching engine are re-checked automatically
  // (a re-check of a listing already checked does not count towards the Free plan limit).
  const storedResult = useMemo(() => {
    if (!isAccount || !realResume) return null;
    const found = account?.eligibility.find((e) => e.resumeId === realResume.id && e.opportunityId === selectedOpportunity.id) ?? null;
    return found && isCurrentEligibility(found.requirements) ? found : null;
  }, [isAccount, realResume, account, selectedOpportunity.id]);

  // Account mode: analyse on the server when no stored result exists for this resume + opportunity.
  useEffect(() => {
    setServerResult(null);
    if (!isAccount || !realResume || storedResult) return;
    let cancelled = false;
    setAnalysisState('loading');
    setAnalysisError('');
    setAnalysisLimited(false);
    runEligibilityCheck({
      opportunityId: selectedOpportunity.id,
      q: selectedOpportunity.searchKeywords,
      l: selectedOpportunity.searchLocation,
    }).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setServerResult(result.data);
        setAnalysisState('idle');
        refreshAccount();
      } else {
        setAnalysisState('error');
        setAnalysisError(result.error);
        if (result.code === 'PREMIUM_REQUIRED') {
          setAnalysisLimited(true);
          openUpgrade('unlimited-eligibility');
        }
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAccount, realResume?.id, selectedOpportunity.id, storedResult?.id]);

  const realResult: Pick<EligibilityResult, 'requirements' | 'overall' | 'metCount' | 'missingCount' | 'unclearCount' | 'clarifications'> & { id?: string } | null =
    useMemo(() => {
      if (!realResume) return null;
      if (isAccount) return serverResult ?? storedResult;
      if (!demoUpload) return null;
      const clarifications = demoClarifications[selectedOpportunity.id] ?? {};
      const analysis = analyseEligibility(selectedOpportunity, demoUpload.text, demoUpload.resume.parsed, clarifications);
      return { ...analysis, clarifications };
    }, [realResume, isAccount, serverResult, storedResult, demoUpload, demoClarifications, selectedOpportunity]);

  const clarify = async (requirementId: string, note: string): Promise<string | null> => {
    if (!realResult) return 'Run the analysis first.';
    if (!isAccount) {
      setDemoClarifications((prev) => {
        const current = { ...(prev[selectedOpportunity.id] ?? {}) };
        if (note.trim()) current[requirementId] = note.trim().slice(0, 400);
        else delete current[requirementId];
        return { ...prev, [selectedOpportunity.id]: current };
      });
      return null;
    }
    if (!realResult.id) return 'Please wait for the analysis to finish.';
    const result = await saveClarification({ checkId: realResult.id, requirementId, note });
    if (!result.ok) return result.error;
    setServerResult(result.data);
    refreshAccount();
    return null;
  };

  /* -------------------------------- Upload -------------------------------- */
  const handleSelectedFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.pdf')) {
      setUploadError('Unsupported file format. Please upload your resume as a PDF file.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('File exceeds the 4 MB limit. Please select a smaller resume file.');
      return;
    }

    setUploadError('');
    setUploadProgress(25);
    try {
      const body = new FormData();
      body.append('file', file);
      setUploadProgress(55);
      const response = await fetch('/api/resume/', { method: 'POST', body });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        setUploadProgress(0);
        setUploadError(data?.error || 'The resume could not be processed. Please try again.');
        return;
      }
      setUploadProgress(100);
      const resume = data.resume as ResumeRecord;
      if (data.stored) {
        setJustUploaded(resume);
        onUpdateResumeFile(resumeFileDetails(resume));
        refreshAccount();
      } else {
        setDemoUpload({ resume, text: String(data.text ?? '') });
        setDemoClarifications({});
        onUpdateResumeFile({
          fileName: resume.fileName,
          fileSizeLabel: formatFileSize(resume.fileSize),
          fileType: 'PDF Document',
          uploadedAt: 'Analysed in demo workspace · not stored',
          isSample: false,
        });
      }
      setActiveView('analysis');
    } catch {
      setUploadProgress(0);
      setUploadError('Upload failed. Check your connection and try again.');
    }
  };

  const removeResume = async () => {
    if (isAccount && realResume) {
      const result = await deleteResume(realResume.id);
      if (!result.ok) {
        setUploadError(result.error);
        return;
      }
      refreshAccount();
    }
    setDemoUpload(null);
    setJustUploaded(null);
    onUpdateResumeFile(null);
    setUploadProgress(0);
  };

  const openStoredFile = async () => {
    if (!realResume || !isAccount) return;
    const result = await getResumeFileUrl(realResume.id);
    if (result.ok) window.open(result.data, '_blank', 'noopener,noreferrer');
    else setUploadError(result.error);
  };

  const loadSampleResume = () => {
    setUploadError('');
    setUploadProgress(100);
    setDemoUpload(null);
    onUpdateResumeFile({
      fileName: 'Aarav_Kulkarni_Resume_Sample.pdf',
      fileSizeLabel: '248 KB',
      fileType: 'PDF Document',
      uploadedAt: 'Loaded sample student resume',
      isSample: true,
    });
    setActiveView('analysis');
  };

  const assessmentPath = selectedOpportunity.assessmentModuleId
    ? `/dashboard/assessments?module=${selectedOpportunity.assessmentModuleId}&opp=${encodeURIComponent(selectedOpportunity.id)}`
    : '';
  // Shown here for guidance; the server and the database apply the same rule before an attempt starts.
  const readiness = realResult ? assessmentReadiness(realResult.requirements) : null;
  const uncoveredSkills = (realResult?.requirements ?? []).filter(
    (r) => r.category === 'skill' && r.level === 'mandatory' && r.assessmentTags?.length === 0
  );
  const detailsPath = withOpportunityContext(`/dashboard/opportunities/${selectedOpportunity.id}/`, selectedOpportunity);
  // Older check of the same listing with a previous resume: shown as outdated until the new result arrives.
  const outdatedResult = isAccount && !realResult ? account?.eligibility.find((e) => e.opportunityId === selectedOpportunity.id) ?? null : null;
  const clarifiedOverall = realResult ? summarise(realResult.requirements, realResult.clarifications).overall : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight">
            Resume Upload &amp; Eligibility Analysis
          </h1>
          <p className="text-sm text-[#65717D]">
            Separates resume extraction, baseline requirement matching, and skill verification assessments.
          </p>
        </div>

        {/* Switch between separate Upload & Analysis interfaces */}
        <div
          className="inline-flex items-center p-1 bg-white border border-[#E6EDF4] rounded-lg self-start"
          role="tablist"
          aria-label="Resume workflow sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'upload'}
            onClick={() => setActiveView('upload')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
              activeView === 'upload'
                ? 'bg-[#0788F9] text-white'
                : 'text-[#65717D] hover:text-[#101820]'
            }`}
          >
            1. Resume Upload
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'analysis'}
            onClick={() => setActiveView('analysis')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
              activeView === 'analysis'
                ? 'bg-[#0788F9] text-white'
                : 'text-[#65717D] hover:text-[#101820]'
            }`}
          >
            2. Resume Analysis &amp; Matching
          </button>
        </div>
      </div>

      {/* PART 1: RESUME UPLOAD INTERFACE */}
      {activeView === 'upload' && (
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#101820]">Upload Your Resume</h2>
              <p className="text-sm text-[#65717D]">
                Accepted format: PDF · Maximum file size: 4 MB
                {isAccount ? ' · Stored privately in your account' : ' · Demo uploads are analysed but not stored'}
              </p>
            </div>
            {!resumeFile && !isAccount && (
              <Button variant="secondary" size="sm" onClick={loadSampleResume}>
                Load Sample Student Resume
              </Button>
            )}
          </div>

          {/* Drag and Drop Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleSelectedFile(dropped);
            }}
            className={`border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-colors ${
              dragActive
                ? 'border-[#0788F9] bg-[#EFF8FF]'
                : 'border-[#C5E0FA] bg-[#F8FBFF]'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-white border border-[#D8ECFF] text-[#0788F9] flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-base font-semibold text-[#101820] mb-1">
              Drag and drop your resume file here
            </p>
            <p className="text-sm text-[#65717D] mb-5">
              Or select a PDF document from your device
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              data-testid="resume-file-input"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) void handleSelectedFile(chosen);
                e.target.value = '';
              }}
            />
            <Button
              type="button"
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Files
            </Button>
          </div>

          {uploadError && (
            <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3.5 text-xs text-[#B91C1C] font-medium">
              {uploadError}
            </div>
          )}

          {uploadProgress > 0 && uploadProgress < 100 && (
            <ProgressBar value={uploadProgress} label="Reading resume file..." />
          )}

          {/* File Details + Remove/Replace Options */}
          {resumeFile && (
            <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-white border border-[#D8ECFF] text-[#0788F9] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  {isAccount && realResume ? (
                    <button
                      type="button"
                      onClick={openStoredFile}
                      className="text-sm font-semibold text-[#101820] truncate hover:text-[#0788F9] cursor-pointer text-left max-w-full"
                      title="Open your stored file (private, short-lived link)"
                    >
                      {resumeFile.fileName}
                    </button>
                  ) : (
                    <p className="text-sm font-semibold text-[#101820] truncate">
                      {resumeFile.fileName}
                    </p>
                  )}
                  <p className="text-xs text-[#65717D]">
                    {resumeFile.fileType} · {resumeFile.fileSizeLabel} · {resumeFile.uploadedAt}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace</span>
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => void removeResume()}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveView('analysis')}
                >
                  <span>View Resume Analysis</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* PART 2: SEPARATE RESUME ANALYSIS & ELIGIBILITY INTERFACE */}
      {activeView === 'analysis' && (
        <div className="space-y-6">
          {/* Methodological Clarity Banner */}
          <div className="bg-[#EFF8FF] border border-[#D8ECFF] rounded-xl p-4 sm:p-5 flex items-start gap-3">
            <Info className="w-5 h-5 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm text-[#101820] leading-relaxed">
              <strong>Methodology Note:</strong> Resume extraction and eligibility matching only compare stated qualifications against role requirements. Unmatched or unverified skills do not imply candidate dishonesty—skills are evaluated objectively during the Skill Assessment stage.
              {realResume && ' Each result quotes the resume line it is based on; “Unclear” means the resume neither clearly confirms nor rules out the requirement.'}
            </div>
          </div>

          {!resumeFile && !realResume && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#92400E]">
                {isAccount
                  ? 'Upload your resume (PDF) in Step 1 to see a real, evidence-based eligibility analysis.'
                  : 'Showing sample extracted resume profile for demonstration. Upload your own file in Step 1 to replace the active file record.'}
              </p>
              <Button size="sm" variant="outline" onClick={() => setActiveView('upload')}>
                Upload Resume File
              </Button>
            </div>
          )}

          {realResume?.parsed.textQuality === 'low' && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 text-xs sm:text-sm text-[#92400E]">
              Very little text could be read from this PDF ({realResume.parsed.characterCount} characters). It may be a scanned
              image. Results are marked Unclear where text was missing; a text-based PDF gives more accurate results.
            </div>
          )}

          {/* Target Role Selector */}
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <label
                htmlFor="target-opp-select"
                className="text-sm font-semibold text-[#101820] block"
              >
                Compare Resume Against Opportunity
              </label>
              <p className="text-xs text-[#65717D]">
                Select a role to inspect mandatory and preferred requirement alignment.
              </p>
            </div>
            <select
              id="target-opp-select"
              value={selectedOpportunity.id}
              onChange={(e) => setSelectedOppId(e.target.value)}
              className="w-full sm:w-80 bg-[#F8FBFF] border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none"
            >
              {opportunityOptions.map((opp) => (
                <option key={opp.id} value={opp.id}>
                  {opp.title} — {opp.company}
                  {opp.source === 'jooble' ? ' (Jooble)' : ''}
                </option>
              ))}
            </select>
          </section>

          {/* Split Analysis: Extracted Info vs Requirement Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Stage A: Extracted Candidate Information */}
            <section className="lg:col-span-5 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#101820]">
                  Extracted Resume Details
                </h2>
                <StatusBadge
                  label={realResume ? realResume.fileName : resumeFile && usingSampleResume ? resumeFile.fileName : 'Sample Extraction'}
                  tone="blue"
                  showIcon={false}
                />
              </div>

              {realResume ? (
                <ResumeDetails
                  parsed={realResume.parsed}
                  meta={`Extracted ${formatDateTime(realResume.createdAt)} · ${realResume.pageCount ?? '?'} page(s) · ${realResume.parsed.characterCount.toLocaleString('en-IN')} characters read`}
                />
              ) : !extractedData ? (
                <p className="text-sm text-[#65717D]">No resume uploaded yet.</p>
              ) : (
                <>
                  <div className="space-y-2 text-sm border-b border-[#E6EDF4] pb-4">
                    <p className="font-semibold text-[#101820]">{extractedData.candidateName}</p>
                    <p className="text-[#65717D]">{extractedData.location}</p>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-[#65717D] tracking-wide">
                      Extracted Qualifications
                    </h3>
                    {extractedData.education.map((edu, index) => (
                      <div
                        key={`${edu.degree}-${index}`}
                        className="p-3 rounded-lg bg-[#F8FBFF] border border-[#E6EDF4] space-y-0.5"
                      >
                        <p className="text-sm font-medium text-[#101820]">{edu.degree}</p>
                        <p className="text-xs text-[#65717D]">{edu.institution}</p>
                        <p className="text-xs font-[family-name:var(--font-mono)] text-[#0788F9] tabular-nums">
                          {edu.graduationYear} · {edu.cgpaOrGrade}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#65717D] tracking-wide">
                      Identified Resume Skills
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {extractedData.identifiedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 text-xs font-medium bg-[#F1F9FF] text-[#101820] border border-[#D8ECFF] rounded"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Stage B: Job Requirement & Eligibility Comparison */}
            <section className="lg:col-span-7 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6EDF4]">
                <div>
                  <h2 className="text-base font-semibold text-[#101820]">
                    Eligibility &amp; Requirement Comparison
                  </h2>
                  <p className="text-xs text-[#65717D] mt-0.5">
                    Role: {selectedOpportunity.title} ({selectedOpportunity.company})
                  </p>
                </div>
                {realResume ? (
                  realResult && clarifiedOverall ? (
                    <StatusBadge label={OVERALL_LABELS[clarifiedOverall]} tone={OVERALL_TONES[clarifiedOverall]} />
                  ) : (
                    <StatusBadge label={analysisState === 'error' ? 'Analysis failed' : 'Analysing…'} tone="neutral" />
                  )
                ) : usingSampleResume ? (
                  <StatusBadge
                    label={
                      eligibilityComparison.eligible
                        ? OVERALL_LABELS.eligible
                        : `Missing ${eligibilityComparison.missingMandatory.length} Mandatory`
                    }
                    tone={eligibilityComparison.eligible ? 'green' : 'amber'}
                  />
                ) : (
                  <StatusBadge label="Pending Resume" tone="neutral" />
                )}
              </div>

              {realResume ? (
                <>
                  {outdatedResult && (
                    <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3" data-testid="outdated-result">
                      <strong>Outdated:</strong> your earlier result for this role ({OVERALL_LABELS[outdatedResult.overall]}, {formatDateTime(outdatedResult.updatedAt)}) used a
                      previous resume or older matching rules.{' '}
                      {analysisState === 'error' ? 'It has not been recalculated.' : 'It is being recalculated with your latest resume.'}
                    </p>
                  )}
                  {analysisState === 'error' && (
                    <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3.5 text-xs text-[#B91C1C] font-medium flex flex-wrap items-center justify-between gap-2">
                      <span>{analysisError}</span>
                      {analysisLimited && (
                        <Button size="sm" variant="outline" onClick={() => openUpgrade('unlimited-eligibility')}>
                          <span>See Premium</span>
                        </Button>
                      )}
                    </div>
                  )}
                  {realResult && (() => {
                    const submitted = account?.applications.find((a) => a.opportunityId === selectedOpportunity.id && a.submittedAt);
                    return submitted?.submission?.overall ? (
                      <p className="text-xs text-[#4B5865] bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-3">
                        <strong>Current result</strong> for your latest resume. Your submitted application keeps its own result:{' '}
                        {OVERALL_LABELS[submitted.submission.overall]} (checked {formatDateTime(submitted.submission.checkedAt)}).
                      </p>
                    ) : null;
                  })()}
                  {realResult && clarifiedOverall && (
                    <EligibilityReport
                      requirements={realResult.requirements}
                      overall={clarifiedOverall}
                      clarifications={realResult.clarifications}
                      onClarify={clarify}
                      onNavigate={onNavigate}
                      onReupload={() => setActiveView('upload')}
                      listingKey={selectedOpportunity.id}
                    />
                  )}
                </>
              ) : !usingSampleResume ? (
                <p className="text-sm text-[#65717D]">
                  Upload a resume to compare it with this role’s requirements.
                </p>
              ) : (
                <>
              {/* Mandatory Skills Comparison */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#101820]">
                  Mandatory Skills Check
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {eligibilityComparison.matchedMandatory.map((skill) => (
                    <div
                      key={skill}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]"
                    >
                      <span className="text-sm font-medium text-[#101820]">{skill}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Matched
                      </span>
                    </div>
                  ))}
                  {eligibilityComparison.missingMandatory.map((skill) => (
                    <div
                      key={skill}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]"
                    >
                      <span className="text-sm font-medium text-[#101820]">{skill}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Missing
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preferred Skills Comparison */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#101820]">
                  Preferred Skills Comparison
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {eligibilityComparison.matchedPreferred.map((skill) => (
                    <div
                      key={skill}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF]"
                    >
                      <span className="text-sm font-medium text-[#101820]">{skill}</span>
                      <span className="text-xs font-semibold text-[#0788F9]">Present</span>
                    </div>
                  ))}
                  {eligibilityComparison.missingPreferred.map((skill) => (
                    <div
                      key={skill}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#F8FAFC] border border-[#E6EDF4]"
                    >
                      <span className="text-sm font-medium text-[#65717D]">{skill}</span>
                      <span className="text-xs font-medium text-[#65717D]">Not Listed</span>
                    </div>
                  ))}
                </div>
              </div>
                </>
              )}

              {readiness && (
                <div
                  id="assessment-readiness"
                  data-testid="assessment-readiness"
                  className={`rounded-lg border p-4 space-y-1.5 ${readiness.allowed ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#FEF2F2] border-[#FECACA]'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#101820]">Skill assessment for this role</p>
                    <StatusBadge label={readiness.allowed ? 'Open' : 'Not Eligible'} tone={readiness.allowed ? 'green' : 'red'} />
                  </div>
                  <p className="text-xs text-[#4B5865] leading-relaxed">{readiness.message}</p>
                  {readiness.unmetQualifications.length > 0 && readiness.percentage !== null && (
                    <p className="text-xs text-[#4B5865]">
                      Skill match: {readiness.percentage}% · Qualification not met: {readiness.unmetQualifications.join('; ')}
                    </p>
                  )}
                  {readiness.allowed && uncoveredSkills.length > 0 && (
                    <p className="text-xs text-[#4B5865]">
                      SAARTHI has no questions yet for {uncoveredSkills.map((r) => r.requirement).join(', ')}, so the assessment will not cover {uncoveredSkills.length === 1 ? 'it' : 'them'}.
                    </p>
                  )}
                </div>
              )}

              {/* Next Action */}
              <div className="pt-4 border-t border-[#E6EDF4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#65717D] leading-relaxed">
                  {realResume
                    ? clarifiedOverall === 'eligible'
                      ? 'Your resume shows evidence for every mandatory requirement. Verify your skills with the assessment next.'
                      : clarifiedOverall === 'needs_clarification'
                      ? 'Check the original listing and add clarifications for the Unclear items. The assessment opens at an 80% skill match.'
                      : 'Strengthen the missing skills using Learning Resources, then upload your improved resume to check again.'
                    : eligibilityComparison.eligible && usingSampleResume
                    ? 'Your resume covers all mandatory requirements. Proceed to verify skills via assessment.'
                    : 'You can strengthen missing areas using Learning Resources or take the assessment to benchmark current proficiency.'}
                </p>
                <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('/dashboard/resources')}
                  >
                    Learning Resources
                  </Button>
                  {assessmentPath && (
                    <Button variant="outline" size="sm" onClick={() => onNavigate(detailsPath)}>
                      View Role &amp; Apply
                    </Button>
                  )}
                  {assessmentPath ? (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isAccount && !readiness?.allowed}
                      aria-describedby="assessment-readiness"
                      onClick={() => onNavigate(assessmentPath)}
                    >
                      <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Proceed to Assessment</span>
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate(detailsPath)}
                    >
                      <span>View Opportunity</span>
                    </Button>
                  )}
                </div>
              </div>
              {selectedOpportunity.source !== 'jooble' && selectedOpportunity.source !== 'company' && (
                <p className="text-[11px] text-[#65717D]">This role is a SAARTHI sample listing used for demonstration.</p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
