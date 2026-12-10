import type {
  DemographicCategory,
  DispatchRequest,
  DispatchResponse,
  DispatchLogStatus,
  IncidentListResponse,
  IncidentRecord,
  IndianHelplineCode,
  ScenarioType,
  UrgencyTier,
} from '@/types/api';
import {
  CITY_WEATHER_MAP,
  DECOY_WEATHER,
  DEMOGRAPHICS,
  INITIAL_INCIDENTS,
  SCENARIOS_BY_DEMOGRAPHIC,
  type CityWeather,
  type DemographicId,
  type ScenarioOption,
} from '@/lib/mock-data';

export type ApiErrorCode = 'NETWORK_ERROR' | 'HTTP_ERROR' | 'ABORTED' | 'INVALID_RESPONSE';

export interface StreamDispatchEvent {
  event: string;
  data: unknown;
  id?: string;
  retry?: number;
}

export type DemoCached<T> = T & { demoCacheMode: boolean };
export type DemoCachedIncidentList = IncidentRecord[] & { demoCacheMode: boolean };

function addDemoCacheFlag<T extends object>(value: T, demoCacheMode: boolean): DemoCached<T> {
  const clone: object = Array.isArray(value) ? [...value] : { ...value };
  return Object.assign(clone, { demoCacheMode }) as unknown as DemoCached<T>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: ApiErrorCode,
    readonly status: number | null = null,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}

function abortApiError(): ApiError {
  return new ApiError('The request was aborted.', 'ABORTED');
}

function waitForFallback(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortApiError());

  return new Promise<void>((resolve, reject) => {
    const finish = (): void => {
      signal?.removeEventListener('abort', abort);
      resolve();
    };
    const timer = setTimeout(finish, 600);
    const abort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      reject(abortApiError());
    };

    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
  });
}

async function withDemoFallback<T extends object>(
  liveRequest: Promise<T>,
  fallback: () => T,
  signal?: AbortSignal,
): Promise<DemoCached<T>> {
  try {
    const value = await liveRequest;
    if (signal?.aborted) throw abortApiError();
    return addDemoCacheFlag(value, false);
  } catch (error: unknown) {
    if (signal?.aborted || (error instanceof ApiError && error.code === 'ABORTED') || isAbortError(error)) {
      throw abortApiError();
    }
    if (!(error instanceof ApiError)) {
      throw new ApiError('The request failed unexpectedly.', 'NETWORK_ERROR');
    }
    await waitForFallback(signal);
    return addDemoCacheFlag(fallback(), true);
  }
}

async function parseJson<T>(response: Response): Promise<T> {
  let body: string;
  try {
    body = await response.text();
  } catch (error: unknown) {
    if (isAbortError(error)) throw new ApiError('The request was aborted.', 'ABORTED');
    throw new ApiError('The response could not be read.', 'INVALID_RESPONSE');
  }
  if (!body.trim()) throw new ApiError('The response body was empty.', 'INVALID_RESPONSE');
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new ApiError('The response body was not valid JSON.', 'INVALID_RESPONSE');
  }
}

async function requestJson<T>(url: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) throw new ApiError('The request was aborted.', 'ABORTED');
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal });
  } catch (error: unknown) {
    if (signal?.aborted || isAbortError(error)) throw new ApiError('The request was aborted.', 'ABORTED');
    throw new ApiError('The network request failed.', 'NETWORK_ERROR');
  }
  if (!response.ok) {
    let details: unknown;
    try {
      const body = await response.text();
      if (body.trim()) {
        try { details = JSON.parse(body) as unknown; } catch { details = body; }
      }
    } catch {
      if (signal?.aborted) throw new ApiError('The request was aborted.', 'ABORTED');
    }
    throw new ApiError('The server rejected the request.', 'HTTP_ERROR', response.status, details);
  }
  try {
    return await parseJson<T>(response);
  } catch (error: unknown) {
    if (signal?.aborted || isAbortError(error)) throw new ApiError('The request was aborted.', 'ABORTED');
    if (error instanceof ApiError) throw error;
    throw new ApiError('The response could not be processed.', 'INVALID_RESPONSE');
  }
}

const categoryToDemographic: Record<DemographicCategory, DemographicId> = {
  Child: 'child',
  Woman: 'woman',
  'Senior Citizen': 'senior',
  Adult: 'adult',
};

const demographicCategoryById: Record<DemographicId, DemographicCategory> = {
  child: 'Child',
  woman: 'Woman',
  senior: 'Senior Citizen',
  adult: 'Adult',
};

const HELPLINE_CODES: readonly IndianHelplineCode[] = ['112', '1098', '181', '14567', '14416', 'NGO'];
let demoCaseSequence = 0;

function normalizeHelpline(value: string): IndianHelplineCode {
  return HELPLINE_CODES.includes(value as IndianHelplineCode)
    ? value as IndianHelplineCode
    : 'NGO';
}

