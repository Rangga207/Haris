import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { MasterDataManager } from "@/components/features/master-data-manager";

export default async function MasterDataPage() {
  const session = await getSession();
  if (!session || session.role !== Role.ADMIN) {
    redirect("/login");
  }

  const [buildings, rooms, categories] = await Promise.all([
    db.building.findMany({
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        _count: { select: { rooms: true, tickets: true } },
      },
    }),
    db.room.findMany({
      orderBy: [{ building: { code: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        buildingId: true,
        name: true,
        floor: true,
        building: { select: { id: true, code: true, name: true } },
        _count: { select: { tickets: true } },
      },
    }),
    db.category.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        defaultPriority: true,
        isActive: true,
        _count: { select: { tickets: true } },
      },
    }),
  ]);

  return (
    <AppShell user={session} pageTitle="Master Data Management">
      <MasterDataManager
        initialBuildings={buildings}
        initialCategories={categories}
        initialRooms={rooms}
      />
    </AppShell>
  );
}
