'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HelpCircle,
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
import { analyseEligibility, OVERALL_LABELS, summarise } from '../lib/eligibility/engine';
import { withOpportunityContext } from '../lib/opportunities/catalog';
import { formatFileSize, formatDateTime, resumeFileDetails } from '../lib/workspace/derive';
import {
  EligibilityOverall,
  EligibilityResult,
  ExtractedResumeData,
  Opportunity,
  RequirementCheck,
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
  partially_eligible: 'amber',
  needs_clarification: 'amber',
  not_eligible: 'red',
};

const TILE_STYLES: Record<RequirementCheck['status'], { tile: string; label: string; text: string }> = {
  Met: { tile: 'bg-[#F0FDF4] border-[#BBF7D0]', label: 'Met', text: 'text-[#15803D]' },
  Missing: { tile: 'bg-[#FEF2F2] border-[#FECACA]', label: 'Missing', text: 'text-[#B91C1C]' },
  Unclear: { tile: 'bg-[#FFFBEB] border-[#FDE68A]', label: 'Unclear', text: 'text-[#B45309]' },
};

const RequirementTile: React.FC<{
  check: RequirementCheck;
  clarification?: string;
  onClarify?: (requirementId: string, note: string) => Promise<string | null>;
}> = ({ check, clarification, onClarify }) => {
  const style = TILE_STYLES[check.status];
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(clarification ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icon = check.status === 'Met' ? CheckCircle2 : check.status === 'Missing' ? AlertTriangle : HelpCircle;

  return (
    <div className={`p-3 rounded-lg border ${style.tile} space-y-1.5`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-[#101820]">{check.requirement}</span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${style.text}`}>
          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          {style.label}
        </span>
      </div>
      {check.evidence && (
        <p className="text-xs text-[#4B5865] leading-relaxed">
          <span className="font-semibold">Resume evidence:</span> “{check.evidence}”
        </p>
      )}
      <p className="text-xs text-[#65717D] leading-relaxed">{check.reason}</p>
      {check.status === 'Unclear' && clarification && !editing && (
        <p className="text-xs text-[#101820] bg-white/70 border border-[#FDE68A] rounded px-2 py-1.5">
          <span className="font-semibold">Clarified by student (self-declared):</span> {clarification}
        </p>
      )}
      {check.status === 'Unclear' && onClarify && (
        <div className="space-y-1.5">
          {editing ? (
            <>
              <label className="sr-only" htmlFor={`clarify-${check.id}`}>
                Clarification for {check.requirement}
              </label>
              <textarea
                id={`clarify-${check.id}`}
                value={note}
                maxLength={400}
                rows={2}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Used it in my final-year project (not listed on resume)"
                className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-2.5 py-2 text-xs text-[#101820] focus:outline-none"
              />
              {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    const err = await onClarify(check.id, note);
                    setSaving(false);
                    setError(err);
                    if (!err) setEditing(false);
                  }}
                >
                  {saving ? 'Saving…' : 'Save Clarification'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
            >
              {clarification ? 'Edit clarification' : 'Add clarification'}
            </button>
          )}
        </div>
      )}
    </div>
  );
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

  // Opportunities that can be compared: samples, the one from the URL, and the student's own tracked listings.
  const opportunityOptions = useMemo(() => {
    const map = new Map<string, Opportunity>();
    if (initialOpportunity) map.set(initialOpportunity.id, initialOpportunity);
    for (const o of SAMPLE_OPPORTUNITIES) if (!map.has(o.id)) map.set(o.id, { ...o, source: 'sample' });
    for (const o of [
      ...(account?.saved.map((s) => s.opportunity) ?? []),
      ...(account?.applications.map((a) => a.opportunity) ?? []),
      ...(account?.eligibility.map((e) => e.opportunity) ?? []),
    ]) {
      if (o?.id && !map.has(o.id)) map.set(o.id, o);
    }
    return Array.from(map.values());
  }, [initialOpportunity, account]);

  const [selectedOppId, setSelectedOppId] = useState(
    initialOpportunity?.id ||
      (initialOpportunityId && opportunityOptions.some((o) => o.id === initialOpportunityId)
        ? initialOpportunityId
        : SAMPLE_OPPORTUNITIES[0].id)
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

  const storedResult = useMemo(
    () =>
      isAccount && realResume
        ? account?.eligibility.find((e) => e.resumeId === realResume.id && e.opportunityId === selectedOpportunity.id) ?? null
        : null,
    [isAccount, realResume, account, selectedOpportunity.id]
  );

  // Account mode: analyse on the server when no stored result exists for this resume + opportunity.
  useEffect(() => {
    setServerResult(null);
    if (!isAccount || !realResume || storedResult) return;
    let cancelled = false;
    setAnalysisState('loading');
    setAnalysisError('');
    setAnalysisLimited(false);
    runEligibilityCheck({
      resumeId: realResume.id,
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
  const mandatoryChecks = realResult?.requirements.filter((r) => r.kind === 'mandatory') ?? [];
  const preferredChecks = realResult?.requirements.filter((r) => r.kind === 'preferred') ?? [];
  const criteriaChecks = realResult?.requirements.filter((r) => r.kind === 'criterion') ?? [];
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
                Select any sample role to inspect mandatory and preferred requirement alignment.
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

              {!extractedData ? (
                <p className="text-sm text-[#65717D]">No resume uploaded yet.</p>
              ) : (
                <>
                  <div className="space-y-2 text-sm border-b border-[#E6EDF4] pb-4">
                    <p className="font-semibold text-[#101820]">{extractedData.candidateName}</p>
                    <p className="text-[#65717D]">{extractedData.email}</p>
                    <p className="text-[#65717D]">
                      {extractedData.phone} · {extractedData.location}
                    </p>
                    {realResume && (
                      <p className="text-xs text-[#65717D]">
                        Extracted {formatDateTime(realResume.createdAt)} · {realResume.pageCount ?? '?'} page(s) ·{' '}
                        {realResume.parsed.characterCount.toLocaleString('en-IN')} characters read
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-[#65717D] tracking-wide">
                      Extracted Qualifications
                    </h3>
                    {extractedData.education.length === 0 && (
                      <p className="text-xs text-[#65717D]">No education details were found in the resume text.</p>
                    )}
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
                    {extractedData.identifiedSkills.length === 0 && (
                      <p className="text-xs text-[#65717D]">No recognised skills were found in the resume text.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {(realResume ? realResume.parsed.skills : extractedData.identifiedSkills.map((skill) => ({ skill, evidence: '' }))).map((s) => (
                        <span
                          key={s.skill}
                          title={s.evidence ? `Found in: ${s.evidence}` : undefined}
                          className="px-2.5 py-1 text-xs font-medium bg-[#F1F9FF] text-[#101820] border border-[#D8ECFF] rounded"
                        >
                          {s.skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {realResume && (realResume.parsed.experience.length > 0 || realResume.parsed.projects.length > 0) && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#65717D] tracking-wide">
                        Experience &amp; Projects
                      </h3>
                      <ul className="space-y-1.5 text-xs text-[#4B5865] leading-relaxed">
                        {[...realResume.parsed.experience, ...realResume.parsed.projects].slice(0, 6).map((line) => (
                          <li key={line} className="flex items-start gap-2">
                            <span className="text-[#0788F9] font-bold" aria-hidden="true">·</span>
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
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
                        ? 'Meets Baseline Eligibility'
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
                  {realResult && (
                    <>
                      <p className="text-xs text-[#65717D]">
                        {realResult.metCount} met · {realResult.missingCount} missing · {realResult.unclearCount} unclear
                        {Object.keys(realResult.clarifications).length > 0 &&
                          ` · ${Object.keys(realResult.clarifications).length} clarified by you (self-declared)`}
                      </p>
                      {[
                        { title: 'Mandatory Skills Check', items: mandatoryChecks },
                        { title: 'Preferred Skills Comparison', items: preferredChecks },
                        { title: 'Eligibility Criteria', items: criteriaChecks },
                      ]
                        .filter((group) => group.items.length > 0)
                        .map((group) => (
                          <div key={group.title} className="space-y-3">
                            <h3 className="text-sm font-semibold text-[#101820]">{group.title}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {group.items.map((check) => (
                                <RequirementTile
                                  key={`${selectedOpportunity.id}-${check.id}`}
                                  check={check}
                                  clarification={realResult.clarifications[check.id]}
                                  onClarify={clarify}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                    </>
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

              {/* Next Action */}
              <div className="pt-4 border-t border-[#E6EDF4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#65717D] leading-relaxed">
                  {realResume
                    ? clarifiedOverall === 'eligible'
                      ? 'Your resume shows evidence for the baseline requirements. Proceed to verify skills via assessment.'
                      : 'Strengthen missing areas using Learning Resources, clarify Unclear items, or take the assessment to benchmark current proficiency.'
                    : eligibilityComparison.eligible && usingSampleResume
                    ? 'Your resume covers all mandatory requirements. Proceed to verify skills via assessment.'
                    : 'You can strengthen missing areas using Learning Resources or take the assessment to benchmark current proficiency.'}
                </p>
                <div className="flex items-center gap-2.5 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate('/dashboard/resources')}
                  >
                    Learning Resources
                  </Button>
                  {assessmentPath ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate(assessmentPath)}
                    >
                      <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Proceed to Assessment</span>
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate(withOpportunityContext(`/dashboard/opportunities/${selectedOpportunity.id}/`, selectedOpportunity))}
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
