import React from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, TicketStatus } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { StatusChip } from "@/components/ui/status-chip";
import { PriorityChip } from "@/components/ui/priority-chip";
import { TicketProgressStepper } from "@/components/ui/ticket-progress-stepper";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { STRINGS } from "@/lib/constants/strings";
import { isOverdue } from "@/lib/overdue";
import { format } from "date-fns";
import { Wrench, Calendar, ArrowRight, MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function TechnicianJobsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const session = await getSession();
  if (!session || session.role !== Role.TECHNICIAN) {
    redirect("/login");
  }

  const statusFilter = searchParams.status as TicketStatus | undefined;

  const baseWhere = { assigneeId: session.userId };
  const where: any = { ...baseWhere };
  if (statusFilter && Object.values(TicketStatus).includes(statusFilter)) {
    where.status = statusFilter;
  }

  const [jobs, allAssignedJobs] = await Promise.all([
    db.ticket.findMany({
      where,
      orderBy: [{ priority: "asc" }, { targetDate: "asc" }],
      include: {
        category: { select: { name: true } },
        building: { select: { code: true, name: true } },
        room: { select: { name: true, floor: true } },
        reporter: { select: { name: true, phone: true } },
      },
    }),
    db.ticket.findMany({
      where: baseWhere,
      select: { status: true, targetDate: true },
    }),
  ]);

  const now = new Date();
  const inProgressCount = allAssignedJobs.filter((j) => j.status === TicketStatus.IN_PROGRESS).length;
  const onHoldCount = allAssignedJobs.filter((j) => j.status === TicketStatus.ON_HOLD).length;
  const assignedCount = allAssignedJobs.filter((j) => j.status === TicketStatus.ASSIGNED).length;
  const resolvedCount = allAssignedJobs.filter((j) => j.status === TicketStatus.RESOLVED).length;
  const overdueCount = allAssignedJobs.filter((j) => isOverdue(j.targetDate, j.status, now)).length;

  const countByStatus: Record<string, number> = {
    [TicketStatus.ASSIGNED]: assignedCount,
    [TicketStatus.IN_PROGRESS]: inProgressCount,
    [TicketStatus.ON_HOLD]: onHoldCount,
    [TicketStatus.RESOLVED]: resolvedCount,
  };

  return (
    <AppShell user={session} pageTitle="My Jobs">
      <div className="space-y-5 sm:space-y-6">
        {/* Field Operations Header */}
        <div className="border-b border-borderline pb-5 cf-animate-enter">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Technician Field Queue
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight flex items-center gap-2.5 mt-1">
            <Wrench className="w-6 h-6 text-burgundy" aria-hidden="true" />
            My Assigned Jobs
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Sorted by urgency and due date. Tap any card to update status or upload after-fix photos.
          </p>
        </div>

        {/* 2x2 Mobile / 4-col Desktop Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 cf-animate-enter cf-animate-delay-1">
          <div className="p-3.5 sm:p-4 rounded-md border border-borderline bg-paper">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Total Jobs
            </span>
            <AnimatedNumber
              value={allAssignedJobs.length}
              className="font-serif text-3xl text-ink tabular-nums mt-1 block"
            />
          </div>
          <div className="p-3.5 sm:p-4 rounded-md border border-borderline bg-paper">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Fixing Now
            </span>
            <AnimatedNumber
              value={inProgressCount}
              className="font-serif text-3xl text-burgundy tabular-nums mt-1 block"
            />
          </div>
          <div className="p-3.5 sm:p-4 rounded-md border border-borderline bg-paper">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              On Hold
            </span>
            <AnimatedNumber
              value={onHoldCount}
              className="font-serif text-3xl text-semantic-amber tabular-nums mt-1 block"
            />
          </div>
          <div className="p-3.5 sm:p-4 rounded-md border border-borderline bg-paper">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Past Deadline
            </span>
            <AnimatedNumber
              value={overdueCount}
              className={`font-serif text-3xl tabular-nums mt-1 block ${
                overdueCount > 0 ? "text-semantic-red" : "text-ink"
              }`}
            />
          </div>
        </div>

        {/* Horizontal Touch-Friendly Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 cf-animate-enter cf-animate-delay-2">
          <Link
            href="/jobs"
            className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border min-h-[36px] inline-flex items-center ${
              !statusFilter
                ? "bg-espresso text-paper border-espresso shadow-sm"
                : "bg-paper text-ink border-borderline hover:bg-ivory"
            }`}
          >
            All ({allAssignedJobs.length})
          </Link>

          {[
            TicketStatus.ASSIGNED,
            TicketStatus.IN_PROGRESS,
            TicketStatus.ON_HOLD,
            TicketStatus.RESOLVED,
          ].map((st) => (
            <Link
              key={st}
              href={`/jobs?status=${st}`}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border min-h-[36px] inline-flex items-center ${
                statusFilter === st
                  ? "bg-burgundy text-paper border-burgundy shadow-sm"
                  : "bg-paper text-ink border-borderline hover:bg-ivory"
              }`}
            >
              {STRINGS.status[st]} ({countByStatus[st] ?? 0})
            </Link>
          ))}
        </div>

        {/* Jobs Grid */}
        {jobs.length === 0 ? (
          <EmptyState
            title="No jobs matching this filter"
            description="Select All above to view every job assigned to your queue."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {jobs.map((job) => {
              const overdue = isOverdue(job.targetDate, job.status, now);
              return (
                <Card
                  key={job.id}
                  className={`cf-card-interactive p-5 flex flex-col justify-between ${
                    overdue ? "border-l-4 border-l-semantic-red bg-parchment" : ""
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-burgundy text-sm tabular-nums">
                        {job.ticketNo}
                      </span>
                      <StatusChip status={job.status} />
                    </div>

                    <div className="space-y-1.5">
                      <PriorityChip priority={job.priority} isOverdue={overdue} />
                      <h2 className="font-semibold text-ink text-base pt-0.5">
                        {job.category.name}
                      </h2>
                      <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                        {job.description}
                      </p>
                    </div>

                    <TicketProgressStepper status={job.status} compact />

                    <div className="pt-3 border-t border-borderline text-xs text-muted space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-burgundy flex-shrink-0" aria-hidden="true" />
                        <span className="font-semibold text-ink truncate">
                          {job.building.code} — {job.room.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-burgundy flex-shrink-0" aria-hidden="true" />
                        <span>Target:</span>
                        <span
                          className={
                            overdue ? "font-bold text-semantic-red" : "font-semibold text-ink"
                          }
                        >
                          {job.targetDate
                            ? format(new Date(job.targetDate), "MMM d, yyyy")
                            : "No date set"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-borderline">
                    <Link
                      href={`/jobs/${job.id}`}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-sm bg-espresso hover:bg-burgundy text-xs font-semibold text-paper transition-colors"
                    >
                      <span>Open Job Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
