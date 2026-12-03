import type {
  ActiveExecutiveRole,
  ExecutiveRole,
  MemoryEntryType,
  SourceModality,
  StartupStage,
} from "@/types/cofoundx";

export const PROTOTYPE_DISCLAIMER =
  "CofoundX is a research and educational decision-support prototype. It is not a certified business, financial, legal, or investment advisory service. Founders should independently review consequential recommendations before acting on them.";

export const MAX_STARTUP_WORKSPACES = 5;

export interface StartupStageMeta {
  id: StartupStage;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
  milestoneFocus: string;
}

export const STARTUP_STAGES: StartupStageMeta[] = [
  {
    id: "idea",
    order: 1,
    label: "Idea",
    shortLabel: "Idea",
    description: "Defining the core problem hypothesis, market wedge, and initial founder thesis.",
    milestoneFocus: "Articulate problem statement and interview initial target users.",
  },
  {
    id: "validation",
    order: 2,
    label: "Validation",
    shortLabel: "Validation",
    description: "Testing customer pain severity, willingness to switch, and solution demand before full build.",
    milestoneFocus: "Confirm repeatable pain across target interviews and design partners.",
  },
  {
    id: "mvp",
    order: 3,
    label: "MVP",
    shortLabel: "MVP",
    description: "Shipping the minimum viable workflow that solves the primary customer bottleneck.",
    milestoneFocus: "Deliver core workflow to initial pilot accounts with tight feedback loops.",
  },
  {
    id: "early_users",
    order: 4,
    label: "Early Users",
    shortLabel: "Early Users",
    description: "Onboarding design partners and early adopters, monitoring activation and retention.",
    milestoneFocus: "Reduce onboarding friction and prove consistent weekly active usage.",
  },
  {
    id: "revenue",
    order: 5,
    label: "Revenue",
    shortLabel: "Revenue",
    description: "Converting pilots into recurring paid contracts and validating unit pricing.",
    milestoneFocus: "Establish repeatable pricing conversion and initial gross margin profile.",
  },
  {
    id: "pmf",
    order: 6,
    label: "PMF",
    shortLabel: "PMF",
    description: "Strong organic pull, high cohort retention, and clear ICP repeatability.",
    milestoneFocus: "Lock in repeatable acquisition channels and net dollar retention.",
  },
  {
    id: "fundraising",
    order: 7,
    label: "Fundraising",
    shortLabel: "Fundraising",
    description: "Preparing narrative, financial model, data room, and diligence readiness for capital.",
    milestoneFocus: "Align traction proof points, runway plan, and investor diligence materials.",
  },
  {
    id: "growth",
    order: 8,
    label: "Growth",
    shortLabel: "Growth",
    description: "Scaling distribution, hiring specialized leadership, and expanding market share.",
    milestoneFocus: "Scale repeatable go-to-market motions while protecting unit economics.",
  },
];

export function getStageMeta(stage: StartupStage): StartupStageMeta {
  return STARTUP_STAGES.find((s) => s.id === stage) ?? STARTUP_STAGES[0];
}

export interface ExecutiveRoleMeta {
  id: ExecutiveRole;
  shortName: string;
  title: string;
  subtitle: string;
  focusAreas: string[];
  description: string;
}

