import React from "react";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { TicketDetailView } from "@/components/features/ticket-detail-view";
import { TriagePanel } from "@/components/features/triage-panel";
import { DuplicateSuggestionBanner } from "@/components/features/duplicate-suggestion-banner";
import { calculateSuggestedPriority } from "@/lib/priority";
import { isOverdue } from "@/lib/overdue";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminTicketDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getSession();
  if (!session || (session.role !== Role.ADMIN && session.role !== Role.UNIT_HEAD)) {
    redirect("/login");
  }

  const ticket = await db.ticket.findUnique({
    where: { id: params.id },
    include: {
      reporter: { select: { id: true, name: true, email: true, phone: true } },
      assignee: { select: { id: true, name: true, specialization: true, phone: true } },
      building: { select: { id: true, code: true, name: true } },
      room: { select: { id: true, name: true, floor: true } },
      category: { select: { id: true, name: true, defaultPriority: true } },
      attachments: {
        select: { id: true, fileUrl: true, kind: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: {
        include: { changedBy: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!ticket) {
    notFound();
  }

  const suggestedPriority = calculateSuggestedPriority(
    ticket.category.name,
    ticket.isSafetyHazard
  );

  const enrichedTicket = {
    ...ticket,
    isOverdue: isOverdue(ticket.targetDate, ticket.status),
  };

  return (
    <AppShell user={session} pageTitle={`Ticket ${ticket.ticketNo}`}>
      <div className="space-y-6">
        <div>
          <Link
            href="/inbox"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:text-blue transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Ticket Inbox</span>
          </Link>
        </div>

        <TicketDetailView
          ticket={enrichedTicket as any}
          actionSlot={
            session.role === Role.ADMIN ? (
              <div className="space-y-4">
                {ticket.status === "SUBMITTED" && (
                  <DuplicateSuggestionBanner ticketId={ticket.id} />
                )}
                <TriagePanel
                  ticketId={ticket.id}
                  currentPriority={ticket.priority}
                  suggestedPriority={suggestedPriority}
                  currentStatus={ticket.status}
                  currentAssigneeId={ticket.assigneeId}
                  currentTargetDate={ticket.targetDate}
                />
              </div>
            ) : null
          }
        />
      </div>
    </AppShell>
  );
}
