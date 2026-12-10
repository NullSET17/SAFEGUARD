import type {
  DispatchRequest,
  DispatchResponse,
  IncidentListResponse,
  IncidentRecord,
} from '@/types/api';

export type ApiErrorCode = 'NETWORK_ERROR' | 'HTTP_ERROR' | 'ABORTED' | 'INVALID_RESPONSE';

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

export function dispatchIncident(payload: DispatchRequest, signal?: AbortSignal): Promise<DispatchResponse> {
  return requestJson<DispatchResponse>('/api/dispatch', {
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
  }, signal);
}

export async function fetchIncidents(signal?: AbortSignal): Promise<IncidentRecord[]> {
  const result = await requestJson<IncidentListResponse>('/api/incidents', { method: 'GET' }, signal);
  if (typeof result !== 'object' || result === null || !Array.isArray(result.incidents)) {
    throw new ApiError('The incident response had an unexpected shape.', 'INVALID_RESPONSE');
  }
  return result.incidents;
}
