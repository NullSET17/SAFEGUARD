export interface DemoSample {
  id: string;
  label: string;
  category: "Child" | "Woman" | "Senior Citizen" | "Adult";
  scenario: string;
  helpline: "112" | "1098" | "181" | "14567" | "14416";
  urgency: "CRITICAL" | "OUTREACH";
  coverStory?: string;
  fallbackResponse: {
    caseId: string;
    assignedHelpline: string;
    dispatchStatus: string;
    latencyMs: number;
  };
}

export const DEMO_SAMPLES: DemoSample[] = [
  {
    id: "demo-sos-112",
    label: "Immediate 112 Police SOS",
    category: "Woman",
    scenario: "Domestic Violence",
    helpline: "112",
    urgency: "CRITICAL",
    fallbackResponse: {
      caseId: "NS-112-8492",
      assignedHelpline: "112 Police / 181 Women Helpline",
      dispatchStatus: "Server Email + SMS Dispatched (Zero-Trace)",
      latencyMs: 142,
    },
  },
  {
    id: "demo-child-1098",
    label: "Childline Outreach",
    category: "Child",
    scenario: "Feeling Sad / Alone",
    helpline: "1098",
    urgency: "OUTREACH",
    coverStory: "School survey",
    fallbackResponse: {
      caseId: "NS-1098-3104",
      assignedHelpline: "1098 Childline / 14416 Tele-MANAS",
      dispatchStatus: "Ephemeral Counseling Channel Opened",
      latencyMs: 98,
    },
  },
  {
    id: "demo-elder-14567",
    label: "Elder Line Support",
    category: "Senior Citizen",
    scenario: "Neglect / No Food",
    helpline: "14567",
    urgency: "OUTREACH",
    coverStory: "Free health checkup",
    fallbackResponse: {
      caseId: "NS-14567-5521",
      assignedHelpline: "14567 Elder Line + Local NGO",
      dispatchStatus: "NGO Home Visit Scheduled via Cover Story",
      latencyMs: 115,
    },
  },
];
