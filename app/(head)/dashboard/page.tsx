import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, TicketStatus, Priority } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { DashboardCharts } from "@/components/features/dashboard-charts";
import { UnresolvedTicketsTable } from "@/components/features/unresolved-tickets-table";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { TERMINAL_STATUSES } from "@/lib/ticket-state";
import { isOverdue } from "@/lib/overdue";
import { Download, CalendarDays } from "lucide-react";
import { format, subDays } from "date-fns";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.UNIT_HEAD && session.role !== Role.ADMIN)) {
    redirect("/login");
  }

  const now = new Date();
  const nonActive = [TicketStatus.RESOLVED, ...TERMINAL_STATUSES];
  const windowStart = subDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), 13);

  const [
    totalCount,
    openCount,
    overdueCount,
    criticalCount,
    feedbackAgg,
    statusGroups,
    priorityGroups,
    buildings,
    categories,
    technicians,
    recentTickets,
    unresolvedTickets,
  ] = await Promise.all([
    db.ticket.count(),
    db.ticket.count({ where: { status: { notIn: nonActive } } }),
    db.ticket.count({
      where: {
        targetDate: { lt: now },
        status: { notIn: nonActive },
      },
    }),
    db.ticket.count({
      where: {
        priority: Priority.CRITICAL,
        status: { notIn: nonActive },
      },
    }),
    db.feedback.aggregate({
      _avg: { rating: true },
      _count: { _all: true },
    }),
    db.ticket.groupBy({ by: ["status"], _count: { _all: true } }),
    db.ticket.groupBy({ by: ["priority"], _count: { _all: true } }),
    db.building.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        _count: { select: { tickets: true } },
      },
      orderBy: { code: "asc" },
    }),
    db.category.findMany({
      select: {
        id: true,
        name: true,
        _count: { select: { tickets: true } },
      },
      orderBy: { name: "asc" },
    }),
    db.user.findMany({
      where: { role: Role.TECHNICIAN, isActive: true },
      select: {
        id: true,
        name: true,
        specialization: true,
        assignedTickets: {
          where: { status: { notIn: nonActive } },
          select: { id: true, priority: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    db.ticket.findMany({
      where: {
        OR: [{ createdAt: { gte: windowStart } }, { resolvedAt: { gte: windowStart } }],
      },
      select: { createdAt: true, resolvedAt: true },
    }),
    db.ticket.findMany({
      where: { status: { notIn: nonActive } },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
      take: 20,
      include: {
        reporter: { select: { name: true } },
        assignee: { select: { name: true, specialization: true } },
        building: { select: { code: true } },
        room: { select: { name: true } },
        category: { select: { name: true } },
      },
    }),
  ]);

  const statusMap: Record<string, number> = {};
  for (const s of statusGroups) statusMap[s.status] = s._count._all;

  const priorityMap: Record<string, number> = {};
  for (const p of priorityGroups) priorityMap[p.priority] = p._count._all;

  const buildingDistribution = buildings
    .map((b) => ({
      id: b.id,
      name: b.code,
      fullName: b.name,
      count: b._count.tickets,
    }))
    .sort((a, b) => b.count - a.count);

  const categoryDistribution = categories
    .map((c) => ({
      id: c.id,
      name: c.name,
      count: c._count.tickets,
    }))
    .sort((a, b) => b.count - a.count);

  const technicianWorkload = technicians.map((tech) => ({
    id: tech.id,
    name: tech.name,
    specialization: tech.specialization || "general",
    activeCount: tech.assignedTickets.length,
    criticalCount: tech.assignedTickets.filter((t) => t.priority === Priority.CRITICAL).length,
  }));

  // Build 14-day daily Created vs Resolved time series from real timestamps
  const dailyMap = new Map<string, { dateKey: string; label: string; created: number; resolved: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = subDays(now, i);
    const key = format(d, "yyyy-MM-dd");
    dailyMap.set(key, {
      dateKey: key,
      label: format(d, "MMM d"),
      created: 0,
      resolved: 0,
    });
  }
  for (const t of recentTickets) {
    const createdKey = format(new Date(t.createdAt), "yyyy-MM-dd");
    const cEntry = dailyMap.get(createdKey);
    if (cEntry) cEntry.created += 1;
    if (t.resolvedAt) {
      const resolvedKey = format(new Date(t.resolvedAt), "yyyy-MM-dd");
      const rEntry = dailyMap.get(resolvedKey);
      if (rEntry) rEntry.resolved += 1;
    }
  }
  const dailyTrend = Array.from(dailyMap.values());

  const enrichedUnresolved = unresolvedTickets.map((t) => {
    const ageHours = Math.floor(
      (now.getTime() - new Date(t.createdAt).getTime()) / (1000 * 60 * 60)
    );
    const ageDays = Math.floor(ageHours / 24);
    return {
      ...t,
      ageDays,
      ageHours,
      isOverdue: isOverdue(t.targetDate, t.status, now),
    };
  });

  const avgRatingValue = feedbackAgg._avg.rating;

  return (
    <AppShell user={session} pageTitle="Overview">
      <div className="space-y-6 sm:space-y-8">
        {/* Executive Dark Espresso KPI Band */}
        <section
          aria-label="Facility KPIs"
          className="rounded-md bg-espresso text-paper border border-espresso-light shadow-editorial-lg overflow-hidden cf-animate-enter"
        >
          <div className="px-5 py-5 sm:px-6 sm:py-6 border-b border-white/15 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone">
                <span className="w-1.5 h-1.5 rounded-full bg-semantic-green" aria-hidden="true" />
                Live Campus Snapshot
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-paper">
                Facilities{" "}
                <span className="font-serif italic font-normal text-stone">
                  Overview
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-stone/90 max-w-xl">
                Click any chart slice or building below to jump straight into matching tickets.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/15 bg-white/5 text-[11px] font-medium text-stone tabular-nums">
                <CalendarDays className="w-3.5 h-3.5 text-stone" aria-hidden="true" />
                {format(now, "EEE, d MMM · HH:mm")}
              </span>
              <a
                href="/api/reports/export"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-paper hover:bg-ivory text-ink border border-borderline text-xs font-semibold shadow-sm transition-all active:scale-[0.985] w-full sm:w-auto min-h-[40px]"
              >
                <Download className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
            </div>
          </div>

          {/* 2x2 Mobile / 4-Column Desktop Hairline KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-white/15">
            <div className="p-4 sm:p-6 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone block">
                Open Issues
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <AnimatedNumber
                  value={openCount}
                  className="font-serif text-3xl sm:text-4xl text-paper tabular-nums leading-none"
                />
                <span className="text-[11px] sm:text-xs text-stone tabular-nums">
                  / {totalCount} logged
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-stone/80">Needs completion</p>
            </div>

            <div className="p-4 sm:p-6 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone block">
                Past Deadline
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <AnimatedNumber
                  value={overdueCount}
                  className={`font-serif text-3xl sm:text-4xl tabular-nums leading-none ${
                    overdueCount > 0 ? "text-[#F29C96]" : "text-paper"
                  }`}
                />
                {overdueCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wide bg-semantic-red text-paper">
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-paper cf-pulse-urgent" />
                    Late
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-stone/80">Overdue SLA</p>
            </div>

            <div className="p-4 sm:p-6 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone block">
                Critical Safety
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <AnimatedNumber
                  value={criticalCount}
                  className="font-serif text-3xl sm:text-4xl text-paper tabular-nums leading-none"
                />
                <span className="text-[11px] sm:text-xs text-stone">30m SLA</span>
              </div>
              <p className="text-[11px] sm:text-xs text-stone/80">Priority-1 alerts</p>
            </div>

            <div className="p-4 sm:p-6 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-stone block">
                Campus Rating
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                {avgRatingValue ? (
                  <AnimatedNumber
                    value={avgRatingValue}
                    decimals={1}
                    className="font-serif text-3xl sm:text-4xl text-paper tabular-nums leading-none"
                  />
                ) : (
                  <span className="font-serif text-3xl sm:text-4xl text-paper leading-none">
                    —
                  </span>
                )}
                <span className="text-[11px] sm:text-xs text-stone tabular-nums">
                  / 5.0 ({feedbackAgg._count._all})
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-stone/80">User feedback</p>
            </div>
          </div>
        </section>

        {/* Functional Interactive Charts */}
        <DashboardCharts
          statusDistribution={statusMap}
          priorityDistribution={priorityMap}
          buildingDistribution={buildingDistribution}
          categoryDistribution={categoryDistribution}
          technicianWorkload={technicianWorkload}
          dailyTrend={dailyTrend}
        />

        {/* Unresolved & Overdue Audit Table */}
        <UnresolvedTicketsTable tickets={enrichedUnresolved as any} />
      </div>
    </AppShell>
  );
}
