import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExecutiveRoleDetailClient } from "@/components/executives/executive-role-detail";
import { ACTIVE_EXECUTIVE_ROLE_IDS } from "@/lib/constants/cofoundx";
import type { ActiveExecutiveRole } from "@/types/cofoundx";

export function generateStaticParams() {
  return ACTIVE_EXECUTIVE_ROLE_IDS.map((role) => ({ role }));
}

export default async function ExecutiveRoleDetailPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const normalizedRole = role.toLowerCase() as ActiveExecutiveRole;

  if (!ACTIVE_EXECUTIVE_ROLE_IDS.includes(normalizedRole)) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-8 text-xs text-[#667085]">
          Loading executive perspective...
        </div>
      }
    >
      <ExecutiveRoleDetailClient role={normalizedRole} />
    </Suspense>
  );
}
