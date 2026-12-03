"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEMO_ACTIVITIES,
  DEMO_BOTTLENECK,
  DEMO_COMPETITORS,
  DEMO_CONVERSATIONS,
  DEMO_CUSTOMER_SEGMENTS,
  DEMO_EXECUTIVE_ANALYSES,
  DEMO_FUNDRAISING_READINESS,
  DEMO_HEALTH,
  DEMO_MEMORY_ENTRIES,
  DEMO_NOTIFICATIONS,
  DEMO_STARTUP,
} from "@/data/demo-data";
import {
  cofoundxApi,
  CofoundXApiError,
  getStoredAuthToken,
  setStoredAuthToken,
} from "@/lib/api/client";
import {
  mapBackendCompany,
  mapBackendMemory,
  type ActivepiecesDispatchResult,
  type AiProviderId,
  type AiProvidersResponse,
  type AuthUser,
  type AutomationIntegrationDoc,
  type AutomationTriggerEvent,
  type BackendConversationDoc,
  type BuddyAgentRun,
  type BuddyTalkResponse,
  type CampaignAsset,
  type EnvAutomationWebhook,
} from "@/lib/api/contracts";
import { API_CONFIG } from "@/lib/api/config";
import { getStageMeta } from "@/lib/constants/cofoundx";
import { safeReadLocalStorage, safeWriteLocalStorage } from "@/lib/utils/format";
import type {
  ActiveExecutiveRole,
  ActivityEvent,
  AppNotification,
  BackendHealthStatus,
  BottleneckInfo,
  ChatConversation,
  ChatMessage,
  CompetitorInsight,
  CustomerSegmentInsight,
  ExecutiveAnalysis,
  ExecutiveRole,
  FundraisingReadinessArea,
  MemoryEntry,
  Startup,
  StartupHealth,
  StartupHealthAssessment,
  StartupStage,
} from "@/types/cofoundx";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "warning" | "error";
}

interface PersistedWorkspaceState {
  demoMode: boolean;
  emptyMode: boolean;
  startup: Startup | null;
  startupWorkspaces: Startup[];
  switchStartupWorkspace: (companyId: string) => Promise<void>;
  memoryEntries: MemoryEntry[];
  conversations: ChatConversation[];
  executiveAnalyses: Record<ActiveExecutiveRole, ExecutiveAnalysis>;
  activities: ActivityEvent[];
  competitors: CompetitorInsight[];
  sidebarCollapsed: boolean;
  compactDensity: boolean;
  timezone: string;
}

const STORAGE_KEY = "cofoundx_workspace_v1";
const AI_PROVIDER_STORAGE_KEY = "cofoundx_ai_provider_v1";

function createEmptyExecutiveAnalyses(): Record<
  ActiveExecutiveRole,
  ExecutiveAnalysis
> {
  const roles: { role: ActiveExecutiveRole; label: string }[] = [
    { role: "ceo", label: "CEO" },
    { role: "cfo", label: "CFO" },
    { role: "cto", label: "CTO" },
    { role: "cpo", label: "CPO" },
    { role: "cmo", label: "CMO" },
  ];
  const emptyRecord = {} as Record<ActiveExecutiveRole, ExecutiveAnalysis>;
  for (const { role, label } of roles) {
    emptyRecord[role] = {
      role,
      headline: `${label} analysis not run yet`,
      summary: `Click "Run Analysis" on the ${label} view to synthesize live recommendations from your company profile and MongoDB memory.`,
      strategicFocus: [],
      companyContextUsed: [],
      keyRecommendations: [],
      risks: [],
      nextSteps: [],
      citations: [],
      groundingStatus: "insufficient",
      generatedAt: "",
      isDemoData: false,
    };
  }
  return emptyRecord;
}

function mapBackendConversation(doc: BackendConversationDoc): ChatConversation {
  return {
    id: doc._id,
    title: doc.title,
    defaultRole: doc.defaultRole,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    isDemoData: false,
    messages: doc.messages.map((m) => ({
      id: m.messageId,
      conversationId: doc._id,
      sender: m.sender,
      roleUsed: m.roleUsed,
      content: m.content,
      structured: m.structured,
      groundingStatus: m.groundingStatus,
      citations: m.citations,
      createdAt: m.createdAt,
      isDemoResponse: false,
    })),
  };
}

