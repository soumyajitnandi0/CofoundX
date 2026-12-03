import { API_CONFIG } from "@/lib/api/config";
import type {
  ActivepiecesDispatchResult,
  AiProviderId,
  AiProvidersResponse,
  AuthResponse,
  AuthUser,
  AutomationIntegrationDoc,
  AutomationTriggerEvent,
  BackendCompanyDoc,
  BackendConversationDoc,
  BackendMemoryDoc,
  BuddyAgentRun,
  BuddyTalkResponse,
  CampaignAsset,
  ChatRequest,
  ChatResponse,
  ConfirmUploadRequest,
  DepartmentAgentDefinition,
  DepartmentAgentId,
  DepartmentAgentRunResult,
  EnvAutomationWebhook,
  ExecutiveAnalysisRequest,
  ExecutiveAnalysisResponse,
  FileUploadRequest,
  FileUploadResponse,
  HealthResponse,
} from "@/lib/api/contracts";
import { mockApiAdapter } from "@/lib/api/mock";
import type {
  APIError,
  MemoryEntry,
  MemoryEntryType,
  SourceModality,
  Startup,
  StartupHealthAssessment,
  StartupStage,
} from "@/types/cofoundx";

export const AUTH_TOKEN_STORAGE_KEY = "cofoundx_auth_token";

