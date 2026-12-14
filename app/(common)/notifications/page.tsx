import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { NotificationsView } from "@/components/features/notifications-view";

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <AppShell user={session} pageTitle="Notifications">
      <NotificationsView userRole={session.role} />
    </AppShell>
  );
}