interface WorkspaceContextValue {
  hydrated: boolean;
  authToken: string | null;
  currentUser: AuthUser | null;
  authLoading: boolean;
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  emptyMode: boolean;
  startup: Startup | null;
  health: StartupHealth;
  healthAssessment: StartupHealthAssessment | null;
  healthAssessmentHistory: StartupHealthAssessment[];
  healthAssessmentLoading: boolean;
  runStartupHealthAssessment: () => Promise<void>;
  bottleneck: BottleneckInfo;
  memoryEntries: MemoryEntry[];
  conversations: ChatConversation[];
  activeConversationId: string;
  setActiveConversationId: (id: string) => void;
  selectedRole: ExecutiveRole;
  setSelectedRole: (role: ExecutiveRole) => void;
  executiveAnalyses: Record<ActiveExecutiveRole, ExecutiveAnalysis>;
  activities: ActivityEvent[];
  notifications: AppNotification[];
  customerSegments: CustomerSegmentInsight[];
  competitors: CompetitorInsight[];
  fundraisingReadiness: FundraisingReadinessArea[];
  buddyRuns: BuddyAgentRun[];
  buddyCampaigns: CampaignAsset[];
  automations: AutomationIntegrationDoc[];
  envAutomationWebhook: EnvAutomationWebhook | null;
  aiProvider: AiProviderId;
  aiProvidersInfo: AiProvidersResponse | null;
  setAiProvider: (provider: AiProviderId) => Promise<void>;
  backendHealth: BackendHealthStatus;
  checkBackendHealth: () => Promise<void>;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  compactDensity: boolean;
  setCompactDensity: (compact: boolean) => void;
  timezone: string;
  setTimezone: (tz: string) => void;
  activeMemoryDrawerId: string | null;
  openMemoryDrawer: (memoryId: string) => void;
  closeMemoryDrawer: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  // Auth & live sync
  loginWithSession: (token: string, user: AuthUser) => Promise<void>;
  logout: () => void;
  refreshLiveWorkspace: (overrideToken?: string) => Promise<void>;
  refreshBuddyRuns: () => Promise<void>;
  syncConversationsFromBackend: (preferredActiveId?: string) => Promise<void>;
  replaceConversationId: (tempId: string, backendId: string) => void;
  runBuddyBackendCommand: (
    utterance: string,
    sourceModality?: "voice" | "text"
  ) => Promise<{ run: BuddyAgentRun; campaign: CampaignAsset | null }>;
  talkWithBuddyBackend: (
    utterance: string,
    history?: { speaker: "user" | "buddy"; text: string }[],
    sourceModality?: "voice" | "text"
  ) => Promise<BuddyTalkResponse>;
  approveBuddyBackendRun: (
    runId: string,
    decision: "approved" | "rejected",
    founderNotes?: string
  ) => Promise<{
    run: BuddyAgentRun;
    campaign: CampaignAsset | null;
    automationResults?: ActivepiecesDispatchResult[];
  }>;
  createAutomationFlow: (payload: {
    name: string;
    webhookUrl: string;
    triggerEvent: AutomationTriggerEvent;
    authHeaderName?: string;
    authHeaderValue?: string;
    autoTriggerOnApproval?: boolean;
  }) => Promise<AutomationIntegrationDoc>;
  toggleAutomationFlow: (
    id: string,
    patch: Partial<{ enabled: boolean; autoTriggerOnApproval: boolean }>
  ) => Promise<void>;
  deleteAutomationFlow: (id: string) => Promise<void>;
  testAutomationFlow: (id: string) => Promise<ActivepiecesDispatchResult>;
  testEnvAutomationFlow: () => Promise<ActivepiecesDispatchResult>;
  dispatchCampaignAutomation: (
    campaignId: string,
    integrationId?: string
  ) => Promise<ActivepiecesDispatchResult[]>;
  // Domain mutations
  updateStartup: (updated: Startup, logActivity?: boolean) => void;
  updateStartupStage: (stage: StartupStage) => void;
  addMemoryEntry: (
    entry: Omit<MemoryEntry, "id" | "createdAt">,
    activityType?: ActivityEvent["type"],
    opts?: { skipBackendSync?: boolean; persistedId?: string }
  ) => MemoryEntry;
  updateMemoryEntry: (id: string, patch: Partial<MemoryEntry>) => void;
  deleteMemoryEntry: (id: string) => void;
  createConversation: (initialTitle?: string, role?: ExecutiveRole) => ChatConversation;
  deleteConversation: (id: string) => void;
  appendChatMessage: (conversationId: string, message: ChatMessage) => void;
  updateChatMessage: (
    conversationId: string,
    messageId: string,
    patch: Partial<ChatMessage>
  ) => void;
  setExecutiveAnalysis: (role: ActiveExecutiveRole, analysis: ExecutiveAnalysis) => void;
  addCompetitor: (comp: Omit<CompetitorInsight, "id">) => void;
  markAllNotificationsRead: () => void;
  resetToDemoWorkspace: () => void;
  clearToEmptyWorkspace: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [demoMode, setDemoModeState] = useState<boolean>(API_CONFIG.defaultDemoMode);
  const [emptyMode, setEmptyMode] = useState<boolean>(false);
  const [startup, setStartup] = useState<Startup | null>(
    API_CONFIG.defaultDemoMode ? DEMO_STARTUP : null
  );
  const [startupWorkspaces, setStartupWorkspaces] = useState<Startup[]>(
    API_CONFIG.defaultDemoMode ? [DEMO_STARTUP] : []
  );
  const [healthAssessment, setHealthAssessment] = useState<StartupHealthAssessment | null>(null);
  const [healthAssessmentHistory, setHealthAssessmentHistory] = useState<StartupHealthAssessment[]>([]);
  const [healthAssessmentLoading, setHealthAssessmentLoading] = useState(false);
  const [memoryEntries, setMemoryEntries] = useState<MemoryEntry[]>(
    API_CONFIG.defaultDemoMode ? DEMO_MEMORY_ENTRIES : []
  );
  const [conversations, setConversations] = useState<ChatConversation[]>(
    API_CONFIG.defaultDemoMode ? DEMO_CONVERSATIONS : []
  );
  const [activeConversationId, setActiveConversationId] = useState<string>(
    API_CONFIG.defaultDemoMode ? DEMO_CONVERSATIONS[0].id : ""
  );
  const [selectedRole, setSelectedRole] = useState<ExecutiveRole>("auto");
  const [executiveAnalyses, setExecutiveAnalyses] = useState<
    Record<ActiveExecutiveRole, ExecutiveAnalysis>
  >(() =>
    API_CONFIG.defaultDemoMode
      ? DEMO_EXECUTIVE_ANALYSES
      : createEmptyExecutiveAnalyses()
  );
  const [activities, setActivities] = useState<ActivityEvent[]>(
    API_CONFIG.defaultDemoMode ? DEMO_ACTIVITIES : []
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(
    API_CONFIG.defaultDemoMode ? DEMO_NOTIFICATIONS : []
  );
  const [competitors, setCompetitors] = useState<CompetitorInsight[]>(
    API_CONFIG.defaultDemoMode ? DEMO_COMPETITORS : []
  );
  const [buddyRuns, setBuddyRuns] = useState<BuddyAgentRun[]>([]);
  const [buddyCampaigns, setBuddyCampaigns] = useState<CampaignAsset[]>([]);
  const [automations, setAutomations] = useState<AutomationIntegrationDoc[]>(
    []
  );
  const [envAutomationWebhook, setEnvAutomationWebhook] =
    useState<EnvAutomationWebhook | null>(null);
  const [aiProvider, setAiProviderState] = useState<AiProviderId>("gemini");
  const [aiProvidersInfo, setAiProvidersInfo] =
    useState<AiProvidersResponse | null>(null);
  const [backendBottleneck, setBackendBottleneck] = useState<BottleneckInfo | null>(
    null
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [compactDensity, setCompactDensity] = useState(false);
  const [timezone, setTimezone] = useState("America/New_York");
  const [activeMemoryDrawerId, setActiveMemoryDrawerId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus>({
    status: API_CONFIG.defaultDemoMode ? "demo_mode" : "checking",
    endpoint: API_CONFIG.baseUrl,
    message: API_CONFIG.defaultDemoMode
      ? "Running in Frontend Demo Mode with seeded Fieldline Ops workspace data."
      : "Ready to test connection to Node.js backend.",
  });

  const refreshLiveWorkspace = useCallback(async (overrideToken?: string) => {
    const token = overrideToken ?? getStoredAuthToken();
    if (!token) return;

    try {
      const meRes = await cofoundxApi.getMe(token);
      setCurrentUser(meRes.user);
      if (
        meRes.user.preferredAiProvider === "gemini" ||
        meRes.user.preferredAiProvider === "groq" ||
        meRes.user.preferredAiProvider === "openai"
      ) {
        setAiProviderState(meRes.user.preferredAiProvider);
        safeWriteLocalStorage(
          AI_PROVIDER_STORAGE_KEY,
          meRes.user.preferredAiProvider
        );
      }
    } catch (err) {
      if (err instanceof CofoundXApiError && err.status === 401) {
        setStoredAuthToken(null);
        setAuthToken(null);
        setCurrentUser(null);
        return;
      }
      throw err;
    }

    try {
      const workspaceResult = await cofoundxApi.listStartupWorkspaces();
      setStartupWorkspaces(workspaceResult.companies.map(mapBackendCompany));
      if (workspaceResult.activeCompanyId) {
        setCurrentUser((prev) =>
          prev ? { ...prev, activeCompanyId: workspaceResult.activeCompanyId } : prev
        );
      }
    } catch {
      // Keep the current workspace usable if workspace discovery is temporarily unavailable.
    }

    try {
      const dash = await cofoundxApi.getDashboard();
      setStartup(mapBackendCompany(dash.company));
      setEmptyMode(false);
      setBackendBottleneck({
        id: "bottleneck-live",
        title: dash.bottleneck.title,
        whyItMatters: dash.bottleneck.isEstablished
          ? "Derived directly from your founder onboarding and MongoDB company memory."
          : "Add memory updates or metrics so Buddy and your AI executives can ground insights.",
        supportingContext: dash.bottleneck.supportingContext,
        suggestedNextStep: dash.bottleneck.isEstablished
          ? "Use Buddy or Executive Team below to execute on this bottleneck."
          : "Add customer interviews, metrics, or strategic context in Company Memory.",
        citationIds: dash.bottleneck.citationId ? [dash.bottleneck.citationId] : [],
        severity: "high",
        isEstablished: dash.bottleneck.isEstablished,
        isDemoData: false,
      });
      setBuddyRuns(dash.recentAgentRuns);
      setBuddyCampaigns(dash.recentCampaigns);
    } catch (err) {
      if (
        err instanceof CofoundXApiError &&
        (err.code === "COMPANY_NOT_ONBOARDED" || err.status === 404)
      ) {
        setStartup(null);
        setBackendBottleneck(null);
      }
    }

    const [memRes, convRes, execRes, runsRes, campRes, aiMetaRes, autoRes, healthRes] =
      await Promise.allSettled([
        cofoundxApi.listMemory(),
        cofoundxApi.listConversations(),
        cofoundxApi.listExecutives(),
        cofoundxApi.listBuddyRuns(),
        cofoundxApi.listBuddyCampaigns(),
        cofoundxApi.getAiProviders(),
        cofoundxApi.listAutomations(),
        cofoundxApi.getStartupHealthAssessment(),
      ]);

    if (memRes.status === "fulfilled") {
      setMemoryEntries(memRes.value.entries.map(mapBackendMemory));
    }
    if (convRes.status === "fulfilled") {
      const mapped = convRes.value.conversations.map(mapBackendConversation);
      setConversations(mapped);
      setActiveConversationId((prev) =>
        mapped.length === 0
          ? ""
          : mapped.some((c) => c.id === prev)
          ? prev
          : mapped[0].id
      );
    }
    if (execRes.status === "fulfilled" && execRes.value.analyses.length > 0) {
      setExecutiveAnalyses((prev) => {
        const next = { ...prev };
        for (const analysis of execRes.value.analyses) {
          next[analysis.role] = analysis;
        }
        return next;
      });
    }
    if (runsRes.status === "fulfilled") {
      setBuddyRuns(runsRes.value.runs);
    }
    if (campRes.status === "fulfilled") {
      setBuddyCampaigns(campRes.value.campaigns);
    }
    if (aiMetaRes.status === "fulfilled") {
      setAiProvidersInfo(aiMetaRes.value);
    }
    if (autoRes.status === "fulfilled") {
      setAutomations(autoRes.value.automations);
      setEnvAutomationWebhook(autoRes.value.envWebhook ?? null);
    }
    if (healthRes.status === "fulfilled") {
      setHealthAssessment(healthRes.value.assessment);
      setHealthAssessmentHistory(healthRes.value.history);
    }

    setBackendHealth({
      status: "connected",
      endpoint: API_CONFIG.baseUrl,
      lastCheckedAt: new Date().toISOString(),
      message: "Connected to CofoundX Node.js + MongoDB backend.",
    });
  }, []);

  const refreshBuddyRuns = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token) return;
    const result = await cofoundxApi.listBuddyRuns();
    setBuddyRuns(result.runs);
  }, []);

