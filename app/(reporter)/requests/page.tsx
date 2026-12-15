import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppShell } from "@/components/layout/app-shell";
import { STRINGS } from "@/lib/constants/strings";
import { StatusChip } from "@/components/ui/status-chip";
import { PriorityChip } from "@/components/ui/priority-chip";
import { TicketProgressStepper } from "@/components/ui/ticket-progress-stepper";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PlusCircle, ExternalLink, MapPin } from "lucide-react";
import { TicketStatus } from "@prisma/client";
import { isOverdue } from "@/lib/overdue";
import { format } from "date-fns";

export default async function MyRequestsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const statusFilter = searchParams.status as TicketStatus | undefined;

  const baseWhere = { reporterId: session.userId };
  const where: any = { ...baseWhere };
  if (statusFilter && Object.values(TicketStatus).includes(statusFilter)) {
    where.status = statusFilter;
  }

  const [tickets, allReporterTickets] = await Promise.all([
    db.ticket.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true } },
        building: { select: { code: true, name: true } },
        room: { select: { name: true, floor: true } },
      },
    }),
    db.ticket.findMany({
      where: baseWhere,
      select: { status: true },
    }),
  ]);

  const now = new Date();
  const countMap: Record<string, number> = {};
  for (const t of allReporterTickets) {
    countMap[t.status] = (countMap[t.status] || 0) + 1;
  }

  return (
    <AppShell user={session} pageTitle={STRINGS.myRequests.title}>
      <div className="space-y-5 sm:space-y-6">
        {/* Welcoming Action Header */}
        <div className="rounded-md bg-espresso text-paper p-5 sm:p-6 shadow-editorial-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 cf-animate-enter">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone">
              Campus Service Desk
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-paper">
              {STRINGS.myRequests.title}
            </h1>
            <p className="text-xs sm:text-sm text-stone/90">
              See live repair progress, reply to technician questions, or log a new campus issue.
            </p>
          </div>

          <Link
            href="/requests/new"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-paper hover:bg-ivory text-espresso text-xs sm:text-sm font-semibold shadow-sm transition-all active:scale-[0.985] w-full sm:w-auto min-h-[44px] flex-shrink-0"
          >
            <PlusCircle className="w-4 h-4 text-burgundy" aria-hidden="true" />
            <span>Report an Issue</span>
          </Link>
        </div>

        {/* Horizontal Touch-Scrollable Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 cf-animate-enter cf-animate-delay-1">
          <Link
            href="/requests"
            className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border min-h-[36px] inline-flex items-center ${
              !statusFilter
                ? "bg-espresso text-paper border-espresso shadow-sm"
                : "bg-paper text-ink border-borderline hover:bg-ivory"
            }`}
          >
            All ({allReporterTickets.length})
          </Link>

          {[
            TicketStatus.SUBMITTED,
            TicketStatus.ASSIGNED,
            TicketStatus.IN_PROGRESS,
            TicketStatus.ON_HOLD,
            TicketStatus.RESOLVED,
            TicketStatus.CLOSED,
          ].map((st) => (
            <Link
              key={st}
              href={`/requests?status=${st}`}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border min-h-[36px] inline-flex items-center ${
                statusFilter === st
                  ? "bg-burgundy text-paper border-burgundy shadow-sm"
                  : "bg-paper text-ink border-borderline hover:bg-ivory"
              }`}
            >
              {STRINGS.status[st]}
              {countMap[st] ? ` (${countMap[st]})` : ""}
            </Link>
          ))}
        </div>

        {/* Tickets Content: Table on Desktop, Progress Cards on Mobile */}
        {tickets.length === 0 ? (
          <EmptyState
            title={STRINGS.myRequests.emptyTitle}
            description={STRINGS.myRequests.emptySubtitle}
            action={
              <Link
                href="/requests/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-sm bg-burgundy text-paper text-xs font-semibold hover:bg-burgundy-hover"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                {STRINGS.myRequests.createFirstButton}
              </Link>
            }
          />
        ) : (
          <div>
            {/* Desktop Table */}
            <div
              tabIndex={0}
              role="region"
              aria-label="My submitted facility requests"
              className="hidden md:block cf-table-region rounded-md border border-borderline bg-parchment shadow-editorial"
            >
              <table className="min-w-full divide-y divide-borderline text-xs">
                <caption className="visually-hidden">
                  Your submitted facility complaints and current resolution status
                </caption>
                <thead className="bg-ivory/80 sticky top-0 z-10">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      {STRINGS.myRequests.ticketId}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Issue & Location
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Progress
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      {STRINGS.myRequests.priority}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      {STRINGS.myRequests.status}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Submitted
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold text-ink uppercase tracking-wider text-[11px]">
                      {STRINGS.myRequests.actions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderline bg-parchment">
                  {tickets.map((t) => {
                    const overdue = isOverdue(t.targetDate, t.status, now);
                    return (
                      <tr key={t.id} className="hover:bg-ivory/60 transition-colors">
                        <td className="px-5 py-4 whitespace-nowrap font-mono font-bold text-burgundy tabular-nums">
                          {t.ticketNo}
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-semibold text-ink block">{t.category.name}</span>
                          <span className="text-muted">
                            {t.building.code} — {t.room.name}
                          </span>
                        </td>
                        <td className="px-5 py-4 min-w-[160px]">
                          <TicketProgressStepper status={t.status} compact />
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <PriorityChip priority={t.priority} isOverdue={overdue} />
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <StatusChip status={t.status} />
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-muted tabular-nums">
                          {format(new Date(t.createdAt), "MMM d, yyyy")}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right">
                          <Link
                            href={`/requests/${t.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-burgundy hover:underline"
                          >
                            <span>Track</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards with Visual Stepper */}
            <div className="grid grid-cols-1 gap-3.5 md:hidden">
              {tickets.map((t) => {
                const overdue = isOverdue(t.targetDate, t.status, now);
                return (
                  <Card key={t.id} className="cf-card-interactive p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-burgundy text-sm tabular-nums">
                        {t.ticketNo}
                      </span>
                      <StatusChip status={t.status} />
                    </div>

                    <div>
                      <h2 className="font-semibold text-ink text-base">{t.category.name}</h2>
                      <p className="text-xs text-muted mt-0.5 line-clamp-2 leading-relaxed">
                        {t.description}
                      </p>
                    </div>

                    <TicketProgressStepper status={t.status} />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-2.5 border-t border-borderline">
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        <MapPin className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                        {t.building.code} • {t.room.name}
                      </span>
                      <PriorityChip priority={t.priority} isOverdue={overdue} />
                    </div>

                    <Link
                      href={`/requests/${t.id}`}
                      className="flex items-center justify-center gap-1.5 w-full min-h-[42px] py-2 px-3 rounded-sm bg-espresso hover:bg-burgundy text-xs font-semibold text-paper transition-colors"
                    >
                      <span>View Timeline & Details</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
