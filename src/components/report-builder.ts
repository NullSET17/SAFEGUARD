import type { ChatMessage, IncidentRecord } from '@/lib/mock-data';

// NOTE: Exported files contain sensitive victim data. Responders must handle them per their organisation's data policy.
// TODO: Backend: replace with GET /api/incidents/:id/report so exports come from the central database, with an audit log entry per export.

export function formatReportFilename(caseId: string, ext: 'md' | 'json'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const safeId = caseId.replace(/[^a-zA-Z0-9-]/g, '');
  return `nullset-${safeId}-${stamp}.${ext}`;
}

export function buildMarkdown(incident: IncidentRecord, chat: ChatMessage[] = []): string {
  const generatedAt = new Date().toISOString();
  const mapsUrl = `https://maps.google.com/?q=${incident.lat},${incident.lng}`;
  const lines = [
    `# NullSET Incident Report: ${incident.caseId}`,
    '',
    `- **Generated:** ${generatedAt}`,
    `- **Incident Timestamp:** ${incident.timestamp}`,
    `- **Demographic:** ${incident.categoryLabel}`,
    `- **Scenario:** ${incident.scenario}`,
    `- **Urgency:** ${incident.urgency}`,
    `- **Helpline:** ${incident.helpline} (${incident.helplineName}) — Routing conf ${incident.routingConfidence.toFixed(2)}`,
    '',
    '## Location',
    `- **Coordinates:** ${incident.lat.toFixed(5)}, ${incident.lng.toFixed(5)} (GPS conf ${incident.gpsConfidence.toFixed(2)})`,
    `- **Address:** ${incident.address}`,
    `- **Google Maps:** ${mapsUrl}`,
  ];

  if (incident.coverStory) {
    lines.push('', '## Cover Story / Callback Window', `- ${incident.coverStory}`);
  }

  lines.push('', '## Dispatch Log', '| Channel | Target | Status | Latency |', '| --- | --- | --- | --- |');
  for (const log of incident.dispatchLogs) {
    lines.push(`| ${log.channel} | ${log.target} | ${log.status} | ${log.latencyMs} ms |`);
  }

  if (incident.mode === 'counseling' && chat.length > 0) {
    lines.push('', '## Chat Transcript');
    for (const msg of chat) {
      lines.push(`- **${msg.sender === 'responder' ? 'Counselor' : 'Citizen'}** (${msg.timestamp}): ${msg.text}`);
    }
  }

  return lines.join('\n');
}

export function buildJson(incident: IncidentRecord, chat: ChatMessage[] = []): string {
  const payload = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    incident: {
      caseId: incident.caseId,
      timestamp: incident.timestamp,
      demographic: incident.categoryLabel,
      scenario: incident.scenario,
      urgency: incident.urgency,
      mode: incident.mode,
      coverStory: incident.coverStory ?? null,
    },
    location: {
      lat: incident.lat,
      lng: incident.lng,
      gpsConfidence: incident.gpsConfidence,
      address: incident.address,
      googleMapsUrl: `https://maps.google.com/?q=${incident.lat},${incident.lng}`,
    },
    routing: {
      helpline: incident.helpline,
      helplineName: incident.helplineName,
      routingConfidence: incident.routingConfidence,
    },
    dispatch: incident.dispatchLogs,
    chat: incident.mode === 'counseling' ? chat : [],
  };
  return JSON.stringify(payload, null, 2);
}
