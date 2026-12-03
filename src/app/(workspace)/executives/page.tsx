"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Layers } from "lucide-react";
import {
  getExecutiveIcon,
  GroundingBadge,
} from "@/components/shared/grounding-badge";
import { RelativeTime } from "@/components/shared/relative-time";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspace } from "@/hooks/use-workspace";
import {
  ACTIVE_EXECUTIVE_ROLE_IDS,
  EXECUTIVE_ROLES,
  PLANNED_EXECUTIVE_ROLES,
} from "@/lib/constants/cofoundx";

export default function ExecutivesOverviewPage() {
  const { executiveAnalyses, demoMode, setSelectedRole } = useWorkspace();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">
              Virtual Executive Team
            </h1>
            {demoMode && <DemoDataBadge />}
          </div>
          <p className="max-w-2xl text-xs leading-5 text-[#a3a3a3]">
            Specialized AI reasoning perspectives that analyze the same shared
            Company Memory from distinct business functions—helping founders
            weigh strategic, financial, technical, product, and growth trade-offs.
          </p>
        </div>

        <Link href="/chat">
          <Button variant="outline">Discuss in Co-Founder Chat</Button>
        </Link>
      </div>

      {/* 5 Active Executive Perspectives */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {ACTIVE_EXECUTIVE_ROLE_IDS.map((roleId) => {
          const meta = EXECUTIVE_ROLES[roleId];
          const analysis = executiveAnalyses[roleId];

          return (
            <Card key={roleId} className="flex flex-col justify-between">
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f67adf] text-black">
                      {getExecutiveIcon(roleId, "h-5 w-5")}
                    </div>
                    <div className="space-y-0.5">
                      <CardTitle className="text-[15px]">{meta.title}</CardTitle>
                      <p className="text-xs text-[#a3a3a3]">{meta.subtitle}</p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-xs leading-5 text-[#d4d4d4]">
                    {meta.description}
                  </p>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#888888]">
                      Functional Focus
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {meta.focusAreas.map((focus) => (
                        <Badge key={focus} variant="neutral">
                          {focus}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {analysis && (
                    <div className="rounded-2xl bg-[#282828] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <GroundingBadge status={analysis.groundingStatus} />
                        <span className="flex items-center gap-1 text-[10px] text-[#a3a3a3]">
                          <Clock className="h-3 w-3" />
                          <RelativeTime isoDate={analysis.generatedAt} />
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#fff4c4]">
                        {analysis.headline}
                      </p>
                    </div>
                  )}
                </CardContent>
              </div>

              <div className="flex items-center justify-between border-t border-[#2e2e2e] px-6 py-3.5 bg-[#141414] rounded-b-[24px]">
                <Link
                  href="/chat"
                  onClick={() => setSelectedRole(roleId)}
                  className="text-xs font-bold text-[#a3a3a3] hover:text-[#f67adf]"
                >
                  Ask @{meta.shortName}
                </Link>
                <Link href={`/executives/${roleId}`}>
                  <Button variant="primary" size="sm">
                    View Perspective
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Extensible Architecture Notice for Planned Roles */}
      <Card className="border border-dashed border-[#3a3a3a] bg-[#141414]">
        <CardContent className="pt-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#9f8b71]" />
              <h2 className="text-sm font-bold text-white">
                Extensible Perspective Architecture
              </h2>
              <Badge variant="neutral">Post-MVP Roadmap</Badge>
            </div>
            <p className="text-xs leading-5 text-[#a3a3a3]">
              The CofoundX role system is structured for future functional
              lenses without architectural changes. These planned perspectives
              are not active in the current MVP:
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {PLANNED_EXECUTIVE_ROLES.map((planned) => (
              <div
                key={planned.id}
                className="rounded-2xl bg-[#191919] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {planned.title}
                  </span>
                  <Badge variant="neutral">{planned.status}</Badge>
                </div>
                <p className="mt-1 text-[11px] leading-4 text-[#a3a3a3]">
                  {planned.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
