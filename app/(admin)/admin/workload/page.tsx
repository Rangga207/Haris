import React from "react";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { WorkloadView } from "@/components/features/workload-view";
import { STRINGS } from "@/lib/constants/strings";

export default async function TechnicianWorkloadPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.ADMIN && session.role !== Role.UNIT_HEAD)) {
    redirect("/login");
  }

  return (
    <AppShell user={session} pageTitle={STRINGS.nav.workload}>
      <WorkloadView />
    </AppShell>
  );
}
