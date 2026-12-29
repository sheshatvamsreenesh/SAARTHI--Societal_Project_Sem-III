'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

/**
 * Fullscreen and tab monitoring for an active assessment. It detects what a web
 * page can detect: leaving fullscreen, hiding the tab, and reloading or
 * reopening an attempt. It cannot prevent closing or minimising the browser.
 * One interruption is one warning: nothing more is counted until the student
 * returns. The count is kept per attempt on this device, so a reload does not
 * reset it.
 */

const REASONS = {
  fullscreen: 'You left fullscreen.',
  tab: 'You switched to another tab or window.',
  reload: 'You left or reloaded the assessment page.',
};

const storageKey = (attemptId: string) => `saarthi-monitor-${attemptId}`;

export function fullscreenSupported(): boolean {
  return typeof document !== 'undefined' && document.fullscreenEnabled === true;
}

export function exitFullscreen(): void {
  if (typeof document !== 'undefined' && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}

async function requestFullscreen(): Promise<boolean> {
  if (!fullscreenSupported() || document.fullscreenElement) return true;
  try {
    await document.documentElement.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

function readCount(attemptId: string): number | null {
  try {
    const raw = window.localStorage.getItem(storageKey(attemptId));
    return raw === null ? null : Math.max(0, Number(raw) || 0);
  } catch {
    return null;
  }
}

function writeCount(attemptId: string, count: number | null) {
  try {
    if (count === null) window.localStorage.removeItem(storageKey(attemptId));
    else window.localStorage.setItem(storageKey(attemptId), String(count));
  } catch {
    // Storage blocked: the count still works until the page is reloaded.
  }
}

const noSubscription = () => () => {};

export function useAssessmentMonitor(active: boolean, attemptId: string | null) {
  const [warnings, setWarnings] = useState(0);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [finalWarnings, setFinalWarnings] = useState<number | null>(null);
  // Assumed on the server, corrected in the browser, so the page hydrates cleanly.
  const supported = useSyncExternalStore(noSubscription, fullscreenSupported, () => true);
  const count = useRef(0);
  const locked = useRef(false);

  useEffect(() => {
    if (!active) return;
    const id = attemptId ?? 'demo';
    const warn = (reason: keyof typeof REASONS) => {
      if (locked.current) return;
      locked.current = true;
      count.current += 1;
      writeCount(id, count.current);
      setWarnings(count.current);
      setLockReason(REASONS[reason]);
    };

    const previous = attemptId ? readCount(id) : null;
    count.current = previous ?? 0;
    locked.current = false;
    writeCount(id, count.current);
    setWarnings(count.current);
    setLockReason(null);
    setFinalWarnings(null);
    // The attempt was already open before: it was left without being submitted.
    if (previous !== null) warn('reload');
    else if (document.hidden) warn('tab');
    else if (fullscreenSupported() && !document.fullscreenElement) warn('fullscreen');

    const onFullscreen = () => {
      if (!document.fullscreenElement) warn('fullscreen');
    };
    const onVisibility = () => {
      if (document.hidden) warn('tab');
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
      exitFullscreen();
    };
  }, [active, attemptId]);

  const enter = useCallback(() => requestFullscreen(), []);
  const resume = useCallback(async () => {
    if (!(await requestFullscreen())) return;
    locked.current = false;
    setLockReason(null);
  }, []);
  /** False while the questions are covered, or when fullscreen is not on. */
  const ready = useCallback(() => !locked.current && (!fullscreenSupported() || Boolean(document.fullscreenElement)), []);
  const finish = useCallback(() => {
    setFinalWarnings(count.current);
    writeCount(attemptId ?? 'demo', null);
  }, [attemptId]);

  return useMemo(
    () => ({ supported, warnings, lockReason, finalWarnings, enter, resume, ready, finish }),
    [supported, warnings, lockReason, finalWarnings, enter, resume, ready, finish]
  );
}