export const EXECUTIVE_ROLES: Record<ExecutiveRole, ExecutiveRoleMeta> = {
  auto: {
    id: "auto",
    shortName: "Auto",
    title: "Auto / Best Perspective",
    subtitle: "Context-routed synthesis across executive perspectives",
    focusAreas: ["Cross-functional synthesis", "Bottleneck triage", "Context routing"],
    description:
      "Routes your question to the most relevant executive lens based on your startup stage and retrieved company memory.",
  },
  ceo: {
    id: "ceo",
    shortName: "CEO",
    title: "CEO — Strategy & Business Direction",
    subtitle: "Strategic direction, positioning, and execution priorities",
    focusAreas: [
      "Business direction",
      "Strategic priorities",
      "Company positioning",
      "Major decisions",
      "Execution priorities",
    ],
    description:
      "Evaluates strategic trade-offs, market positioning, and founder focus across company memory.",
  },
  cfo: {
    id: "cfo",
    shortName: "CFO",
    title: "CFO — Financial Strategy",
    subtitle: "Runway, pricing, cash flow, and fundraising readiness",
    focusAreas: [
      "Revenue & unit economics",
      "Cash flow & burn",
      "Operating costs",
      "Runway management",
      "Pricing & fundraising readiness",
    ],
    description:
      "Analyzes burn rate, runway sensitivity, pilot-to-paid pricing structure, and financial proof points.",
  },
  cto: {
    id: "cto",
    shortName: "CTO",
    title: "CTO — Technology & Engineering",
    subtitle: "Architecture, engineering sequencing, and build-vs-buy",
    focusAreas: [
      "Technical architecture",
      "Engineering priorities",
      "Infrastructure reliability",
      "Technical risks",
      "Build-versus-buy decisions",
    ],
    description:
      "Assesses system reliability, integration debt, engineering velocity, and technical risk trade-offs.",
  },
  cpo: {
    id: "cpo",
    shortName: "CPO",
    title: "CPO — Product Strategy",
    subtitle: "User problems, activation flow, and roadmap prioritization",
    focusAreas: [
      "Product direction",
      "User problems",
      "Roadmap sequencing",
      "Feature prioritization",
      "Product validation",
    ],
    description:
      "Connects customer feedback and usage drop-offs to disciplined roadmap and UX decisions.",
  },
  cmo: {
    id: "cmo",
    shortName: "CMO",
    title: "CMO — Marketing & Growth",
    subtitle: "Positioning, acquisition channels, and growth experiments",
    focusAreas: [
      "Market positioning",
      "Customer acquisition",
      "Messaging & brand",
      "Distribution channels",
      "Growth experiments",
    ],
    description:
      "Shapes ICP messaging, acquisition experiments, and conversion proof from early customer wins.",
  },
};

export const ACTIVE_EXECUTIVE_ROLE_IDS: ActiveExecutiveRole[] = [
  "ceo",
  "cfo",
  "cto",
  "cpo",
  "cmo",
];

// Extensible role roadmap placeholder (explicitly marked non-active for MVP)
export const PLANNED_EXECUTIVE_ROLES = [
  {
    id: "cro",
    shortName: "CRO",
    title: "CRO — Revenue Operations",
    status: "Planned post-MVP",
    description: "Enterprise pipeline cadence, quota architecture, and expansion playbooks.",
  },
  {
    id: "coo",
    shortName: "COO",
    title: "COO — Operations & Scaling",
    status: "Planned post-MVP",
    description: "Cross-team operating cadence, vendor governance, and delivery scaling.",
  },
] as const;

export const MEMORY_ENTRY_TYPES: {
  id: MemoryEntryType;
  label: string;
  description: string;
}[] = [
  { id: "fact", label: "Fact", description: "Verified company attribute, constraint, or context" },
  { id: "decision", label: "Decision", description: "Explicit strategic or operational choice made" },
  { id: "experiment", label: "Experiment", description: "Hypothesis, test setup, and observed outcome" },
  { id: "customer", label: "Customer", description: "Customer interview note, feedback, or signal" },
  { id: "metric", label: "Metric", description: "Recorded business, product, or financial figure" },
  { id: "interaction", label: "Interaction", description: "Key takeaway from a Co-Founder session" },
];

export const SOURCE_MODALITIES: {
  id: SourceModality;
  label: string;
}[] = [
  { id: "text", label: "Text" },
  { id: "voice", label: "Voice" },
  { id: "image", label: "Image" },
  { id: "document", label: "Document" },
  { id: "url", label: "URL" },
];
