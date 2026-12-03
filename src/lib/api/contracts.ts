import type {
  ActiveExecutiveRole,
  Citation,
  ExecutiveAnalysis,
  ExecutiveRole,
  GroundingStatus,
  MemoryEntry,
  MemoryEntryType,
  SourceModality,
  Startup,
  StartupStage,
  StructuredAssistantContent,
} from "@/types/cofoundx";

export type AiProviderId = "gemini" | "groq" | "openai";

export interface AiProviderOption {
  id: AiProviderId;
  label: string;
  model: string;
  configured: boolean;
}

export interface AiProvidersResponse {
  defaultProvider: AiProviderId;
  providers: AiProviderOption[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  authProvider?: "local" | "google";
  avatarUrl?: string | null;
  emailVerified?: boolean;
  onboardingCompleted: boolean;
  preferredAiProvider?: AiProviderId;
  activeCompanyId: string | null;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface HealthResponse {
  status: string;
  service?: string;
  version?: string;
  database?: string;
  timestamp?: string;
}

export interface BackendCompanyDoc {
  _id: string;
  name: string;
  sector: string;
  website?: string;
  description: string;
  businessModel?: string;
  stage: StartupStage;
  problemStatement?: string;
  coreProduct?: string;
  targetAudience?: string;
  idealCustomerProfile?: string;
  valueProposition?: string;
  operatingNotes?: string;
  metrics?: Startup["metrics"];
  updatedAt: string;
}

export interface BackendMemoryDoc {
  _id: string;
  title: string;
  content: string;
  entryType: MemoryEntryType;
  modality: SourceModality;
  sourceReference?: string;
  conversationId?: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface BackendChatMessageDoc {
  messageId: string;
  sender: "founder" | "assistant";
  roleUsed?: ExecutiveRole;
  content: string;
  structured?: StructuredAssistantContent;
  groundingStatus?: GroundingStatus;
  citations?: Citation[];
  createdAt: string;
}

export interface BackendConversationDoc {
  _id: string;
  title: string;
  defaultRole: ExecutiveRole;
  messages: BackendChatMessageDoc[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatRequest {
  conversationId?: string;
  message: string;
  role: ExecutiveRole;
  aiProvider?: AiProviderId;
  startupId?: string;
  startupStage?: StartupStage;
  attachmentIds?: string[];
}

export interface ChatResponse {
  conversationId: string;
  messageId: string;
  roleUsed: ExecutiveRole;
  content: string;
  structured?: StructuredAssistantContent;
  groundingStatus: GroundingStatus;
  citations: Citation[];
  providerUsed?: string;
  modelUsed?: string;
  createdAt: string;
  isDemoResponse?: boolean;
}

export interface FileUploadRequest {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  modality: SourceModality;
  base64Content?: string;
  sourceUrl?: string;
  startupId?: string;
}

export interface FileUploadResponse {
  uploadId: string;
  fileName: string;
  modality: SourceModality;
  extractedText: string;
  summary?: string;
  suggestedEntryType?: MemoryEntryType;
  suggestedTitle?: string;
  processedAt: string;
  isDemoExtraction?: boolean;
}

export interface ConfirmUploadRequest {
  title?: string;
  extractedText?: string;
  entryType?: MemoryEntryType;
}

export interface ExecutiveAnalysisRequest {
  role: ActiveExecutiveRole;
  aiProvider?: AiProviderId;
  startupId?: string;
  focusPrompt?: string;
}

export type ExecutiveAnalysisResponse = ExecutiveAnalysis;

export interface AgentTaskRecord {
  taskId: string;
  fromAgent: string;
  toAgent: string;
  instruction: string;
  rationale: string;
  status: "queued" | "running" | "completed" | "failed";
  outputSummary: string;
  payload?: Record<string, unknown>;
  startedAt: string;
  completedAt?: string;
}

export interface PosterAsset {
  posterId: string;
  title: string;
  format:
    | "instagram_square_1080"
    | "instagram_story_1080x1920"
    | "email_banner_1200x628";
  headline: string;
  subheadline: string;
  ctaText: string;
  palette: {
    background: string;
    accent: string;
    text: string;
  };
  imagePrompt: string;
  imageUrl?: string;
  imageProvider?: string;
  svgMarkup: string;
}

export interface CampaignAsset {
  _id: string;
  campaignName: string;
  objective: string;
  targetAudience: string;
  channels: string[];
  budgetGuardrailUsd: number;
  instagramDrafts: {
    postType: string;
    caption: string;
    hashtags: string[];
    postingWindow: string;
  }[];
  gmailDrafts: {
    subject: string;
    preheader: string;
    bodyText: string;
    audienceSegment: string;
  }[];
  posters: PosterAsset[];
  approvalStatus: "pending_founder_approval" | "approved" | "rejected";
  createdAt: string;
}

export interface BuddyAgentRun {
  _id: string;
  userUtterance: string;
  sourceModality: "voice" | "text";
  detectedIntent: string;
  primaryAgent: string;
  status:
    | "running"
    | "pending_founder_approval"
    | "approved"
    | "rejected"
    | "completed"
    | "failed";
  buddySpeechReply: string;
  aiProvider?: string;
  modelUsed?: string;
  delegatedTasks: AgentTaskRecord[];
  campaignId?: string;
  founderNotes?: string;
  createdAt: string;
}

export interface BuddyTalkResponse {
  mode: "conversation" | "agent_delegation" | "activepieces_action";
  speechReply: string;
  textReply: string;
  actionSummary?: string;
  automationResults?: ActivepiecesDispatchResult[];
  suggestedFollowUp?: string;
  suggestedAgentCommand?: string;
  providerUsed?: string;
  modelUsed?: string;
  citations: Citation[];
  run: BuddyAgentRun | null;
  campaign: CampaignAsset | null;
}

export type DepartmentAgentId =
  | "marketing"
  | "sales"
  | "research"
  | "operations";

export interface DepartmentAgentDefinition {
  id: DepartmentAgentId;
  title: string;
  mission: string;
  expertise: string[];
  searchPolicy: "always" | "whenAsked";
  automations: string[];
}

export interface DepartmentAgentSearchResult {
  title: string;
  url: string;
  snippet: string;
  query?: string;
}

export interface DepartmentAgentSearch {
  query: string;
  queries?: string[];
  provider?: "duckduckgo" | "bing" | "multi";
  ok: boolean;
  resultCount: number;
  results: DepartmentAgentSearchResult[];
  error?: string;
}

export interface DepartmentAgentRunResult {
  agentId: DepartmentAgentId;
  agentTitle: string;
  summary: string;
  findings: string[];
  companyImplications: string[];
  recommendations: string[];
  memoryNote: string;
  savedMemory: { id: string; title: string } | null;
  search: DepartmentAgentSearch | null;
  actionDispatched: boolean;
  actionResults: ActivepiecesDispatchResult[];
  actionSkippedReason?: string;
  providerUsed: string;
  modelUsed?: string;
  run: BuddyAgentRun | null;
}

export type AutomationTriggerEvent =
  | "campaign_approved"
  | "instagram_publish"
  | "gmail_send"
  | "google_calendar"
  | "todo_task"
  | "custom";

export interface AutomationExecutionLog {
  executedAt: string;
  event: string;
  campaignId?: string;
  ok: boolean;
  statusCode?: number;
  message: string;
}

export interface AutomationIntegrationDoc {
  _id: string;
  name: string;
  provider: "activepieces";
  webhookUrl: string;
  triggerEvent: AutomationTriggerEvent;
  authHeaderName?: string;
  hasAuthSecret?: boolean;
  enabled: boolean;
  autoTriggerOnApproval: boolean;
  lastTriggeredAt?: string;
  lastStatus?: "success" | "failed";
  lastMessage?: string;
  recentLogs: AutomationExecutionLog[];
  createdAt?: string;
}

export interface ActivepiecesDispatchResult {
  integrationId: string;
  name: string;
  event: string;
  ok: boolean;
  statusCode?: number;
  message: string;
}

export interface EnvAutomationWebhook {
  configured: boolean;
  webhookUrl: string | null;
}

export function mapBackendCompany(doc: BackendCompanyDoc): Startup {
  return {
    id: doc._id,
    name: doc.name,
    sector: doc.sector,
    website: doc.website,
    description: doc.description,
    businessModel: doc.businessModel ?? "",
    stage: doc.stage,
    problemStatement: doc.problemStatement ?? "",
    coreProduct: doc.coreProduct ?? "",
    targetAudience: doc.targetAudience ?? "",
    idealCustomerProfile: doc.idealCustomerProfile ?? "",
    valueProposition: doc.valueProposition ?? "",
    operatingNotes: doc.operatingNotes,
    metrics: { ...(doc.metrics ?? {}), isDemoData: false },
    updatedAt: doc.updatedAt,
    isDemoData: false,
  };
}

export function mapBackendMemory(doc: BackendMemoryDoc): MemoryEntry {
  return {
    id: doc._id,
    title: doc.title,
    content: doc.content,
    entryType: doc.entryType,
    modality: doc.modality,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    sourceReference: doc.sourceReference,
    conversationId: doc.conversationId,
    tags: doc.tags,
    isDemoData: false,
  };
}
