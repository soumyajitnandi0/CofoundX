"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Save,
  X,
} from "lucide-react";
import { LifecycleTracker } from "@/components/shared/lifecycle-tracker";
import { FormattedDateTime } from "@/components/shared/relative-time";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/dialog";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useWorkspace } from "@/hooks/use-workspace";
import { getStageMeta } from "@/lib/constants/cofoundx";
import { formatCurrency } from "@/lib/utils/format";
import {
  companyProfileSchema,
  type CompanyProfileFormValues,
} from "@/lib/validations/schemas";
import type { Startup } from "@/types/cofoundx";

function startupToFormDefaults(startup: Startup): CompanyProfileFormValues {
  return {
    name: startup.name,
    sector: startup.sector,
    website: startup.website ?? "",
    description: startup.description,
    businessModel: startup.businessModel,
    stage: startup.stage,
    problemStatement: startup.problemStatement,
    coreProduct: startup.coreProduct,
    targetAudience: startup.targetAudience,
    idealCustomerProfile: startup.idealCustomerProfile,
    valueProposition: startup.valueProposition,
    operatingNotes: startup.operatingNotes ?? "",
    mrrUsd: startup.metrics.mrrUsd,
    payingCustomers: startup.metrics.payingCustomers,
    activeUsers: startup.metrics.activeUsers,
    monthlyGrowthPercent: startup.metrics.monthlyGrowthPercent,
    runwayMonths: startup.metrics.runwayMonths,
  };
}

