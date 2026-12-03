import { AppError } from "../middleware/error-handler.js";
import { AgentRunModel } from "../models/AgentRun.js";
import { CampaignAssetModel } from "../models/CampaignAsset.js";
import { CompanyModel, type ICompany, type StartupStage } from "../models/Company.js";
import { MemoryEntryModel } from "../models/MemoryEntry.js";
import { UserModel } from "../models/User.js";

export interface OnboardingPayload {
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
  brandTone?: string;
  brandColors?: string[];
  metrics?: {
    mrrUsd?: number;
    payingCustomers?: number;
    activeUsers?: number;
    monthlyGrowthPercent?: number;
    runwayMonths?: number;
    burnRateUsd?: number;
  };
  connectedChannels?: {
    instagramHandle?: string;
    gmailAddress?: string;
    linkedinUrl?: string;
  };
  initialBottleneck?: string;
}

const MAX_STARTUP_WORKSPACES_PER_USER = 5;

function buildCompanyData(ownerId: ICompany["ownerId"], payload: OnboardingPayload) {
  const mrr = payload.metrics?.mrrUsd;
  return {
    ownerId,
    name: payload.name,
    sector: payload.sector,
    website: payload.website,
    description: payload.description,
    businessModel: payload.businessModel ?? "",
    stage: payload.stage,
    problemStatement: payload.problemStatement ?? "",
    coreProduct: payload.coreProduct ?? payload.description,
    targetAudience: payload.targetAudience ?? "",
    idealCustomerProfile: payload.idealCustomerProfile ?? "",
    valueProposition: payload.valueProposition ?? "",
    operatingNotes: payload.operatingNotes ?? "",
    brandTone: payload.brandTone ?? "Confident, clear, founder-led",
    brandColors: payload.brandColors ?? [
      "#000000",
      "#f67adf",
      "#e0ef4a",
      "#504bef",
      "#fff4c4",
    ],
    metrics: {
      ...payload.metrics,
      arrUsd: typeof mrr === "number" ? mrr * 12 : undefined,
    },
    connectedChannels: payload.connectedChannels ?? {},
  };
}

async function seedCompanyMemory(
  company: ICompany,
  userId: ICompany["ownerId"],
  initialBottleneck?: string
) {
  const existingMemoryCount = await MemoryEntryModel.countDocuments({
    companyId: company._id,
  });
  if (existingMemoryCount > 0) return;

  await MemoryEntryModel.create({
    companyId: company._id,
    createdBy: userId,
    title: `${company.name} Core Company Profile`,
    content: `${company.name} operates in ${company.sector} at the ${company.stage} stage. Product: ${company.description}. Target audience: ${company.targetAudience || "Pending definition"}.`,
    entryType: "fact",
    modality: "text",
    sourceReference: "Onboarding Setup",
    tags: ["onboarding", "profile", company.stage],
  });

  if (initialBottleneck && initialBottleneck.trim().length >= 5) {
    await MemoryEntryModel.create({
      companyId: company._id,
      createdBy: userId,
      title: "Founder-Reported Initial Bottleneck",
      content: initialBottleneck.trim(),
      entryType: "fact",
      modality: "text",
      sourceReference: "Onboarding Bottleneck",
      tags: ["bottleneck", "priority"],
    });
  }
}

export async function completeOnboarding(
  userId: string,
  payload: OnboardingPayload
): Promise<{ company: ICompany; onboardingCompleted: boolean }> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "Authenticated user not found.");
  }

  const companyData = buildCompanyData(user._id, payload);

  let company: ICompany | null = null;
  if (user.activeCompanyId) {
    company = await CompanyModel.findOneAndUpdate(
      { _id: user.activeCompanyId, ownerId: user._id },
      { $set: companyData },
      { new: true }
    );
  }
  if (!company) {
    const workspaceCount = await CompanyModel.countDocuments({ ownerId: user._id });
    if (workspaceCount >= MAX_STARTUP_WORKSPACES_PER_USER) {
      throw new AppError(
        409,
        "WORKSPACE_LIMIT_REACHED",
        `You can create up to ${MAX_STARTUP_WORKSPACES_PER_USER} startup workspaces per account.`
      );
    }
    company = await CompanyModel.create(companyData);
  }

  user.activeCompanyId = company._id;
  user.onboardingCompleted = true;
  await user.save();

  await seedCompanyMemory(company, user._id, payload.initialBottleneck);

  return { company, onboardingCompleted: true };
}

export async function createStartupWorkspace(
  userId: string,
  payload: OnboardingPayload
): Promise<{ company: ICompany; onboardingCompleted: boolean }> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "Authenticated user not found.");
  }

  const workspaceCount = await CompanyModel.countDocuments({ ownerId: user._id });
  if (workspaceCount >= MAX_STARTUP_WORKSPACES_PER_USER) {
    throw new AppError(
      409,
      "WORKSPACE_LIMIT_REACHED",
      `You can create up to ${MAX_STARTUP_WORKSPACES_PER_USER} startup workspaces per account.`
    );
  }

  const company = await CompanyModel.create(buildCompanyData(user._id, payload));
  user.activeCompanyId = company._id;
  user.onboardingCompleted = true;
  await user.save();
  await seedCompanyMemory(company, user._id, payload.initialBottleneck);

  return { company, onboardingCompleted: true };
}

