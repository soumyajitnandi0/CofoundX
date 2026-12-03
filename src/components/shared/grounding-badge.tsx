"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  Briefcase,
  CheckCircle2,
  Code2,
  Compass,
  DollarSign,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Mic,
  Type,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EXECUTIVE_ROLES } from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import type {
  Citation,
  ExecutiveRole,
  GroundingStatus,
  MemoryEntryType,
  SourceModality,
} from "@/types/cofoundx";

export function GroundingBadge({ status }: { status: GroundingStatus }) {
  const config: Record<
    GroundingStatus,
    {
      label: string;
      variant: "success" | "warning" | "danger" | "neutral";
      icon: React.ReactNode;
      title: string;
    }
  > = {
    grounded: {
      label: "Grounded",
      variant: "success",
      icon: <CheckCircle2 className="h-3 w-3" />,
      title: "Relevant company context retrieved and cited",
    },
    partial: {
      label: "Partial Context",
      variant: "warning",
      icon: <AlertTriangle className="h-3 w-3" />,
      title: "Some supporting context found, but additional company data is needed",
    },
    insufficient: {
      label: "Insufficient Context",
      variant: "danger",
      icon: <AlertCircle className="h-3 w-3" />,
      title: "Available memory does not justify a confident recommendation",
    },
    processing: {
      label: "Processing",
      variant: "neutral",
      icon: <Loader2 className="h-3 w-3 animate-spin" />,
      title: "Retrieving memory and synthesizing perspective",
    },
    failed: {
      label: "Failed",
      variant: "danger",
      icon: <XCircle className="h-3 w-3" />,
      title: "Response could not be retrieved",
    },
  };

  const item = config[status];
  return (
    <Badge variant={item.variant} title={item.title} className="gap-1">
      {item.icon}
      <span>{item.label}</span>
    </Badge>
  );
}

export function getModalityIcon(modality: SourceModality, className = "h-3.5 w-3.5") {
  switch (modality) {
    case "voice":
      return <Mic className={className} />;
    case "image":
      return <ImageIcon className={className} />;
    case "document":
      return <FileText className={className} />;
    case "url":
      return <Globe className={className} />;
    case "text":
    default:
      return <Type className={className} />;
  }
}

export function MemorySourceBadge({
  modality,
  entryType,
}: {
  modality: SourceModality;
  entryType?: MemoryEntryType;
}) {
  const modalityLabels: Record<SourceModality, string> = {
    text: "Text",
    voice: "Voice",
    image: "Image",
    document: "Document",
    url: "URL",
  };

  const typeLabels: Record<MemoryEntryType, string> = {
    fact: "Fact",
    decision: "Decision",
    experiment: "Experiment",
    customer: "Customer",
    metric: "Metric",
    interaction: "Interaction",
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      {entryType && (
        <Badge variant="primary" className="capitalize">
          {typeLabels[entryType]}
        </Badge>
      )}
      <Badge variant="neutral" className="gap-1">
        {getModalityIcon(modality, "h-3 w-3")}
        <span>{modalityLabels[modality]}</span>
      </Badge>
    </span>
  );
}

export function getExecutiveIcon(role: ExecutiveRole, className = "h-4 w-4") {
  switch (role) {
    case "ceo":
      return <Compass className={className} />;
    case "cfo":
      return <DollarSign className={className} />;
    case "cto":
      return <Code2 className={className} />;
    case "cpo":
      return <Layers className={className} />;
    case "cmo":
      return <Megaphone className={className} />;
    case "auto":
    default:
      return <Bot className={className} />;
  }
}

export function ExecutiveRoleBadge({
  role,
  size = "sm",
}: {
  role: ExecutiveRole;
  size?: "sm" | "md";
}) {
  const meta = EXECUTIVE_ROLES[role];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[#fff4c4] font-bold text-black",
        size === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
      )}
    >
      {getExecutiveIcon(role, size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")}
      <span>{meta.shortName}</span>
    </span>
  );
}

export function CitationChip({
  citation,
  onClick,
}: {
  citation: Citation;
  onClick: (memoryId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(citation.memoryId)}
      className="group inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#282828] px-3 py-1 text-left text-xs text-[#fff4c4] transition-colors hover:bg-[#f67adf] hover:text-black focus-visible:outline-2 focus-visible:outline-[#f67adf] cursor-pointer"
      title={`Inspect memory source: ${citation.title}`}
    >
      <span className="shrink-0 text-[#f67adf] group-hover:text-black">
        {getModalityIcon(citation.modality, "h-3.5 w-3.5")}
      </span>
      <span className="truncate font-semibold">{citation.title}</span>
      <Briefcase className="hidden" aria-hidden="true" />
    </button>
  );
}