export function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export class CofoundXApiError extends Error implements APIError {
  code: string;
  status?: number;
  details?: string;
  isNetworkError?: boolean;

  constructor(err: APIError) {
    super(err.message);
    this.name = "CofoundXApiError";
    this.code = err.code;
    this.status = err.status;
    this.details = err.details;
    this.isNetworkError = err.isNetworkError;
  }
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function fetchJson<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; token?: string | null } = {}
): Promise<T> {
  const {
    timeoutMs = API_CONFIG.requestTimeoutMs,
    signal,
    token,
    ...fetchInit
  } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  const url = `${API_CONFIG.baseUrl.replace(/\/$/, "")}${path}`;
  const authToken = token !== undefined ? token : getStoredAuthToken();

  try {
    const response = await fetch(url, {
      ...fetchInit,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(fetchInit.headers ?? {}),
      },
    });

    if (!response.ok) {
      let detail = response.statusText;
      let code = `HTTP_${response.status}`;
      try {
        const body = (await response.json()) as {
          detail?: string;
          message?: string;
          error?: { code?: string; message?: string };
        };
        if (body.error?.message) detail = body.error.message;
        else if (body.detail) detail = body.detail;
        else if (body.message) detail = body.message;
        if (body.error?.code) code = body.error.code;
      } catch {
        // Ignore non-JSON error body
      }
      throw new CofoundXApiError({
        code,
        status: response.status,
        message: detail,
        details: detail,
      });
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof CofoundXApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      if (signal?.aborted) {
        throw new CofoundXApiError({
          code: "REQUEST_CANCELLED",
          message: "Request was cancelled.",
        });
      }
      throw new CofoundXApiError({
        code: "REQUEST_TIMEOUT",
        message: `Backend request timed out after ${Math.round(timeoutMs / 1000)}s (${url}).`,
        isNetworkError: true,
      });
    }
    throw new CofoundXApiError({
      code: "BACKEND_UNREACHABLE",
      message: `Unable to reach CofoundX backend at ${API_CONFIG.baseUrl}. Enable Demo Mode in Settings or start the Node.js backend server.`,
      details: err instanceof Error ? err.message : "Network error",
      isNetworkError: true,
    });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

export interface ApiCallOptions {
  demoMode: boolean;
  signal?: AbortSignal;
  context?: {
    startup: Startup | null;
    memories: MemoryEntry[];
  };
}

export const cofoundxApi = {
  async checkLiveHealth(signal?: AbortSignal): Promise<{
    ok: boolean;
    latencyMs: number;
    data?: HealthResponse;
    error?: CofoundXApiError;
  }> {
    const start = performance.now();
    try {
      const data = await fetchJson<HealthResponse>("/health", {
        method: "GET",
        timeoutMs: API_CONFIG.healthCheckTimeoutMs,
        signal,
      });
      return {
        ok: true,
        latencyMs: Math.round(performance.now() - start),
        data,
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error:
          err instanceof CofoundXApiError
            ? err
            : new CofoundXApiError({
                code: "BACKEND_UNREACHABLE",
                message: "Health check failed.",
                isNetworkError: true,
              }),
      };
    }
  },

  // --- Auth endpoints ---
  async signup(payload: { name: string; email: string; password: string }) {
    return fetchJson<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
      token: null,
    });
  },

  async login(payload: { email: string; password: string }) {
    return fetchJson<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      token: null,
    });
  },

  async getGoogleAuthUrl() {
    return fetchJson<{ url: string }>("/api/auth/google/url", {
      method: "GET",
      token: null,
    });
  },

  async loginWithGoogleIdToken(idToken: string) {
    return fetchJson<AuthResponse>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
      token: null,
    });
  },

  async getMe(token?: string) {
    return fetchJson<{ user: AuthUser }>("/api/auth/me", {
      method: "GET",
      token,
    });
  },

  // --- AI Provider preference & status ---
  async getAiProviders() {
    return fetchJson<AiProvidersResponse>("/api/ai/providers", {
      method: "GET",
    });
  },

  async setPreferredAiProvider(provider: AiProviderId) {
    return fetchJson<{ preferredAiProvider: AiProviderId } & AiProvidersResponse>(
      "/api/ai/provider",
      {
        method: "PATCH",
        body: JSON.stringify({ provider }),
      }
    );
  },

  // --- Company & Onboarding endpoints ---
  async listStartupWorkspaces() {
    return fetchJson<{
      companies: BackendCompanyDoc[];
      activeCompanyId: string | null;
    }>("/api/companies/workspaces", { method: "GET" });
  },

  async createStartupWorkspace(payload: {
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
    initialBottleneck?: string;
  }) {
    return fetchJson<{ company: BackendCompanyDoc; onboardingCompleted: boolean }>(
      "/api/companies/workspaces",
      { method: "POST", body: JSON.stringify(payload) }
    );
  },

  async switchStartupWorkspace(companyId: string) {
    return fetchJson<{ company: BackendCompanyDoc }>(
      "/api/companies/active-workspace",
      { method: "PATCH", body: JSON.stringify({ companyId }) }
    );
  },

  async completeOnboarding(payload: {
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
    initialBottleneck?: string;
  }) {
    return fetchJson<{ company: BackendCompanyDoc; onboardingCompleted: boolean }>(
      "/api/companies/onboarding",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  async getCurrentCompany() {
    return fetchJson<{ company: BackendCompanyDoc }>("/api/companies/current", {
      method: "GET",
    });
  },

  async updateCurrentCompany(payload: Partial<Startup>) {
    return fetchJson<{ company: BackendCompanyDoc }>("/api/companies/current", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async updateCompanyStage(stage: StartupStage) {
    return fetchJson<{ company: BackendCompanyDoc }>(
      "/api/companies/current/stage",
      {
        method: "PATCH",
        body: JSON.stringify({ stage }),
      }
    );
  },

  async getDashboard() {
    return fetchJson<{
      company: BackendCompanyDoc;
      memoryCount: number;
      bottleneck: {
        isEstablished: boolean;
        title: string;
        supportingContext: string;
        citationId?: string;
      };
      recentMemories: BackendMemoryDoc[];
      recentAgentRuns: BuddyAgentRun[];
      recentCampaigns: CampaignAsset[];
    }>("/api/dashboard", { method: "GET" });
  },

  async getStartupHealthAssessment() {
    return fetchJson<{
      assessment: StartupHealthAssessment | null;
      history: StartupHealthAssessment[];
    }>(
      "/api/companies/health-assessment",
      { method: "GET" }
    );
  },

  async runStartupHealthAssessment(aiProvider?: AiProviderId) {
    return fetchJson<{ assessment: StartupHealthAssessment }>(
      "/api/companies/health-assessment",
      {
        method: "POST",
        body: JSON.stringify({ aiProvider }),
      }
    );
  },

  // --- Memory endpoints ---
  async listMemory() {
    return fetchJson<{ entries: BackendMemoryDoc[] }>("/api/memory", {
      method: "GET",
    });
  },

  async createMemory(payload: {
    title: string;
    content: string;
    entryType: MemoryEntryType;
    modality: SourceModality;
    sourceReference?: string;
    tags?: string[];
  }) {
    return fetchJson<{ entry: BackendMemoryDoc }>("/api/memory", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateMemory(
    id: string,
    patch: { title?: string; content?: string; entryType?: MemoryEntryType }
  ) {
    return fetchJson<{ entry: BackendMemoryDoc }>(`/api/memory/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  async deleteMemory(id: string) {
    return fetchJson<{ deleted: boolean }>(`/api/memory/${id}`, {
      method: "DELETE",
    });
  },

  // --- Chat, Files, Executives ---
  async listConversations() {
    return fetchJson<{ conversations: BackendConversationDoc[] }>(
      "/api/chat/conversations",
      { method: "GET" }
    );
  },

  async sendChat(req: ChatRequest, opts: ApiCallOptions): Promise<ChatResponse> {
    if (opts.demoMode) {
      return mockApiAdapter.chat(
        req,
        opts.context ?? { startup: null, memories: [] },
        opts.signal
      );
    }
    return fetchJson<ChatResponse>("/api/chat", {
      method: "POST",
      body: JSON.stringify(req),
      signal: opts.signal,
    });
  },

  async uploadFile(
    req: FileUploadRequest,
    opts: ApiCallOptions
  ): Promise<FileUploadResponse> {
    if (opts.demoMode) {
      return mockApiAdapter.uploadFile(req, opts.signal);
    }
    return fetchJson<FileUploadResponse>("/api/files", {
      method: "POST",
      body: JSON.stringify(req),
      signal: opts.signal,
    });
  },

  async confirmFileToMemory(uploadId: string, body: ConfirmUploadRequest) {
    return fetchJson<{ upload: { _id: string }; memory: BackendMemoryDoc }>(
      `/api/files/${uploadId}/confirm`,
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    );
  },

  async listExecutives() {
    return fetchJson<{ analyses: ExecutiveAnalysisResponse[] }>(
      "/api/executives",
      { method: "GET" }
    );
  },

  async runExecutiveAnalysis(
    req: ExecutiveAnalysisRequest,
    opts: ApiCallOptions
  ): Promise<ExecutiveAnalysisResponse> {
    if (opts.demoMode) {
      return mockApiAdapter.runExecutiveAnalysis(
        req,
        opts.context ?? { startup: null, memories: [] },
        opts.signal
      );
    }
    return fetchJson<ExecutiveAnalysisResponse>(`/api/executives/${req.role}`, {
      method: "POST",
      body: JSON.stringify(req),
      signal: opts.signal,
    });
  },

  // --- Buddy Multi-Agent & Real-Time Talk endpoints ---
  async talkWithBuddy(payload: {
    utterance: string;
    history?: { speaker: "user" | "buddy"; text: string }[];
    sourceModality?: "voice" | "text";
    aiProvider?: AiProviderId;
  }): Promise<BuddyTalkResponse> {
    try {
      return await fetchJson<BuddyTalkResponse>("/api/buddy/talk", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (
        err instanceof CofoundXApiError &&
        (err.status === 404 || err.code === "NOT_FOUND")
      ) {
        // Fallback for older backend process that hasn't restarted yet
        const cmdRes = await this.sendBuddyCommand({
          utterance: payload.utterance,
          sourceModality: payload.sourceModality ?? "text",
          aiProvider: payload.aiProvider,
        });
        return {
          mode: cmdRes.campaign ? "agent_delegation" : "conversation",
          speechReply: cmdRes.run.buddySpeechReply,
          textReply: cmdRes.run.buddySpeechReply,
          providerUsed: cmdRes.run.aiProvider,
          modelUsed: cmdRes.run.modelUsed,
          citations: [],
          run: cmdRes.run,
          campaign: cmdRes.campaign,
        };
      }
      throw err;
    }
  },

  async transcribeBuddyAudio(payload: {
    audioBase64: string;
    mimeType: string;
  }) {
    return fetchJson<{ transcript: string }>("/api/buddy/transcribe", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async sendBuddyCommand(payload: {
    utterance: string;
    sourceModality?: "voice" | "text";
    aiProvider?: AiProviderId;
  }) {
    return fetchJson<{
      run: BuddyAgentRun;
      campaign: CampaignAsset | null;
    }>("/api/buddy/command", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listBuddyRuns() {
    return fetchJson<{ runs: BuddyAgentRun[] }>("/api/buddy/runs", {
      method: "GET",
    });
  },

  async listBuddyCampaigns() {
    return fetchJson<{ campaigns: CampaignAsset[] }>("/api/buddy/campaigns", {
      method: "GET",
    });
  },

  async approveBuddyRun(
    runId: string,
    payload: { decision: "approved" | "rejected"; founderNotes?: string }
  ) {
    return fetchJson<{
      run: BuddyAgentRun;
      campaign: CampaignAsset | null;
      automationResults?: ActivepiecesDispatchResult[];
    }>(`/api/buddy/runs/${runId}/approve`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // --- Department Agents endpoints ---
  async listDepartmentAgents() {
    return fetchJson<{ agents: DepartmentAgentDefinition[] }>("/api/agents", {
      method: "GET",
    });
  },

  async runDepartmentAgent(payload: {
    agentId: DepartmentAgentId;
    instruction: string;
    aiProvider?: AiProviderId;
    autoDispatch?: boolean;
    sourceModality?: "voice" | "text";
  }) {
    return fetchJson<DepartmentAgentRunResult>("/api/agents/run", {
      method: "POST",
      body: JSON.stringify(payload),
      timeoutMs: 90000,
    });
  },

  async listDepartmentAgentRuns() {
    return fetchJson<{ runs: BuddyAgentRun[] }>("/api/agents/runs", {
      method: "GET",
    });
  },

  // --- Activepieces Automations endpoints ---
  async listAutomations() {
    return fetchJson<{
      automations: AutomationIntegrationDoc[];
      envWebhook?: EnvAutomationWebhook;
    }>("/api/automations", { method: "GET" });
  },

  async testEnvAutomation() {
    return fetchJson<{ result: ActivepiecesDispatchResult }>(
      "/api/automations/test-env",
      { method: "POST" }
    );
  },

  async createAutomation(payload: {
    name: string;
    webhookUrl: string;
    triggerEvent: AutomationTriggerEvent;
    authHeaderName?: string;
    authHeaderValue?: string;
    enabled?: boolean;
    autoTriggerOnApproval?: boolean;
  }) {
    return fetchJson<{ automation: AutomationIntegrationDoc }>(
      "/api/automations",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  async updateAutomation(
    id: string,
    patch: Partial<{
      name: string;
      webhookUrl: string;
      triggerEvent: AutomationTriggerEvent;
      authHeaderName: string;
      authHeaderValue: string;
      enabled: boolean;
      autoTriggerOnApproval: boolean;
    }>
  ) {
    return fetchJson<{ automation: AutomationIntegrationDoc }>(
      `/api/automations/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      }
    );
  },

  async deleteAutomation(id: string) {
    return fetchJson<{ deleted: boolean }>(`/api/automations/${id}`, {
      method: "DELETE",
    });
  },

  async testAutomation(id: string) {
    return fetchJson<{
      result: ActivepiecesDispatchResult;
      automation: AutomationIntegrationDoc;
    }>(`/api/automations/${id}/test`, {
      method: "POST",
    });
  },

  async dispatchAutomation(payload: {
    campaignId: string;
    integrationId?: string;
  }) {
    return fetchJson<{
      results: ActivepiecesDispatchResult[];
      automations: AutomationIntegrationDoc[];
    }>("/api/automations/dispatch", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