function findScenario(category: DemographicCategory | 'SOS', scenario: ScenarioType): ScenarioOption | undefined {
  if (category === 'SOS') return undefined;
  return SCENARIOS_BY_DEMOGRAPHIC[categoryToDemographic[category]]
    .find((option) => option.label === scenario);
}

function buildDemoDispatch(payload: DispatchRequest): DispatchResponse & DispatchRequest {
  const option = findScenario(payload.category, payload.scenario);
  const urgency: UrgencyTier = payload.category === 'SOS'
    ? 'CRITICAL_SOS'
    : option?.urgency === 'CRITICAL'
      ? 'CRITICAL_SOS'
      : option?.urgency === 'URGENT'
        ? 'URGENT_DISPATCH'
        : 'NGO_COUNSELING_OUTREACH';
  const demographicHelpline = payload.category === 'SOS'
    ? '112'
    : DEMOGRAPHICS.find((item) => item.id === categoryToDemographic[payload.category])?.defaultHelpline ?? 'NGO';
  const assignedHelpline = normalizeHelpline(option?.helpline ?? demographicHelpline);
  demoCaseSequence += 1;
  const caseId = `NV-${assignedHelpline}-${String(Date.now()).slice(-4)}${demoCaseSequence % 10}`;
  const dispatchedAt = new Date().toISOString();
  const dispatchStatus: DispatchLogStatus = {
    emailSent: true,
    smsSent: assignedHelpline !== 'NGO',
    targetHelpline: assignedHelpline,
    dispatchedAt,
    recipientSummary: `Demo routing to ${assignedHelpline === 'NGO' ? 'local NGO outreach' : `helpline ${assignedHelpline}`}`,
  };

  return {
    ...payload,
    success: true,
    caseId,
    urgency,
    assignedHelpline,
    chatEnabled: urgency === 'NGO_COUNSELING_OUTREACH',
    dispatchStatus,
  };
}

function mockIncidentRecord(incident: (typeof INITIAL_INCIDENTS)[number]): IncidentRecord {
  const category: IncidentRecord['category'] = incident.category === 'sos'
    ? 'SOS'
    : demographicCategoryById[incident.category];
  const urgency: UrgencyTier = incident.urgency === 'CRITICAL'
    ? 'CRITICAL_SOS'
    : incident.urgency === 'URGENT'
      ? 'URGENT_DISPATCH'
      : 'NGO_COUNSELING_OUTREACH';
  const dispatchStatus: DispatchLogStatus = {
    emailSent: incident.dispatchLogs?.some((log) => log.channel === 'EMAIL' && log.status !== 'QUEUED') ?? false,
    smsSent: incident.dispatchLogs?.some((log) => log.channel === 'SMS' && log.status !== 'QUEUED') ?? false,
    targetHelpline: normalizeHelpline(incident.helpline),
    dispatchedAt: incident.timestamp,
    ...(incident.dispatchLogs?.[0]?.detail ? { recipientSummary: incident.dispatchLogs[0].detail } : {}),
  };

  return {
    caseId: incident.caseId,
    category,
    scenario: incident.scenario === 'Emergency SOS (112)' ? 'IMMEDIATE_SOS' : incident.scenario as ScenarioType,
    urgency,
    assignedHelpline: normalizeHelpline(incident.helpline),
    lat: incident.lat,
    lng: incident.lng,
    resolvedAddress: incident.address,
    ...(incident.coverStory ? { coverStory: incident.coverStory } : {}),
    timestamp: incident.timestamp,
    dispatchStatus,
    chatEnabled: incident.mode === 'counseling',
  };
}

export function dispatchIncident(
  payload: DispatchRequest,
  signal?: AbortSignal,
): Promise<DemoCached<DispatchResponse & DispatchRequest>> {
  const liveRequest = requestJson<DispatchResponse>('/api/dispatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      category: payload.category,
      scenario: payload.scenario,
      lat: payload.lat,
      lng: payload.lng,
      coverStory: payload.coverStory,
      timestamp: payload.timestamp,
    }),
  }, signal).then((response) => {
    if (!response.success) throw new ApiError('Dispatch was not accepted.', 'HTTP_ERROR');
    return { ...response, ...payload };
  });

  return withDemoFallback(liveRequest, () => buildDemoDispatch(payload), signal);
}

export async function fetchIncidents(signal?: AbortSignal): Promise<DemoCachedIncidentList> {
  const liveRequest = requestJson<IncidentListResponse>('/api/incidents', { method: 'GET' }, signal)
    .then((result) => {
      if (typeof result !== 'object' || result === null || !Array.isArray(result.incidents)) {
        throw new ApiError('The incident response had an unexpected shape.', 'INVALID_RESPONSE');
      }
      return result.incidents;
    });
  const result = await withDemoFallback(
    liveRequest,
    () => INITIAL_INCIDENTS.map(mockIncidentRecord),
    signal,
  );
  return result;
}

