"use client";

import * as React from "react";
import { useWorkspace } from "@/hooks/use-workspace";
import {
  formatDateTime,
  formatRelativeTime,
  formatShortDate,
} from "@/lib/utils/format";

export function RelativeTime({ isoDate }: { isoDate: string }) {
  const { hydrated } = useWorkspace();
  return <>{hydrated ? formatRelativeTime(isoDate) : formatShortDate(isoDate)}</>;
}

export function FormattedDateTime({ isoDate }: { isoDate: string }) {
  const { hydrated } = useWorkspace();
  return <>{hydrated ? formatDateTime(isoDate) : formatShortDate(isoDate)}</>;
}
