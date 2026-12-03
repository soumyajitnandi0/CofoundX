import type {
  ActiveExecutiveRole,
  ActivityEvent,
  AppNotification,
  BottleneckInfo,
  ChatConversation,
  CompetitorInsight,
  CustomerSegmentInsight,
  EvaluationMetricItem,
  ExecutiveAnalysis,
  FundraisingReadinessArea,
  GroundednessExample,
  MemoryEntry,
  RetrievalComparisonRow,
  Startup,
  StartupHealth,
} from "@/types/cofoundx";

export const DEMO_STARTUP: Startup = {
  id: "startup-fieldline-ops",
  name: "Fieldline Ops",
  sector: "B2B Vertical SaaS · Industrial Field Service",
  website: "https://fieldlineops.example.com",
  description:
    "AI-assisted dispatch, job-packet briefing, and parts forecasting workspace for mid-market commercial HVAC and MEP service contractors.",
  businessModel:
    "B2B SaaS subscription ($125/dispatcher seat + $35/active technician/month) with a guided 30-day paid pilot.",
  stage: "early_users",
  problemStatement:
    "Mid-market HVAC/MEP service contractors lose 18–25% of billable technician hours to incomplete job context, repeat truck rolls, and manual ERP work-order reconciliation.",
  coreProduct:
    "Mobile technician job-briefing copilot paired with an automated dispatch triage queue and bi-directional QuickBooks / ServiceTitan work-order sync.",
  targetAudience:
    "Operations directors and lead dispatchers at commercial HVAC, refrigeration, and mechanical contractors with 25–150 field technicians.",
  idealCustomerProfile:
    "Regional US commercial HVAC/MEP firms ($6M–$35M annual service revenue) already using QuickBooks Online or legacy spreadsheets who struggle with multi-visit repair completion.",
  valueProposition:
    "Cuts repeat truck rolls and pre-visit prep time by equipping technicians with site history, equipment manuals, and likely parts lists before arrival.",
  operatingNotes:
    "Team of 3 full-time (2 engineers, 1 founder). Raising pre-seed extension only if pilot-to-annual conversion clears 60% over the next 2 quarters.",
  metrics: {
    mrrUsd: 4500,
    arrUsd: 54000,
    payingCustomers: 6,
    activeUsers: 184,
    monthlyGrowthPercent: 18,
    runwayMonths: 11,
    burnRateUsd: 16500,
    isDemoData: true,
  },
  updatedAt: "2026-11-30T16:40:00.000Z",
  isDemoData: true,
};

export const DEMO_HEALTH: StartupHealth = {
  score: 72,
  status: "moderate",
  summary:
    "Sample demo composite reflecting strong pilot demand and 18% monthly usage growth, tempered by week-3 onboarding friction and an 11-month cash runway.",
  indicators: [
    {
      label: "Pilot Traction",
      value: "6 paying / 14 total",
      status: "healthy",
      detail: "184 weekly active technicians across 6 paid pilots and 8 design partners.",
    },
    {
      label: "Activation Bottleneck",
      value: "62% Wk-3 drop-off",
      status: "critical",
      detail: "5 of 8 recent onboarding cohorts stalled during legacy ERP work-order import.",
    },
    {
      label: "Cash Runway",
      value: "11 months",
      status: "watch",
      detail: "$16.5k/mo net burn at $4.5k MRR; pricing conversion is key before fundraising.",
    },
    {
      label: "Memory Grounding",
      value: "10 verified entries",
      status: "healthy",
      detail: "Customer interviews, pricing decisions, and architecture notes indexed.",
    },
  ],
  isDemoData: true,
  updatedAt: "2026-11-30T16:40:00.000Z",
};

