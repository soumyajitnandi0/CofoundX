export type StartupStage =
  | "idea"
  | "validation"
  | "mvp"
  | "early_users"
  | "revenue"
  | "pmf"
  | "fundraising"
  | "growth";

export type ExecutiveRole = "auto" | "ceo" | "cfo" | "cto" | "cpo" | "cmo";

export type ActiveExecutiveRole = Exclude<ExecutiveRole, "auto">;

export type GroundingStatus =
  | "grounded"
  | "partial"
  | "insufficient"
  | "processing"
  | "failed";

export type MemoryEntryType =
  | "fact"
  | "decision"
  | "experiment"
  | "customer"
  | "metric"
  | "interaction";

export type SourceModality = "text" | "voice" | "image" | "document" | "url";

export type UploadStatus =
  | "selected"
  | "validating"
  | "uploading"
  | "processing"
  | "ready_for_review"
  | "confirmed"
  | "failed"
  | "rejected";

export interface StartupMetrics {
  mrrUsd?: number;
  arrUsd?: number;
  payingCustomers?: number;
  activeUsers?: number;
  monthlyGrowthPercent?: number;
  runwayMonths?: number;
  burnRateUsd?: number;
  isDemoData?: boolean;
}

export interface Startup {
  id: string;
  name: string;
  sector: string;
  website?: string;
  description: string;
  businessModel: string;
  stage: StartupStage;
  problemStatement: string;
  coreProduct: string;
  targetAudience: string;
  idealCustomerProfile: string;
  valueProposition: string;
  operatingNotes?: string;
  metrics: StartupMetrics;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface HealthIndicator {
  label: string;
  value: string;
  status: "healthy" | "watch" | "critical";
  detail: string;
}

export interface StartupHealth {
  score: number | null;
  status: "strong" | "moderate" | "attention" | "unavailable";
  summary: string;
  indicators: HealthIndicator[];
  isDemoData: boolean;
  updatedAt?: string;
}

export interface StartupHealthAssessment {
  _id: string;
  companyId: string;
  score: number;
  status: "strong" | "moderate" | "attention";
  summary: string;
  marketFit: string;
  marketSize?: string;
  scalability: string;
  profileSnapshot?: {
    name: string;
    sector: string;
    website?: string;
    description: string;
    businessModel?: string;
    stage: string;
    problemStatement?: string;
    coreProduct?: string;
    targetAudience?: string;
    idealCustomerProfile?: string;
    valueProposition?: string;
    operatingNotes?: string;
    metrics?: Record<string, number | undefined>;
  };
  confidence: number;
  dimensions: Array<{
    id: string;
    label: string;
    weight: number;
    score: number;
    rationale: string;
    evidenceRefs: string[];
  }>;
  risks: string[];
  recommendations: string[];
  missingInformation: string[];
  sources: Array<{
    id: string;
    title: string;
    url: string;
    snippet: string;
    query: string;
  }>;
  memoryEvidence: Array<{
    id: string;
    title: string;
    excerpt: string;
    entryType: string;
    createdAt: string;
  }>;
  research: {
    completedAt: string;
    queries: string[];
    available: boolean;
    error?: string;
  };
  providerUsed: string;
  modelUsed?: string;
  basedOnCompanyUpdatedAt: string;
  basedOnMemoryUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
  isStale?: boolean;
}

export interface BottleneckInfo {
  id: string;
  title: string;
  whyItMatters: string;
  supportingContext: string;
  suggestedNextStep: string;
  citationIds: string[];
  severity: "high" | "medium";
  isEstablished: boolean;
  isDemoData?: boolean;
}

export interface Citation {
  memoryId: string;
  title: string;
  entryType: MemoryEntryType;
  modality: SourceModality;
  excerpt: string;
  relevanceScore?: number;
}

export interface StructuredAssistantContent {
  directAnswer: string;
  keyRecommendation?: string;
  reasoning?: string[];
  risksAndTradeoffs?: string[];
  suggestedNextSteps?: string[];
  supportingContextSummary?: string;
  missingContextPrompt?: string;
}

export interface ChatAttachmentSummary {
  id: string;
  name: string;
  modality: SourceModality;
  sizeBytes: number;
  status: UploadStatus;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  sender: "founder" | "assistant";
  roleUsed?: ExecutiveRole;
  content: string;
  structured?: StructuredAssistantContent;
  groundingStatus?: GroundingStatus;
  citations?: Citation[];
  attachments?: ChatAttachmentSummary[];
  feedback?: "helpful" | "needs_review" | null;
  createdAt: string;
  error?: string;
  isDemoResponse?: boolean;
}

export interface ChatConversation {
  id: string;
  title: string;
  defaultRole: ExecutiveRole;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  isDemoData?: boolean;
}

export interface MemoryEntry {
  id: string;
  title: string;
  content: string;
  entryType: MemoryEntryType;
  modality: SourceModality;
  createdAt: string;
  updatedAt?: string;
  sourceReference?: string;
  conversationId?: string;
  relatedMemoryIds?: string[];
  tags?: string[];
  isDemoData?: boolean;
}

export interface ExecutiveAnalysis {
  role: ActiveExecutiveRole;
  headline: string;
  summary: string;
  strategicFocus: string[];
  companyContextUsed: string[];
  keyRecommendations: {
    title: string;
    detail: string;
    priority: "high" | "medium" | "low";
  }[];
  risks: string[];
  nextSteps: string[];
  citations: Citation[];
  groundingStatus: GroundingStatus;
  generatedAt: string;
  isDemoData?: boolean;
}

export interface ExtractedContentDraft {
  uploadId: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  modality: SourceModality;
  extractedText: string;
  summary?: string;
  suggestedEntryType: MemoryEntryType;
  suggestedTitle: string;
  isDemoExtraction: boolean;
}

export interface FileUploadItem {
  id: string;
  file?: File;
  url?: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  modality: SourceModality;
  status: UploadStatus;
  progress: number;
  errorMessage?: string;
  extractedDraft?: ExtractedContentDraft;
}

export interface EvaluationMetricItem {
  id: string;
  name: string;
  targetLabel: string;
  targetValue: number;
  unit: "%" | "s";
  measuredValue: number | null;
  baselineValue?: number | null;
  description: string;
  isDemoMeasurement: boolean;
}

export interface RetrievalComparisonRow {
  metric: string;
  baselineScore: number;
  primaryRagScore: number;
  unit: string;
  note: string;
}

export interface GroundednessExample {
  id: string;
  kind: "well_grounded" | "poorly_grounded";
  prompt: string;
  answer: string;
  retrievedReferences: string[];
  explanation: string;
  statusLabel: string;
}

export type EvaluationRunState =
  | "not_evaluated"
  | "in_progress"
  | "complete"
  | "failed"
  | "demo";

export interface ActivityEvent {
  id: string;
  type:
    | "memory_updated"
    | "document_submitted"
    | "voice_note_added"
    | "decision_recorded"
    | "executive_analysis"
    | "chat_updated"
    | "stage_updated"
    | "profile_updated";
  title: string;
  description: string;
  timestamp: string;
  href?: string;
  memoryId?: string;
  isDemoData?: boolean;
}

export interface CustomerSegmentInsight {
  id: string;
  segmentName: string;
  painPoints: string[];
  feedbackSummary: string;
  keyLearning: string;
  citationIds: string[];
  isDemoData?: boolean;
}

export interface CompetitorInsight {
  id: string;
  name: string;
  positioning: string;
  differentiation: string;
  strengths: string[];
  weaknesses: string[];
  sourceNote: string;
  isDemoData?: boolean;
}

export interface FundraisingReadinessArea {
  id: string;
  area: string;
  status: "ready" | "needs_review" | "missing";
  summary: string;
  actionItem: string;
  isDemoData?: boolean;
}

export interface BackendHealthStatus {
  status: "connected" | "unreachable" | "demo_mode" | "checking";
  endpoint: string;
  latencyMs?: number;
  lastCheckedAt?: string;
  message: string;
  backendVersion?: string;
}

export interface APIError {
  code: string;
  message: string;
  status?: number;
  details?: string;
  isNetworkError?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  href?: string;
}
