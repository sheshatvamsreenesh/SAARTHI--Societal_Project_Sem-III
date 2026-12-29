'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  Flag,
  Lock,
  Play,
  XCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { exitFullscreen, useAssessmentMonitor } from '../lib/assessment/monitor';
import { ConfirmDialog } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  AssessmentAttemptSummary,
  AssessmentModule,
  AssessmentQuestion,
  AssessmentResult,
  AssessmentReviewItem,
  LiveAssessmentSession,
} from '../types/saarthi';

type EngineResult<T> = { ok: true; data: T; error?: undefined } | { ok: false; error: string; data?: undefined };

/** Server-scored assessment engine used for signed-in students. */
export interface LiveAssessmentEngine {
  start: (moduleId: string) => Promise<EngineResult<LiveAssessmentSession>>;
  submit: (attemptId: string, answers: Record<string, number>) => Promise<EngineResult<AssessmentResult>>;
  loadReview: (attemptId: string) => Promise<EngineResult<AssessmentResult>>;
  history: AssessmentAttemptSummary[];
  plan: 'free' | 'premium';
  /** Opens the upgrade dialog (Free accounts). */
  onUpgrade?: () => void;
}

/** Eligibility for the role the assessment was opened from. */
export interface AssessmentGate {
  blocked: boolean;
  title: string;
  message: string;
  missing: string[];
  checkPath: string;
}

interface AssessmentPageProps {
  gate?: AssessmentGate;
  assessments: AssessmentModule[];
  initialModuleId?: string;
  onCompleteAssessment: (
    moduleId: string,
    answers: Record<string, number>,
    elapsedSeconds: number
  ) => void;
  onNavigate: (path: string) => void;
  /** When provided, questions come from the server, scoring happens in the database and answers are never sent to the browser. */
  liveEngine?: LiveAssessmentEngine;
}

type ViewStage = 'overview' | 'instructions' | 'active' | 'completed';

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Demo questions in random order with shuffled options; originalIndex maps a displayed option back to the bank. */
function randomiseDemoQuestions(questions: AssessmentQuestion[]) {
  return shuffle(questions).map((q) => {
    const order = shuffle(q.options.map((_, i) => i));
    return {
      question: {
        ...q,
        options: order.map((i) => q.options[i]),
        correctIndex: q.correctIndex === undefined ? undefined : order.indexOf(q.correctIndex),
      },
      order,
    };
  });
}

function scoreDemo(questions: AssessmentQuestion[], answers: Record<string, number>, moduleId: string, auto: boolean): AssessmentResult {
  const skillResults: AssessmentResult['skillResults'] = {};
  const review: AssessmentReviewItem[] = questions.map((q) => {
    const selected = answers[q.id];
    const isCorrect = selected !== undefined && selected === q.correctIndex;
    const entry = (skillResults[q.skillTag] ??= { correct: 0, total: 0, answered: 0 });
    entry.total += 1;
    if (selected !== undefined) entry.answered += 1;
    if (isCorrect) entry.correct += 1;
    return {
      questionId: q.id,
      type: q.type,
      skillTag: q.skillTag,
      prompt: q.prompt,
      codeSnippet: q.codeSnippet,
      options: q.options,
      selectedIndex: selected ?? null,
      correctIndex: q.correctIndex ?? -1,
      isCorrect,
      explanation: '',
    };
  });
  const score = review.filter((r) => r.isCorrect).length;
  return {
    attemptId: 'demo',
    moduleId,
    score,
    total: questions.length,
    percentage: questions.length ? Math.round((score / questions.length) * 100) : 0,
    skillResults,
    review,
    autoSubmitted: auto,
    submittedAt: new Date().toISOString(),
  };
}

function formatAttemptDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const AssessmentPage: React.FC<AssessmentPageProps> = ({
  assessments,
  initialModuleId,
  onCompleteAssessment,
  onNavigate,
  liveEngine,
  gate,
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
  const [sessionQuestions, setSessionQuestions] = useState<AssessmentQuestion[]>([]);
  const [demoOrders, setDemoOrders] = useState<Record<string, number[]>>({});
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [engineError, setEngineError] = useState('');
  const submittingRef = useRef(false);
  const monitor = useAssessmentMonitor(stage === 'active', attemptId);

  const activeModule = useMemo(
    () => assessments.find((m) => m.id === selectedId) || assessments[0],
    [assessments, selectedId]
  );

  // Open the requested module once per URL change (not when saved data refreshes after a submission).
  const appliedModuleRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (appliedModuleRef.current === initialModuleId) return;
    if (initialModuleId && assessments.some((a) => a.id === initialModuleId)) {
      appliedModuleRef.current = initialModuleId;
      setSelectedId(initialModuleId);
      setStage('instructions');
    }
  }, [initialModuleId, assessments]);

  useEffect(() => {
    if (stage !== 'active' || !deadline) return;
    const tick = () => {
      const now = Date.now();
      setSecondsLeft(Math.max(0, Math.ceil((deadline - now) / 1000)));
      setElapsedSeconds(Math.max(0, Math.floor((Math.min(now, deadline) - startedAtMs) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [stage, deadline, startedAtMs]);

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const startModule = async (mod: AssessmentModule) => {
    setSelectedId(mod.id);
    setAnswers({});
    setFlagged({});
    setCurrentQuestionIdx(0);
    setResult(null);
    setEngineError('');
    submittingRef.current = false;

    // Asked for first, while the click still counts as a user action.
    if (!(await monitor.enter())) {
      setEngineError('Fullscreen is required for this assessment. Allow fullscreen for this site and press Start again.');
      return;
    }

    if (liveEngine) {
      setBusy(true);
      const started = await liveEngine.start(mod.id);
      setBusy(false);
      if (!started.ok) {
        exitFullscreen();
        setEngineError(started.error);
        return;
      }
      const session = started.data;
      // Use the server clock for the deadline so a wrong device clock cannot extend the time.
      const offset = new Date(session.serverNow).getTime() - Date.now();
      setAttemptId(session.attemptId);
      setSessionQuestions(
        session.questions.map((q) => ({ ...q, codeSnippet: q.codeSnippet ?? undefined }))
      );
      setStartedAtMs(new Date(session.startedAt).getTime() - offset);
      setDeadline(new Date(session.expiresAt).getTime() - offset);
      setSecondsLeft(Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - new Date(session.serverNow).getTime()) / 1000)));
      setElapsedSeconds(0);
      setStage('active');
      return;
    }

    const randomised = randomiseDemoQuestions(mod.questions);
    setSessionQuestions(randomised.map((r) => r.question));
    setDemoOrders(Object.fromEntries(randomised.map((r) => [r.question.id, r.order])));
    setAttemptId(null);
    const now = Date.now();
    setStartedAtMs(now);
    setDeadline(now + mod.durationMinutes * 60 * 1000);
    setSecondsLeft(mod.durationMinutes * 60);
    setElapsedSeconds(0);
    setStage('active');
  };

  const finalizeSubmission = useCallback(
    async (auto = false) => {
      if (submittingRef.current || !activeModule) return;
      // Manual submission is only possible inside the monitored view; the timer always submits.
      if (!auto && !monitor.ready()) {
        setConfirmOpen(false);
        return;
      }
      submittingRef.current = true;
      setConfirmOpen(false);

      if (liveEngine && attemptId) {
        setBusy(true);
        const submitted = await liveEngine.submit(attemptId, answers);
        setBusy(false);
        if (!submitted.ok) {
          submittingRef.current = false;
          setEngineError(submitted.error);
          return;
        }
        setResult(submitted.data);
        setStage('completed');
        monitor.finish();
        return;
      }

      // Demo workspace: map displayed options back to the bank before updating the demo report.
      const originalAnswers: Record<string, number> = {};
      for (const [qid, displayed] of Object.entries(answers)) {
        const order = demoOrders[qid];
        originalAnswers[qid] = order ? order[displayed] : displayed;
      }
      onCompleteAssessment(activeModule.id, originalAnswers, elapsedSeconds);
      setResult(scoreDemo(sessionQuestions, answers, activeModule.id, auto));
      setStage('completed');
      monitor.finish();
    },
    [activeModule, liveEngine, attemptId, answers, demoOrders, onCompleteAssessment, elapsedSeconds, sessionQuestions, monitor]
  );

  // Auto-submit when the timer reaches zero.
  useEffect(() => {
    if (stage === 'active' && deadline && secondsLeft === 0 && Date.now() >= deadline) {
      void finalizeSubmission(true);
    }
  }, [stage, deadline, secondsLeft, finalizeSubmission]);

  const openReview = async (attempt: AssessmentAttemptSummary) => {
    if (!liveEngine) return;
    setBusy(true);
    const loaded = await liveEngine.loadReview(attempt.id);
    setBusy(false);
    if (!loaded.ok) {
      setEngineError(loaded.error);
      return;
    }
    setSelectedId(attempt.moduleId);
    setResult(loaded.data);
    setElapsedSeconds(
      attempt.submittedAt && attempt.startedAt
        ? Math.max(0, Math.floor((new Date(attempt.submittedAt).getTime() - new Date(attempt.startedAt).getTime()) / 1000))
        : 0
    );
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

        {engineError && (
          <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3.5 text-xs text-[#B91C1C] font-medium">
            {engineError}
          </div>
        )}

        {liveEngine && (
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#101820]">Attempt History</h2>
              {liveEngine.plan === 'premium' ? (
                <span className="text-xs text-[#65717D]">Premium: unlimited retests</span>
              ) : (
                <span className="flex flex-wrap items-center gap-2 text-xs text-[#65717D]">
                  <span>Free plan: 3 attempts per assessment every 24 hours</span>
                  {liveEngine.onUpgrade && (
                    <button
                      type="button"
                      onClick={liveEngine.onUpgrade}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                    >
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      Unlimited with Premium
                    </button>
                  )}
                </span>
              )}
            </div>
            {liveEngine.history.filter((a) => a.status === 'submitted').length === 0 ? (
              <p className="text-sm text-[#65717D]">No submitted attempts yet. Your scored attempts will appear here.</p>
            ) : (
              <div className="divide-y divide-[#E6EDF4]">
                {liveEngine.history
                  .filter((a) => a.status === 'submitted')
                  .slice(0, 20)
                  .map((attempt) => (
                    <div key={attempt.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#101820] truncate">{attempt.moduleTitle}</p>
                        <p className="text-xs text-[#65717D] font-[family-name:var(--font-mono)] tabular-nums">
                          {formatAttemptDate(attempt.submittedAt)} · {attempt.score}/{attempt.total} ·{' '}
                          {Math.round(attempt.percentage ?? 0)}%{attempt.autoSubmitted ? ' · auto-submitted' : ''}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => void openReview(attempt)}>
                        Review Answers
                      </Button>
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}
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

          <div className="bg-[#F8FBFF] border border-[#E6EDF4] rounded-lg p-4 text-sm text-[#4B5865] leading-relaxed space-y-1">
            <p className="font-semibold text-[#101820]">Fullscreen and tab monitoring</p>
            <p>
              The assessment opens in fullscreen. Leaving fullscreen, switching tabs or reloading the page is recorded as a warning and covers the questions until you return. The timer keeps running.
            </p>
            <p className="text-xs text-[#65717D]">
              A browser cannot stop you from closing or minimising the window; SAARTHI can only detect some of these actions.
              {monitor.supported ? '' : ' This browser does not support fullscreen, so only tab switching is monitored here.'}
            </p>
          </div>

          {gate && (
            <div
              role="status"
              data-testid="assessment-gate"
              className={`rounded-lg border p-4 space-y-2 ${gate.blocked ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-[#F0FDF4] border-[#BBF7D0]'}`}
            >
              <p className={`text-sm font-bold ${gate.blocked ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>{gate.title}</p>
              <p className="text-sm text-[#101820]">{gate.message}</p>
              {gate.missing.length > 0 && <p className="text-sm text-[#101820]"><strong>Missing skills:</strong> {gate.missing.join(', ')}</p>}
              {gate.blocked && (
                <Button variant="outline" size="sm" onClick={() => onNavigate(gate.checkPath)}>
                  Open Eligibility Check
                </Button>
              )}
            </div>
          )}

          {engineError && (
            <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3.5 text-xs text-[#B91C1C] font-medium">
              {engineError}
            </div>
          )}

          <div className="pt-4 border-t border-[#E6EDF4] flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setStage('overview')}>
              Cancel
            </Button>
            <Button variant="primary" size="lg" disabled={busy || gate?.blocked} onClick={() => void startModule(activeModule)}>
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{busy ? 'Starting…' : 'Start Assessment'}</span>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  // 3. ACTIVE ASSESSMENT WORKSPACE
  if (stage === 'active') {
    const question = sessionQuestions[currentQuestionIdx];
    if (!question) return null;
    const answeredCount = Object.keys(answers).length;
    const isFlagged = Boolean(flagged[question.id]);

    return (
      // Covers the dashboard navigation, so the attempt is left only by submitting or leaving the page.
      <div className="fixed inset-0 z-[70] overflow-y-auto bg-[#F4F8FB] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6" inert={monitor.lockReason !== null}>
        {monitor.warnings > 0 && (
          <div role="status" data-testid="monitor-count" className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-4 py-2.5 text-sm font-medium text-[#92400E]">
            Warnings in this attempt: {monitor.warnings}. Stay in fullscreen and on this tab.
          </div>
        )}
        {/* Top Assessment Bar with Timer */}
        <section className="bg-white border border-[#E6EDF4] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-[#65717D]">{activeModule.title}</p>
            <p className="text-sm font-semibold text-[#101820] font-[family-name:var(--font-mono)] tabular-nums">
              Question {currentQuestionIdx + 1} of {sessionQuestions.length} ·{' '}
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
            <Button variant="primary" size="sm" disabled={busy} onClick={() => setConfirmOpen(true)}>
              {busy ? 'Submitting…' : 'Submit Assessment'}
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

            {question.codeSnippet && (
              <pre className="bg-[#F8FBFF] border border-[#E6EDF4] rounded-lg p-4 text-xs text-[#101820] overflow-x-auto font-[family-name:var(--font-mono)]">
                <code>{question.codeSnippet}</code>
              </pre>
            )}

            {engineError && (
              <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3.5 text-xs text-[#B91C1C] font-medium">
                {engineError}
              </div>
            )}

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

              {currentQuestionIdx < sessionQuestions.length - 1 ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    setCurrentQuestionIdx((i) =>
                      Math.min(sessionQuestions.length - 1, i + 1)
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
              {sessionQuestions.map((q, idx) => {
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
                  {sessionQuestions.length - answeredCount}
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
          description={`You have answered ${answeredCount} of ${sessionQuestions.length} questions. ${
            liveEngine
              ? 'Your answers are scored on the server and saved to your Skill Verification Report.'
              : 'Submitting updates your demonstration Skill Verification Report.'
          }`}
          confirmLabel="Submit Assessment"
          cancelLabel="Continue Reviewing"
          onConfirm={() => void finalizeSubmission(false)}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
        {monitor.lockReason !== null && (
          <div role="alertdialog" aria-modal="true" aria-labelledby="monitor-title" className="fixed inset-0 z-[60] flex items-center justify-center bg-[#001626]/95 p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 text-center">
              <AlertTriangle className="w-10 h-10 text-[#D97706] mx-auto" aria-hidden="true" />
              <h2 id="monitor-title" className="text-lg font-bold text-[#101820]">Warning {monitor.warnings}</h2>
              <p className="text-sm text-[#4B5865] leading-relaxed">
                {monitor.lockReason} The timer is still running ({formatTime(secondsLeft)} left), and your answers are submitted automatically when it ends.
              </p>
              <Button fullWidth onClick={() => void monitor.resume()}>
                {monitor.supported ? 'Return to Fullscreen' : 'Continue Assessment'}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 4. ASSESSMENT COMPLETION STATUS
  const answeredTotal = result ? result.review.filter((r) => r.selectedIndex !== null).length : Object.keys(answers).length;
  const questionTotal = result ? result.total : sessionQuestions.length;
  const incorrect = result ? result.review.filter((r) => !r.isCorrect) : [];
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-8 text-center space-y-6">
        <div className="w-14 h-14 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center mx-auto">
          <ClipboardCheck className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <StatusBadge label={liveEngine ? 'Assessment Submitted · Scored on Server' : 'Assessment Completed (Demo)'} tone="green" />
          {result?.autoSubmitted && (
            <div className="pt-1">
              <StatusBadge label="Auto-submitted when the timer reached 00:00" tone="amber" />
            </div>
          )}
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight pt-1">
            {activeModule.title}
          </h1>
          <p className="text-sm text-[#65717D] leading-relaxed">
            {liveEngine
              ? 'Your attempt has been scored and saved to your account. Your Skill Verification Report and dashboard are updated.'
              : 'Your responses have been recorded in the demonstration workspace and reflected in your Skill Verification Report.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 text-left max-w-md mx-auto">
          {result && (
            <div className="col-span-2 bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg p-4">
              <p className="text-xs text-[#65717D]">Score</p>
              <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#101820] tabular-nums mt-0.5">
                {result.score} / {result.total} · {Math.round(result.percentage)}%
              </p>
            </div>
          )}
          {monitor.finalWarnings !== null && (
            <div className="col-span-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-4">
              <p className="text-xs text-[#65717D]">Monitoring warnings (counted on this device)</p>
              <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#101820] tabular-nums mt-0.5">{monitor.finalWarnings}</p>
            </div>
          )}
          <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4">
            <p className="text-xs text-[#65717D]">Questions Answered</p>
            <p className="font-[family-name:var(--font-mono)] text-lg font-bold text-[#101820] tabular-nums mt-0.5">
              {answeredTotal} / {questionTotal}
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

      {result && (
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5 text-left">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#101820]">Skill Breakdown</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(result.skillResults).map(([skill, r]) => (
                <div
                  key={skill}
                  className={`flex items-center justify-between p-3 rounded-lg border ${
                    r.correct === r.total ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#FFFBEB] border-[#FDE68A]'
                  }`}
                >
                  <span className="text-sm font-medium text-[#101820]">{skill}</span>
                  <span className="font-[family-name:var(--font-mono)] text-xs font-semibold tabular-nums text-[#101820]">
                    {r.correct}/{r.total}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#101820]">
              {incorrect.length ? 'Review Incorrect Answers' : 'All answers correct'}
            </h2>
            {incorrect.map((item) => (
              <div key={item.questionId} className="p-4 rounded-lg border border-[#E6EDF4] bg-[#F8FBFF] space-y-2">
                <p className="text-xs font-medium text-[#65717D]">
                  {item.type} · Skill: {item.skillTag}
                </p>
                <p className="text-sm font-semibold text-[#101820] leading-relaxed">{item.prompt}</p>
                {item.codeSnippet && (
                  <pre className="bg-white border border-[#E6EDF4] rounded p-3 text-xs overflow-x-auto font-[family-name:var(--font-mono)]">
                    <code>{item.codeSnippet}</code>
                  </pre>
                )}
                <p className="text-xs text-[#B91C1C] flex items-start gap-1.5">
                  {item.selectedIndex === null ? (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>
                    Your answer:{' '}
                    {item.selectedIndex === null ? 'Not answered' : item.options[item.selectedIndex] ?? 'Not answered'}
                  </span>
                </p>
                {item.correctIndex >= 0 && (
                  <p className="text-xs text-[#15803D] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Correct answer: {item.options[item.correctIndex]}</span>
                  </p>
                )}
                {item.explanation && <p className="text-xs text-[#4B5865] leading-relaxed">{item.explanation}</p>}
              </div>
            ))}
            {incorrect.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                <Button variant="outline" size="sm" onClick={() => onNavigate('/dashboard/resources')}>
                  Free Learning Resources (NPTEL / SWAYAM)
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setResult(null);
                    setStage('instructions');
                  }}
                >
                  Practice &amp; Retest
                </Button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
