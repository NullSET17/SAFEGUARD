'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CHAT_STARTER_CHIPS, type ChatMessage } from '@/lib/mock-data';
import { StatusPills } from './StatusPills';
import { ErrorBanner } from './ErrorBanner';
import { useMockLoad } from './useMockLoad';
import { useShortcuts } from './useShortcuts';

interface Props {
  activeChat: { caseId: string; helpline: string; scenario: string } | null;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onWipeAndClose: () => void;
}

const CHAT_STEPS = ['Connecting', 'Finding a counselor', 'Secure channel ready'] as const;

export function ChatDrawer({ activeChat, messages, onSendMessage, onWipeAndClose }: Props) {
  const { viewState, setViewState, activeStep, triggerLoad } = useMockLoad('loading');
  const [draft, setDraft] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useShortcuts({
    enabled: Boolean(activeChat),
    onCtrlEnter: (target) => {
      if (target === chatInputRef.current && draft.trim()) {
        setSecondsLeft(60);
        setViewState('populated');
        onSendMessage(draft.trim());
        setDraft('');
      }
    },
  });

  useEffect(() => {
    if (!activeChat) return;
    triggerLoad(() => {
      if (messages.length === 0) setViewState('empty');
    });
  }, [activeChat, triggerLoad, setViewState]);

  useEffect(() => {
    if (!activeChat) return;
    setSecondsLeft(60);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? (onWipeAndClose(), 0) : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeChat, onWipeAndClose]);

  if (!activeChat) {
    return (
      <section className="rounded-2xl border border-border-subtle bg-surface p-6 flex flex-col justify-center items-center text-center min-h-64 gap-2">
        <h2 className="text-lg font-bold">Silent Support Console</h2>
        <p className="text-[15px] text-muted max-w-md">
          Select a demographic and scenario on the left. Urgent alerts dispatch silently; counseling scenarios open a RAM-only chat here.
        </p>
      </section>
    );
  }

  const sendText = (text: string) => {
    setSecondsLeft(60);
    setViewState('populated');
    onSendMessage(text);
  };

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onWipeAndClose} className="min-h-11 min-w-11 px-2 text-navy-primary text-[15px] font-bold">
          ✕ Wipe Chat
        </button>
        <span className="text-[15px] font-bold text-amber-outreach">Auto-wipe: {secondsLeft}s</span>
      </div>

      <div className="rounded-xl bg-navy-soft px-3 py-2 text-[14px] text-navy-primary font-semibold">
        Connected to {activeChat.helpline} • {activeChat.scenario} • Case {activeChat.caseId} (RAM-only)
      </div>

      {viewState === 'error' && (
        <ErrorBanner
          message="Couldn't reach a counselor. Retry"
          onRetry={() => triggerLoad()}
        />
      )}

      <div className="min-h-56 max-h-80 rounded-xl border border-border-subtle bg-background p-3 flex flex-col gap-2 overflow-y-auto">
        {viewState === 'loading' ? (
          <div className="flex flex-col gap-3">
            <StatusPills steps={CHAT_STEPS} activeStep={activeStep} />
            <div className="h-10 w-3/4 rounded-xl bg-border-subtle animate-pulse" />
            <div className="h-10 w-2/3 self-end rounded-xl bg-border-subtle animate-pulse" />
          </div>
        ) : viewState === 'empty' || messages.length === 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-[15px] font-semibold">Tap a starter message or type below:</p>
            {CHAT_STARTER_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendText(chip)}
                className="min-h-12 rounded-xl border border-navy-primary bg-navy-soft text-navy-primary px-3 text-left text-[15px] font-semibold"
              >
                {chip}
              </button>
            ))}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`max-w-[82%] rounded-xl px-3 py-2 text-[15px] ${
                m.sender === 'victim' ? 'self-end bg-navy-primary text-white' : 'self-start bg-border-subtle text-foreground'
              }`}
            >
              {m.text}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { sendText(draft.trim()); setDraft(''); } }}
        className="flex gap-2"
      >
        <input
          ref={chatInputRef}
          id="safevoice-chat-input"
          type="text"
          value={draft}
          onChange={(e) => { setSecondsLeft(60); setDraft(e.target.value); }}
          placeholder="Type safely..."
          className="flex-1 min-h-12 rounded-xl border border-border-subtle bg-background px-3 text-base md:text-sm"
        />
        <button type="submit" className="min-h-12 min-w-12 px-5 rounded-xl bg-navy-primary text-white text-[15px] font-bold">
          Send
        </button>
      </form>
    </section>
  );
}
