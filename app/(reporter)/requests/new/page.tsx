import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { NewRequestForm } from "@/components/features/new-request-form";
import { STRINGS } from "@/lib/constants/strings";

export default async function NewRequestPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <AppShell user={session} pageTitle={STRINGS.requestForm.title}>
      <NewRequestForm />
    </AppShell>
  );
}
