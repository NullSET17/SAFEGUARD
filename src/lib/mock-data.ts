export type DemographicId = 'child' | 'woman' | 'senior' | 'adult';
export type ViewState = 'empty' | 'loading' | 'populated' | 'error';
export type UrgencyLevel = 'CRITICAL' | 'URGENT' | 'OUTREACH';

export interface CityWeather {
  city: string;
  tempC: number;
  condition: string;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  aqi: number;
  aqiLabel: string;
  forecast: { day: string; condition: string; highC: number; lowC: number }[];
}

export interface DemographicOption {
  id: DemographicId;
  label: string;
  cardTitle: string;
  emoji: string;
  defaultHelpline: string;
}

export interface ScenarioOption {
  id: string;
  label: string;
  sublabel: string;
  mode: 'immediate' | 'counseling';
  helpline: string;
  helplineName: string;
  urgency: UrgencyLevel;
}

export interface IncidentRecord {
  caseId: string;
  category: DemographicId | 'sos';
  categoryLabel: string;
  scenario: string;
  urgency: UrgencyLevel;
  helpline: string;
  helplineName: string;
  gpsConfidence: number;
  routingConfidence: number;
  lat: number;
  lng: number;
  address: string;
  coverStory?: string;
  timestamp: string;
  mode: 'immediate' | 'counseling';
  dispatchLogs: {
    channel: 'EMAIL' | 'SMS' | 'WEBSOCKET';
    target: string;
    status: 'SENT' | 'DELIVERED' | 'QUEUED';
    latencyMs: number;
    detail: string;
    timestamp: string;
  }[];
}

export interface ChatMessage {
  id: string;
  caseId: string;
  sender: 'victim' | 'responder';
  text: string;
  timestamp: string;
}

export const DECOY_CITY_CHIPS = ['Bengaluru', 'Delhi', 'Mumbai'] as const;

export const CITY_WEATHER_MAP: Record<string, CityWeather> = {
  Bengaluru: {
    city: 'Bengaluru',
    tempC: 24,
    condition: 'Pleasant Breeze',
    feelsLikeC: 25,
    humidity: 58,
    windKmh: 14,
    aqi: 68,
    aqiLabel: 'Satisfactory',
    forecast: [
      { day: 'Tomorrow', condition: 'Partly Cloudy', highC: 26, lowC: 17 },
      { day: 'Thu', condition: 'Light Rain', highC: 24, lowC: 16 },
      { day: 'Fri', condition: 'Clear Sky', highC: 27, lowC: 16 },
    ],
  },
  Delhi: {
    city: 'New Delhi',
    tempC: 27,
    condition: 'Hazy Sunshine',
    feelsLikeC: 29,
    humidity: 48,
    windKmh: 11,
    aqi: 142,
    aqiLabel: 'Moderate',
    forecast: [
      { day: 'Tomorrow', condition: 'Partly Cloudy', highC: 28, lowC: 16 },
      { day: 'Thu', condition: 'Clear Sky', highC: 29, lowC: 15 },
      { day: 'Fri', condition: 'Light Breeze', highC: 26, lowC: 14 },
    ],
  },
  Mumbai: {
    city: 'Mumbai',
    tempC: 31,
    condition: 'Humid & Sunny',
    feelsLikeC: 34,
    humidity: 72,
    windKmh: 18,
    aqi: 96,
    aqiLabel: 'Satisfactory',
    forecast: [
      { day: 'Tomorrow', condition: 'Sunny', highC: 32, lowC: 23 },
      { day: 'Thu', condition: 'Partly Cloudy', highC: 31, lowC: 24 },
      { day: 'Fri', condition: 'Coastal Breeze', highC: 30, lowC: 23 },
    ],
  },
};

export const DECOY_WEATHER: CityWeather = CITY_WEATHER_MAP.Delhi;

export const DEMOGRAPHICS: DemographicOption[] = [
  { id: 'child', label: 'Child', cardTitle: 'CHILDREN', emoji: '👧', defaultHelpline: '1098' },
  { id: 'woman', label: 'Woman', cardTitle: 'WOMEN', emoji: '👩', defaultHelpline: '181' },
  { id: 'senior', label: 'Senior Citizen', cardTitle: 'SENIOR CITIZENS', emoji: '👵', defaultHelpline: '14567' },
  { id: 'adult', label: 'Adult', cardTitle: 'ADULTS', emoji: '🧑', defaultHelpline: '112' },
];