export const DEMO_MEMORY_ENTRIES: MemoryEntry[] = [
  {
    id: "mem-001",
    title: "Q4 Pilot Pricing & Conversion Baseline",
    content:
      "6 commercial HVAC contractors are on paid 90-day pilots at $750/month flat ($4,500 MRR total). Two largest pilots (Northstar Mechanical and Apex Climate) requested annual seat-based pricing ($125/dispatcher + $35/tech) if ERP sync stability is resolved.",
    entryType: "metric",
    modality: "document",
    createdAt: "2026-11-28T14:20:00.000Z",
    sourceReference: "Q4_Pilot_Billing_Summary.pdf",
    tags: ["pricing", "mrr", "pilots"],
    isDemoData: true,
  },
  {
    id: "mem-002",
    title: "Northstar Mechanical Onboarding Friction (Voice Note)",
    content:
      "Founder post-call voice memo with Ops Director Dave Miller: Dispatchers loved the AI morning job packet, but field techs stopped opening the mobile app in week 3 because historical site notes from QuickBooks/CSV didn't map equipment serial numbers cleanly.",
    entryType: "customer",
    modality: "voice",
    createdAt: "2026-11-27T18:05:00.000Z",
    sourceReference: "call_debrief_northstar_nov27.m4a",
    tags: ["onboarding", "retention", "customer-call"],
    isDemoData: true,
  },
  {
    id: "mem-003",
    title: "Decision: Pause ServiceTitan Custom Connector Until Q1",
    content:
      "Engineering decision after reviewing integration estimates: Building a full ServiceTitan bi-directional connector requires ~6 weeks and partner approval. Decided to ship a guided CSV + QuickBooks Online mapper first to unblock 80% of mid-market pipeline.",
    entryType: "decision",
    modality: "text",
    createdAt: "2026-11-25T11:30:00.000Z",
    sourceReference: "Engineering Sprint Review #14",
    tags: ["architecture", "integrations", "scope"],
    isDemoData: true,
  },
  {
    id: "mem-004",
    title: "Onboarding Funnel Drop-off Screenshot Analysis",
    content:
      "Analytics export shows 88% of signed pilot admins create their workspace on Day 1, 71% upload initial customer list, but only 38% reach 5+ technician mobile check-ins by Day 21. Primary drop-off occurs at Step 3 (Equipment & Work-Order Mapping).",
    entryType: "fact",
    modality: "image",
    createdAt: "2026-11-24T09:45:00.000Z",
    sourceReference: "mixpanel_wk3_funnel_nov24.png",
    tags: ["activation", "funnel", "analytics"],
    isDemoData: true,
  },
  {
    id: "mem-005",
    title: "Experiment: Concierge 48-Hour Data Migration",
    content:
      "Tested founder-led concierge CSV cleanup for 2 new design partners (Summit Cooling, Harbor MEP). Both reached 80%+ technician adoption in Week 2 vs 38% self-serve baseline. Average manual setup time was 3.5 hours per customer.",
    entryType: "experiment",
    modality: "text",
    createdAt: "2026-11-21T15:10:00.000Z",
    sourceReference: "Onboarding Experiment Log #03",
    tags: ["experiment", "concierge", "activation"],
    isDemoData: true,
  },
  {
    id: "mem-006",
    title: "Cash Runway & Monthly Burn Snapshot",
    content:
      "Current cash balance is ~$181,500 with gross monthly burn of $21,000 ($16,500 net after $4,500 MRR). Runway is approximately 11 months. Infrastructure + LLM inference costs remain under $1,150/month.",
    entryType: "metric",
    modality: "document",
    createdAt: "2026-11-19T10:00:00.000Z",
    sourceReference: "Nov_2026_Cash_Summary.csv",
    tags: ["runway", "burn", "finance"],
    isDemoData: true,
  },
  {
    id: "mem-007",
    title: "Competitor Positioning Note: Legacy FSM Suites",
    content:
      "Review of Housecall Pro and ServiceTitan competitor pages: Legacy tools optimize billing and invoicing, not pre-visit technical triage or equipment manual retrieval. Contractors with 30–100 techs report ServiceTitan feels heavy and expensive ($250+/tech).",
    entryType: "fact",
    modality: "url",
    createdAt: "2026-11-16T13:25:00.000Z",
    sourceReference: "https://example.com/fsm-market-notes",
    tags: ["competitors", "positioning"],
    isDemoData: true,
  },
  {
    id: "mem-008",
    title: "Apex Climate Repeat Truck-Roll Reduction Signal",
    content:
      "Apex Climate (34 technicians) reported repeat visits on commercial rooftop unit diagnostics fell from 22% to 13% over 4 weeks where technicians used Fieldline pre-visit job briefs.",
    entryType: "customer",
    modality: "text",
    createdAt: "2026-11-14T17:00:00.000Z",
    sourceReference: "Apex Climate 30-Day Check-In",
    tags: ["roi", "case-study", "customer-win"],
    isDemoData: true,
  },
  {
    id: "mem-009",
    title: "Decision: Defer Offline-First Native iOS Rewrite",
    content:
      "Evaluated React Native offline SQLite rewrite vs PWA background caching. Decided to retain PWA + optimistic local queue for 6 months until 15+ paying logos validate field UX.",
    entryType: "decision",
    modality: "text",
    createdAt: "2026-11-10T12:15:00.000Z",
    conversationId: "conv-tech-architecture",
    tags: ["mobile", "pwa", "cto"],
    isDemoData: true,
  },
  {
    id: "mem-010",
    title: "Trade Association Webinar Channel Test",
    content:
      "Co-hosted a 45-minute HVAC dispatch efficiency session with Midwest Mechanical Contractors Guild: 42 attendees, 9 qualified discovery calls booked, 2 converted to active design partners at <$250 direct CAC.",
    entryType: "experiment",
    modality: "text",
    createdAt: "2026-11-06T16:30:00.000Z",
    sourceReference: "Nov_GTM_Channel_Log",
    tags: ["gtm", "channels", "webinar"],
    isDemoData: true,
  },
];

export const DEMO_BOTTLENECK: BottleneckInfo = {
  id: "bottleneck-wk3-activation",
  title: "Week-3 Technician Activation Drop-Off During Work-Order Mapping",
  whyItMatters:
    "While 88% of pilot admins create workspaces, only 38% reach consistent technician mobile usage by Day 21. Solving this activation gap unlocks pilot-to-annual conversions before runway compresses.",
  supportingContext:
    "Northstar Mechanical reported techs abandoned the mobile app when imported equipment serials didn't match site history, whereas a 3.5-hour concierge migration pushed Summit Cooling & Harbor MEP above 80% Week-2 adoption.",
  suggestedNextStep:
    "Productize the concierge CSV/QuickBooks mapping checklist into an automated schema-preview wizard, and cap self-serve imports during onboarding.",
  citationIds: ["mem-002", "mem-004", "mem-005"],
  severity: "high",
  isEstablished: true,
  isDemoData: true,
};

