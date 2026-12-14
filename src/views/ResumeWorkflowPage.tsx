'use client';

import React, { useMemo, useRef, useState } from 'react';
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
import { StatusBadge } from '../components/ui/StatusBadge';
import { SAMPLE_EXTRACTED_RESUME, SAMPLE_OPPORTUNITIES } from '../data/demoData';
import { ExtractedResumeData, ResumeFileDetails } from '../types/saarthi';

interface ResumeWorkflowPageProps {
  initialOpportunityId?: string;
  resumeFile: ResumeFileDetails | null;
  onUpdateResumeFile: (file: ResumeFileDetails | null) => void;
  onNavigate: (path: string) => void;
}

export const ResumeWorkflowPage: React.FC<ResumeWorkflowPageProps> = ({
  initialOpportunityId,
  resumeFile,
  onUpdateResumeFile,
  onNavigate,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedOppId, setSelectedOppId] = useState(
    initialOpportunityId || SAMPLE_OPPORTUNITIES[0].id
  );
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(resumeFile ? 100 : 0);
  const [uploadError, setUploadError] = useState('');
  const [activeView, setActiveView] = useState<'upload' | 'analysis'>(
    resumeFile ? 'analysis' : 'upload'
  );

  const selectedOpportunity = useMemo(
    () =>
      SAMPLE_OPPORTUNITIES.find((o) => o.id === selectedOppId) ||
      SAMPLE_OPPORTUNITIES[0],
    [selectedOppId]
  );

  const extractedData: ExtractedResumeData = SAMPLE_EXTRACTED_RESUME;

  const eligibilityComparison = useMemo(() => {
    const resumeSkillSet = new Set(
      extractedData.identifiedSkills.map((s) => s.toLowerCase())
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
  }, [extractedData, selectedOpportunity]);

  const handleSelectedFile = (file: File) => {
    const allowedExtensions = ['.pdf', '.doc', '.docx'];
    const lowerName = file.name.toLowerCase();
    const isAllowed = allowedExtensions.some((ext) => lowerName.endsWith(ext));

    if (!isAllowed) {
      setUploadError('Unsupported file format. Please upload a PDF, DOC, or DOCX file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds the 5 MB limit. Please select a smaller resume file.');
      return;
    }

    setUploadError('');
    setUploadProgress(25);

    window.setTimeout(() => setUploadProgress(70), 150);
    window.setTimeout(() => {
      setUploadProgress(100);
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      onUpdateResumeFile({
        fileName: file.name,
        fileSizeLabel: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
        fileType: lowerName.endsWith('.pdf')
          ? 'PDF Document'
          : lowerName.endsWith('.docx')
          ? 'Word Document (DOCX)'
          : 'Word Document (DOC)',
        uploadedAt: 'Uploaded in current preview session',
        isSample: false,
      });
    }, 360);
  };

  const loadSampleResume = () => {
    setUploadError('');
    setUploadProgress(100);
    onUpdateResumeFile({
      fileName: 'Aarav_Kulkarni_Resume_Sample.pdf',
      fileSizeLabel: '248 KB',
      fileType: 'PDF Document',
      uploadedAt: 'Loaded sample student resume',
      isSample: true,
    });
    setActiveView('analysis');
  };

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
                Accepted formats: PDF, DOC, DOCX · Maximum file size: 5 MB
              </p>
            </div>
            {!resumeFile && (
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
              if (dropped) handleSelectedFile(dropped);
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
              Or select a PDF, DOC, or DOCX document from your device
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) handleSelectedFile(chosen);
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
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3.5 text-xs text-[#B91C1C] font-medium">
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
                  <p className="text-sm font-semibold text-[#101820] truncate">
                    {resumeFile.fileName}
                  </p>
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
                  onClick={() => {
                    onUpdateResumeFile(null);
                    setUploadProgress(0);
                  }}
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
            </div>
          </div>

          {!resumeFile && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#92400E]">
                Showing sample extracted resume profile for demonstration. Upload your own file in Step 1 to replace the active file record.
              </p>
              <Button size="sm" variant="outline" onClick={() => setActiveView('upload')}>
                Upload Resume File
              </Button>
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
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
              className="w-full sm:w-80 bg-[#F8FBFF] border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none"
            >
              {SAMPLE_OPPORTUNITIES.map((opp) => (
                <option key={opp.id} value={opp.id}>
                  {opp.title} — {opp.company}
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
                  label={resumeFile ? resumeFile.fileName : 'Sample Extraction'}
                  tone="blue"
                  showIcon={false}
                />
              </div>

              <div className="space-y-2 text-sm border-b border-[#E6EDF4] pb-4">
                <p className="font-semibold text-[#101820]">{extractedData.candidateName}</p>
                <p className="text-[#65717D]">{extractedData.email}</p>
                <p className="text-[#65717D]">
                  {extractedData.phone} · {extractedData.location}
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#65717D] tracking-wide">
                  Extracted Qualifications
                </h3>
                {extractedData.education.map((edu) => (
                  <div
                    key={edu.degree}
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
                <StatusBadge
                  label={
                    eligibilityComparison.eligible
                      ? 'Meets Baseline Eligibility'
                      : `Missing ${eligibilityComparison.missingMandatory.length} Mandatory`
                  }
                  tone={eligibilityComparison.eligible ? 'green' : 'amber'}
                />
              </div>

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

              {/* Next Action */}
              <div className="pt-4 border-t border-[#E6EDF4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#65717D] leading-relaxed">
                  {eligibilityComparison.eligible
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
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      onNavigate(
                        `/dashboard/assessments?module=${selectedOpportunity.assessmentModuleId}`
                      )
                    }
                  >
                    <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Proceed to Assessment</span>
                  </Button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