  // Hydrate persisted workspace or live JWT session (strictly once on mount)
  useEffect(() => {
    let active = true;
    queueMicrotask(async () => {
      if (!active) return;
      const storedProvider = safeReadLocalStorage<string | null>(
        AI_PROVIDER_STORAGE_KEY,
        null
      );
      if (
        storedProvider === "gemini" ||
        storedProvider === "groq" ||
        storedProvider === "openai"
      ) {
        setAiProviderState(storedProvider);
      }

      const storedToken = getStoredAuthToken();
      if (storedToken) {
        setAuthToken(storedToken);
        setDemoModeState(false);
        setEmptyMode(false);
        setHydrated(true);
        try {
          await refreshLiveWorkspace(storedToken);
        } catch (err) {
          if (active) {
            setBackendHealth({
              status: "unreachable",
              endpoint: API_CONFIG.baseUrl,
              lastCheckedAt: new Date().toISOString(),
              message:
                err instanceof Error
                  ? err.message
                  : "Backend unreachable while restoring session.",
            });
          }
        } finally {
          if (active) setAuthLoading(false);
        }
        return;
      }

      const saved = safeReadLocalStorage<Partial<PersistedWorkspaceState> | null>(
        STORAGE_KEY,
        null
      );
      if (saved && API_CONFIG.defaultDemoMode) {
        if (typeof saved.demoMode === "boolean") setDemoModeState(saved.demoMode);
        if (typeof saved.emptyMode === "boolean") setEmptyMode(saved.emptyMode);
        if (saved.startup !== undefined) setStartup(saved.startup);
        if (Array.isArray(saved.memoryEntries)) setMemoryEntries(saved.memoryEntries);
        if (Array.isArray(saved.conversations)) {
          setConversations(saved.conversations);
          if (saved.conversations.length > 0) {
            setActiveConversationId(saved.conversations[0].id);
          } else {
            setActiveConversationId("");
          }
        }
        if (saved.executiveAnalyses) setExecutiveAnalyses(saved.executiveAnalyses);
        if (Array.isArray(saved.activities)) setActivities(saved.activities);
        if (Array.isArray(saved.competitors)) setCompetitors(saved.competitors);
        if (typeof saved.sidebarCollapsed === "boolean") {
          setSidebarCollapsed(saved.sidebarCollapsed);
        }
        if (typeof saved.compactDensity === "boolean") {
          setCompactDensity(saved.compactDensity);
        }
        if (typeof saved.timezone === "string") setTimezone(saved.timezone);
      } else if (saved) {
        if (typeof saved.sidebarCollapsed === "boolean") {
          setSidebarCollapsed(saved.sidebarCollapsed);
        }
        if (typeof saved.compactDensity === "boolean") {
          setCompactDensity(saved.compactDensity);
        }
        if (typeof saved.timezone === "string") setTimezone(saved.timezone);
      }
      setHydrated(true);
      setAuthLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshLiveWorkspace]);

  // Persist demo workspace state safely (live authenticated state lives in MongoDB)
  useEffect(() => {
    if (!hydrated || authToken) return;
    const payload: PersistedWorkspaceState = {
      demoMode,
      emptyMode,
      startup,
      memoryEntries,
      conversations,
      executiveAnalyses,
      activities,
      competitors,
      sidebarCollapsed,
      compactDensity,
      timezone,
    };
    safeWriteLocalStorage(STORAGE_KEY, payload);
  }, [
    hydrated,
    authToken,
    demoMode,
    emptyMode,
    startup,
    memoryEntries,
    conversations,
    executiveAnalyses,
    activities,
    competitors,
    sidebarCollapsed,
    compactDensity,
    timezone,
  ]);

  // Global keyboard shortcut Cmd/Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const switchStartupWorkspace = useCallback(
    async (companyId: string) => {
      if (demoMode || !authToken || currentUser?.activeCompanyId === companyId) return;
      try {
        const result = await cofoundxApi.switchStartupWorkspace(companyId);
        const nextStartup = mapBackendCompany(result.company);

        // Clear company-scoped state before loading the new tenant's data.
        setStartup(nextStartup);
        setHealthAssessment(null);
        setHealthAssessmentHistory([]);
        setCurrentUser((prev) =>
          prev ? { ...prev, activeCompanyId: companyId } : prev
        );
        setMemoryEntries([]);
        setConversations([]);
        setActiveConversationId("");
        setExecutiveAnalyses(createEmptyExecutiveAnalyses());
        setActivities([]);
        setCompetitors([]);
        setBuddyRuns([]);
        setBuddyCampaigns([]);
        setAutomations([]);
        setEnvAutomationWebhook(null);
        setBackendBottleneck(null);
        setActiveMemoryDrawerId(null);
        setEmptyMode(false);

        await refreshLiveWorkspace(authToken);
      } catch (err) {
        addToast({
          title: "Could not switch startup workspace",
          description:
            err instanceof Error ? err.message : "Workspace switch failed.",
          variant: "error",
        });
      }
    },
    [demoMode, authToken, currentUser?.activeCompanyId, refreshLiveWorkspace, addToast]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const runStartupHealthAssessment = useCallback(async () => {
    if (!authToken || demoMode) {
      addToast({
        title: "Live startup assessment unavailable",
        description: "Sign in and turn off Demo Mode to research and score this startup.",
        variant: "warning",
      });
      return;
    }
    setHealthAssessmentLoading(true);
    try {
      const result = await cofoundxApi.runStartupHealthAssessment(aiProvider);
      setHealthAssessment(result.assessment);
      setHealthAssessmentHistory((previous) => [
        result.assessment,
        ...previous.filter((item) => item._id !== result.assessment._id),
      ]);
      addToast({
        title: "Startup health assessment complete",
        description: `Evidence-based score: ${result.assessment.score}/100. Review the detailed breakdown and research sources on your dashboard.`,
        variant: "success",
      });
    } catch (err) {
      addToast({
        title: "Could not complete startup assessment",
        description: err instanceof Error ? err.message : "Health assessment failed.",
        variant: "error",
      });
    } finally {
      setHealthAssessmentLoading(false);
    }
  }, [authToken, demoMode, aiProvider, addToast]);

  const checkBackendHealth = useCallback(async () => {
    setBackendHealth((prev) => ({
      ...prev,
      status: "checking",
      message: `Checking ${API_CONFIG.baseUrl}/health...`,
    }));
    const result = await cofoundxApi.checkLiveHealth();
    const now = new Date().toISOString();
    if (result.ok) {
      setBackendHealth({
        status: "connected",
        endpoint: API_CONFIG.baseUrl,
        latencyMs: result.latencyMs,
        lastCheckedAt: now,
        backendVersion: result.data?.version,
        message: "Connected to FastAPI backend.",
      });
    } else {
      setBackendHealth({
        status: demoMode ? "demo_mode" : "unreachable",
        endpoint: API_CONFIG.baseUrl,
        latencyMs: result.latencyMs,
        lastCheckedAt: now,
        message: demoMode
          ? `Live backend unreachable (${result.error?.code ?? "OFFLINE"}). Active fallback: Frontend Demo Mode.`
          : result.error?.message || "FastAPI backend unreachable.",
      });
    }
  }, [demoMode]);

  const setDemoMode = useCallback(
    (enabled: boolean) => {
      setDemoModeState(enabled);
      setHealthAssessment(null);
      setHealthAssessmentHistory([]);
      if (!enabled) {
        setStartup((prev) => (prev?.isDemoData ? null : prev));
        setMemoryEntries((prev) => prev.filter((m) => !m.isDemoData));
        setConversations((prev) => prev.filter((c) => !c.isDemoData));
        setActivities((prev) => prev.filter((a) => !a.isDemoData));
        setNotifications([]);
        setCompetitors((prev) => prev.filter((c) => !c.isDemoData));
        if (!authToken) {
          setExecutiveAnalyses(createEmptyExecutiveAnalyses());
        } else {
          void refreshLiveWorkspace(authToken).catch(() => {
            addToast({
              title: "Could not refresh live workspace",
              description: "Saved startup health history will load after the backend reconnects.",
              variant: "warning",
            });
          });
        }
      }
      setBackendHealth({
        status: enabled ? "demo_mode" : "unreachable",
        endpoint: API_CONFIG.baseUrl,
        lastCheckedAt: new Date().toISOString(),
        message: enabled
          ? "Switched to Frontend Demo Mode with simulated AI & local browser persistence."
          : `Demo Mode disabled. Requests target ${API_CONFIG.baseUrl}.`,
      });
      addToast({
        title: enabled ? "Demo Mode enabled" : "Live Backend Mode enabled",
        description: enabled
          ? "Simulated responses and local browser storage are active."
          : `API calls will route to ${API_CONFIG.baseUrl}.`,
        variant: enabled ? "default" : "warning",
      });
    },
    [addToast, authToken, refreshLiveWorkspace]
  );

  const pushActivity = useCallback(
    (event: Omit<ActivityEvent, "id" | "timestamp">) => {
      setActivities((prev) => [
        {
          ...event,
          id: `act-${Date.now()}`,
          timestamp: new Date().toISOString(),
          isDemoData: demoMode,
        },
        ...prev.slice(0, 19),
      ]);
    },
    [demoMode]
  );

  const loginWithSession = useCallback(
    async (token: string, user: AuthUser) => {
      setStoredAuthToken(token);
      setAuthToken(token);
      setCurrentUser(user);
      setDemoModeState(false);
      setEmptyMode(false);
      setAuthLoading(false);
      await refreshLiveWorkspace(token);
    },
    [refreshLiveWorkspace]
  );

  const syncConversationsFromBackend = useCallback(
    async (preferredActiveId?: string) => {
      if (demoMode || !authToken) return;
      const res = await cofoundxApi.listConversations();
      const mapped = res.conversations.map(mapBackendConversation);
      setConversations(mapped);
      setActiveConversationId((prev) => {
        if (mapped.length === 0) return "";
        if (preferredActiveId && mapped.some((c) => c.id === preferredActiveId)) {
          return preferredActiveId;
        }
        return mapped.some((c) => c.id === prev) ? prev : mapped[0].id;
      });
    },
    [demoMode, authToken]
  );

  const updateStartup = useCallback(
    (updated: Startup, logActivity = true) => {
      setEmptyMode(false);
      setHealthAssessment((previous) => previous ? { ...previous, isStale: true } : previous);
      const next: Startup = {
        ...updated,
        updatedAt: new Date().toISOString(),
        isDemoData: demoMode,
      };
      setStartup(next);

      if (!demoMode && authToken) {
        void cofoundxApi
          .updateCurrentCompany({
            name: next.name,
            sector: next.sector,
            website: next.website,
            description: next.description,
            businessModel: next.businessModel,
            stage: next.stage,
            problemStatement: next.problemStatement,
            coreProduct: next.coreProduct,
            targetAudience: next.targetAudience,
            idealCustomerProfile: next.idealCustomerProfile,
            valueProposition: next.valueProposition,
            operatingNotes: next.operatingNotes,
            metrics: next.metrics,
          })
          .then((res) => {
            setStartup(mapBackendCompany(res.company));
          })
          .catch((err) => {
            addToast({
              title: "Could not sync company profile",
              description: err instanceof Error ? err.message : "Backend update failed.",
              variant: "error",
            });
          });
      }

      if (logActivity) {
        pushActivity({
          type: "profile_updated",
          title: `Updated profile for ${next.name}`,
          description: `Company context saved (${getStageMeta(next.stage).label} stage).`,
          href: "/company",
        });
      }
    },
    [demoMode, authToken, pushActivity, addToast]
  );

  const updateStartupStage = useCallback(
    (stage: StartupStage) => {
      if (!startup) return;
      setHealthAssessment((previous) => previous ? { ...previous, isStale: true } : previous);
      const stageMeta = getStageMeta(stage);
      const next: Startup = {
        ...startup,
        stage,
        updatedAt: new Date().toISOString(),
      };
      setStartup(next);

      if (!demoMode && authToken) {
        void cofoundxApi
          .updateCompanyStage(stage)
          .then((res) => {
            setStartup(mapBackendCompany(res.company));
          })
          .catch((err) => {
            addToast({
              title: "Stage sync failed",
              description: err instanceof Error ? err.message : "Could not update stage in MongoDB.",
              variant: "error",
            });
          });
      }

      pushActivity({
        type: "stage_updated",
        title: `Lifecycle stage updated to ${stageMeta.label}`,
        description: stageMeta.description,
        href: "/dashboard",
      });
      addToast({
        title: `Stage updated to ${stageMeta.label}`,
        description: "Dashboard and Company Profile are now synchronized.",
        variant: "success",
      });
    },
    [startup, demoMode, authToken, pushActivity, addToast]
  );

  const addMemoryEntry = useCallback(
    (
      entry: Omit<MemoryEntry, "id" | "createdAt">,
      activityType: ActivityEvent["type"] = "memory_updated",
      opts?: { skipBackendSync?: boolean; persistedId?: string }
    ): MemoryEntry => {
      const tempId =
        opts?.persistedId ??
        `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const created: MemoryEntry = {
        ...entry,
        id: tempId,
        createdAt: new Date().toISOString(),
        isDemoData: demoMode,
      };
      setHealthAssessment((previous) => previous ? { ...previous, isStale: true } : previous);
      setMemoryEntries((prev) => [created, ...prev]);

      if (!demoMode && authToken && !opts?.skipBackendSync) {
        void cofoundxApi
          .createMemory({
            title: entry.title,
            content: entry.content,
            entryType: entry.entryType,
            modality: entry.modality,
            sourceReference: entry.sourceReference,
            tags: entry.tags,
          })
          .then((res) => {
            const saved = mapBackendMemory(res.entry);
            setMemoryEntries((prev) =>
              prev.map((m) => (m.id === tempId ? saved : m))
            );
          })
          .catch((err) => {
            addToast({
              title: "Failed to save memory to MongoDB",
              description: err instanceof Error ? err.message : "Backend write error.",
              variant: "error",
            });
          });
      }

      pushActivity({
        type: activityType,
        title: `Added memory: ${created.title}`,
        description: `${created.entryType.toUpperCase()} via ${created.modality} confirmed to Company Memory.`,
        memoryId: created.id,
        href: "/memory",
      });
      return created;
    },
    [demoMode, authToken, pushActivity, addToast]
  );

  const updateMemoryEntry = useCallback(
    (id: string, patch: Partial<MemoryEntry>) => {
      setHealthAssessment((previous) => previous ? { ...previous, isStale: true } : previous);
      setMemoryEntries((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m
        )
      );
      if (!demoMode && authToken) {
        void cofoundxApi
          .updateMemory(id, {
            title: patch.title,
            content: patch.content,
            entryType: patch.entryType,
          })
          .catch((err) => {
            addToast({
              title: "Failed to update memory",
              description: err instanceof Error ? err.message : "Backend update error.",
              variant: "error",
            });
          });
      }
    },
    [demoMode, authToken, addToast]
  );

  const deleteMemoryEntry = useCallback(
    (id: string) => {
      setHealthAssessment((previous) => previous ? { ...previous, isStale: true } : previous);
      setMemoryEntries((prev) => prev.filter((m) => m.id !== id));
      if (activeMemoryDrawerId === id) {
        setActiveMemoryDrawerId(null);
      }
      if (!demoMode && authToken) {
        void cofoundxApi.deleteMemory(id).catch((err) => {
          addToast({
            title: "Failed to delete memory in backend",
            description: err instanceof Error ? err.message : "Delete failed.",
            variant: "error",
          });
        });
      }
      addToast({
        title: "Memory entry removed",
        description:
          !demoMode && authToken
            ? "Removed from MongoDB Company Memory."
            : "Removed from local workspace memory.",
      });
    },
    [activeMemoryDrawerId, demoMode, authToken, addToast]
  );

  const runBuddyBackendCommand = useCallback(
    async (utterance: string, sourceModality: "voice" | "text" = "text") => {
      const res = await cofoundxApi.sendBuddyCommand({
        utterance,
        sourceModality,
        aiProvider,
      });
      setBuddyRuns((prev) => [res.run, ...prev.filter((r) => r._id !== res.run._id)]);
      if (res.campaign) {
        const createdCampaign = res.campaign;
        setBuddyCampaigns((prev) => [
          createdCampaign,
          ...prev.filter((c) => c._id !== createdCampaign._id),
        ]);
      }
      pushActivity({
        type: "executive_analysis",
        title: `Buddy orchestrated ${res.run.primaryAgent.toUpperCase()} pipeline`,
        description: res.run.buddySpeechReply,
        href: "/dashboard",
      });
      return res;
    },
    [aiProvider, pushActivity]
  );

  const talkWithBuddyBackend = useCallback(
    async (
      utterance: string,
      history: { speaker: "user" | "buddy"; text: string }[] = [],
      sourceModality: "voice" | "text" = "voice"
    ) => {
      const res = await cofoundxApi.talkWithBuddy({
        utterance,
        history,
        sourceModality,
        aiProvider,
      });
      if (res.mode === "agent_delegation" && res.run) {
        const createdRun = res.run;
        setBuddyRuns((prev) => [
          createdRun,
          ...prev.filter((r) => r._id !== createdRun._id),
        ]);
        if (res.campaign) {
          const createdCampaign = res.campaign;
          setBuddyCampaigns((prev) => [
            createdCampaign,
            ...prev.filter((c) => c._id !== createdCampaign._id),
          ]);
        }
        pushActivity({
          type: "executive_analysis",
          title: `Buddy orchestrated ${createdRun.primaryAgent.toUpperCase()} pipeline`,
          description: createdRun.buddySpeechReply,
          href: "/dashboard",
        });
      }
      return res;
    },
    [aiProvider, pushActivity]
  );

  const setAiProvider = useCallback(
    async (provider: AiProviderId) => {
      setAiProviderState(provider);
      safeWriteLocalStorage(AI_PROVIDER_STORAGE_KEY, provider);
      if (!demoMode && authToken) {
        try {
          const res = await cofoundxApi.setPreferredAiProvider(provider);
          setAiProvidersInfo({
            defaultProvider: res.defaultProvider,
            providers: res.providers,
          });
          setCurrentUser((prev) =>
            prev ? { ...prev, preferredAiProvider: provider } : prev
          );
        } catch (err) {
          addToast({
            title: "Failed to save AI engine preference",
            description:
              err instanceof Error ? err.message : "Backend update error.",
            variant: "error",
          });
          return;
        }
      }
      addToast({
        title: `AI Engine switched to ${
          provider === "gemini"
            ? "Google Gemini"
            : provider === "groq"
              ? "Groq"
              : "OpenAI"
        }`,
        description:
          provider === "gemini"
            ? "Buddy, Co-Founder Chat, and Executives will use Gemini."
            : provider === "groq"
              ? "Buddy, Co-Founder Chat, and Executives will use Groq."
              : "Buddy, Co-Founder Chat, and Executives will use OpenAI.",
        variant: "success",
      });
    },
    [demoMode, authToken, addToast]
  );

  const approveBuddyBackendRun = useCallback(
    async (
      runId: string,
      decision: "approved" | "rejected",
      founderNotes?: string
    ) => {
      const res = await cofoundxApi.approveBuddyRun(runId, {
        decision,
        founderNotes,
      });
      setBuddyRuns((prev) =>
        prev.map((r) => (r._id === runId ? res.run : r))
      );
      if (res.campaign) {
        const updatedCampaign = res.campaign;
        setBuddyCampaigns((prev) =>
          prev.map((c) => (c._id === updatedCampaign._id ? updatedCampaign : c))
        );
      }
      const okFlows = (res.automationResults ?? []).filter((a) => a.ok).length;
      const totalFlows = res.automationResults?.length ?? 0;
      if (decision === "approved" && totalFlows > 0) {
        const autoRes = await cofoundxApi.listAutomations().catch(() => null);
        if (autoRes) setAutomations(autoRes.automations);
      }
      addToast({
        title: decision === "approved" ? "Campaign approved" : "Campaign rejected",
        description:
          totalFlows > 0
            ? `Triggered ${okFlows}/${totalFlows} Activepieces automation webhook${totalFlows === 1 ? "" : "s"}.`
            : `Buddy agent run marked as ${decision}.`,
        variant: decision === "approved" ? "success" : "warning",
      });
      return res;
    },
    [addToast]
  );

  const createAutomationFlow = useCallback(
    async (payload: {
      name: string;
      webhookUrl: string;
      triggerEvent: AutomationTriggerEvent;
      authHeaderName?: string;
      authHeaderValue?: string;
      autoTriggerOnApproval?: boolean;
    }) => {
      const res = await cofoundxApi.createAutomation(payload);
      setAutomations((prev) => [res.automation, ...prev]);
      addToast({
        title: "Activepieces flow connected",
        description: `"${res.automation.name}" saved to MongoDB.`,
        variant: "success",
      });
      return res.automation;
    },
    [addToast]
  );

  const toggleAutomationFlow = useCallback(
    async (
      id: string,
      patch: Partial<{ enabled: boolean; autoTriggerOnApproval: boolean }>
    ) => {
      const res = await cofoundxApi.updateAutomation(id, patch);
      setAutomations((prev) =>
        prev.map((a) => (a._id === id ? res.automation : a))
      );
    },
    []
  );

  const deleteAutomationFlow = useCallback(
    async (id: string) => {
      await cofoundxApi.deleteAutomation(id);
      setAutomations((prev) => prev.filter((a) => a._id !== id));
      addToast({
        title: "Automation removed",
        description: "Disconnected Activepieces webhook.",
      });
    },
    [addToast]
  );

  const testAutomationFlow = useCallback(
    async (id: string) => {
      const res = await cofoundxApi.testAutomation(id);
      setAutomations((prev) =>
        prev.map((a) => (a._id === id ? res.automation : a))
      );
      addToast({
        title: res.result.ok
          ? "Activepieces webhook reachable"
          : "Activepieces webhook failed",
        description: res.result.message,
        variant: res.result.ok ? "success" : "error",
      });
      return res.result;
    },
    [addToast]
  );

  const testEnvAutomationFlow = useCallback(async () => {
    const res = await cofoundxApi.testEnvAutomation();
    addToast({
      title: res.result.ok
        ? "Default Activepieces webhook reachable"
        : "Default Activepieces webhook failed",
      description: res.result.message,
      variant: res.result.ok ? "success" : "error",
    });
    return res.result;
  }, [addToast]);

  const dispatchCampaignAutomation = useCallback(
    async (campaignId: string, integrationId?: string) => {
      const res = await cofoundxApi.dispatchAutomation({
        campaignId,
        integrationId,
      });
      setAutomations(res.automations);
      const okCount = res.results.filter((r) => r.ok).length;
      addToast({
        title:
          res.results.length === 0
            ? "No matching Activepieces flows"
            : `Sent to Activepieces (${okCount}/${res.results.length} succeeded)`,
        description:
          res.results.length === 0
            ? "Add an enabled Activepieces webhook in the Automations tab first."
            : res.results.map((r) => `${r.name}: ${r.message}`).join(" | "),
        variant: okCount > 0 ? "success" : "warning",
      });
      return res.results;
    },
    [addToast]
  );

  const replaceConversationId = useCallback(
    (tempId: string, backendId: string) => {
      if (!backendId || tempId === backendId) return;
      setConversations((prev) =>
        prev.map((c) =>
          c.id !== tempId
            ? c
            : {
                ...c,
                id: backendId,
                isDemoData: false,
                messages: c.messages.map((m) => ({
                  ...m,
                  conversationId: backendId,
                })),
              }
        )
      );
      setActiveConversationId((prev) => (prev === tempId ? backendId : prev));
    },
    []
  );

  const createConversation = useCallback(
    (initialTitle = "New strategic discussion", role: ExecutiveRole = selectedRole) => {
      const now = new Date().toISOString();
      const conv: ChatConversation = {
        id: `conv-${Date.now()}`,
        title: initialTitle,
        defaultRole: role,
        createdAt: now,
        updatedAt: now,
        messages: [],
        isDemoData: demoMode,
      };
      setConversations((prev) => [conv, ...prev]);
      setActiveConversationId(conv.id);
      return conv;
    },
    [demoMode, selectedRole]
  );

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (activeConversationId === id) {
          setActiveConversationId(remaining[0]?.id ?? "");
        }
        return remaining;
      });
    },
    [activeConversationId]
  );

  const appendChatMessage = useCallback(
    (conversationId: string, message: ChatMessage) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) return conv;
          const isFirstFounderMsg =
            conv.messages.length === 0 && message.sender === "founder";
          return {
            ...conv,
            title: isFirstFounderMsg
              ? message.content.slice(0, 56) + (message.content.length > 56 ? "..." : "")
              : conv.title,
            updatedAt: message.createdAt,
            messages: [...conv.messages, message],
          };
        })
      );
    },
    []
  );

  const updateChatMessage = useCallback(
    (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id !== conversationId
            ? conv
            : {
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === messageId ? { ...m, ...patch } : m
                ),
              }
        )
      );
    },
    []
  );

  const setExecutiveAnalysis = useCallback(
    (role: ActiveExecutiveRole, analysis: ExecutiveAnalysis) => {
      setExecutiveAnalyses((prev) => ({ ...prev, [role]: analysis }));
      pushActivity({
        type: "executive_analysis",
        title: `${role.toUpperCase()} perspective refreshed`,
        description: analysis.headline,
        href: `/executives/${role}`,
      });
    },
    [pushActivity]
  );

  const addCompetitor = useCallback(
    (comp: Omit<CompetitorInsight, "id">) => {
      setCompetitors((prev) => [
        { ...comp, id: `comp-${Date.now()}`, isDemoData: demoMode },
        ...prev,
      ]);
      addToast({
        title: `Competitor "${comp.name}" added`,
        description: "Saved to Market & Fundraising workspace.",
        variant: "success",
      });
    },
    [demoMode, addToast]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const logout = useCallback(() => {
    setStoredAuthToken(null);
    setAuthToken(null);
    setCurrentUser(null);
    setBuddyRuns([]);
    setBuddyCampaigns([]);
    setHealthAssessment(null);
    setHealthAssessmentHistory([]);
    setBackendBottleneck(null);
    if (API_CONFIG.defaultDemoMode) {
      setDemoModeState(true);
      setEmptyMode(false);
      setStartup(DEMO_STARTUP);
      setMemoryEntries(DEMO_MEMORY_ENTRIES);
      setConversations(DEMO_CONVERSATIONS);
      setActiveConversationId(DEMO_CONVERSATIONS[0].id);
      setExecutiveAnalyses(DEMO_EXECUTIVE_ANALYSES);
      setActivities(DEMO_ACTIVITIES);
      setNotifications(DEMO_NOTIFICATIONS);
      setCompetitors(DEMO_COMPETITORS);
    } else {
      setDemoModeState(false);
      setEmptyMode(true);
      setStartup(null);
      setMemoryEntries([]);
      setConversations([]);
      setActiveConversationId("");
      setExecutiveAnalyses(createEmptyExecutiveAnalyses());
      setActivities([]);
      setNotifications([]);
      setCompetitors([]);
    }
    addToast({
      title: "Signed out",
      description: "Your authentication session has been cleared.",
    });
  }, [addToast]);

  const resetToDemoWorkspace = useCallback(() => {
    setStoredAuthToken(null);
    setAuthToken(null);
    setCurrentUser(null);
    setBuddyRuns([]);
    setBuddyCampaigns([]);
    setHealthAssessment(null);
    setHealthAssessmentHistory([]);
    setBackendBottleneck(null);
    setDemoModeState(true);
    setEmptyMode(false);
    setStartup(DEMO_STARTUP);
    setMemoryEntries(DEMO_MEMORY_ENTRIES);
    setConversations(DEMO_CONVERSATIONS);
    setActiveConversationId(DEMO_CONVERSATIONS[0].id);
    setExecutiveAnalyses(DEMO_EXECUTIVE_ANALYSES);
    setActivities(DEMO_ACTIVITIES);
    setNotifications(DEMO_NOTIFICATIONS);
    setCompetitors(DEMO_COMPETITORS);
    addToast({
      title: "Demo workspace restored",
      description: "Loaded seeded Fieldline Ops startup data.",
      variant: "success",
    });
  }, [addToast]);

  const clearToEmptyWorkspace = useCallback(() => {
    setEmptyMode(true);
    setStartup(null);
    setHealthAssessment(null);
    setHealthAssessmentHistory([]);
    setMemoryEntries([]);
    setConversations([]);
    setActiveConversationId("");
    setActivities([]);
    setNotifications([]);
    setCompetitors([]);
    addToast({
      title: "Workspace cleared",
      description: "Showing unseeded empty states across dashboard, chat, and memory.",
    });
  }, [addToast]);

  const health: StartupHealth = useMemo(() => {
    if (!demoMode && healthAssessment) {
      return {
        score: healthAssessment.score,
        status: healthAssessment.status,
        summary: healthAssessment.summary,
        indicators: healthAssessment.dimensions.map((dimension) => ({
          label: dimension.label,
          value: `${dimension.score}/100 · ${dimension.weight}% weight`,
          status: dimension.score >= 75 ? "healthy" : dimension.score >= 55 ? "watch" : "critical",
          detail: dimension.rationale,
        })),
        isDemoData: false,
        updatedAt: healthAssessment.updatedAt,
      };
    }
    if (emptyMode || !startup) {
      return {
        score: null,
        status: "unavailable",
        summary:
          "Health score is not yet available. Complete your Company Profile and add verified metrics or customer evidence to Company Memory.",
        indicators: [],
        isDemoData: false,
      };
    }
    if (demoMode && startup.id === DEMO_STARTUP.id && memoryEntries.length >= 6) {
      return DEMO_HEALTH;
    }
    return {
      score: null,
      status: "unavailable",
      summary:
        "Run a researched assessment to compare this startup's company profile and memory with current market evidence, then review the weighted score, scalability verdict, risks, and sources.",
      indicators: [],
      isDemoData: false,
      updatedAt: startup.updatedAt,
    };
  }, [emptyMode, startup, demoMode, memoryEntries.length, healthAssessment]);

  const bottleneck: BottleneckInfo = useMemo(() => {
    if (!demoMode && backendBottleneck) {
      return backendBottleneck;
    }
    if (emptyMode || !startup || memoryEntries.length === 0) {
      return {
        id: "bottleneck-unestablished",
        title: "Primary Bottleneck Not Established Yet",
        whyItMatters:
          "CofoundX identifies your bottleneck from verified company memory, funnel metrics, and customer conversations.",
        supportingContext:
          "Insufficient company context currently stored to isolate the highest-leverage constraint.",
        suggestedNextStep:
          "Add at least 2–3 company updates, metrics, or customer debriefs in Company Memory or Co-Founder Chat.",
        citationIds: [],
        severity: "medium",
        isEstablished: false,
        isDemoData: false,
      };
    }
    if (demoMode && startup.id === DEMO_STARTUP.id) {
      return DEMO_BOTTLENECK;
    }
    return {
      id: "bottleneck-pending-backend",
      title: "Bottleneck Analysis Pending Backend Synthesis",
      whyItMatters:
        "Your workspace has company context stored, and live bottleneck ranking will populate once connected to the backend.",
      supportingContext: `${memoryEntries.length} memory ${memoryEntries.length === 1 ? "entry" : "entries"} currently stored for ${startup.name}.`,
      suggestedNextStep:
        "Open Co-Founder Chat or Executive Team to analyze your current memory entries.",
      citationIds: memoryEntries.slice(0, 2).map((m) => m.id),
      severity: "medium",
      isEstablished: false,
      isDemoData: demoMode,
    };
  }, [emptyMode, startup, memoryEntries, demoMode, backendBottleneck]);

  const customerSegments = useMemo(
    () => (!demoMode || emptyMode ? [] : DEMO_CUSTOMER_SEGMENTS),
    [demoMode, emptyMode]
  );

  const fundraisingReadiness = useMemo(
    () => (!demoMode || emptyMode ? [] : DEMO_FUNDRAISING_READINESS),
    [demoMode, emptyMode]
  );

  const value: WorkspaceContextValue = {
    hydrated,
    authToken,
    currentUser,
    authLoading,
    demoMode,
    setDemoMode,
    emptyMode,
    startup,
    startupWorkspaces,
    health,
    healthAssessment,
    healthAssessmentHistory,
    healthAssessmentLoading,
    runStartupHealthAssessment,
    bottleneck,
    memoryEntries,
    conversations,
    activeConversationId,
    setActiveConversationId,
    selectedRole,
    setSelectedRole,
    executiveAnalyses,
    activities,
    notifications,
    customerSegments,
    competitors,
    fundraisingReadiness,
    buddyRuns,
    buddyCampaigns,
    automations,
    envAutomationWebhook,
    aiProvider,
    aiProvidersInfo,
    setAiProvider,
    backendHealth,
    checkBackendHealth,
    sidebarCollapsed,
    setSidebarCollapsed,
    compactDensity,
    setCompactDensity,
    timezone,
    setTimezone,
    activeMemoryDrawerId,
    openMemoryDrawer: (id) => setActiveMemoryDrawerId(id),
    closeMemoryDrawer: () => setActiveMemoryDrawerId(null),
    commandOpen,
    setCommandOpen,
    toasts,
    addToast,
    dismissToast,
    loginWithSession,
    logout,
    refreshLiveWorkspace,
    refreshBuddyRuns,
    switchStartupWorkspace,
    syncConversationsFromBackend,
    replaceConversationId,
    runBuddyBackendCommand,
    talkWithBuddyBackend,
    approveBuddyBackendRun,
    createAutomationFlow,
    toggleAutomationFlow,
    deleteAutomationFlow,
    testAutomationFlow,
    testEnvAutomationFlow,
    dispatchCampaignAutomation,
    updateStartup,
    updateStartupStage,
    addMemoryEntry,
    updateMemoryEntry,
    deleteMemoryEntry,
    createConversation,
    deleteConversation,
    appendChatMessage,
    updateChatMessage,
    setExecutiveAnalysis,
    addCompetitor,
    markAllNotificationsRead,
    resetToDemoWorkspace,
    clearToEmptyWorkspace,
  };

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