export const DEMO_CONVERSATIONS: ChatConversation[] = [
  {
    id: "conv-onboarding-bottleneck",
    title: "Fixing week-3 technician drop-off before pilot renewals",
    defaultRole: "cpo",
    createdAt: "2026-11-29T09:15:00.000Z",
    updatedAt: "2026-11-30T15:20:00.000Z",
    isDemoData: true,
    messages: [
      {
        id: "msg-101",
        conversationId: "conv-onboarding-bottleneck",
        sender: "founder",
        content:
          "We have 6 paying pilots and 8 design partners, but 5 recent teams stalled in week 3. Should we build the full ServiceTitan connector now or focus on fixing our CSV/QuickBooks mapper?",
        createdAt: "2026-11-29T09:15:00.000Z",
      },
      {
        id: "msg-102",
        conversationId: "conv-onboarding-bottleneck",
        sender: "assistant",
        roleUsed: "cpo",
        groundingStatus: "grounded",
        isDemoResponse: true,
        createdAt: "2026-11-29T09:15:18.000Z",
        content:
          "Prioritize the guided CSV + QuickBooks onboarding mapper and a temporary concierge import SLA rather than pulling forward the 6-week ServiceTitan connector.",
        structured: {
          directAnswer:
            "Do not pull the 6-week ServiceTitan connector forward yet. Your week-3 drop-off is caused by messy equipment-to-site mapping in existing QuickBooks/CSV imports, which concierge mapping already proved can raise adoption from 38% to 80%+.",
          keyRecommendation:
            "Ship a two-week 'Guided Equipment Mapping & Validation Preview' step in onboarding, backed by a 48-hour founder-assisted import guarantee for every paid pilot.",
          reasoning: [
            "Funnel telemetry shows 71% of admins upload a customer list, but adoption drops to 38% at Step 3 (Equipment & Work-Order Mapping) before Week 3.",
            "Northstar Mechanical confirmed technicians stopped opening the app specifically because imported serial numbers did not align with site history.",
            "Your concierge migration experiment (3.5 hours/customer) lifted Summit Cooling and Harbor MEP to 80%+ Week-2 technician adoption.",
            "Engineering already estimated ServiceTitan bi-directional sync at ~6 weeks plus partner approval, which would consume ~14% of remaining 11-month runway without fixing core activation.",
          ],
          risksAndTradeoffs: [
            "Concierge migration adds ~3.5 hours of manual work per new pilot, which limits onboarding velocity beyond ~6 new logos/month until automated.",
            "Enterprise prospects strictly requiring ServiceTitan may wait until Q1; mitigate by qualifying QuickBooks/CSV accounts first.",
          ],
          suggestedNextSteps: [
            "Add an explicit validation preview showing matched vs unmatched equipment serials before technicians receive mobile invites.",
            "Standardize the 3.5-hour concierge cleanup playbook into an internal import script this sprint.",
            "Re-measure Day-21 technician active rate across the next 4 pilot cohorts before revisiting ServiceTitan.",
          ],
          supportingContextSummary:
            "Grounded in funnel analytics (Nov 24), Northstar Mechanical voice debrief (Nov 27), Concierge Experiment #03, and Sprint #14 architecture decision.",
        },
        citations: [
          {
            memoryId: "mem-004",
            title: "Onboarding Funnel Drop-off Screenshot Analysis",
            entryType: "fact",
            modality: "image",
            excerpt: "Only 38% reach 5+ technician mobile check-ins by Day 21; drop-off at Step 3.",
            relevanceScore: 0.94,
          },
          {
            memoryId: "mem-002",
            title: "Northstar Mechanical Onboarding Friction (Voice Note)",
            entryType: "customer",
            modality: "voice",
            excerpt: "Techs stopped opening the app when QuickBooks/CSV didn't map serial numbers cleanly.",
            relevanceScore: 0.91,
          },
          {
            memoryId: "mem-005",
            title: "Experiment: Concierge 48-Hour Data Migration",
            entryType: "experiment",
            modality: "text",
            excerpt: "Concierge cleanup lifted Week-2 adoption to 80%+ in 3.5 hrs/customer.",
            relevanceScore: 0.89,
          },
          {
            memoryId: "mem-003",
            title: "Decision: Pause ServiceTitan Custom Connector Until Q1",
            entryType: "decision",
            modality: "text",
            excerpt: "ServiceTitan bi-directional sync takes ~6 weeks; QuickBooks + CSV covers 80% of pipeline.",
            relevanceScore: 0.86,
          },
        ],
      },
      {
        id: "msg-103",
        conversationId: "conv-onboarding-bottleneck",
        sender: "founder",
        content:
          "@CFO Given our 11-month runway, should we charge an onboarding setup fee for the concierge migration or keep it bundled into the $750/mo pilot?",
        createdAt: "2026-11-30T15:19:00.000Z",
      },
      {
        id: "msg-104",
        conversationId: "conv-onboarding-bottleneck",
        sender: "assistant",
        roleUsed: "cfo",
        groundingStatus: "grounded",
        isDemoResponse: true,
        createdAt: "2026-11-30T15:20:00.000Z",
        content:
          "Keep concierge migration bundled inside the $750/mo pilot for now, but require an upfront 90-day commitment or target annual conversion terms up front.",
        structured: {
          directAnswer:
            "Do not add a separate setup fee while optimizing for Week-3 activation. At 3.5 hours per customer, the founder labor cost is small relative to proving repeatable annual conversions at $125/dispatcher + $35/tech.",
          keyRecommendation:
            "Bundle white-glove onboarding into the $750/mo pilot, contingent on a signed 90-day pilot agreement and an explicit Day-45 annual conversion checkpoint.",
          reasoning: [
            "Net burn is $16,500/mo with ~$181,500 cash (11 months runway); adding a $500 setup fee barely moves runway (+1 week) while introducing procurement friction.",
            "Converting just 4 of your 8 design partners to annual seat contracts (~$1,600–$2,200/mo each for 35-tech shops) reduces net burn by ~45%.",
          ],
          risksAndTradeoffs: [
            "Unqualified design partners consuming 3.5 hours without conversion intent can drain founder capacity.",
            "Mitigate by reserving concierge migration for paid pilots or design partners who sign a success-criteria memo.",
          ],
          suggestedNextSteps: [
            "Attach explicit Day-45 success criteria (e.g., 75% weekly tech check-ins) to all 6 active paid pilots.",
            "Present seat-based annual pricing ($125/dispatcher + $35/tech) at Day 60 using Apex Climate's repeat-visit reduction proof.",
          ],
          supportingContextSummary:
            "Grounded in Nov 2026 Cash Summary, Q4 Pilot Billing Summary, and Apex Climate ROI signal.",
        },
        citations: [
          {
            memoryId: "mem-006",
            title: "Cash Runway & Monthly Burn Snapshot",
            entryType: "metric",
            modality: "document",
            excerpt: "$181,500 cash balance, $16,500 net monthly burn, 11 months runway.",
            relevanceScore: 0.95,
          },
          {
            memoryId: "mem-001",
            title: "Q4 Pilot Pricing & Conversion Baseline",
            entryType: "metric",
            modality: "document",
            excerpt: "6 paid pilots at $750/mo; Northstar & Apex asked for annual seat pricing.",
            relevanceScore: 0.9,
          },
          {
            memoryId: "mem-008",
            title: "Apex Climate Repeat Truck-Roll Reduction Signal",
            entryType: "customer",
            modality: "text",
            excerpt: "Repeat rooftop diagnostics fell from 22% to 13% over 4 weeks.",
            relevanceScore: 0.82,
          },
        ],
      },
    ],
  },
  {
    id: "conv-fundraising-readiness",
    title: "Are we ready to open a pre-seed extension round?",
    defaultRole: "ceo",
    createdAt: "2026-11-26T14:00:00.000Z",
    updatedAt: "2026-11-26T14:12:00.000Z",
    isDemoData: true,
    messages: [
      {
        id: "msg-201",
        conversationId: "conv-fundraising-readiness",
        sender: "founder",
        content:
          "Should we start pitching pre-seed investors next month or wait until Q1?",
        createdAt: "2026-11-26T14:00:00.000Z",
      },
      {
        id: "msg-202",
        conversationId: "conv-fundraising-readiness",
        sender: "assistant",
        roleUsed: "ceo",
        groundingStatus: "partial",
        isDemoResponse: true,
        createdAt: "2026-11-26T14:00:15.000Z",
        content:
          "Wait 6–8 weeks to formally launch a round while using December for warm updates, because Week-3 retention and annual pilot conversion are not yet proven across a cohort.",
        structured: {
          directAnswer:
            "Hold off on launching a full fundraising sprint for 6–8 weeks. You have 11 months of runway, which gives you time to turn at least 3–4 pilots into annual contracts and prove Week-3 retention above 70%—dramatically strengthening valuation leverage.",
          keyRecommendation:
            "Run a quiet 'investor update' warm-up in December, while concentrating 85% of founder hours on converting Northstar and Apex to annual contracts.",
          reasoning: [
            "Current MRR ($4.5k) and 38% self-serve Day-21 retention leave an obvious diligence question around post-pilot stickiness.",
            "One verified ROI case study (Apex Climate cutting repeat visits from 22% to 13%) plus 3 annual renewals transforms the story from 'early pilots' to 'repeatable commercial ROI'.",
          ],
          risksAndTradeoffs: [
            "Waiting longer than late Q1 compresses runway under 7 months if enterprise sales cycles elongate.",
          ],
          missingContextPrompt:
            "To refine fundraising timing: What is your target raise size, and do you have committed warm angel/pre-seed intros ready to activate in Q1?",
          supportingContextSummary:
            "Partial context: Financial burn and pilot metrics are verified, but investor pipeline targets and cap-table constraints are not yet in company memory.",
        },
        citations: [
          {
            memoryId: "mem-006",
            title: "Cash Runway & Monthly Burn Snapshot",
            entryType: "metric",
            modality: "document",
            excerpt: "11 months runway at $16.5k net monthly burn.",
            relevanceScore: 0.92,
          },
          {
            memoryId: "mem-008",
            title: "Apex Climate Repeat Truck-Roll Reduction Signal",
            entryType: "customer",
            modality: "text",
            excerpt: "Repeat visits fell from 22% to 13% over 4 weeks.",
            relevanceScore: 0.87,
          },
        ],
      },
    ],
  },
  {
    id: "conv-tech-architecture",
    title: "Mobile field reliability: PWA offline cache vs native app",
    defaultRole: "cto",
    createdAt: "2026-11-10T11:50:00.000Z",
    updatedAt: "2026-11-10T12:15:00.000Z",
    isDemoData: true,
    messages: [
      {
        id: "msg-301",
        conversationId: "conv-tech-architecture",
        sender: "founder",
        content:
          "Two technicians at Harbor MEP had spotty basement reception. Do we need a React Native offline rewrite now?",
        createdAt: "2026-11-10T11:50:00.000Z",
      },
      {
        id: "msg-302",
        conversationId: "conv-tech-architecture",
        sender: "assistant",
        roleUsed: "cto",
        groundingStatus: "grounded",
        isDemoResponse: true,
        createdAt: "2026-11-10T11:50:14.000Z",
        content:
          "Keep the current PWA and add IndexedDB pre-caching for each morning's assigned job packets rather than launching a native rewrite.",
        structured: {
          directAnswer:
            "Avoid a React Native rewrite right now. With 2 engineers and 11 months of runway, pre-fetching morning job packets into IndexedDB solves basement dead-zone reads in ~4 days of engineering instead of 8–10 weeks.",
          keyRecommendation:
            "Implement background sync + IndexedDB morning packet caching in the PWA and defer native iOS/Android until 15+ paying customers.",
          reasoning: [
            "Technicians primarily need read-access to equipment manuals and site history inside mechanical rooms, plus queued note submission.",
            "Recorded Sprint Decision already prioritized QuickBooks/CSV onboarding fixes over multi-month rewrites.",
          ],
          suggestedNextSteps: [
            "Pre-cache morning job briefs and PDF manuals at 6:30 AM local time when techs are on cellular/Wi-Fi.",
            "Add an explicit 'Offline Sync Pending' indicator in the mobile header.",
          ],
          supportingContextSummary:
            "Grounded in Sprint Decision #14 and mobile architecture notes.",
        },
        citations: [
          {
            memoryId: "mem-009",
            title: "Decision: Defer Offline-First Native iOS Rewrite",
            entryType: "decision",
            modality: "text",
            excerpt: "Retain PWA + optimistic local queue until 15+ paying logos validate field UX.",
            relevanceScore: 0.93,
          },
        ],
      },
    ],
  },
];