export const SCENARIOS_BY_DEMOGRAPHIC: Record<DemographicId, ScenarioOption[]> = {
  child: [
    { id: 'c-phys', label: 'Physical Abuse', sublabel: 'Immediate 1098 alert', mode: 'immediate', helpline: '1098', helplineName: 'Childline India', urgency: 'CRITICAL' },
    { id: 'c-bully', label: 'School Bullying', sublabel: 'Silent counselor chat', mode: 'counseling', helpline: '1098', helplineName: 'Childline & NGO', urgency: 'OUTREACH' },
    { id: 'c-sad', label: 'Feeling Sad / Alone', sublabel: 'Tele-MANAS support', mode: 'counseling', helpline: '14416', helplineName: 'Tele-MANAS', urgency: 'OUTREACH' },
    { id: 'c-touch', label: 'Unsafe Touch', sublabel: 'Immediate 1098 & 112', mode: 'immediate', helpline: '1098', helplineName: 'Childline & 112', urgency: 'CRITICAL' },
  ],
  woman: [
    { id: 'w-dv', label: 'Domestic Violence', sublabel: 'Immediate 181 & PCR', mode: 'immediate', helpline: '181', helplineName: 'Women Helpline', urgency: 'CRITICAL' },
    { id: 'w-stalk', label: 'Stalking / Followed', sublabel: 'Immediate 112 Police', mode: 'immediate', helpline: '112', helplineName: '112 Police & 181', urgency: 'CRITICAL' },
    { id: 'w-work', label: 'Workplace Harassment', sublabel: 'Women Cell & NGO', mode: 'counseling', helpline: '181', helplineName: 'Women Cell & NGO', urgency: 'OUTREACH' },
    { id: 'w-dowry', label: 'Dowry / Forced Act', sublabel: 'Urgent 181 dispatch', mode: 'immediate', helpline: '181', helplineName: 'Women Helpline', urgency: 'URGENT' },
  ],
  senior: [
    { id: 's-neglect', label: 'Neglect / No Food', sublabel: 'Elder Line outreach', mode: 'counseling', helpline: '14567', helplineName: 'Elder Line NGO', urgency: 'OUTREACH' },
    { id: 's-med', label: 'Medical Emergency', sublabel: 'Immediate 112 & EMS', mode: 'immediate', helpline: '112', helplineName: '112 Emergency', urgency: 'CRITICAL' },
    { id: 's-prop', label: 'Property / Money Threat', sublabel: 'Elder Line legal', mode: 'counseling', helpline: '14567', helplineName: 'Elder Line Legal', urgency: 'OUTREACH' },
    { id: 's-abuse', label: 'Verbal / Physical Abuse', sublabel: 'Immediate 14567 & 112', mode: 'immediate', helpline: '14567', helplineName: 'Elder Line & 112', urgency: 'CRITICAL' },
  ],
  adult: [
    { id: 'a-stress', label: 'Severe Stress / Crisis', sublabel: 'Tele-MANAS 14416', mode: 'counseling', helpline: '14416', helplineName: 'Tele-MANAS', urgency: 'OUTREACH' },
    { id: 'a-extort', label: 'Extortion / Blackmail', sublabel: 'Cyber & 112 Police', mode: 'immediate', helpline: '112', helplineName: 'Cyber & 112 Police', urgency: 'URGENT' },
    { id: 'a-family', label: 'Family Pressure', sublabel: 'Counselor & NGO', mode: 'counseling', helpline: '14416', helplineName: 'Tele-MANAS & NGO', urgency: 'OUTREACH' },
    { id: 'a-life', label: 'Threat to Life', sublabel: 'Immediate 112 Police', mode: 'immediate', helpline: '112', helplineName: '112 Police Dispatch', urgency: 'CRITICAL' },
  ],
};

export const CHAT_STARTER_CHIPS = [
  'I need someone to talk to',
  'I feel unsafe at home',
  'Can you call me later?',
] as const;

export const COMMAND_SAMPLE_CHIPS = [
  { label: 'Sample CRITICAL SOS', caseId: 'NV-112-901' },
  { label: 'Sample NGO outreach', caseId: 'NV-14416-209' },
  { label: 'Sample Child case', caseId: 'NV-1098-441' },
] as const;

