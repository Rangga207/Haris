import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { UsersManager } from "@/components/features/users-manager";

export default async function UsersDirectoryPage() {
  const session = await getSession();
  if (!session || session.role !== Role.ADMIN) {
    redirect("/login");
  }

  const users = await db.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      specialization: true,
      isActive: true,
      _count: {
        select: {
          reportedTickets: true,
          assignedTickets: true,
        },
      },
    },
  });

  return (
    <AppShell user={session} pageTitle="User Directory">
      <UsersManager initialUsers={users} currentUserId={session.userId} />
    </AppShell>
  );
}
