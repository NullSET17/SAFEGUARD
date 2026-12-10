'use client';

import React, { useEffect, useState } from 'react';
import { CHAT_STARTER_CHIPS, type ChatMessage, type ViewState } from '@/lib/mock-data';

interface Props {
  caseId: string;
  helpline: string;
  scenarioLabel: string;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onSaveCoverStory: (story: string) => void;
  onWipeAndClose: () => void;
  onQuickExit: () => void;
}

export function ChatDrawer({
  caseId,
  helpline,
  scenarioLabel,
  messages,
  onSendMessage,
  onSaveCoverStory,
  onWipeAndClose,
  onQuickExit,
}: Props) {
  const [viewState, setViewState] = useState<ViewState>('loading');
  const [draft, setDraft] = useState('');
  const [coverStory, setCoverStory] = useState('');
  const [coverSaved, setCoverSaved] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);

  useEffect(() => {
    const t = setTimeout(() => setViewState(messages.length > 0 ? 'populated' : 'empty'), 900);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? (onWipeAndClose(), 0) : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [onWipeAndClose]);

  const sendText = (text: string) => {
    setSecondsLeft(60);
    setViewState('populated');
    onSendMessage(text);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="bg-navy-primary text-white px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-xl font-extrabold">SAFEVOICE</div>
          <div className="text-[15px] text-blue-100">Connected to {helpline} • {scenarioLabel}</div>
        </div>
        <button
          type="button"
          onClick={onQuickExit}
          className="min-h-12 px-4 rounded-xl bg-white text-navy-primary text-[15px] font-extrabold shrink-0"
        >
          QUICK EXIT
        </button>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onWipeAndClose} className="min-h-12 px-2 text-navy-primary text-[15px] font-bold">
            ✕ Wipe Chat
          </button>
          <span className="text-[15px] font-bold text-amber-outreach">Auto-wipe: {secondsLeft}s</span>
        </div>

        <div className="rounded-xl bg-navy-soft px-3 py-2 text-[14px] text-navy-primary font-semibold">
          Case {caseId} • RAM-only (zero device history)
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-3 flex flex-col gap-2">
          <label className="text-[14px] font-semibold">Safe Cover Story / Callback Window (Optional)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={coverStory}
              onChange={(e) => { setSecondsLeft(60); setCoverStory(e.target.value); setCoverSaved(false); }}
              placeholder="e.g., Free health checkup, 4–6 PM"
              className="flex-1 min-h-12 rounded-lg border border-border-subtle px-3 text-[15px]"
            />
            <button
              type="button"
              onClick={() => { if (coverStory.trim()) { onSaveCoverStory(coverStory.trim()); setCoverSaved(true); } }}
              className="min-h-12 px-4 rounded-lg bg-navy-primary text-white text-[15px] font-bold"
            >
              {coverSaved ? 'Saved' : 'Attach'}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-56 rounded-xl border border-border-subtle bg-surface p-3 flex flex-col gap-2 overflow-y-auto">
          {viewState === 'loading' ? (
            <div className="flex flex-col gap-3">
              <div className="h-10 w-3/4 rounded-xl bg-border-subtle animate-pulse" />
              <div className="h-10 w-2/3 self-end rounded-xl bg-border-subtle animate-pulse" />
              <div className="h-10 w-4/5 rounded-xl bg-border-subtle animate-pulse" />
            </div>
          ) : viewState === 'error' ? (
            <div className="flex flex-col gap-3 py-4">
              <p className="text-[15px] font-bold">Counselor link interrupted</p>
              <button
                type="button"
                onClick={() => { setViewState('loading'); setTimeout(() => setViewState('empty'), 900); }}
                className="min-h-12 rounded-xl bg-navy-primary text-white text-[15px] font-bold"
              >
                Retry
              </button>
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
            type="text"
            value={draft}
            onChange={(e) => { setSecondsLeft(60); setDraft(e.target.value); }}
            placeholder="Type safely..."
            className="flex-1 min-h-12 rounded-xl border border-border-subtle bg-surface px-3 text-[15px]"
          />
          <button type="submit" className="min-h-12 px-5 rounded-xl bg-navy-primary text-white text-[15px] font-bold">
            Send
          </button>
        </form>
      </main>
    </div>
  );
}