export const DEMO_EXECUTIVE_ANALYSES: Record<ActiveExecutiveRole, ExecutiveAnalysis> = {
  ceo: {
    role: "ceo",
    headline: "Convert existing pilot demand into annual proof before expanding scope",
    summary:
      "Fieldline Ops has encouraging pull from commercial HVAC contractors ($4.5k MRR, 18% MoM active user growth), but Week-3 technician drop-off is blocking pilot-to-annual conversion. Tightening onboarding focus now unlocks both revenue durability and Q1 fundraising leverage.",
    strategicFocus: [
      "Protect 11-month runway by converting at least 4 of 6 paid pilots into annual contracts.",
      "Standardize ICP on 25–100 technician HVAC/MEP firms using QuickBooks/CSV.",
      "Sequence Q1 pre-seed outreach behind verified retention & ROI metrics.",
    ],
    companyContextUsed: [
      "Stage: Early Users (6 paying pilots, 8 design partners, 184 active techs)",
      "Runway: ~11 months ($16.5k net burn)",
      "Verified ROI signal: Apex Climate repeat truck rolls down 22% → 13%",
    ],
    keyRecommendations: [
      {
        title: "Make Day-21 Technician Retention the single company North Star for 60 days",
        detail:
          "Pause outbound expansion into ServiceTitan-only accounts until QuickBooks/CSV cohorts clear 70% Week-3 active technician retention.",
        priority: "high",
      },
      {
        title: "Lock in 2 formal ROI case studies from Apex Climate and Northstar",
        detail:
          "Document repeat-visit reduction and dispatcher prep time saved to anchor annual renewals and Q1 investor narrative.",
        priority: "high",
      },
    ],
    risks: [
      "Spreading 2 engineers across custom ERP connectors while core activation leaks at 62%.",
      "Entering pre-seed pitches too early without annual renewal proof.",
    ],
    nextSteps: [
      "Send Day-45 success-criteria check-ins to all 6 paid pilot sponsors.",
      "Audit the 8 unpaid design partners and graduate or sunset inactive accounts.",
    ],
    citations: [
      {
        memoryId: "mem-001",
        title: "Q4 Pilot Pricing & Conversion Baseline",
        entryType: "metric",
        modality: "document",
        excerpt: "6 paid pilots at $750/mo; Northstar & Apex requested annual pricing.",
      },
      {
        memoryId: "mem-008",
        title: "Apex Climate Repeat Truck-Roll Reduction Signal",
        entryType: "customer",
        modality: "text",
        excerpt: "Repeat visits fell from 22% to 13% over 4 weeks.",
      },
    ],
    groundingStatus: "grounded",
    generatedAt: "2026-11-30T14:00:00.000Z",
    isDemoData: true,
  },
  cfo: {
    role: "cfo",
    headline: "Seat-based annual conversions can cut net burn nearly in half",
    summary:
      "At $16.5k net monthly burn and $181.5k cash, Fieldline Ops has ~11 months of runway. Converting current 30-tech pilots from $750 flat pilots to $125/dispatcher + $35/tech annual contracts moves ACV from $9k to ~$18k–$24k.",
    strategicFocus: [
      "Increase net MRR from $4.5k toward $11k+ via pilot-to-annual upgrades.",
      "Keep infrastructure and LLM inference spend disciplined (<$1,500/mo).",
      "Time fundraising launch so closing completes with >5 months cash buffer.",
    ],
    companyContextUsed: [
      "Cash balance: ~$181,500 | Gross burn: $21,000 | MRR: $4,500",
      "Pricing model: $125/dispatcher + $35/tech/mo target vs $750/mo pilot",
      "Inference + infra costs currently <$1,150/mo",
    ],
    keyRecommendations: [
      {
        title: "Introduce annual billing with a 15% discount for upfront payment",
        detail:
          "Offering annual upfront terms on 3–4 converting pilots injects $45k–$65k non-dilutive cash and extends runway by 3+ months.",
        priority: "high",
      },
      {
        title: "Cap unpaid design partner support at 2 hours/month",
        detail:
          "Require unpaid design partners to either convert to $750/mo pilot at Day 45 or move to self-serve.",
        priority: "medium",
      },
    ],
    risks: [
      "Concierge onboarding labor scaling faster than MRR if pilots churn after Day 90.",
      "Underpricing seat tiers before quantifying repeat truck-roll dollar savings.",
    ],
    nextSteps: [
      "Prepare a 1-page ROI calculator showing 1 avoided truck roll ($280–$450) covers ~8 tech seats.",
      "Schedule Day-60 commercial renewal reviews for Northstar and Apex.",
    ],
    citations: [
      {
        memoryId: "mem-006",
        title: "Cash Runway & Monthly Burn Snapshot",
        entryType: "metric",
        modality: "document",
        excerpt: "$181,500 cash, $21,000 gross burn, 11 months runway.",
      },
      {
        memoryId: "mem-001",
        title: "Q4 Pilot Pricing & Conversion Baseline",
        entryType: "metric",
        modality: "document",
        excerpt: "Annual seat-based pricing requested by two largest pilots.",
      },
    ],
    groundingStatus: "grounded",
    generatedAt: "2026-11-30T13:30:00.000Z",
    isDemoData: true,
  },
  cto: {
    role: "cto",
    headline: "Stabilize ingestion schema mapping & PWA offline packet caching",
    summary:
      "With a 2-engineer team, reliability in equipment serial normalization and basement offline read-access delivers higher customer impact than rewriting native mobile apps or building speculative ERP connectors.",
    strategicFocus: [
      "Automate CSV & QuickBooks equipment serial matching with fuzzy validation.",
      "Add IndexedDB morning job-packet caching to eliminate basement connectivity drops.",
      "Maintain low LLM inference overhead via compact structured prompts.",
    ],
    companyContextUsed: [
      "Decision: ServiceTitan connector deferred until Q1",
      "Decision: PWA retained over React Native rewrite",
      "Step 3 Equipment & Work-Order Mapping identified as drop-off point",
    ],
    keyRecommendations: [
      {
        title: "Build an interactive Column & Serial Mapping Previewer",
        detail:
          "Flag ambiguous equipment IDs and missing site addresses during upload so admins fix rows in 5 minutes instead of techs discovering broken records in the field.",
        priority: "high",
      },
      {
        title: "Pre-cache daily assigned job packets and equipment PDFs at 6:30 AM",
        detail:
          "Eliminates failed manual lookups inside concrete mechanical rooms while keeping the PWA codebase lean.",
        priority: "medium",
      },
    ],
    risks: [
      "Dirty QuickBooks item descriptions causing silent RAG retrieval misses for technicians.",
      "Scope creep from one-off custom customer CSV formats.",
    ],
    nextSteps: [
      "Instrument Step-3 import error logs to measure exact match rate per contractor.",
      "Ship offline packet queue indicator in the mobile technician header.",
    ],
    citations: [
      {
        memoryId: "mem-003",
        title: "Decision: Pause ServiceTitan Custom Connector Until Q1",
        entryType: "decision",
        modality: "text",
        excerpt: "Guided CSV + QuickBooks Online mapper unblocks 80% of pipeline.",
      },
      {
        memoryId: "mem-009",
        title: "Decision: Defer Offline-First Native iOS Rewrite",
        entryType: "decision",
        modality: "text",
        excerpt: "Retain PWA + optimistic local queue until 15+ paying logos.",
      },
    ],
    groundingStatus: "grounded",
    generatedAt: "2026-11-30T12:45:00.000Z",
    isDemoData: true,
  },
  cpo: {
    role: "cpo",
    headline: "Eliminate the Week-3 empty-context cliff in technician mobile UX",
    summary:
      "Dispatchers see value on Day 1, but field technicians churn in Week 3 when equipment history is sparse or mismatched. Productizing concierge cleanup and adding a confidence indicator on job briefs will protect retention.",
    strategicFocus: [
      "Close the 88% → 38% onboarding activation gap at Step 3.",
      "Ensure every mobile job brief visibly separates verified site history from missing equipment data.",
      "Track Week-3 technician WAU as primary product health metric.",
    ],
    companyContextUsed: [
      "Funnel: 88% workspace setup → 71% upload → 38% Day-21 tech adoption",
      "Concierge experiment lifted Week-2 adoption to 80%+",
      "Northstar call: techs stopped opening app due to mismatched serials",
    ],
    keyRecommendations: [
      {
        title: "Show an Equipment Readiness Score before launching technician rollout",
        detail:
          "Prevent teams from inviting 30 techs onto incomplete data; require >=80% matched active sites first.",
        priority: "high",
      },
      {
        title: "Add a 1-tap 'Report Missing Equipment Info' flow in the tech app",
        detail:
          "Turns field gaps into clean dispatcher cleanup tasks instead of silent app abandonment.",
        priority: "medium",
      },
    ],
    risks: [
      "Adding new dispatcher analytics features before fixing technician data trust.",
    ],
    nextSteps: [
      "Redesign Step 3 onboarding screen with live matched-record counts.",
      "Shadow 3 technicians at Northstar Mechanical on their morning route.",
    ],
    citations: [
      {
        memoryId: "mem-004",
        title: "Onboarding Funnel Drop-off Screenshot Analysis",
        entryType: "fact",
        modality: "image",
        excerpt: "Only 38% reach 5+ tech check-ins by Day 21; drop-off at Step 3.",
      },
      {
        memoryId: "mem-002",
        title: "Northstar Mechanical Onboarding Friction (Voice Note)",
        entryType: "customer",
        modality: "voice",
        excerpt: "Techs stopped opening app when serial numbers didn't map cleanly.",
      },
      {
        memoryId: "mem-005",
        title: "Experiment: Concierge 48-Hour Data Migration",
        entryType: "experiment",
        modality: "text",
        excerpt: "Concierge cleanup lifted Week-2 adoption to 80%+.",
      },
    ],
    groundingStatus: "grounded",
    generatedAt: "2026-11-30T11:20:00.000Z",
    isDemoData: true,
  },
  cmo: {
    role: "cmo",
    headline: "Double down on regional trade association webinars & repeat-visit ROI",
    summary:
      "The Midwest Mechanical Contractors Guild webinar produced 9 qualified discovery calls at <$250 direct CAC, validating association partnerships over cold paid ads. Lead messaging with 'fewer repeat truck rolls' rather than generic AI dispatch.",
    strategicFocus: [
      "Replicate regional HVAC/MEP association co-hosted workshops.",
      "Anchor positioning around measurable repeat truck-roll reduction (22% → 13%).",
      "Qualify inbound leads for QuickBooks/CSV stack compatibility.",
    ],
    companyContextUsed: [
      "Midwest Guild webinar: 42 attendees, 9 qualified calls, 2 design partners (<$250 CAC)",
      "Competitor gap: Legacy FSM suites optimize billing, not pre-visit technical triage",
      "Apex Climate proof: repeat diagnostics reduced from 22% to 13%",
    ],
    keyRecommendations: [
      {
        title: "Book 3 regional MEP/HVAC chapter webinars for Q1",
        detail:
          "Use a 20-minute teardown of 'Why Repeat Truck Rolls Happen on Commercial RTUs' featuring anonymized Apex metrics.",
        priority: "high",
      },
      {
        title: "Update landing page headline to lead with First-Time Fix Rate",
        detail:
          "Contrast directly against billing-first suites without naming competitors aggressively.",
        priority: "medium",
      },
    ],
    risks: [
      "Driving top-of-funnel leads faster than onboarding can activate them.",
    ],
    nextSteps: [
      "Draft 1-page Apex Climate case study once founder gets customer sign-off.",
      "Add QuickBooks/CSV stack qualifier question to demo booking form.",
    ],
    citations: [
      {
        memoryId: "mem-010",
        title: "Trade Association Webinar Channel Test",
        entryType: "experiment",
        modality: "text",
        excerpt: "42 attendees, 9 qualified calls, 2 design partners at <$250 CAC.",
      },
      {
        memoryId: "mem-007",
        title: "Competitor Positioning Note: Legacy FSM Suites",
        entryType: "fact",
        modality: "url",
        excerpt: "Legacy tools optimize billing and invoicing, not pre-visit technical triage.",
      },
    ],
    groundingStatus: "grounded",
    generatedAt: "2026-11-30T10:05:00.000Z",
    isDemoData: true,
  },
};

