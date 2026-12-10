export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** The exact category values accepted by `POST /api/process` and `POST /api/upload`. */
export type ProcessCategory = 'CHILD' | 'WOMAN' | 'SENIOR' | 'ADULT' | 'SOS_DIRECT';

/** `POST /api/process` uses COUNSELOR_OUTREACH in its JSON response. */
export type ProcessUrgencyLevel = 'CRITICAL_SOS' | 'URGENT_DISPATCH' | 'COUNSELOR_OUTREACH';

export type RecommendedAction =
  | 'IMMEDIATE_POLICE_DISPATCH'
  | 'NGO_COVER_VISIT'
  | 'EPHEMERAL_COUNSELOR_CHAT';

/** JSON request accepted by `POST /api/process`. */
export interface ProcessTriageRequest {
  category: ProcessCategory;
  scenario: string;
  userMessage?: string;
  coverStory?: string;
  latitude?: number;
  longitude?: number;
}

/** `data` payload returned by `POST /api/process`. */
export interface TriageAnalysis {
  urgencyLevel: ProcessUrgencyLevel;
  assignedHelpline: Exclude<IndianHelplineCode, 'NGO'>;
  responderBrief: string;
  recommendedAction: RecommendedAction;
  deescalationReply: string;
}

/** JSON response envelope returned by `POST /api/process`. */
export type ProcessTriageResponse = ApiResponse<TriageAnalysis>;

/** Metadata fields accepted by `POST /api/upload` alongside its file field. */
export interface EvidenceUploadMetadata {
  caseId: string;
  category: ProcessCategory;
  scenario: string;
}

/** `data` payload returned by `POST /api/upload`. */
export interface EvidenceUploadResult {
  caseId: string;
  evidenceId: string;
}

/** JSON response envelope returned by `POST /api/upload`. */
export type EvidenceUploadResponse = ApiResponse<EvidenceUploadResult>;

/** Raw JSON object returned by `GET /api/health`. */
export interface HealthResponse {
  status: 'ok';
  timestamp: string;
  readiness: {
    aiKeyPresent: boolean;
    supabasePresent: boolean;
  };
}

export type DemographicCategory = 'Child' | 'Woman' | 'Senior Citizen' | 'Adult';
export type ScenarioType =
  | 'Physical Abuse' | 'School Bullying' | 'Feeling Sad / Alone' | 'Unsafe Touch'
  | 'Domestic Violence' | 'Stalking / Followed' | 'Workplace Harassment' | 'Dowry / Forced Act'
  | 'Neglect / No Food' | 'Medical Emergency' | 'Property / Money Threat' | 'Verbal / Physical Abuse'
  | 'Severe Stress / Crisis' | 'Extortion / Blackmail' | 'Family Pressure' | 'Threat to Life'
  | 'IMMEDIATE_SOS';
export type IndianHelplineCode = '112' | '1098' | '181' | '14567' | '14416' | 'NGO';
export type UrgencyTier = 'CRITICAL_SOS' | 'URGENT_DISPATCH' | 'NGO_COUNSELING_OUTREACH';

export interface DispatchRequest {
  category: DemographicCategory | 'SOS';
  scenario: ScenarioType;
  lat: number | null;
  lng: number | null;
  coverStory?: string;
  timestamp: string;
}

export interface DispatchLogStatus {
  emailSent: boolean;
  smsSent: boolean;
  targetHelpline: IndianHelplineCode;
  dispatchedAt: string;
  recipientSummary?: string;
}

export interface IncidentRecord {
  caseId: string;
  category: DemographicCategory | 'SOS';
  scenario: ScenarioType;
  urgency: UrgencyTier;
  assignedHelpline: IndianHelplineCode;
  lat: number | null;
  lng: number | null;
  resolvedAddress?: string;
  coverStory?: string;
  timestamp: string;
  dispatchStatus: DispatchLogStatus;
  chatEnabled: boolean;
}

export interface DispatchResponse {
  success: boolean;
  caseId: string;
  urgency: UrgencyTier;
  assignedHelpline: IndianHelplineCode;
  chatEnabled: boolean;
  dispatchStatus: DispatchLogStatus;
}

export interface IncidentListResponse {
  incidents: IncidentRecord[];
}

export interface ChatMessagePayload {
  caseId: string;
  sender: 'victim' | 'responder';
  text: string;
  timestamp: string;
}

export interface JoinCaseRoomPayload {
  caseId: string;
  role: 'victim' | 'responder';
}

export interface WipeSessionPayload {
  caseId: string;
  reason: 'quick_exit' | 'inactivity_timeout' | 'resolved';
}

export interface ServerToClientEvents {
  'incident:new': (incident: IncidentRecord) => void;
  'incident:updated': (incident: IncidentRecord) => void;
  'chat:message': (message: ChatMessagePayload) => void;
  'chat:wipe': (payload: WipeSessionPayload) => void;
}

export interface ClientToServerEvents {
  'chat:join': (payload: JoinCaseRoomPayload) => void;
  'chat:message': (message: ChatMessagePayload) => void;
  'chat:wipe': (payload: WipeSessionPayload) => void;
}