export async function fetchDecoyWeather(
  query?: { city?: string; lat?: number | null; lng?: number | null },
  signal?: AbortSignal,
): Promise<DemoCached<CityWeather>> {
  const params = new URLSearchParams();
  if (query?.city) params.set('city', query.city);
  if (query?.lat != null) params.set('lat', String(query.lat));
  if (query?.lng != null) params.set('lng', String(query.lng));
  const search = params.toString();
  const url = search ? `/api/weather?${search}` : '/api/weather';
  const liveRequest = requestJson<CityWeather>(url, { method: 'GET' }, signal).then((weather) => {
    if (typeof weather !== 'object' || weather === null || typeof weather.city !== 'string' ||
      typeof weather.tempC !== 'number' || !Array.isArray(weather.forecast)) {
      throw new ApiError('The weather response had an unexpected shape.', 'INVALID_RESPONSE');
    }
    return weather;
  });
  return withDemoFallback(liveRequest, () => {
    if (query?.city) {
      const matchingCity = Object.keys(CITY_WEATHER_MAP)
        .find((city) => city.toLowerCase() === query.city?.trim().toLowerCase());
      if (matchingCity) return CITY_WEATHER_MAP[matchingCity];
    }
    return DECOY_WEATHER;
  }, signal);
}

/** Reads server-sent events from `/api/stream` without persisting them. */
export async function streamDispatchUpdates(
  onEvent: (event: StreamDispatchEvent) => void,
  signal?: AbortSignal,
  onDone?: () => void,
): Promise<void> {
  if (signal?.aborted) throw new ApiError('The request was aborted.', 'ABORTED');

  let response: Response;
  try {
    response = await fetch('/api/stream', {
      method: 'GET',
      headers: { Accept: 'text/event-stream' },
      signal,
    });
  } catch (error: unknown) {
    if (signal?.aborted || isAbortError(error)) {
      throw new ApiError('The request was aborted.', 'ABORTED');
    }
    throw new ApiError('The stream request failed.', 'NETWORK_ERROR');
  }

  if (!response.ok) {
    let details: unknown;
    try {
      const body = await response.text();
      if (body.trim()) {
        try {
          details = JSON.parse(body) as unknown;
        } catch {
          details = body;
        }
      }
    } catch {
      if (signal?.aborted) throw new ApiError('The request was aborted.', 'ABORTED');
    }
    throw new ApiError('The stream request was rejected.', 'HTTP_ERROR', response.status, details);
  }

  if (!response.body) {
    throw new ApiError('The stream response had no body.', 'INVALID_RESPONSE', response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = '';
  let eventId: string | undefined;
  let retry: number | undefined;
  let dataLines: string[] = [];

  const dispatchEvent = (): void => {
    if (dataLines.length === 0) {
      eventName = '';
      eventId = undefined;
      retry = undefined;
      return;
    }

    const dataText = dataLines.join('\n');
    let data: unknown = dataText;
    try {
      data = JSON.parse(dataText) as unknown;
    } catch {
      // SSE data may be plain text; preserve it without treating it as malformed JSON.
    }

    onEvent({
      event: eventName || 'message',
      data,
      ...(eventId !== undefined ? { id: eventId } : {}),
      ...(retry !== undefined ? { retry } : {}),
    });
    eventName = '';
    eventId = undefined;
    retry = undefined;
    dataLines = [];
  };

  const processLine = (line: string): void => {
    if (line === '') {
      dispatchEvent();
      return;
    }
    if (line.startsWith(':')) return;

    const colonIndex = line.indexOf(':');
    const field = colonIndex < 0 ? line : line.slice(0, colonIndex);
    const value = colonIndex < 0 ? '' : line.slice(colonIndex + 1).replace(/^ /, '');

    if (field === 'event') eventName = value;
    else if (field === 'data') dataLines.push(value);
    else if (field === 'id' && !value.includes('\0')) eventId = value;
    else if (field === 'retry' && /^\d+$/.test(value)) retry = Number(value);
  };

  const processBuffer = (flush: boolean): void => {
    let lineStart = 0;
    let index = 0;
    while (index < buffer.length) {
      const character = buffer[index];
      if (character !== '\n' && character !== '\r') {
        index += 1;
        continue;
      }
      if (character === '\r' && index === buffer.length - 1 && !flush) break;

      processLine(buffer.slice(lineStart, index));
      if (character === '\r' && buffer[index + 1] === '\n') index += 1;
      index += 1;
      lineStart = index;
    }

    buffer = buffer.slice(lineStart);
    if (flush && buffer.length > 0) {
      processLine(buffer);
      buffer = '';
    }
  };

  try {
    while (true) {
      if (signal?.aborted) throw new ApiError('The request was aborted.', 'ABORTED');
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      processBuffer(false);
    }
    buffer += decoder.decode();
    processBuffer(true);
    dispatchEvent();
    onDone?.();
  } catch (error: unknown) {
    if (signal?.aborted || isAbortError(error)) {
      throw new ApiError('The request was aborted.', 'ABORTED');
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError('The stream could not be read.', 'INVALID_RESPONSE');
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Reader cleanup is best-effort after completion, cancellation, or failure.
    }
    reader.releaseLock();
  }
}