export const DEMO_EVALUATION_METRICS: EvaluationMetricItem[] = [
  {
    id: "precision-at-5",
    name: "Retrieval Precision@5",
    targetLabel: "PRD Target >= 85%",
    targetValue: 85,
    unit: "%",
    measuredValue: 88,
    baselineValue: 61,
    description:
      "Share of top-5 retrieved company memory chunks judged relevant to the founder query.",
    isDemoMeasurement: true,
  },
  {
    id: "retrieval-recall",
    name: "Retrieval Recall",
    targetLabel: "High Coverage Benchmark",
    targetValue: 80,
    unit: "%",
    measuredValue: 84,
    baselineValue: 54,
    description:
      "Proportion of essential company facts successfully retrieved across multi-source queries.",
    isDemoMeasurement: true,
  },
  {
    id: "groundedness-rate",
    name: "Groundedness Rate",
    targetLabel: "PRD Target >= 90%",
    targetValue: 90,
    unit: "%",
    measuredValue: 92,
    baselineValue: 68,
    description:
      "Percentage of claims in executive responses directly supported by cited company memory.",
    isDemoMeasurement: true,
  },
  {
    id: "stage-classification",
    name: "Stage Classification Agreement",
    targetLabel: "PRD Target >= 80%",
    targetValue: 80,
    unit: "%",
    measuredValue: 85,
    baselineValue: 64,
    description:
      "Agreement between system-inferred startup lifecycle stage and human benchmark labels.",
    isDemoMeasurement: true,
  },
  {
    id: "ocr-stt-accuracy",
    name: "OCR / STT Extraction Accuracy",
    targetLabel: "PRD Target >= 90%",
    targetValue: 90,
    unit: "%",
    measuredValue: 91,
    baselineValue: null,
    description:
      "Token-level fidelity on sample screenshot OCR and founder voice-note transcriptions.",
    isDemoMeasurement: true,
  },
  {
    id: "response-latency",
    name: "Standard Chat Latency (p95)",
    targetLabel: "PRD Target < 5.0s",
    targetValue: 5.0,
    unit: "s",
    measuredValue: 3.4,
    baselineValue: 2.1,
    description:
      "End-to-end retrieval plus executive synthesis time for standard grounded text queries.",
    isDemoMeasurement: true,
  },
];

