"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CofoundXLogo } from "@/components/layout/app-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { ToastViewport } from "@/components/ui/toast";
import {
  AttachmentQueueList,
  FileDropzone,
  useUploadManager,
} from "@/components/uploads/multimodal-upload";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi, CofoundXApiError } from "@/lib/api/client";
import { mapBackendCompany, mapBackendMemory } from "@/lib/api/contracts";
import {
  getStageMeta,
  MAX_STARTUP_WORKSPACES,
  PROTOTYPE_DISCLAIMER,
  STARTUP_STAGES,
} from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import type {
  ExtractedContentDraft,
  MemoryEntryType,
  Startup,
  StartupStage,
} from "@/types/cofoundx";

const STEPS = [
  { id: 1, label: "Company Identity" },
  { id: 2, label: "Product Overview" },
  { id: 3, label: "Startup Stage" },
  { id: 4, label: "Business Context" },
  { id: 5, label: "Existing Materials" },
];

export default function OnboardingForm({
  createWorkspace = false,
}: {
  createWorkspace?: boolean;
}) {
  const router = useRouter();
  const {
    startup,
    startupWorkspaces,
    authLoading,
    demoMode,
    authToken,
    updateStartup,
    addMemoryEntry,
    refreshLiveWorkspace,
    addToast,
  } = useWorkspace();
  const [savingOnboarding, setSavingOnboarding] = React.useState(false);

  const [step, setStep] = React.useState(1);
  const [completed, setCompleted] = React.useState(false);

  // Step 1
  const [name, setName] = React.useState(createWorkspace ? "" : startup?.name ?? "");
  const [sector, setSector] = React.useState(createWorkspace ? "" : startup?.sector ?? "");
  const [website, setWebsite] = React.useState(createWorkspace ? "" : startup?.website ?? "");

  // Step 2
  const [description, setDescription] = React.useState(
    createWorkspace ? "" : startup?.description ?? ""
  );
  const [problemStatement, setProblemStatement] = React.useState(
    createWorkspace ? "" : startup?.problemStatement ?? ""
  );
  const [targetAudience, setTargetAudience] = React.useState(
    createWorkspace ? "" : startup?.targetAudience ?? ""
  );

  // Step 3
  const [stage, setStage] = React.useState<StartupStage>(
    createWorkspace ? "idea" : startup?.stage ?? "early_users"
  );

  // Step 4
  const [mrr, setMrr] = React.useState(
    !createWorkspace && startup?.metrics.mrrUsd !== undefined ? String(startup.metrics.mrrUsd) : ""
  );
  const [customers, setCustomers] = React.useState(
    !createWorkspace && startup?.metrics.payingCustomers !== undefined
      ? String(startup.metrics.payingCustomers)
      : ""
  );
  const [activeUsers, setActiveUsers] = React.useState(
    !createWorkspace && startup?.metrics.activeUsers !== undefined
      ? String(startup.metrics.activeUsers)
      : ""
  );
  const [initialBottleneck, setInitialBottleneck] = React.useState("");

  const [errorMsg, setErrorMsg] = React.useState("");
  const workspaceLimitReached =
    createWorkspace &&
    !demoMode &&
    Boolean(authToken) &&
    !authLoading &&
    startupWorkspaces.length >= MAX_STARTUP_WORKSPACES;

  const {
    items: uploadItems,
    enqueueFiles,
    retryItem,
    removeItem,
    markConfirmed,
  } = useUploadManager({ demoMode, startupId: startup?.id });

  const handleNext = () => {
    setErrorMsg("");
    if (step === 1) {
      if (name.trim().length < 2 || sector.trim().length < 2) {
        setErrorMsg("Enter your startup name and sector to continue.");
        return;
      }
      if (website.trim() && !/^https?:\/\/.+\..+/.test(website.trim())) {
        setErrorMsg("Website must start with http:// or https:// (or leave blank).");
        return;
      }
    }
    if (step === 2 && description.trim().length < 10) {
      setErrorMsg("Describe what you are building in at least 10 characters.");
      return;
    }
    if (step < 5) {
      setStep((s) => s + 1);
    } else {
      void finishOnboarding();
    }
  };

  const finishOnboarding = async () => {
    setErrorMsg("");

    if (createWorkspace && !demoMode && authToken) {
      if (startupWorkspaces.length >= MAX_STARTUP_WORKSPACES) {
        setErrorMsg(
          `You can create up to ${MAX_STARTUP_WORKSPACES} startup workspaces per account.`
        );
        return;
      }
    }

    if (!demoMode && authToken) {
      setSavingOnboarding(true);
      try {
        const payload = {
          name: name.trim() || "Untitled Startup",
          sector: sector.trim() || "Technology",
          website: website.trim() || undefined,
          description:
            description.trim() || "Early-stage startup workspace on CofoundX.",
          businessModel: createWorkspace ? "" : startup?.businessModel ?? "",
          stage,
          problemStatement: problemStatement.trim(),
          coreProduct: description.trim(),
          targetAudience: targetAudience.trim(),
          idealCustomerProfile: createWorkspace ? "" : startup?.idealCustomerProfile ?? "",
          valueProposition: createWorkspace ? "" : startup?.valueProposition ?? "",
          metrics: {
            mrrUsd: mrr !== "" ? Number(mrr) : undefined,
            arrUsd: mrr !== "" ? Number(mrr) * 12 : undefined,
            payingCustomers: customers !== "" ? Number(customers) : undefined,
            activeUsers: activeUsers !== "" ? Number(activeUsers) : undefined,
          },
          initialBottleneck:
            initialBottleneck.trim().length >= 5
              ? initialBottleneck.trim()
              : undefined,
        };
        const res = createWorkspace
          ? await cofoundxApi.createStartupWorkspace(payload)
          : await cofoundxApi.completeOnboarding(payload);
        if (!createWorkspace) updateStartup(mapBackendCompany(res.company), false);
        await refreshLiveWorkspace();
        setCompleted(true);
        addToast({
          title: createWorkspace ? "Startup workspace created" : "Company saved to MongoDB",
          description: `${res.company.name} (${getStageMeta(stage).label}) is ready in its own workspace.`,
          variant: "success",
        });
      } catch (err) {
        setErrorMsg(
          err instanceof CofoundXApiError
            ? err.message
            : "Could not save onboarding to MongoDB."
        );
      } finally {
        setSavingOnboarding(false);
      }
      return;
    }

    const newStartup: Startup = {
      id: createWorkspace ? `startup-${Date.now()}` : startup?.id ?? `startup-${Date.now()}`,
      name: name.trim() || "Untitled Startup",
      sector: sector.trim() || "Technology",
      website: website.trim() || undefined,
      description:
        description.trim() || "Early-stage startup workspace on CofoundX.",
      businessModel: createWorkspace ? "" : startup?.businessModel ?? "",
      stage,
      problemStatement: problemStatement.trim(),
      coreProduct: description.trim(),
      targetAudience: targetAudience.trim(),
      idealCustomerProfile: createWorkspace ? "" : startup?.idealCustomerProfile ?? "",
      valueProposition: createWorkspace ? "" : startup?.valueProposition ?? "",
      metrics: {
        mrrUsd: mrr !== "" ? Number(mrr) : undefined,
        arrUsd: mrr !== "" ? Number(mrr) * 12 : undefined,
        payingCustomers: customers !== "" ? Number(customers) : undefined,
        activeUsers: activeUsers !== "" ? Number(activeUsers) : undefined,
        isDemoData: demoMode,
      },
      updatedAt: new Date().toISOString(),
      isDemoData: demoMode,
    };

    updateStartup(newStartup);

    if (initialBottleneck.trim().length >= 5) {
      addMemoryEntry({
        title: "Founder-Reported Initial Bottleneck",
        content: initialBottleneck.trim(),
        entryType: "fact",
        modality: "text",
        sourceReference: "Onboarding Setup",
      });
    }

    setCompleted(true);
    addToast({
      title: "Workspace configured",
      description: `${newStartup.name} (${getStageMeta(stage).label}) is ready.`,
      variant: "success",
    });
  };

  const handleConfirmUpload = async (
    itemId: string,
    draft: ExtractedContentDraft,
    edited: { title: string; extractedText: string; entryType: MemoryEntryType }
  ) => {
    if (!demoMode && authToken && draft.uploadId && !draft.uploadId.startsWith("mock-")) {
      try {
        const res = await cofoundxApi.confirmFileToMemory(draft.uploadId, {
          title: edited.title,
          extractedText: edited.extractedText,
          entryType: edited.entryType,
        });
        const mapped = mapBackendMemory(res.memory);
        addMemoryEntry(mapped, "document_submitted", {
          skipBackendSync: true,
          persistedId: mapped.id,
        });
        markConfirmed(itemId);
        addToast({
          title: "Confirmed to MongoDB Memory",
          description: `"${edited.title}" saved.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Confirmation failed",
          description:
            err instanceof CofoundXApiError ? err.message : "Could not confirm upload.",
          variant: "error",
        });
      }
      return;
    }

    addMemoryEntry(
      {
        title: edited.title,
        content: edited.extractedText,
        entryType: edited.entryType,
        modality: draft.modality,
        sourceReference: draft.fileName,
      },
      "document_submitted"
    );
    markConfirmed(itemId);
    addToast({
      title: "Confirmed to Company Memory",
      description: `"${edited.title}" added.`,
      variant: "success",
    });
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Top onboarding bar */}
      <header className="border-b border-[#222222] bg-black px-4 py-3.5 text-white lg:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Link href="/">
            <CofoundXLogo />
          </Link>
          <div className="flex items-center gap-3">
            <Badge variant="accent">
              {createWorkspace ? "New Startup Workspace" : "Optional Guided Setup"}
            </Badge>
            <Link
              href="/dashboard"
              className="text-xs font-bold text-[#fff4c4] hover:text-[#f67adf]"
            >
              {createWorkspace ? "Cancel" : "Skip to Dashboard →"}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {!completed && workspaceLimitReached ? (
            <Card className="p-8 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ffb249] text-black">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-black text-white">
                  Workspace limit reached
                </h1>
                <p className="mx-auto max-w-md text-xs leading-5 text-[#a3a3a3]">
                  Each account can manage up to {MAX_STARTUP_WORKSPACES} startup workspaces. You already have {startupWorkspaces.length}.
                </p>
              </div>
              <Button variant="primary" onClick={() => router.push("/dashboard")}>
                Return to your workspaces
              </Button>
            </Card>
          ) : !completed ? (
            <>
              {/* Stepper */}
              <div className="grid grid-cols-5 gap-2">
                {STEPS.map((s) => {
                  const done = s.id < step;
                  const active = s.id === step;
                  return (
                    <div
                      key={s.id}
                      className={cn(
                        "rounded-2xl px-3 py-2.5 text-center transition-colors",
                        active && "bg-[#f67adf] text-black",
                        done && "bg-[#e0ef4a] text-black",
                        !active && !done && "bg-[#191919] text-[#a3a3a3]"
                      )}
                    >
                      <span
                        className={cn(
                          "mx-auto flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black",
                          active && "bg-black text-[#f67adf]",
                          done && "bg-black text-[#e0ef4a]",
                          !active && !done && "bg-[#282828] text-white"
                        )}
                      >
                        {done ? <Check className="h-3 w-3" /> : s.id}
                      </span>
                      <p className="mt-1 hidden text-[11px] font-bold sm:block">
                        {s.label}
                      </p>
                    </div>
                  );
                })}
              </div>

              <Card>
                <CardContent className="p-6 space-y-5">
                  {errorMsg && (
                    <div className="rounded-2xl border border-[#ff6b6b]/40 bg-[#2a1515] px-4 py-2.5 text-xs text-[#ffd1d1]">
                      {errorMsg}
                    </div>
                  )}

                  {step === 1 && (
                    <div className="space-y-4">
                      <div>
                        <h1 className="text-xl font-black text-white">
                          Company Identity
                        </h1>
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          Tell CofoundX which startup this workspace represents.
                        </p>
                      </div>
                      <FormField label="Startup Name">
                        <Input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g., Fieldline Ops"
                        />
                      </FormField>
                      <FormField label="Sector / Industry">
                        <Input
                          value={sector}
                          onChange={(e) => setSector(e.target.value)}
                          placeholder="e.g., B2B Vertical SaaS · Field Operations"
                        />
                      </FormField>
                      <FormField label="Website" optional>
                        <Input
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://yourstartup.com"
                        />
                      </FormField>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <div>
                        <h1 className="text-xl font-black text-white">
                          Product Overview
                        </h1>
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          Establish core product context so executive perspectives stay grounded.
                        </p>
                      </div>
                      <FormField label="What are you building?">
                        <Textarea
                          rows={3}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Describe your product in 1–3 sentences..."
                        />
                      </FormField>
                      <FormField label="What problem are you solving?" optional>
                        <Textarea
                          rows={2}
                          value={problemStatement}
                          onChange={(e) => setProblemStatement(e.target.value)}
                          placeholder="Primary customer pain point..."
                        />
                      </FormField>
                      <FormField label="Who is the target customer?" optional>
                        <Input
                          value={targetAudience}
                          onChange={(e) => setTargetAudience(e.target.value)}
                          placeholder="e.g., Operations directors at 25–150 tech HVAC firms"
                        />
                      </FormField>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-4">
                      <div>
                        <h1 className="text-xl font-black text-white">
                          Startup Lifecycle Stage
                        </h1>
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          Select the stage that best matches your current traction.
                        </p>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {STARTUP_STAGES.map((st) => {
                          const selected = stage === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setStage(st.id)}
                              className={cn(
                                "rounded-2xl p-3.5 text-left transition-colors cursor-pointer",
                                selected
                                  ? "bg-[#f67adf] text-black"
                                  : "bg-[#282828] text-white hover:bg-[#333333]"
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold">
                                  {st.order}. {st.label}
                                </span>
                                {selected && <Check className="h-3.5 w-3.5" />}
                              </div>
                              <p
                                className={cn(
                                  "mt-1 text-[11px] leading-4",
                                  selected ? "text-black/80" : "text-[#a3a3a3]"
                                )}
                              >
                                {st.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="space-y-4">
                      <div>
                        <h1 className="text-xl font-black text-white">
                          Business Context (All Optional)
                        </h1>
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          Share only the metrics you have today—you can leave anything blank.
                        </p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <FormField label="Current MRR (USD)" optional>
                          <Input
                            type="number"
                            min={0}
                            value={mrr}
                            onChange={(e) => setMrr(e.target.value)}
                            placeholder="4500"
                          />
                        </FormField>
                        <FormField label="Paying Customers" optional>
                          <Input
                            type="number"
                            min={0}
                            value={customers}
                            onChange={(e) => setCustomers(e.target.value)}
                            placeholder="6"
                          />
                        </FormField>
                        <FormField label="Active Users" optional>
                          <Input
                            type="number"
                            min={0}
                            value={activeUsers}
                            onChange={(e) => setActiveUsers(e.target.value)}
                            placeholder="184"
                          />
                        </FormField>
                      </div>
                      <FormField label="Current Bottleneck or Priority" optional>
                        <Textarea
                          rows={3}
                          value={initialBottleneck}
                          onChange={(e) => setInitialBottleneck(e.target.value)}
                          placeholder="What is the single biggest challenge blocking your next milestone?"
                        />
                      </FormField>
                    </div>
                  )}

                  {step === 5 && (
                    <div className="space-y-4">
                      <div>
                        <h1 className="text-xl font-black text-white">
                          Add Existing Materials
                        </h1>
                        <p className="mt-1 text-xs text-[#a3a3a3]">
                          Optionally upload a pitch deck, metrics CSV, or product screenshot.
                        </p>
                      </div>

                      <div className="flex items-start gap-2.5 rounded-2xl bg-[#fff4c4] p-3.5 text-xs text-black">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          <strong>Review Before Memory:</strong> Every uploaded
                          file is extracted for preview first and requires your
                          explicit confirmation before being added to Company Memory.
                        </span>
                      </div>

      {createWorkspace ? (
        <p className="rounded-xl border border-[#2e2e2e] bg-[#111111] p-3 text-xs leading-5 text-[#a3a3a3]">
          Create this workspace first. You can upload and review its files in Company Memory after setup, where they will be saved to the correct startup.
        </p>
      ) : (
        <>
          <FileDropzone onFilesSelected={enqueueFiles} />
          <AttachmentQueueList
            items={uploadItems}
            onRetry={retryItem}
            onRemove={removeItem}
            onConfirmDraft={handleConfirmUpload}
          />
        </>
      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-[#2e2e2e] pt-4">
                    <Button
                      variant="outline"
                      onClick={() => setStep((s) => Math.max(1, s - 1))}
                      disabled={step === 1}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </Button>

                    <div className="flex items-center gap-2">
                      {step === 5 && !createWorkspace && (
                        <Button
                          variant="ghost"
                          disabled={savingOnboarding}
                          onClick={() => {
                            void finishOnboarding();
                          }}
                        >
                          Skip Uploads &amp; Finish
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        disabled={savingOnboarding}
                        onClick={handleNext}
                      >
                        {savingOnboarding
                          ? "Saving..."
                          : step === 5
                          ? "Complete Setup"
                          : "Continue"}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="p-8 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e0ef4a] text-black">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-black text-white">
                  {name || "Your Startup"} Workspace Is Ready
                </h1>
                <p className="mx-auto max-w-md text-xs leading-5 text-[#a3a3a3]">
                  {createWorkspace
                    ? `Your new ${getStageMeta(stage).label.toLowerCase()} startup is now active. Its company profile, memory, conversations and agent history are kept in this workspace.`
                    : `Your company identity, ${getStageMeta(stage).label} stage, and confirmed materials are ready across Dashboard, Co-Founder Chat, and Executive Perspectives.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  variant="primary"
                  onClick={() => router.push("/dashboard")}
                >
                  <Sparkles className="h-4 w-4" />
                  Enter Dashboard
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push("/chat")}
                >
                  Open Co-Founder Chat
                </Button>
              </div>
            </Card>
          )}
        </div>
      </main>

      <footer className="border-t border-[#222222] bg-[#0d0d0d] px-4 py-3 text-center text-[11px] text-[#a3a3a3]">
        {PROTOTYPE_DISCLAIMER}
      </footer>

      <ToastViewport />
    </div>
  );
}
