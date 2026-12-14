import React from "react";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { CreateOnBehalfForm } from "@/components/features/create-on-behalf-form";

export default async function CreateOnBehalfPage() {
  const session = await getSession();
  if (!session || session.role !== Role.ADMIN) {
    redirect("/login");
  }

  return (
    <AppShell user={session} pageTitle="Create Ticket on Behalf">
      <CreateOnBehalfForm />
    </AppShell>
  );
}