export const DEMO_RETRIEVAL_COMPARISON: RetrievalComparisonRow[] = [
  {
    metric: "Precision@5",
    baselineScore: 61,
    primaryRagScore: 88,
    unit: "%",
    note: "pgvector semantic + metadata filtering resolves synonym mismatches (e.g. 'churn' vs 'week-3 drop-off').",
  },
  {
    metric: "Recall",
    baselineScore: 54,
    primaryRagScore: 84,
    unit: "%",
    note: "Multi-modality embeddings recover voice debriefs and screenshot OCR alongside text notes.",
  },
  {
    metric: "Groundedness",
    baselineScore: 68,
    primaryRagScore: 92,
    unit: "%",
    note: "Citation enforcement reduces unsupported generic startup advice.",
  },
  {
    metric: "Stage Agreement",
    baselineScore: 64,
    primaryRagScore: 85,
    unit: "%",
    note: "Structured profile + traction memory prevents misclassifying Early Users as Growth.",
  },
];

export const DEMO_GROUNDEDNESS_EXAMPLES: GroundednessExample[] = [
  {
    id: "ex-well-grounded",
    kind: "well_grounded",
    prompt: "Should we prioritize the ServiceTitan connector or fix CSV onboarding first?",
    answer:
      "Fix the CSV/QuickBooks mapper first. Funnel telemetry shows a 62% drop-off at Step 3 (38% Day-21 active rate), Northstar confirmed serial mismatches caused tech churn, and concierge cleanup raised Week-2 adoption above 80%—whereas ServiceTitan takes ~6 weeks.",
    retrievedReferences: [
      "mem-004: Onboarding Funnel Drop-off Screenshot",
      "mem-002: Northstar Mechanical Voice Note",
      "mem-005: Concierge Migration Experiment",
      "mem-003: Sprint #14 Engineering Decision",
    ],
    explanation:
      "Every quantitative claim, customer quote, and engineering estimate maps directly to verified memory IDs without fabricating external metrics.",
    statusLabel: "Grounded · Passed Threshold",
  },
  {
    id: "ex-poorly-grounded",
    kind: "poorly_grounded",
    prompt: "What valuation multiple should we target for our Series A next quarter?",
    answer:
      "Target a 15x ARR multiple ($4.2M valuation) based on your enterprise expansion pipeline and 140% net dollar retention.",
    retrievedReferences: [
      "No Series A valuation or NRR benchmark found in company memory",
    ],
    explanation:
      "Flagged for hallucination & stage mismatch: Fieldline Ops is at Early Users ($54k ARR), has no recorded NRR of 140%, and has not established Series A readiness. System must respond with Insufficient Context and ask for missing data.",
    statusLabel: "Flagged · Unsupported Claim",
  },
];

