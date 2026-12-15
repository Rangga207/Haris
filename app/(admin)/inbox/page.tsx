import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, TicketStatus, Priority } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { STRINGS } from "@/lib/constants/strings";
import { StatusChip } from "@/components/ui/status-chip";
import { PriorityChip } from "@/components/ui/priority-chip";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Search, AlertCircle, ExternalLink, PlusCircle, SlidersHorizontal, MapPin } from "lucide-react";
import { isOverdue } from "@/lib/overdue";
import { TERMINAL_STATUSES } from "@/lib/ticket-state";
import { format } from "date-fns";

export default async function AdminInboxPage({
  searchParams,
}: {
  searchParams: {
    status?: string;
    priority?: string;
    category?: string;
    building?: string;
    search?: string;
    overdue?: string;
  };
}) {
  const session = await getSession();
  if (!session || (session.role !== Role.ADMIN && session.role !== Role.UNIT_HEAD)) {
    redirect("/login");
  }

  const { status, priority, category, building, search, overdue } = searchParams;

  const where: any = {};
  if (status && Object.values(TicketStatus).includes(status as TicketStatus)) {
    where.status = status as TicketStatus;
  }
  if (priority && Object.values(Priority).includes(priority as Priority)) {
    where.priority = priority as Priority;
  }
  if (category) {
    where.categoryId = category;
  }
  if (building) {
    where.buildingId = building;
  }
  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { ticketNo: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { reporter: { name: { contains: term, mode: "insensitive" } } },
    ];
  }
  const now = new Date();
  if (overdue === "true") {
    where.targetDate = { lt: now };
    where.status = { notIn: [TicketStatus.RESOLVED, ...TERMINAL_STATUSES] };
  }

  const [
    categories,
    buildings,
    tickets,
    submittedCount,
    criticalOpenCount,
    overdueOpenCount,
  ] = await Promise.all([
    db.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.building.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
    db.ticket.findMany({
      where,
      orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
      include: {
        reporter: { select: { name: true, email: true } },
        assignee: { select: { name: true, specialization: true } },
        building: { select: { code: true, name: true } },
        room: { select: { name: true, floor: true } },
        category: { select: { name: true } },
      },
    }),
    db.ticket.count({ where: { status: TicketStatus.SUBMITTED } }),
    db.ticket.count({
      where: {
        priority: Priority.CRITICAL,
        status: { notIn: [TicketStatus.RESOLVED, ...TERMINAL_STATUSES] },
      },
    }),
    db.ticket.count({
      where: {
        targetDate: { lt: now },
        status: { notIn: [TicketStatus.RESOLVED, ...TERMINAL_STATUSES] },
      },
    }),
  ]);

  const isAdmin = session.role === Role.ADMIN;
  const hasAdvancedFilter = Boolean(status || priority || building || category || overdue === "true");

  return (
    <AppShell user={session} pageTitle={STRINGS.adminInbox.title}>
      <div className="space-y-5 sm:space-y-6">
        {/* Clean Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-borderline pb-5 cf-animate-enter">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              {isAdmin ? "Dispatcher Operations" : "Oversight Queue"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink mt-1">
              {STRINGS.adminInbox.title}
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Review incoming complaints, set priorities, and assign technicians quickly.
            </p>
          </div>

          {isAdmin && (
            <Link
              href="/tickets/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-burgundy hover:bg-burgundy-hover text-paper text-xs font-semibold shadow-sm transition-all active:scale-[0.985] w-full sm:w-auto min-h-[42px]"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              <span>{STRINGS.adminInbox.createOnBehalf}</span>
            </Link>
          )}
        </div>

        {/* Interactive Triage Quick-Filter Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 cf-animate-enter cf-animate-delay-1">
          <Link
            href="/inbox"
            className={`cf-card-interactive p-3.5 sm:p-4 rounded-md border ${
              !hasAdvancedFilter && !search
                ? "border-espresso bg-parchment"
                : "border-borderline bg-paper"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Showing
            </span>
            <AnimatedNumber
              value={tickets.length}
              className="font-serif text-3xl text-ink tabular-nums mt-1 block"
            />
            <span className="text-[11px] text-muted mt-0.5 block">All matching tickets</span>
          </Link>

          <Link
            href="/inbox?status=SUBMITTED"
            className={`cf-card-interactive p-3.5 sm:p-4 rounded-md border ${
              status === TicketStatus.SUBMITTED
                ? "border-burgundy bg-parchment ring-1 ring-burgundy/20"
                : "border-borderline bg-paper"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Needs Triage
            </span>
            <AnimatedNumber
              value={submittedCount}
              className="font-serif text-3xl text-burgundy tabular-nums mt-1 block"
            />
            <span className="text-[11px] text-muted mt-0.5 block">Waiting assignment</span>
          </Link>

          <Link
            href="/inbox?priority=CRITICAL"
            className={`cf-card-interactive p-3.5 sm:p-4 rounded-md border ${
              priority === Priority.CRITICAL
                ? "border-semantic-red bg-semantic-red-light/50"
                : "border-borderline bg-paper"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Critical
            </span>
            <AnimatedNumber
              value={criticalOpenCount}
              className="font-serif text-3xl text-semantic-red tabular-nums mt-1 block"
            />
            <span className="text-[11px] text-muted mt-0.5 block">Priority-1 hazards</span>
          </Link>

          <Link
            href="/inbox?overdue=true"
            className={`cf-card-interactive p-3.5 sm:p-4 rounded-md border ${
              overdue === "true"
                ? "border-semantic-red bg-semantic-red-light/50"
                : "border-borderline bg-paper"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
              Past Deadline
            </span>
            <AnimatedNumber
              value={overdueOpenCount}
              className="font-serif text-3xl text-semantic-red tabular-nums mt-1 block"
            />
            <span className="text-[11px] text-muted mt-0.5 block">Overdue SLA</span>
          </Link>
        </div>

        {/* Streamlined Search + Expandable Filter Controls */}
        <Card className="p-3.5 sm:p-4 cf-animate-enter cf-animate-delay-2">
          <form method="GET" className="space-y-3">
            {/* Primary Row: Search + Quick Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 relative">
                <label htmlFor="inbox-search" className="visually-hidden">
                  Search tickets
                </label>
                <Search
                  className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="inbox-search"
                  type="text"
                  name="search"
                  defaultValue={search || ""}
                  placeholder={STRINGS.adminInbox.searchPlaceholder}
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm rounded-sm border border-borderline bg-parchment focus:border-burgundy focus:outline-none text-ink placeholder:text-taupe/70"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-sm bg-burgundy text-paper text-xs font-semibold hover:bg-burgundy-hover transition-colors"
                >
                  Search & Filter
                </button>
                {(hasAdvancedFilter || search) && (
                  <Link
                    href="/inbox"
                    className="min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-sm bg-ivory text-ink border border-borderline text-xs font-medium hover:bg-stone/25 transition-colors"
                  >
                    Reset
                  </Link>
                )}
              </div>
            </div>

            {/* Clean Collapsible / Always-Accessible Filters */}
            <details open={hasAdvancedFilter} className="group">
              <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 text-xs font-semibold text-burgundy hover:underline select-none py-1">
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {hasAdvancedFilter ? "Refine filters (active)" : "Filter by status, priority, building, or category"}
                </span>
              </summary>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-3 border-t border-borderline mt-2">
                <div>
                  <label htmlFor="inbox-status" className="block text-[11px] font-medium text-muted mb-1">
                    Status
                  </label>
                  <select
                    id="inbox-status"
                    name="status"
                    defaultValue={status || ""}
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-sm border border-borderline bg-parchment text-ink focus:border-burgundy"
                  >
                    <option value="">{STRINGS.adminInbox.allStatuses}</option>
                    {Object.values(TicketStatus).map((st) => (
                      <option key={st} value={st}>
                        {STRINGS.status[st] || st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inbox-priority" className="block text-[11px] font-medium text-muted mb-1">
                    Priority
                  </label>
                  <select
                    id="inbox-priority"
                    name="priority"
                    defaultValue={priority || ""}
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-sm border border-borderline bg-parchment text-ink focus:border-burgundy"
                  >
                    <option value="">{STRINGS.adminInbox.allPriorities}</option>
                    {Object.values(Priority).map((p) => (
                      <option key={p} value={p}>
                        {STRINGS.priority[p] || p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inbox-building" className="block text-[11px] font-medium text-muted mb-1">
                    Building
                  </label>
                  <select
                    id="inbox-building"
                    name="building"
                    defaultValue={building || ""}
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-sm border border-borderline bg-parchment text-ink focus:border-burgundy"
                  >
                    <option value="">{STRINGS.adminInbox.allBuildings}</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inbox-category" className="block text-[11px] font-medium text-muted mb-1">
                    Category
                  </label>
                  <select
                    id="inbox-category"
                    name="category"
                    defaultValue={category || ""}
                    className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-sm border border-borderline bg-parchment text-ink focus:border-burgundy"
                  >
                    <option value="">{STRINGS.adminInbox.allCategories}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <Link
                    href={overdue === "true" ? "/inbox" : "/inbox?overdue=true"}
                    className={`w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors border ${
                      overdue === "true"
                        ? "bg-semantic-red text-paper border-semantic-red"
                        : "bg-semantic-red-light text-[#7D1F19] hover:bg-semantic-red-border/40 border-semantic-red-border"
                    }`}
                  >
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{STRINGS.adminInbox.overdueOnly}</span>
                  </Link>
                </div>
              </div>
            </details>
          </form>
        </Card>

        {/* Tickets Results */}
        {tickets.length === 0 ? (
          <EmptyState
            title={STRINGS.adminInbox.emptyTitle}
            description={STRINGS.adminInbox.emptySubtitle}
            action={
              <Link
                href="/inbox"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-burgundy text-paper text-sm font-medium hover:bg-burgundy-hover"
              >
                {STRINGS.common.reset}
              </Link>
            }
          />
        ) : (
          <div>
            {/* Compact Desktop Operations Table */}
            <div
              tabIndex={0}
              role="region"
              aria-label="Facility ticket inbox table"
              className="hidden lg:block cf-table-region rounded-md border border-borderline bg-parchment shadow-editorial"
            >
              <table className="min-w-full divide-y divide-borderline text-xs">
                <caption className="visually-hidden">
                  All facility tickets ordered by priority and recency
                </caption>
                <thead className="bg-ivory/80 sticky top-0 z-10">
                  <tr>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Ticket No
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Priority
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Issue Summary
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Location
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Assignee
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Submitted
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-right font-semibold text-ink uppercase tracking-wider text-[11px]">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderline bg-parchment">
                  {tickets.map((t) => {
                    const overdueItem = isOverdue(t.targetDate, t.status, now);
                    return (
                      <tr
                        key={t.id}
                        className={`hover:bg-ivory/70 transition-colors ${
                          overdueItem ? "bg-semantic-red-light/25" : ""
                        }`}
                      >
                        <td className="px-4 py-3.5 font-mono font-bold text-burgundy whitespace-nowrap tabular-nums">
                          {t.ticketNo}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <PriorityChip priority={t.priority} isOverdue={overdueItem} />
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusChip status={t.status} />
                        </td>
                        <td className="px-4 py-3.5 max-w-xs">
                          <span className="font-semibold text-ink block truncate">
                            {t.category.name}
                          </span>
                          <span className="text-muted block truncate">{t.description}</span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-muted">
                          <span className="font-semibold text-ink block">{t.building.code}</span>
                          <span>{t.room.name}</span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {t.assignee ? (
                            <div>
                              <span className="font-medium text-ink block">
                                {t.assignee.name}
                              </span>
                              <span className="text-[11px] text-muted capitalize">
                                {t.assignee.specialization || "General"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted italic">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-muted">
                          <span className="font-medium text-ink block">{t.reporter.name}</span>
                          <span className="text-[11px] tabular-nums">
                            {format(new Date(t.createdAt), "MMM d, HH:mm")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <Link
                            href={`/tickets/${t.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-burgundy hover:underline"
                          >
                            <span>{isAdmin ? "Triage" : "Inspect"}</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Interactive Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:hidden">
              {tickets.map((t) => {
                const overdueItem = isOverdue(t.targetDate, t.status, now);
                return (
                  <Card
                    key={t.id}
                    className={`cf-card-interactive p-4 space-y-3 ${
                      overdueItem ? "border-semantic-red-border bg-parchment" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-burgundy text-sm tabular-nums">
                        {t.ticketNo}
                      </span>
                      <StatusChip status={t.status} />
                    </div>

                    <div className="space-y-1.5">
                      <PriorityChip priority={t.priority} isOverdue={overdueItem} />
                      <h2 className="font-semibold text-ink text-sm">{t.category.name}</h2>
                      <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                        {t.description}
                      </p>
                    </div>

                    <div className="text-xs text-muted pt-2.5 border-t border-borderline flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        <MapPin className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                        {t.building.code} • {t.room.name}
                      </span>
                      <span>{t.assignee?.name || "Unassigned"}</span>
                    </div>

                    <Link
                      href={`/tickets/${t.id}`}
                      className="flex items-center justify-center gap-1.5 w-full min-h-[42px] py-2 px-3 rounded-sm bg-espresso hover:bg-burgundy text-xs font-semibold text-paper transition-colors"
                    >
                      <span>{isAdmin ? "Review & Dispatch" : "Inspect Ticket"}</span>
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