export async function listStartupWorkspaces(userId: string) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found.");
  }
  const companies = await CompanyModel.find({ ownerId: user._id }).sort({
    updatedAt: -1,
  });
  const activeCompany = companies.find(
    (company) => company._id.toString() === user.activeCompanyId?.toString()
  ) ?? companies[0];
  if (
    activeCompany &&
    user.activeCompanyId?.toString() !== activeCompany._id.toString()
  ) {
    user.activeCompanyId = activeCompany._id;
    await user.save();
  }
  return {
    companies,
    activeCompanyId: activeCompany?._id.toString() ?? null,
  };
}

export async function switchActiveStartupWorkspace(
  userId: string,
  companyId: string
): Promise<ICompany> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found.");
  }
  const company = await CompanyModel.findOne({ _id: companyId, ownerId: user._id });
  if (!company) {
    throw new AppError(404, "WORKSPACE_NOT_FOUND", "Startup workspace not found.");
  }
  user.activeCompanyId = company._id;
  await user.save();
  return company;
}

export async function getActiveCompanyForUser(userId: string): Promise<ICompany> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found.");
  }

  let company: ICompany | null = null;
  if (user.activeCompanyId) {
    company = await CompanyModel.findOne({
      _id: user.activeCompanyId,
      ownerId: user._id,
    });
  }
  if (!company) {
    company = await CompanyModel.findOne({ ownerId: user._id }).sort({
      createdAt: -1,
    });
  }
  if (!company) {
    throw new AppError(
      404,
      "COMPANY_NOT_ONBOARDED",
      "No startup profile found. Complete onboarding first."
    );
  }
  return company;
}

export async function updateActiveCompany(
  userId: string,
  patch: Partial<OnboardingPayload>
): Promise<ICompany> {
  const company = await getActiveCompanyForUser(userId);

  if (patch.name !== undefined) company.name = patch.name;
  if (patch.sector !== undefined) company.sector = patch.sector;
  if (patch.website !== undefined) company.website = patch.website;
  if (patch.description !== undefined) company.description = patch.description;
  if (patch.businessModel !== undefined) company.businessModel = patch.businessModel;
  if (patch.stage !== undefined) company.stage = patch.stage;
  if (patch.problemStatement !== undefined)
    company.problemStatement = patch.problemStatement;
  if (patch.coreProduct !== undefined) company.coreProduct = patch.coreProduct;
  if (patch.targetAudience !== undefined)
    company.targetAudience = patch.targetAudience;
  if (patch.idealCustomerProfile !== undefined)
    company.idealCustomerProfile = patch.idealCustomerProfile;
  if (patch.valueProposition !== undefined)
    company.valueProposition = patch.valueProposition;
  if (patch.operatingNotes !== undefined)
    company.operatingNotes = patch.operatingNotes;
  if (patch.brandTone !== undefined) company.brandTone = patch.brandTone;
  if (patch.brandColors !== undefined) company.brandColors = patch.brandColors;
  if (patch.metrics) {
    company.metrics = {
      ...company.metrics,
      ...patch.metrics,
      arrUsd:
        typeof patch.metrics.mrrUsd === "number"
          ? patch.metrics.mrrUsd * 12
          : company.metrics.arrUsd,
    };
  }
  if (patch.connectedChannels) {
    company.connectedChannels = {
      ...company.connectedChannels,
      ...patch.connectedChannels,
    };
  }

  await company.save();
  return company;
}

export async function updateCompanyStage(
  userId: string,
  stage: StartupStage
): Promise<ICompany> {
  const company = await getActiveCompanyForUser(userId);
  company.stage = stage;
  await company.save();

  await MemoryEntryModel.create({
    companyId: company._id,
    createdBy: userId,
    title: `Lifecycle stage updated to ${stage}`,
    content: `Founder updated ${company.name}'s startup lifecycle stage to ${stage}.`,
    entryType: "decision",
    modality: "text",
    sourceReference: "Stage Tracker",
    tags: ["stage", stage],
  });

  return company;
}

export async function getDashboardSummary(userId: string) {
  const company = await getActiveCompanyForUser(userId);
  const [memoryCount, recentMemories, recentAgentRuns, recentCampaigns] =
    await Promise.all([
      MemoryEntryModel.countDocuments({ companyId: company._id }),
      MemoryEntryModel.find({ companyId: company._id })
        .sort({ createdAt: -1 })
        .limit(6),
      AgentRunModel.find({ companyId: company._id })
        .sort({ createdAt: -1 })
        .limit(5),
      CampaignAssetModel.find({ companyId: company._id })
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

  const bottleneckMemory = await MemoryEntryModel.findOne({
    companyId: company._id,
    $or: [
      { tags: "bottleneck" },
      { content: { $regex: /bottleneck|drop-off|churn|blocked/i } },
    ],
  }).sort({ createdAt: -1 });

  return {
    company,
    memoryCount,
    bottleneck: bottleneckMemory
      ? {
          isEstablished: true,
          title: bottleneckMemory.title,
          supportingContext: bottleneckMemory.content,
          citationId: bottleneckMemory._id.toString(),
        }
      : {
          isEstablished: false,
          title: "Primary bottleneck not established yet",
          supportingContext:
            "Add customer feedback, metrics, or operational updates to Company Memory.",
        },
    recentMemories,
    recentAgentRuns,
    recentCampaigns,
  };
}
