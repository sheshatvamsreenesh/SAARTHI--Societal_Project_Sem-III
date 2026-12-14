'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  Flag,
  Play,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { ConfirmDialog } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AssessmentModule } from '../types/saarthi';

interface AssessmentPageProps {
  assessments: AssessmentModule[];
  initialModuleId?: string;
  onCompleteAssessment: (
    moduleId: string,
    answers: Record<string, number>,
    elapsedSeconds: number
  ) => void;
  onNavigate: (path: string) => void;
}

type ViewStage = 'overview' | 'instructions' | 'active' | 'completed';

export const AssessmentPage: React.FC<AssessmentPageProps> = ({
  assessments,
  initialModuleId,
  onCompleteAssessment,
  onNavigate,
}) => {
  const [stage, setStage] = useState<ViewStage>(
    initialModuleId ? 'instructions' : 'overview'
  );
  const [selectedId, setSelectedId] = useState<string>(
    initialModuleId || assessments[0]?.id || ''
  );
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const activeModule = useMemo(
    () => assessments.find((m) => m.id === selectedId) || assessments[0],
    [assessments, selectedId]
  );

  useEffect(() => {
    if (initialModuleId && assessments.some((a) => a.id === initialModuleId)) {
      setSelectedId(initialModuleId);
      setStage('instructions');
    }
  }, [initialModuleId, assessments]);

  useEffect(() => {
    if (stage !== 'active') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const startModule = (mod: AssessmentModule) => {
    setSelectedId(mod.id);
    setAnswers({});
    setFlagged({});
    setCurrentQuestionIdx(0);
    setSecondsLeft(mod.durationMinutes * 60);
    setElapsedSeconds(0);
    setStage('active');
  };

  const finalizeSubmission = () => {
    setConfirmOpen(false);
    if (activeModule) {
      onCompleteAssessment(activeModule.id, answers, elapsedSeconds);
    }
    setStage('completed');
  };

  // 1. OVERVIEW LIST
  if (stage === 'overview') {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight">
            Skill Assessments
          </h1>
          <p className="text-sm text-[#65717D]">
            Evaluate your technical knowledge, core concepts, and scenario-based reasoning to update your Skill Verification Report.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assessments.map((mod) => {
            const statusTone =
              mod.status === 'Completed'
                ? 'green'
                : mod.status === 'Scheduled'
                ? 'blue'
                : 'neutral';
            return (
              <article
                key={mod.id}
                className="bg-white border border-[#E6EDF4] rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#65717D]">{mod.category}</span>
                    <StatusBadge label={mod.status} tone={statusTone} />
                  </div>
                  <h2 className="text-base font-semibold text-[#101820] leading-snug">
                    {mod.title}
                  </h2>
                  <p className="text-xs text-[#65717D]">{mod.scheduledLabel}</p>

                  <div className="pt-2 border-t border-[#E6EDF4] text-xs text-[#65717D] space-y-1.5">
                    <p className="font-[family-name:var(--font-mono)] tabular-nums">
                      {mod.totalQuestions} questions · {mod.durationMinutes} minutes
                    </p>
                    <p>Types: {mod.assessmentTypes.join(' · ')}</p>
                  </div>
                </div>

                <Button
                  variant={mod.status === 'Completed' ? 'outline' : 'primary'}
                  size="sm"
                  fullWidth
                  onClick={() => {
                    setSelectedId(mod.id);
                    setStage('instructions');
                  }}
                >
                  <span>
                    {mod.status === 'Completed' ? 'Retake / Review Instructions' : 'View Instructions'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  if (!activeModule) return null;

  // 2. ASSESSMENT INSTRUCTIONS
  if (stage === 'instructions') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => setStage('overview')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#65717D] hover:text-[#101820] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Assessments</span>
        </button>

        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2 pb-5 border-b border-[#E6EDF4]">
            <StatusBadge label={activeModule.category} tone="blue" showIcon={false} />
            <h1 className="text-2xl font-bold text-[#101820] tracking-tight">
              {activeModule.title}
            </h1>
            <p className="text-sm text-[#65717D]">
              Assessment formats included: {activeModule.assessmentTypes.join(', ')}
            </p>
          </div>

          {/* Overview Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4">
              <p className="text-xs text-[#65717D]">Questions</p>
              <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#101820] tabular-nums mt-1">
                {activeModule.totalQuestions}
              </p>
            </div>
            <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4">
              <p className="text-xs text-[#65717D]">Time Limit</p>
              <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#101820] tabular-nums mt-1">
                {activeModule.durationMinutes} mins
              </p>
            </div>
            <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4">
              <p className="text-xs text-[#65717D]">Format</p>
              <p className="text-sm font-semibold text-[#101820] mt-2">
                Single-choice &amp; Scenario
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#101820]">
              Assessment Instructions
            </h2>
            <ul className="space-y-2.5 text-sm text-[#65717D] leading-relaxed">
              {activeModule.instructions.map((rule, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-[#0788F9] mt-0.5 tabular-nums">
                    0{i + 1}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#E6EDF4] flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setStage('overview')}>
              Cancel
            </Button>
            <Button variant="primary" size="lg" onClick={() => startModule(activeModule)}>
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start Assessment</span>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  // 3. ACTIVE ASSESSMENT WORKSPACE
  if (stage === 'active') {
    const question = activeModule.questions[currentQuestionIdx];
    const answeredCount = Object.keys(answers).length;
    const isFlagged = Boolean(flagged[question.id]);

    return (
      <div className="space-y-6">
        {/* Top Assessment Bar with Timer */}
        <section className="bg-white border border-[#E6EDF4] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-[#65717D]">{activeModule.title}</p>
            <p className="text-sm font-semibold text-[#101820] font-[family-name:var(--font-mono)] tabular-nums">
              Question {currentQuestionIdx + 1} of {activeModule.questions.length} ·{' '}
              {answeredCount} answered
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border font-[family-name:var(--font-mono)] text-sm font-semibold tabular-nums ${
                secondsLeft < 120
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#EFF8FF] border-[#D8ECFF] text-[#0788F9]'
              }`}
              aria-label="Remaining assessment time"
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>{formatTime(secondsLeft)}</span>
            </div>
            <Button variant="primary" size="sm" onClick={() => setConfirmOpen(true)}>
              Submit Assessment
            </Button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question & Answer Section */}
          <section className="lg:col-span-8 bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E6EDF4]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#65717D]">
                <StatusBadge label={question.type} tone="blue" showIcon={false} />
                <span>·</span>
                <span className="font-semibold text-[#101820]">Skill: {question.skillTag}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFlagged((prev) => ({ ...prev, [question.id]: !prev[question.id] }))
                }
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                  isFlagged
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                    : 'bg-white border-[#E6EDF4] text-[#65717D] hover:text-[#101820]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isFlagged ? 'Marked for Review' : 'Mark for Review'}</span>
              </button>
            </div>

            <h2 className="text-base sm:text-lg font-semibold text-[#101820] leading-relaxed">
              {question.prompt}
            </h2>

            <div className="space-y-3" role="radiogroup" aria-label={`Options for question ${currentQuestionIdx + 1}`}>
              {question.options.map((opt, idx) => {
                const selected = answers[question.id] === idx;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [question.id]: idx }))
                    }
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                      selected
                        ? 'bg-[#EFF8FF] border-[#0788F9] text-[#101820]'
                        : 'bg-white border-[#E6EDF4] hover:border-[#0788F9]/50 text-[#101820]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 text-xs font-semibold ${
                        selected
                          ? 'bg-[#0788F9] border-[#0788F9] text-white'
                          : 'border-[#C5D1DD] text-[#65717D]'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-sm leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Previous & Next Controls */}
            <div className="pt-4 border-t border-[#E6EDF4] flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={currentQuestionIdx === 0}
                onClick={() => setCurrentQuestionIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </Button>

              {currentQuestionIdx < activeModule.questions.length - 1 ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    setCurrentQuestionIdx((i) =>
                      Math.min(activeModule.questions.length - 1, i + 1)
                    )
                  }
                >
                  <span>Next Question</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setConfirmOpen(true)}
                >
                  <span>Review &amp; Submit</span>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </section>

          {/* Question Navigator Sidebar */}
          <aside className="lg:col-span-4 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-semibold text-[#101820]">Question Navigator</h3>
            <div className="grid grid-cols-5 gap-2">
              {activeModule.questions.map((q, idx) => {
                const isCurrent = idx === currentQuestionIdx;
                const isAnswered = answers[q.id] !== undefined;
                const isMarked = Boolean(flagged[q.id]);

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentQuestionIdx(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-10 rounded-lg font-[family-name:var(--font-mono)] text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                      isCurrent
                        ? 'bg-[#0788F9] border-[#0788F9] text-white'
                        : isMarked
                        ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                        : isAnswered
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                        : 'bg-white border-[#E6EDF4] text-[#65717D] hover:border-[#0788F9]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#E6EDF4] space-y-2 text-xs text-[#65717D]">
              <div className="flex items-center justify-between">
                <span>Answered</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-[#15803D] tabular-nums">
                  {answeredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Unanswered</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-[#101820] tabular-nums">
                  {activeModule.questions.length - answeredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Marked for Review</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-[#B45309] tabular-nums">
                  {Object.values(flagged).filter(Boolean).length}
                </span>
              </div>
            </div>
          </aside>
        </div>

        <ConfirmDialog
          open={confirmOpen}
          title="Submit Skill Assessment?"
          description={`You have answered ${answeredCount} of ${activeModule.questions.length} questions. Submitting updates your demonstration Skill Verification Report.`}
          confirmLabel="Submit Assessment"
          cancelLabel="Continue Reviewing"
          onConfirm={finalizeSubmission}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
    );
  }

  // 4. ASSESSMENT COMPLETION STATUS
  const answeredTotal = Object.keys(answers).length;
  return (
    <div className="max-w-2xl mx-auto">
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-8 text-center space-y-6">
        <div className="w-14 h-14 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center mx-auto">
          <ClipboardCheck className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <StatusBadge label="Assessment Completed (Demo)" tone="green" />
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight pt-1">
            {activeModule.title}
          </h1>
          <p className="text-sm text-[#65717D] leading-relaxed">
            Your responses have been recorded in the demonstration workspace and reflected in your Skill Verification Report.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 text-left max-w-md mx-auto">
          <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4">
            <p className="text-xs text-[#65717D]">Questions Answered</p>
            <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#101820] tabular-nums mt-0.5">
              {answeredTotal} / {activeModule.questions.length}
            </p>
          </div>
          <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4">
            <p className="text-xs text-[#65717D]">Time Elapsed</p>
            <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#101820] tabular-nums mt-0.5">
              {formatTime(elapsedSeconds)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button variant="outline" onClick={() => setStage('overview')}>
            Back to Assessments
          </Button>
          <Button variant="primary" onClick={() => onNavigate('/dashboard/skill-report')}>
            <FileBarChart2 className="w-4 h-4" aria-hidden="true" />
            <span>View Skill Verification Report</span>
          </Button>
        </div>
      </section>
    </div>
  );
};
