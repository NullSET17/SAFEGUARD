'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import type { ChatMessage, IncidentRecord, ViewState } from '@/lib/mock-data';
import { buildJson, buildMarkdown, formatReportFilename } from './report-builder';
import { downloadTextFile } from './download';
import { ErrorBanner } from './ErrorBanner';

interface Props {
  viewState: ViewState;
  incident?: IncidentRecord;
  chatMessages: ChatMessage[];
}

export function ExportActions({ viewState, incident, chatMessages }: Props) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (viewState === 'empty') return null;
  if (viewState === 'loading') {
    return (
      <div className="flex flex-wrap gap-2">
        <div className="h-11 w-32 rounded-lg bg-command-border animate-pulse" />
        <div className="h-11 w-28 rounded-lg bg-command-border animate-pulse" />
        <div className="h-11 w-32 rounded-lg bg-command-border animate-pulse" />
      </div>
    );
  }

  const disabled = busy || !incident || viewState !== 'populated';

  const handleCopyMd = async () => {
    if (disabled || !incident) return;
    setBusy(true);
    setExportError(null);
    try {
      await navigator.clipboard.writeText(buildMarkdown(incident, chatMessages));
      setCopied(true);
      toast.success('Markdown copied');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setExportError('Clipboard copy failed.');
      toast.error('Clipboard copy failed', { action: { label: 'Retry', onClick: handleCopyMd } });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = (ext: 'md' | 'json') => {
    if (disabled || !incident) return;
    setBusy(true);
    setExportError(null);
    try {
      const content = ext === 'md' ? buildMarkdown(incident, chatMessages) : buildJson(incident, chatMessages);
      const mime = ext === 'md' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8';
      downloadTextFile(formatReportFilename(incident.caseId, ext), content, mime);
      toast.success(`Report downloaded (.${ext})`);
    } catch {
      setExportError(`Download (.${ext}) failed.`);
      toast.error(`Download (.${ext}) failed`, { action: { label: 'Retry', onClick: () => handleDownload(ext) } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={disabled}
          title={!incident ? 'Select an incident to export' : undefined}
          aria-label="Copy report as Markdown"
          onClick={handleCopyMd}
          className="min-h-11 min-w-11 px-3 rounded-lg bg-navy-primary text-white text-xs font-bold disabled:opacity-50"
        >
          {copied ? 'Copied' : 'Copy Markdown'}
        </button>
        <button
          type="button"
          disabled={disabled}
          title={!incident ? 'Select an incident to export' : undefined}
          aria-label="Download report as Markdown file"
          onClick={() => handleDownload('md')}
          className="min-h-11 min-w-11 px-3 rounded-lg border border-command-border bg-command-bg text-blue-100 text-xs font-bold disabled:opacity-50"
        >
          Download .md
        </button>
        <button
          type="button"
          disabled={disabled}
          title={!incident ? 'Select an incident to export' : undefined}
          aria-label="Download report as JSON file"
          onClick={() => handleDownload('json')}
          className="min-h-11 min-w-11 px-3 rounded-lg border border-command-border bg-command-bg text-blue-100 text-xs font-bold disabled:opacity-50"
        >
          Download .json
        </button>
      </div>
      {exportError && <ErrorBanner dark message={exportError} onRetry={handleCopyMd} />}
    </div>
  );
}
