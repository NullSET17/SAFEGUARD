'use client';

import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  COMMAND_SAMPLE_CHIPS,
  INITIAL_INCIDENTS,
  type ChatMessage,
  type IncidentRecord,
} from '@/lib/mock-data';
import { StatusPills } from './StatusPills';
import { CopyButton } from './CopyButton';
import { ErrorBanner } from './ErrorBanner';
import { MetricsCharts } from './MetricsCharts';
import { FileDropzone } from './FileDropzone';
import { ExportActions } from './ExportActions';
import { useMockLoad } from './useMockLoad';
import { useShortcuts } from './useShortcuts';

const CMD_STEPS = ['Connecting to feed', 'Loading incidents', 'Resolving address'] as const;

export function CommandDashboard() {
  const { viewState, setViewState, activeStep, triggerLoad } = useMockLoad('populated');
  const [incidents] = useState<IncidentRecord[]>(INITIAL_INCIDENTS);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(INITIAL_INCIDENTS[0].caseId);
  const [messagesByCase, setMessagesByCase] = useState<Record<string, ChatMessage[]>>({});
  const [attachments, setAttachments] = useState<File[]>([]);
  const [draft, setDraft] = useState('');
  const replyInputRef = useRef<HTMLInputElement>(null);

  // TODO: Plug in Socket.io real-time listener here (incident:new, chat:message)

  const selected = incidents.find((i) => i.caseId === selectedCaseId);
  const activeMessages = messagesByCase[selectedCaseId] ?? [];

  const loadSample = (caseId: string) => {
    triggerLoad(() => {
      setSelectedCaseId(caseId);
      toast.success(`Loaded case ${caseId}`);
    });
  };

  useEffect(() => {
    setAttachments([]);
  }, [selectedCaseId]);

  useEffect(() => {
    if (viewState === 'error') {
      toast.error('Feed disconnected', {
        action: { label: 'Retry', onClick: () => loadSample(selectedCaseId) },
      });
    }
  }, [viewState]);

  const sendReply = () => {
    if (!draft.trim() || !selectedCaseId) return;
    const msg: ChatMessage = {
      id: `${Date.now()}`,
      caseId: selectedCaseId,
      sender: 'responder',
      text: draft.trim(),
      timestamp: new Date().toISOString(),
    };
    setMessagesByCase((prev) => ({ ...prev, [selectedCaseId]: [...(prev[selectedCaseId] ?? []), msg] }));
    setDraft('');
    toast.success('Message sent');
  };

  useShortcuts({
    onCtrlEnter: (target) => {
      if (target === replyInputRef.current) sendReply();
    },
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendReply();
  };

  return (
    <div className="min-h-dvh bg-command-bg text-white flex flex-col">
      <header className="bg-navy-primary px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-command-border">
        <div>
          <h1 className="text-xl font-extrabold">SafeVoice Command Center</h1>
          <p className="text-[14px] text-blue-100">NullSET • 112 / 1098 / 181 / 14567 / 14416 Live Dispatch</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['empty', 'loading', 'populated', 'error'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setViewState(st)}
              className={`min-h-11 min-w-11 px-3 py-1.5 rounded-lg text-xs font-bold ${
                viewState === st ? 'bg-white text-navy-primary' : 'bg-command-surface text-blue-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-4 p-4">
        {viewState === 'error' && (
          <ErrorBanner dark message="Feed disconnected. Dispatch status unavailable." onRetry={() => loadSample(selectedCaseId)} />
        )}
        {viewState === 'loading' && <StatusPills steps={CMD_STEPS} activeStep={activeStep} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-4 rounded-2xl bg-command-surface border border-command-border p-4 flex flex-col gap-3">
            <h2 className="text-lg font-bold">Live Incident Queue ({viewState === 'populated' ? incidents.length : 0})</h2>
            {viewState === 'loading' ? (
              <div className="flex flex-col gap-3">
                <div className="h-24 rounded-xl bg-command-border animate-pulse" />
                <div className="h-24 rounded-xl bg-command-border animate-pulse" />
              </div>
            ) : viewState === 'empty' ? (
              <div className="flex flex-col gap-2">
                {COMMAND_SAMPLE_CHIPS.map((c) => (
                  <button key={c.caseId} type="button" onClick={() => loadSample(c.caseId)} className="min-h-12 rounded-xl border border-blue-400/40 bg-navy-primary/40 px-3 text-left text-[15px] font-semibold">
                    {c.label}
                  </button>
                ))}
              </div>
            ) : (
              incidents.map((item) => (
                <button
                  key={item.caseId}
                  type="button"
                  onClick={() => setSelectedCaseId(item.caseId)}
                  className={`text-left rounded-xl p-3 border-l-4 border border-command-border flex flex-col gap-1 ${
                    item.urgency === 'CRITICAL' ? 'border-l-sos-red' : 'border-l-amber-outreach'
                  } ${item.caseId === selectedCaseId ? 'bg-navy-primary/50' : 'bg-command-bg'}`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-300">{item.caseId}</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-extrabold ${item.urgency === 'CRITICAL' ? 'bg-sos-red' : 'bg-amber-outreach'}`}>
                      {item.urgency}
                    </span>
                  </div>
                  <div className="text-[16px] font-bold">{item.scenario}</div>
                  <div className="text-[14px] text-blue-200 flex justify-between">
                    <span>{item.categoryLabel} • {item.helpline}</span>
                    <span className="font-mono text-xs text-slate-300">conf {item.routingConfidence.toFixed(2)}</span>
                  </div>
                </button>
              ))
            )}
          </section>

          <section className="lg:col-span-5 rounded-2xl bg-command-surface border border-command-border p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">GPS Pin & Dispatch Log</h2>
              <ExportActions viewState={viewState} incident={selected} chatMessages={activeMessages} />
            </div>
            {viewState === 'loading' ? (
              <div className="h-44 rounded-xl bg-command-border animate-pulse" />
            ) : viewState === 'populated' && selected ? (
              <>
                <div className="rounded-xl bg-command-bg border border-command-border p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[16px] font-bold text-blue-200">{selected.helplineName}</span>
                    <CopyButton value={selected.caseId} label="Copy ID" />
                  </div>
                  <div className="text-[15px]">{selected.address}</div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-300">
                      {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)} • conf {selected.gpsConfidence.toFixed(2)}
                    </span>
                    <CopyButton value={`https://maps.google.com/?q=${selected.lat},${selected.lng}`} label="Copy Map" />
                  </div>
                </div>
                {selected.coverStory && (
                  <div className="rounded-xl bg-amber-soft text-slate-900 p-3 flex items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold">Cover Story: {selected.coverStory}</span>
                    <CopyButton value={selected.coverStory} label="Copy" />
                  </div>
                )}
                {selected.dispatchLogs.map((log, idx) => (
                  <div key={idx} className="rounded-xl bg-command-bg border border-command-border p-3 text-[14px] flex flex-col gap-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold">{log.channel} → {log.target} ({log.status})</span>
                      <span className="font-mono text-xs text-blue-200">{log.latencyMs} ms</span>
                    </div>
                    <div className="text-slate-300">{log.detail}</div>
                  </div>
                ))}
              </>
            ) : (
              <p className="text-[15px] text-slate-300">Select a sample incident from the queue.</p>
            )}
            <FileDropzone
              files={attachments}
              onFilesChange={setAttachments}
              disabled={viewState !== 'populated' || !selected}
            />
          </section>

          <section className="lg:col-span-3 rounded-2xl bg-command-surface border border-command-border p-4 flex flex-col gap-3">
            <h2 className="text-lg font-bold">Ephemeral Chat Console</h2>
            <div className="flex-1 min-h-48 rounded-xl bg-command-bg border border-command-border p-3 flex flex-col gap-2 overflow-y-auto">
              {activeMessages.length === 0 ? (
                <p className="text-[15px] text-slate-400">No messages yet for {selectedCaseId}.</p>
              ) : (
                activeMessages.map((m) => (
                  <div key={m.id} className="self-end max-w-[85%] rounded-xl bg-navy-primary px-3 py-2 text-[15px]">{m.text}</div>
                ))
              )}
            </div>
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                ref={replyInputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Reply to citizen..."
                className="flex-1 min-h-12 rounded-xl bg-command-bg border border-command-border px-3 text-base md:text-sm text-white"
              />
              <button type="submit" className="min-h-12 min-w-12 px-4 rounded-xl bg-navy-primary font-bold text-[15px]">Send</button>
            </form>
          </section>
        </div>

        {viewState === 'populated' && <MetricsCharts />}
      </main>
    </div>
  );
}