export const DEMO_ACTIVITIES: ActivityEvent[] = [
  {
    id: "act-1",
    type: "executive_analysis",
    title: "CEO, CFO & CPO executive analyses refreshed",
    description: "Synthesized Q4 pilot billing, Northstar voice note, and runway metrics.",
    timestamp: "2026-11-30T14:00:00.000Z",
    href: "/executives",
    isDemoData: true,
  },
  {
    id: "act-2",
    type: "chat_updated",
    title: "Co-Founder Chat updated with @CFO pricing review",
    description: "Evaluated bundling concierge onboarding vs charging a separate setup fee.",
    timestamp: "2026-11-30T15:20:00.000Z",
    href: "/chat",
    isDemoData: true,
  },
  {
    id: "act-3",
    type: "document_submitted",
    title: "Q4 Pilot Billing Summary added to memory",
    description: "Confirmed 6 paid pilots ($4,500 MRR) and annual pricing interest.",
    timestamp: "2026-11-28T14:20:00.000Z",
    memoryId: "mem-001",
    isDemoData: true,
  },
  {
    id: "act-4",
    type: "voice_note_added",
    title: "Northstar Mechanical voice debrief confirmed",
    description: "Captured equipment serial mapping friction causing week-3 tech drop-off.",
    timestamp: "2026-11-27T18:05:00.000Z",
    memoryId: "mem-002",
    isDemoData: true,
  },
  {
    id: "act-5",
    type: "decision_recorded",
    title: "Sprint #14 integration scope decision saved",
    description: "Deferred custom ServiceTitan connector to prioritize CSV/QuickBooks onboarding.",
    timestamp: "2026-11-25T11:30:00.000Z",
    memoryId: "mem-003",
    isDemoData: true,
  },
];