export default function CompanyProfilePage() {
  const {
    startup,
    demoMode,
    updateStartup,
    updateStartupStage,
    addToast,
    resetToDemoWorkspace,
  } = useWorkspace();

  const [isEditing, setIsEditing] = React.useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const form = useForm<CompanyProfileFormValues>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: startup ? startupToFormDefaults(startup) : undefined,
  });

  React.useEffect(() => {
    if (startup && !isEditing) {
      form.reset(startupToFormDefaults(startup));
    }
  }, [startup, isEditing, form]);

  const isDirty = form.formState.isDirty;

  React.useEffect(() => {
    if (!isEditing || !isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isEditing, isDirty]);

  if (!startup) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-black tracking-tight text-white">
          Company Profile
        </h1>
        <EmptyState
          icon={<Building2 className="h-5 w-5 text-[#19A68B]" />}
          title="No company profile configured yet"
          description="Set up your startup identity, product details, and optional business metrics via guided onboarding—or restore the Fieldline Ops demo workspace."
          actions={
            <>
              <Link href="/onboarding">
                <Button variant="primary" size="sm">
                  Start Onboarding
                </Button>
              </Link>
              <Button variant="outline" size="sm" onClick={resetToDemoWorkspace}>
                Restore Fieldline Ops Demo
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const handleSave = form.handleSubmit((rawValues) => {
    setSaveError(null);
    const parsed = companyProfileSchema.safeParse(rawValues);
    if (!parsed.success) {
      setSaveError("Please resolve the highlighted validation errors before saving.");
      return;
    }
    const v = parsed.data;
    const updated: Startup = {
      ...startup,
      name: v.name,
      sector: v.sector,
      website: v.website || undefined,
      description: v.description,
      businessModel: v.businessModel || "",
      stage: v.stage,
      problemStatement: v.problemStatement || "",
      coreProduct: v.coreProduct || "",
      targetAudience: v.targetAudience || "",
      idealCustomerProfile: v.idealCustomerProfile || "",
      valueProposition: v.valueProposition || "",
      operatingNotes: v.operatingNotes || undefined,
      metrics: {
        ...startup.metrics,
        mrrUsd: v.mrrUsd,
        arrUsd: typeof v.mrrUsd === "number" ? v.mrrUsd * 12 : undefined,
        payingCustomers: v.payingCustomers,
        activeUsers: v.activeUsers,
        monthlyGrowthPercent: v.monthlyGrowthPercent,
        runwayMonths: v.runwayMonths,
        isDemoData: demoMode,
      },
      isDemoData: demoMode,
      updatedAt: new Date().toISOString(),
    };

    updateStartup(updated);
    setIsEditing(false);
    addToast({
      title: "Company profile saved",
      description: demoMode
        ? "Changes saved locally in Demo Mode browser storage."
        : "Saved locally (connect backend persistence endpoint to sync remotely).",
      variant: "success",
    });
  });

  const handleCancelEdit = () => {
    if (isDirty) {
      setDiscardDialogOpen(true);
    } else {
      setIsEditing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">
              {startup.name}
            </h1>
            <Badge variant="accent">
              {getStageMeta(startup.stage).label}
            </Badge>
            {startup.isDemoData && <DemoDataBadge />}
          </div>
          <p className="text-xs text-[#a3a3a3]">
            {startup.sector} · Last updated <FormattedDateTime isoDate={startup.updatedAt} />
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <Button variant="primary" onClick={() => setIsEditing(true)}>
              <Edit3 className="h-4 w-4" />
              Edit Profile
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={handleCancelEdit}>
                <X className="h-4 w-4" />
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSave}
                loading={form.formState.isSubmitting}
              >
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </>
          )}
        </div>
      </div>

      {isEditing && isDirty && (
        <div className="flex items-center gap-2 rounded-2xl bg-[#ffb249] px-4 py-2.5 text-xs font-semibold text-black">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            You have unsaved edits. Save your changes or cancel before leaving this page.
          </span>
        </div>
      )}

      {demoMode && (
        <div className="flex items-center gap-2 rounded-2xl bg-[#191919] px-4 py-2.5 text-xs text-[#e0ef4a]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Local Demo Persistence: Profile edits are saved in your browser and immediately reflected on the Dashboard and AI Co-Founder context.
          </span>
        </div>
      )}

      {saveError && (
        <ErrorState title="Validation Error" message={saveError} />
      )}

      {/* Shared Lifecycle Section */}
      <Card>
        <CardContent className="pt-5">
          <LifecycleTracker
            currentStage={startup.stage}
            onConfirmStageChange={updateStartupStage}
          />
        </CardContent>
      </Card>

      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Company Overview Edit */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Company Overview</CardTitle>
                <CardDescription>
                  Core startup identity and operating model
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Startup Name"
                error={form.formState.errors.name?.message}
              >
                <Input {...form.register("name")} />
              </FormField>
              <FormField
                label="Industry / Sector"
                error={form.formState.errors.sector?.message}
              >
                <Input {...form.register("sector")} />
              </FormField>
              <FormField
                label="Website"
                optional
                error={form.formState.errors.website?.message}
                className="sm:col-span-2"
              >
                <Input
                  placeholder="https://yourcompany.com"
                  {...form.register("website")}
                />
              </FormField>
              <FormField
                label="Product Description"
                error={form.formState.errors.description?.message}
                className="sm:col-span-2"
              >
                <Textarea rows={3} {...form.register("description")} />
              </FormField>
              <FormField
                label="Business Model"
                optional
                className="sm:col-span-2"
              >
                <Textarea rows={2} {...form.register("businessModel")} />
              </FormField>
            </CardContent>
          </Card>

          {/* Product and Customer Edit */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Product and Customer</CardTitle>
                <CardDescription>
                  Problem, target customer, and value proposition (fill what you know today)
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField label="Problem Being Solved" optional className="sm:col-span-2">
                <Textarea rows={2} {...form.register("problemStatement")} />
              </FormField>
              <FormField label="Core Product" optional className="sm:col-span-2">
                <Textarea rows={2} {...form.register("coreProduct")} />
              </FormField>
              <FormField label="Target Audience" optional>
                <Textarea rows={2} {...form.register("targetAudience")} />
              </FormField>
              <FormField label="Ideal Customer Profile (ICP)" optional>
                <Textarea rows={2} {...form.register("idealCustomerProfile")} />
              </FormField>
              <FormField label="Value Proposition" optional className="sm:col-span-2">
                <Textarea rows={2} {...form.register("valueProposition")} />
              </FormField>
            </CardContent>
          </Card>

          {/* Business Information Edit */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Business Information</CardTitle>
                <CardDescription>
                  All metrics are optional — CofoundX never requires figures you do not have yet
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <FormField
                label="Monthly Recurring Revenue (USD)"
                optional
                error={form.formState.errors.mrrUsd?.message}
              >
                <Input type="number" min={0} {...form.register("mrrUsd")} />
              </FormField>
              <FormField
                label="Paying Customers"
                optional
                error={form.formState.errors.payingCustomers?.message}
              >
                <Input type="number" min={0} {...form.register("payingCustomers")} />
              </FormField>
              <FormField
                label="Active Users"
                optional
                error={form.formState.errors.activeUsers?.message}
              >
                <Input type="number" min={0} {...form.register("activeUsers")} />
              </FormField>
              <FormField
                label="Monthly Growth (%)"
                optional
                error={form.formState.errors.monthlyGrowthPercent?.message}
              >
                <Input
                  type="number"
                  min={0}
                  {...form.register("monthlyGrowthPercent")}
                />
              </FormField>
              <FormField
                label="Estimated Runway (Months)"
                optional
                error={form.formState.errors.runwayMonths?.message}
              >
                <Input type="number" min={0} {...form.register("runwayMonths")} />
              </FormField>
              <FormField
                label="Operating Notes"
                optional
                className="sm:col-span-3"
              >
                <Textarea rows={3} {...form.register("operatingNotes")} />
              </FormField>
            </CardContent>
          </Card>
        </form>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {/* View: Company Overview */}
            <Card>
              <CardHeader>
                <CardTitle>Company Overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Startup Name</p>
                    <p className="mt-1 text-sm font-black text-white">
                      {startup.name}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Website</p>
                    {startup.website ? (
                      <a
                        href={startup.website}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#f67adf] hover:underline"
                      >
                        {startup.website}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <p className="mt-1 text-sm text-[#737373]">Not provided</p>
                    )}
                  </div>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Product Description</p>
                  <p className="mt-1 text-sm leading-6 text-white">
                    {startup.description}
                  </p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Business Model</p>
                  <p className="mt-1 text-sm leading-6 text-[#d4d4d4]">
                    {startup.businessModel || "Not specified yet."}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* View: Product and Customer */}
            <Card>
              <CardHeader>
                <CardTitle>Product &amp; Customer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Problem Being Solved</p>
                  <p className="mt-1 text-sm leading-6 text-white">
                    {startup.problemStatement || "Not specified yet."}
                  </p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Core Product</p>
                  <p className="mt-1 text-sm leading-6 text-[#d4d4d4]">
                    {startup.coreProduct || "Not specified yet."}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Target Audience</p>
                    <p className="mt-1 text-xs leading-5 text-[#d4d4d4]">
                      {startup.targetAudience || "Optional — not entered"}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">
                      Ideal Customer Profile (ICP)
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[#d4d4d4]">
                      {startup.idealCustomerProfile || "Optional — not entered"}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#a3a3a3]">Value Proposition</p>
                  <p className="mt-1 text-xs leading-5 text-[#d4d4d4]">
                    {startup.valueProposition || "Optional — not entered"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* View: Business Information */}
          <Card className="h-fit bg-[#fff4c4] text-black">
            <CardHeader>
              <div>
                <CardTitle>Business Metrics</CardTitle>
                <CardDescription className="text-black/70 opacity-100">Founder-provided operating data</CardDescription>
              </div>
              {startup.metrics.isDemoData && (
                <Badge className="bg-black text-[#fff4c4]">Demo Data</Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-black/15 pb-2.5">
                <span className="font-semibold text-black/70">MRR</span>
                <span className="font-black text-black">
                  {typeof startup.metrics.mrrUsd === "number"
                    ? formatCurrency(startup.metrics.mrrUsd)
                    : "Not provided"}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-black/15 pb-2.5">
                <span className="font-semibold text-black/70">Paying Customers</span>
                <span className="font-black text-black">
                  {startup.metrics.payingCustomers ?? "Not provided"}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-black/15 pb-2.5">
                <span className="font-semibold text-black/70">Active Users</span>
                <span className="font-black text-black">
                  {startup.metrics.activeUsers ?? "Not provided"}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-black/15 pb-2.5">
                <span className="font-semibold text-black/70">Monthly Growth</span>
                <span className="font-black text-black">
                  {typeof startup.metrics.monthlyGrowthPercent === "number"
                    ? `${startup.metrics.monthlyGrowthPercent}%`
                    : "Not provided"}
                </span>
              </div>
              <div className="flex items-center justify-between pb-1">
                <span className="font-semibold text-black/70">Estimated Runway</span>
                <span className="font-black text-black">
                  {typeof startup.metrics.runwayMonths === "number"
                    ? `${startup.metrics.runwayMonths} months`
                    : "Not provided"}
                </span>
              </div>

              {startup.operatingNotes && (
                <div className="rounded-2xl bg-black/10 p-3.5">
                  <p className="font-black text-black">Operating Notes</p>
                  <p className="mt-1 leading-5 text-black/80">
                    {startup.operatingNotes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmationDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Discard unsaved profile edits?"
        description="You have modified fields in your Company Profile that have not been saved yet."
        confirmLabel="Discard Changes"
        destructive
        onConfirm={() => {
          form.reset(startupToFormDefaults(startup));
          setIsEditing(false);
          setDiscardDialogOpen(false);
        }}
      />
    </div>
  );
}
