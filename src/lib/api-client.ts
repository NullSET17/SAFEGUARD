import type {
  DemographicCategory,
  DispatchRequest,
  DispatchResponse,
  DispatchLogStatus,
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

async function requestJson(url: string, init: RequestInit, signal?: AbortSignal): Promise<unknown> {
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
    return await parseJson<unknown>(response);
  } catch (error: unknown) {
    if (signal?.aborted || isAbortError(error)) throw new ApiError('The request was aborted.', 'ABORTED');
    if (error instanceof ApiError) throw error;
    throw new ApiError('The response could not be processed.', 'INVALID_RESPONSE');
  }
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as JsonRecord;
}

function firstValue(source: JsonRecord, keys: readonly string[]): unknown {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function readString(source: JsonRecord, keys: readonly string[]): string | undefined {
  const value = firstValue(source, keys);
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function readNumber(source: JsonRecord, keys: readonly string[]): number | undefined {
  const value = firstValue(source, keys);
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function readNullableNumber(source: JsonRecord, keys: readonly string[]): number | null {
  return readNumber(source, keys) ?? null;
}

function readBoolean(source: JsonRecord, keys: readonly string[]): boolean | undefined {
  const value = firstValue(source, keys);
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 'true' || value === '1') return true;
  if (value === 0 || value === 'false' || value === '0') return false;
  return undefined;
}

function unwrapJsonEnvelope(value: unknown): unknown {
  const record = asRecord(value);
  if (!record) return value;
  if (record.success === false) {
    throw new ApiError(
      readString(record, ['error', 'message']) ?? 'The server reported an unsuccessful response.',
      'HTTP_ERROR',
    );
  }
  if (record.success === true && record.data !== undefined) return record.data;
  return value;
}

function normalizeCategory(value: unknown, fallback: IncidentRecord['category']): IncidentRecord['category'] {
  if (typeof value !== 'string') return fallback;
  const category = value.trim().toLowerCase();
  if (category === 'child') return 'Child';
  if (category === 'woman' || category === 'women') return 'Woman';
  if (category === 'senior' || category === 'senior citizen' || category === 'elder') return 'Senior Citizen';
  if (category === 'adult') return 'Adult';
  if (category === 'sos' || category === 'sos_direct' || category === 'sos-direct') return 'SOS';
  return fallback;
}

const SCENARIO_VALUES: readonly ScenarioType[] = [
  'Physical Abuse', 'School Bullying', 'Feeling Sad / Alone', 'Unsafe Touch',
  'Domestic Violence', 'Stalking / Followed', 'Workplace Harassment', 'Dowry / Forced Act',
  'Neglect / No Food', 'Medical Emergency', 'Property / Money Threat', 'Verbal / Physical Abuse',
  'Severe Stress / Crisis', 'Extortion / Blackmail', 'Family Pressure', 'Threat to Life',
  'IMMEDIATE_SOS',
];

function normalizeScenario(value: unknown, fallback: ScenarioType = 'IMMEDIATE_SOS'): ScenarioType {
  if (typeof value !== 'string') return fallback;
  if (value === 'Emergency SOS (112)' || value === 'SOS') return 'IMMEDIATE_SOS';
  return SCENARIO_VALUES.find((scenario) => scenario === value) ?? fallback;
}

function normalizeUrgency(value: unknown, fallback: UrgencyTier = 'NGO_COUNSELING_OUTREACH'): UrgencyTier {
  if (typeof value !== 'string') return fallback;
  const urgency = value.trim().toUpperCase();
  if (urgency === 'CRITICAL' || urgency === 'CRITICAL_SOS') return 'CRITICAL_SOS';
  if (urgency === 'URGENT' || urgency === 'URGENT_DISPATCH') return 'URGENT_DISPATCH';
  if (urgency === 'OUTREACH' || urgency === 'COUNSELOR_OUTREACH' || urgency === 'NGO_COUNSELING_OUTREACH') {
    return 'NGO_COUNSELING_OUTREACH';
  }
  return fallback;
}

function normalizeHelpline(value: unknown, fallback: IndianHelplineCode = 'NGO'): IndianHelplineCode {
  if (typeof value !== 'string') return fallback;
  const helpline = value.trim();
  return HELPLINE_CODES.find((code) => code === helpline) ?? fallback;
}

let demoCaseSequence = 0;

function createCaseId(helpline: IndianHelplineCode): string {
  demoCaseSequence += 1;
  return `NV-${helpline}-${String(Date.now()).slice(-4)}${demoCaseSequence % 10}`;
}

function normalizeDispatchStatus(
  value: unknown,
  root: JsonRecord,
  helpline: IndianHelplineCode,
  timestamp: string,
): DispatchLogStatus {
  const status = asRecord(value) ?? {};
  const emailSent = readBoolean(status, ['emailSent', 'email_sent', 'emailDispatched', 'email_dispatched'])
    ?? readBoolean(root, ['emailSent', 'email_sent', 'emailDispatched', 'email_dispatched'])
    ?? false;
  const smsSent = readBoolean(status, ['smsSent', 'sms_sent', 'smsDispatched', 'sms_dispatched'])
    ?? readBoolean(root, ['smsSent', 'sms_sent', 'smsDispatched', 'sms_dispatched'])
    ?? false;
  const dispatchedAt = readString(status, ['dispatchedAt', 'dispatched_at', 'timestamp', 'created_at'])
    ?? timestamp;
  const recipientSummary = readString(status, ['recipientSummary', 'recipient_summary', 'detail']);

  return {
    emailSent,
    smsSent,
    targetHelpline: normalizeHelpline(
      firstValue(status, ['targetHelpline', 'target_helpline', 'assignedHelpline', 'assigned_helpline'])
        ?? firstValue(root, ['targetHelpline', 'target_helpline']),
      helpline,
    ),
    dispatchedAt,
    ...(recipientSummary ? { recipientSummary } : {}),
  };
}

function normalizeDispatchResponse(
  value: unknown,
  payload: DispatchRequest,
): DispatchResponse & DispatchRequest {
  const unwrapped = unwrapJsonEnvelope(value);
  const root = asRecord(unwrapped);
  if (!root) throw new ApiError('The dispatch response had an unexpected shape.', 'INVALID_RESPONSE');
  if (root.success === false) {
    throw new ApiError(readString(root, ['error', 'message']) ?? 'Dispatch was not accepted.', 'HTTP_ERROR');
  }

  const demo = buildDemoDispatch(payload);
  const urgency = normalizeUrgency(
    firstValue(root, ['urgency', 'urgencyLevel', 'urgency_level']),
    demo.urgency,
  );
  const assignedHelpline = normalizeHelpline(
    firstValue(root, ['assignedHelpline', 'assigned_helpline', 'targetHelpline', 'target_helpline']),
    demo.assignedHelpline,
  );
  const caseId = readString(root, ['caseId', 'case_id', 'case_code', 'id']) ?? createCaseId(assignedHelpline);
  const timestamp = readString(root, ['timestamp', 'created_at', 'dispatchedAt', 'dispatched_at'])
    ?? payload.timestamp;
  const chatEnabled = readBoolean(root, ['chatEnabled', 'chat_enabled'])
    ?? urgency === 'NGO_COUNSELING_OUTREACH';

  return {
    ...payload,
    success: readBoolean(root, ['success']) ?? true,
    caseId,
    urgency,
    assignedHelpline,
    chatEnabled,
    dispatchStatus: normalizeDispatchStatus(
      firstValue(root, ['dispatchStatus', 'dispatch_status', 'dispatchLog', 'dispatch_log']),
      root,
      assignedHelpline,
      timestamp,
    ),
  };
}

function normalizeIncidentRecord(value: unknown): IncidentRecord | null {
  const outer = asRecord(value);
  if (!outer) return null;
  const root = asRecord(outer.incident) ?? outer;
  const urgency = normalizeUrgency(
    firstValue(root, ['urgency', 'urgencyLevel', 'urgency_level']),
  );
  const rawScenario = firstValue(root, ['scenario', 'scenarioLabel', 'scenario_label']);
  const scenario = normalizeScenario(rawScenario);
  const category = normalizeCategory(
    firstValue(root, ['category', 'demographic']),
    scenario === 'IMMEDIATE_SOS' ? 'SOS' : 'Adult',
  );
  const assignedHelpline = normalizeHelpline(
    firstValue(root, ['assignedHelpline', 'assigned_helpline', 'targetHelpline', 'helpline']),
  );
  const timestamp = readString(root, ['timestamp', 'createdAt', 'created_at']) ?? new Date().toISOString();
  const caseId = readString(root, ['caseId', 'case_id', 'case_code', 'id']) ?? createCaseId(assignedHelpline);
  const resolvedAddress = readString(root, ['resolvedAddress', 'resolved_address', 'address']);
  const coverStory = readString(root, ['coverStory', 'cover_story']);
  const chatEnabled = readBoolean(root, ['chatEnabled', 'chat_enabled'])
    ?? urgency === 'NGO_COUNSELING_OUTREACH';

  return {
    caseId,
    category,
    scenario,
    urgency,
    assignedHelpline,
    lat: readNullableNumber(root, ['lat', 'latitude']),
    lng: readNullableNumber(root, ['lng', 'longitude']),
    ...(resolvedAddress ? { resolvedAddress } : {}),
    ...(coverStory ? { coverStory } : {}),
    timestamp,
    dispatchStatus: normalizeDispatchStatus(
      firstValue(root, ['dispatchStatus', 'dispatch_status', 'dispatchLog', 'dispatch_log']),
      root,
      assignedHelpline,
      timestamp,
    ),
    chatEnabled,
  };
}

function normalizeWeather(value: unknown, fallback: CityWeather): CityWeather {
  const unwrapped = unwrapJsonEnvelope(value);
  const outer = asRecord(unwrapped);
  if (!outer) throw new ApiError('The weather response had an unexpected shape.', 'INVALID_RESPONSE');
  const nestedWeather = asRecord(firstValue(outer, ['weather', 'current', 'data']));
  const source: JsonRecord = nestedWeather ? { ...outer, ...nestedWeather } : outer;
  const aqiRecord = asRecord(firstValue(source, ['airQuality', 'air_quality', 'aqiData', 'aqi'])) ?? {};
  const forecastValue = firstValue(source, ['forecast', 'daily', 'days']);
  const forecast = Array.isArray(forecastValue) && forecastValue.length > 0
    ? forecastValue.map((entry, index) => {
      const item = asRecord(entry) ?? {};
      const base = fallback.forecast[index % fallback.forecast.length];
      return {
        day: readString(item, ['day', 'date', 'name']) ?? base.day,
        condition: readString(item, ['condition', 'summary', 'weather']) ?? base.condition,
        highC: readNumber(item, ['highC', 'high_c', 'temperatureMax', 'temperature_max', 'max']) ?? base.highC,
        lowC: readNumber(item, ['lowC', 'low_c', 'temperatureMin', 'temperature_min', 'min']) ?? base.lowC,
      };
    })
    : fallback.forecast;

  const aqiValue = readNumber(source, ['aqi', 'airQualityIndex', 'air_quality_index'])
    ?? readNumber(aqiRecord, ['aqi', 'index', 'value'])
    ?? fallback.aqi;

  return {
    city: readString(source, ['city', 'name', 'location']) ?? fallback.city,
    tempC: readNumber(source, ['tempC', 'temp_c', 'temperatureC', 'temperature_c', 'temperature'])
      ?? fallback.tempC,
    condition: readString(source, ['condition', 'summary', 'weather']) ?? fallback.condition,
    feelsLikeC: readNumber(source, ['feelsLikeC', 'feels_like_c', 'apparentTemperature', 'apparent_temperature'])
      ?? fallback.feelsLikeC,
    humidity: readNumber(source, ['humidity', 'relativeHumidity', 'relative_humidity']) ?? fallback.humidity,
    windKmh: readNumber(source, ['windKmh', 'wind_kmh', 'windSpeed', 'wind_speed']) ?? fallback.windKmh,
    aqi: aqiValue,
    aqiLabel: readString(source, ['aqiLabel', 'aqi_label', 'aqiCategory', 'aqi_category'])
      ?? readString(aqiRecord, ['label', 'category'])
      ?? fallback.aqiLabel,
    forecast,
  };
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
  const demographicId = payload.category === 'SOS' ? null : categoryToDemographic[payload.category];
  const demographicHelpline = demographicId === null
    ? '112'
    : DEMOGRAPHICS.find((item) => item.id === demographicId)?.defaultHelpline ?? 'NGO';
  const assignedHelpline = normalizeHelpline(option?.helpline ?? demographicHelpline);
  const caseId = createCaseId(assignedHelpline);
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
  const liveRequest = requestJson('/api/dispatch', {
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
  }, signal).then((response) => normalizeDispatchResponse(response, payload));

  return withDemoFallback(liveRequest, () => buildDemoDispatch(payload), signal);
}

export async function fetchIncidents(signal?: AbortSignal): Promise<DemoCachedIncidentList> {
  const liveRequest = requestJson('/api/incidents', { method: 'GET' }, signal).then((result) => {
    const unwrapped = unwrapJsonEnvelope(result);
    const record = asRecord(unwrapped);
    const rows = Array.isArray(unwrapped)
      ? unwrapped
      : firstValue(record ?? {}, ['incidents', 'items', 'data']);
    if (!Array.isArray(rows)) {
      throw new ApiError('The incident response had an unexpected shape.', 'INVALID_RESPONSE');
    }
    const incidents = rows
      .map(normalizeIncidentRecord)
      .filter((incident): incident is IncidentRecord => incident !== null);
    if (rows.length > 0 && incidents.length === 0) {
      throw new ApiError('The incident response had no valid records.', 'INVALID_RESPONSE');
    }
    return incidents;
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
  const liveRequest = requestJson(url, { method: 'GET' }, signal)
    .then((weather) => normalizeWeather(weather, DECOY_WEATHER));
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
