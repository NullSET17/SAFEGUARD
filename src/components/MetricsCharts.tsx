'use client';

import React from 'react';
import {
  DISPATCH_LATENCY_METRICS,
  HELPLINE_COUNT_METRICS,
} from '@/lib/mock-data';

export function MetricsCharts() {
  const hasLatency = DISPATCH_LATENCY_METRICS.length >= 2;
  const hasHelplines = HELPLINE_COUNT_METRICS.length >= 2;

  if (!hasLatency && !hasHelplines) return null;

  const maxMs = Math.max(...DISPATCH_LATENCY_METRICS.map((d) => d.ms), 1);
  const maxCount = Math.max(...HELPLINE_COUNT_METRICS.map((h) => h.count), 1);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {hasLatency && (
        <section className="rounded-2xl bg-command-surface border border-command-border p-4 flex flex-col gap-3">
          <h3 className="text-[15px] font-bold">Dispatch Latency (ms)</h3>
          <div className="h-32 flex items-end gap-3 pt-2">
            {DISPATCH_LATENCY_METRICS.map((item) => (
              <div key={item.label} className="flex-1 flex flex-col items-center gap-1">
                <span className="font-mono text-xs text-slate-300">{item.ms}ms</span>
                <div className="w-full bg-command-bg rounded-t-md h-20 flex items-end">
                  <div
                    style={{ height: `${Math.round((item.ms / maxMs) * 100)}%` }}
                    className={`w-full rounded-t-md ${
                      item.urgency === 'CRITICAL' ? 'bg-sos-red' : 'bg-amber-outreach'
                    }`}
                  />
                </div>
                <span className="font-mono text-[11px] text-slate-400 truncate max-w-full">{item.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {hasHelplines && (
        <section className="rounded-2xl bg-command-surface border border-command-border p-4 flex flex-col gap-3">
          <h3 className="text-[15px] font-bold">Incidents by Helpline</h3>
          <div className="h-32 flex items-end gap-3 pt-2">
            {HELPLINE_COUNT_METRICS.map((item) => (
              <div key={item.helpline} className="flex-1 flex flex-col items-center gap-1">
                <span className="font-mono text-xs text-slate-300">{item.count}</span>
                <div className="w-full bg-command-bg rounded-t-md h-20 flex items-end">
                  <div
                    style={{ height: `${Math.round((item.count / maxCount) * 100)}%` }}
                    className={`w-full rounded-t-md ${
                      item.urgency === 'CRITICAL' ? 'bg-sos-red' : 'bg-amber-outreach'
                    }`}
                  />
                </div>
                <span className="font-mono text-xs text-slate-300">{item.helpline}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