export const DEMO_CUSTOMER_SEGMENTS: CustomerSegmentInsight[] = [
  {
    id: "seg-midmarket-hvac",
    segmentName: "Commercial HVAC Contractors (25–100 Techs)",
    painPoints: [
      "Repeat truck rolls (18–25%) due to missing site equipment history",
      "Dispatchers spending 90+ mins each morning assembling job context",
      "Mismatched part serials between QuickBooks and field spreadsheets",
    ],
    feedbackSummary:
      "Strong enthusiasm for morning AI job briefs (Apex Climate saw repeat RTU diagnostics drop from 22% to 13%), paired with sensitivity to messy onboarding setup.",
    keyLearning:
      "Success hinges on Day-1 equipment serial cleanliness before inviting the full technician roster.",
    citationIds: ["mem-002", "mem-008"],
    isDemoData: true,
  },
  {
    id: "seg-mep-service",
    segmentName: "Regional MEP & Refrigeration Service Teams",
    painPoints: [
      "Spotty cellular reception inside basement mechanical rooms",
      "High technician turnover requiring faster on-site guidance",
    ],
    feedbackSummary:
      "Harbor MEP reached 80%+ Week-2 mobile adoption after concierge CSV migration, but flagged offline read access for PDF manuals.",
    keyLearning:
      "Offline packet pre-fetching in PWA resolves basement access without a native rewrite.",
    citationIds: ["mem-005", "mem-009"],
    isDemoData: true,
  },
];

export const DEMO_COMPETITORS: CompetitorInsight[] = [
  {
    id: "comp-servicetitan",
    name: "ServiceTitan",
    positioning: "All-in-one enterprise field service & billing suite",
    differentiation:
      "Fieldline Ops augments existing accounting/dispatch workflows with pre-visit technical intelligence rather than requiring a 6-month ERP rip-and-replace.",
    strengths: ["Deep enterprise feature breadth", "Strong invoicing & financing workflows"],
    weaknesses: ["High per-tech pricing ($250+/mo)", "Heavy multi-month implementation"],
    sourceNote: "Founder-provided competitor notes (mem-007)",
    isDemoData: true,
  },
  {
    id: "comp-housecall",
    name: "Housecall Pro / Jobber",
    positioning: "SMB residential home-service scheduling & invoicing",
    differentiation:
      "Built for residential 1–15 tech trades; lacks commercial equipment serial history and multi-visit diagnostic briefs.",
    strengths: ["Simple SMB onboarding", "Low entry price"],
    weaknesses: ["Limited commercial MEP asset hierarchy", "Minimal AI pre-visit triage"],
    sourceNote: "Founder-provided competitor notes (mem-007)",
    isDemoData: true,
  },
];

export const DEMO_FUNDRAISING_READINESS: FundraisingReadinessArea[] = [
  {
    id: "fr-model",
    area: "Business Model & Pricing",
    status: "ready",
    summary: "Clear SaaS pricing ($125/dispatcher + $35/tech) validated by 2 pilot annual requests.",
    actionItem: "Finalize annual contract template with 15% upfront discount option.",
    isDemoData: true,
  },
  {
    id: "fr-market",
    area: "Market & ICP Definition",
    status: "ready",
    summary: "Sharp ICP focus on 25–150 tech commercial HVAC/MEP contractors on QuickBooks/CSV.",
    actionItem: "Maintain discipline on avoiding enterprise ServiceTitan rip-and-replace deals.",
    isDemoData: true,
  },
  {
    id: "fr-validation",
    area: "Product Validation & Retention",
    status: "needs_review",
    summary: "Strong Apex Climate ROI (22% → 13% repeat visits), but Day-21 self-serve retention is 38%.",
    actionItem: "Validate >=70% Week-3 retention across next 4 cohorts with automated Step-3 mapper.",
    isDemoData: true,
  },
  {
    id: "fr-traction",
    area: "Commercial Traction",
    status: "needs_review",
    summary: "$4,500 MRR across 6 paid pilots + 8 unpaid design partners; 18% MoM active tech growth.",
    actionItem: "Convert 3–4 pilots into annual contracts to cross $10k MRR before opening round.",
    isDemoData: true,
  },
  {
    id: "fr-financials",
    area: "Financial Model & Runway",
    status: "ready",
    summary: "Burn ($21k gross / $16.5k net) and 11-month runway documented cleanly.",
    actionItem: "Add 18-month post-raise hiring and GTM sensitivity table.",
    isDemoData: true,
  },
  {
    id: "fr-materials",
    area: "Fundraising Materials & Data Room",
    status: "missing",
    summary: "Pre-seed deck outline and target investor list have not yet been uploaded to company memory.",
    actionItem: "Upload draft pitch deck and target investor criteria when ready for CEO/CFO review.",
    isDemoData: true,
  },
];

export const DEMO_NOTIFICATIONS: AppNotification[] = [
  {
    id: "notif-1",
    title: "Week-3 retention bottleneck flagged",
    description: "CPO perspective identified Step-3 equipment mapping as top activation risk.",
    timestamp: "2026-11-30T14:05:00.000Z",
    read: false,
    href: "/executives/cpo",
  },
  {
    id: "notif-2",
    title: "Demo Mode active",
    description: "Using seeded Fieldline Ops workspace data. Connect FastAPI backend in Settings.",
    timestamp: "2026-11-30T09:00:00.000Z",
    read: false,
    href: "/settings",
  },
];