export const INITIAL_INCIDENTS: IncidentRecord[] = [
  {
    caseId: 'NV-112-901',
    category: 'sos',
    categoryLabel: 'SOS Emergency',
    scenario: 'Emergency SOS (112)',
    urgency: 'CRITICAL',
    helpline: '112',
    helplineName: '112 National Emergency Police',
    gpsConfidence: 0.96,
    routingConfidence: 0.99,
    lat: 12.9716,
    lng: 77.5946,
    address: 'MG Road Sector 2, Bengaluru 560001',
    timestamp: new Date(Date.now() - 1000 * 30).toISOString(),
    mode: 'immediate',
    dispatchLogs: [
      {
        channel: 'SMS',
        target: '+91-112-PCR-CONTROL',
        status: 'DELIVERED',
        latencyMs: 118,
        detail: '1-Tap SOS dispatched to nearest Hoysala PCR unit.',
        timestamp: new Date(Date.now() - 1000 * 28).toISOString(),
      },
    ],
  },
  {
    caseId: 'NV-1098-441',
    category: 'woman',
    categoryLabel: 'Woman',
    scenario: 'Domestic Violence',
    urgency: 'CRITICAL',
    helpline: '181',
    helplineName: 'Women Helpline + 112 PCR',
    gpsConfidence: 0.94,
    routingConfidence: 0.97,
    lat: 28.6289,
    lng: 77.2156,
    address: 'Block C, Connaught Place, New Delhi 110001',
    timestamp: new Date(Date.now() - 1000 * 90).toISOString(),
    mode: 'immediate',
    dispatchLogs: [
      {
        channel: 'SMS',
        target: '+91-181-PCR-DISPATCH',
        status: 'DELIVERED',
        latencyMs: 142,
        detail: 'Silent GPS pin & priority alert dispatched to nearest PCR.',
        timestamp: new Date(Date.now() - 1000 * 88).toISOString(),
      },
      {
        channel: 'EMAIL',
        target: 'nodal.181@delhi.gov.in',
        status: 'SENT',
        latencyMs: 215,
        detail: 'Incident dossier + Google Maps link sent via central server.',
        timestamp: new Date(Date.now() - 1000 * 87).toISOString(),
      },
    ],
  },
  {
    caseId: 'NV-14416-209',
    category: 'child',
    categoryLabel: 'Child',
    scenario: 'Feeling Sad / Alone',
    urgency: 'OUTREACH',
    helpline: '14416',
    helplineName: 'Tele-MANAS & Childline NGO',
    gpsConfidence: 0.91,
    routingConfidence: 0.95,
    lat: 19.0760,
    lng: 72.8777,
    address: 'Sector 4, Kurla West, Mumbai 400070',
    coverStory: 'School wellness survey (4 PM - 6 PM)',
    timestamp: new Date(Date.now() - 1000 * 240).toISOString(),
    mode: 'counseling',
    dispatchLogs: [
      {
        channel: 'WEBSOCKET',
        target: 'Counselor Desk #04',
        status: 'DELIVERED',
        latencyMs: 84,
        detail: 'Ephemeral chat session active. Zero local trace on victim device.',
        timestamp: new Date(Date.now() - 1000 * 238).toISOString(),
      },
    ],
  },
];

export const DISPATCH_LATENCY_METRICS = [
  { label: 'NV-112-901', ms: 118, urgency: 'CRITICAL' as UrgencyLevel },
  { label: 'NV-1098-441', ms: 142, urgency: 'CRITICAL' as UrgencyLevel },
  { label: 'NV-14416-209', ms: 84, urgency: 'OUTREACH' as UrgencyLevel },
];

export const HELPLINE_COUNT_METRICS = [
  { helpline: '112', count: 4, urgency: 'CRITICAL' as UrgencyLevel },
  { helpline: '181', count: 3, urgency: 'CRITICAL' as UrgencyLevel },
  { helpline: '14416', count: 5, urgency: 'OUTREACH' as UrgencyLevel },
];

export const MOCK_ATTACHMENTS: { name: string; sizeLabel: string; type: string }[] = [
  { name: 'counselor-referral-note.pdf', sizeLabel: '812 KB', type: 'application/pdf' },
];
