'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Bot, Minus, SendHorizontal, X } from 'lucide-react';
import {
  GREETING,
  SUGGESTED_QUERIES,
  interpretQuery,
  replyForIntent,
  type AssistantReply,
  type NavigationIntent,
} from '../../lib/saarthi-ai/navigation';

/**
 * SaarthiAI V1: floating navigation assistant for the student dashboard.
 * Matching runs locally (src/lib/saarthi-ai/navigation.ts); there is no AI
 * service or network call. It never navigates until the student confirms.
 */

type Message =
  | { id: number; role: 'user'; text: string }
  | {
      id: number;
      role: 'assistant';
      text: string;
      /** Destination waiting for confirmation. */
      action?: NavigationIntent;
      /** Destinations to choose from (clarification, unknown, help). */
      options?: NavigationIntent[];
      /** Set once the student opened, cancelled or chose. Buttons are then disabled. */
      resolved?: 'opened' | 'cancelled' | 'chosen';
    };

const TYPING_DELAY_MS = 400;

interface SaarthiAssistantProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const SaarthiAssistant: React.FC<SaarthiAssistantProps> = ({ currentPath, onNavigate }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, role: 'assistant', text: GREETING },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const nextId = useRef(1);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    if (returnFocus) requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typing, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  const add = (m: Omit<Extract<Message, { role: 'assistant' }>, 'id' | 'role'> | { user: string }) => {
    const id = nextId.current++;
    setMessages((prev) => [
      ...prev,
      'user' in m ? { id, role: 'user', text: m.user } : { id, role: 'assistant', ...m },
    ]);
  };

  const resolve = (id: number, resolved: 'opened' | 'cancelled' | 'chosen') =>
    setMessages((prev) => prev.map((m) => (m.id === id && m.role === 'assistant' ? { ...m, resolved } : m)));

  const toAssistantMessage = (reply: Exclude<AssistantReply, { kind: 'empty' }>) => {
    switch (reply.kind) {
      case 'navigate':
        return { text: reply.message, action: reply.intent };
      case 'already-here':
        return { text: reply.message };
      case 'clarify':
        return { text: reply.message, options: reply.options };
      default:
        return { text: reply.message, options: reply.options.length ? reply.options : undefined };
    }
  };

  /** Shows the student's message, a short typing indicator, then the reply. Ignores input while a reply is pending. */
  const respond = (userText: string, reply: Exclude<AssistantReply, { kind: 'empty' }>) => {
    if (busy.current) return;
    busy.current = true;
    add({ user: userText });
    setTyping(true);
    timer.current = setTimeout(() => {
      setTyping(false);
      add(toAssistantMessage(reply));
      busy.current = false;
    }, TYPING_DELAY_MS);
  };

  const submit = (text: string) => {
    const trimmed = text.trim();
    const reply = interpretQuery(trimmed, currentPath);
    if (reply.kind === 'empty' || busy.current) return;
    setInput('');
    respond(trimmed, reply);
  };

  const choose = (messageId: number, intent: NavigationIntent) => {
    if (busy.current) return;
    resolve(messageId, 'chosen');
    respond(intent.label, replyForIntent(intent, currentPath) as Exclude<AssistantReply, { kind: 'empty' }>);
  };

  const openDestination = (messageId: number, intent: NavigationIntent) => {
    resolve(messageId, 'opened');
    add({ text: `Opening ${intent.label}…` });
    onNavigate(intent.path);
    close(false);
  };

  const cancel = (messageId: number) => {
    resolve(messageId, 'cancelled');
    add({ text: 'No problem. Tell me whenever you want to go somewhere else in SAARTHI.' });
  };

  return (
    <>
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="fixed z-40 right-3 sm:right-6 bottom-[5.25rem] sm:bottom-24 w-[calc(100vw-1.5rem)] sm:w-[380px] h-[min(560px,calc(100dvh-7rem))] bg-white border border-[#E6EDF4] rounded-2xl shadow-[0_12px_40px_rgba(0,22,38,0.18)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="flex items-center gap-3 px-4 py-3 bg-[#0788F9] text-white shrink-0">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0" aria-hidden="true">
              <svg viewBox="0 0 36 36" fill="none" className="w-6 h-6">
                <path d="M8.5 25.5C12.5 21.8 23.5 21.8 27.5 25.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeOpacity="0.55" />
                <path d="M18 7.5L26 23.5L18 19.6L10 23.5L18 7.5Z" fill="#FFFFFF" />
                <circle cx="18" cy="15.2" r="2.1" fill="#0788F9" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-sm font-semibold leading-tight">SaarthiAI</h2>
              <p className="text-[11px] text-white/80 leading-tight truncate">Your Career Navigation Assistant</p>
            </div>
            <button
              type="button"
              onClick={() => close()}
              className="p-1.5 rounded-md hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              aria-label="Minimise SaarthiAI"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          {/* Messages */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto overflow-x-hidden px-3.5 py-4 space-y-3 bg-[#F8FBFF]"
            role="log"
            aria-live="polite"
            aria-label="SaarthiAI conversation"
          >
            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] px-3.5 py-2 rounded-2xl rounded-br-md bg-[#0788F9] text-white text-sm leading-relaxed break-words">
                    {m.text}
                  </p>
                </div>
              ) : (
                <div key={m.id} className="flex items-start gap-2">
                  <span className="w-7 h-7 rounded-full bg-[#EFF8FF] border border-[#D8ECFF] text-[#0788F9] flex items-center justify-center shrink-0" aria-hidden="true">
                    <Bot className="w-3.5 h-3.5" />
                  </span>
                  <div className="max-w-[85%] min-w-0 space-y-2">
                    <p className="px-3.5 py-2 rounded-2xl rounded-bl-md bg-white border border-[#E6EDF4] text-sm text-[#101820] leading-relaxed break-words">
                      <span className="sr-only">SaarthiAI: </span>
                      {m.text}
                    </p>
                    {m.action && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!!m.resolved}
                          onClick={() => openDestination(m.id, m.action!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0788F9] text-white hover:bg-[#0572D4] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0788F9] cursor-pointer"
                        >
                          <span>Open {m.action.label}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={!!m.resolved}
                          onClick={() => cancel(m.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E6EDF4] bg-white text-[#4B5865] hover:bg-[#F1F9FF] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0788F9] cursor-pointer"
                        >
                          Not now
                        </button>
                      </div>
                    )}
                    {m.options && (
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose a page">
                        {m.options.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            disabled={!!m.resolved}
                            onClick={() => choose(m.id, o)}
                            className="px-2.5 py-1 text-xs font-medium rounded-full border border-[#D8ECFF] bg-white text-[#0572D4] hover:bg-[#EFF8FF] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0788F9] cursor-pointer"
                          >
                            {o.shortLabel}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
            {typing && (
              <div className="flex items-start gap-2" aria-label="SaarthiAI is typing">
                <span className="w-7 h-7 rounded-full bg-[#EFF8FF] border border-[#D8ECFF] text-[#0788F9] flex items-center justify-center shrink-0" aria-hidden="true">
                  <Bot className="w-3.5 h-3.5" />
                </span>
                <span className="px-3.5 py-3 rounded-2xl rounded-bl-md bg-white border border-[#E6EDF4] inline-flex gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9AA6B2] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9AA6B2] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9AA6B2] animate-bounce" />
                </span>
              </div>
            )}
          </div>

          {/* Suggestions + input */}
          <div className="shrink-0 border-t border-[#E6EDF4] bg-white">
            <div className="flex gap-1.5 px-3 pt-2.5 pb-1 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Suggested questions">
              {SUGGESTED_QUERIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => submit(q)}
                  disabled={typing}
                  className="shrink-0 px-2.5 py-1 text-xs font-medium rounded-full border border-[#D8ECFF] bg-[#F1F9FF] text-[#0572D4] hover:bg-[#E0F0FF] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0788F9] cursor-pointer whitespace-nowrap"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                submit(input);
              }}
            >
              <label htmlFor={`${panelId}-input`} className="sr-only">
                Ask SaarthiAI where you want to go
              </label>
              <input
                ref={inputRef}
                id={`${panelId}-input`}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={200}
                autoComplete="off"
                placeholder="Where would you like to go?"
                className="flex-1 min-w-0 bg-[#F8FBFF] border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-sm text-[#101820] placeholder:text-[#9AA6B2] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || typing}
                className="w-9 h-9 shrink-0 rounded-lg bg-[#0788F9] text-white flex items-center justify-center hover:bg-[#0572D4] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0788F9] cursor-pointer"
                aria-label="Send message"
              >
                <SendHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Launcher */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => (open ? close(false) : setOpen(true))}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={open ? 'Close SaarthiAI navigation assistant' : 'Open SaarthiAI navigation assistant'}
        title="SaarthiAI"
        className="fixed z-40 right-3 sm:right-6 bottom-4 sm:bottom-6 w-14 h-14 rounded-full bg-[#0788F9] text-white shadow-[0_8px_24px_rgba(7,136,249,0.35)] flex items-center justify-center hover:bg-[#0572D4] hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0788F9] cursor-pointer"
      >
        {open ? <X className="w-6 h-6" aria-hidden="true" /> : <Bot className="w-6 h-6" aria-hidden="true" />}
      </button>
    </>
  );
};
