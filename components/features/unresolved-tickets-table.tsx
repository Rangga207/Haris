import React from "react";
import Link from "next/link";
import { Priority, TicketStatus } from "@prisma/client";
import { PriorityChip } from "../ui/priority-chip";
import { StatusChip } from "../ui/status-chip";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { Clock, ExternalLink } from "lucide-react";

interface UnresolvedTicket {
  id: string;
  ticketNo: string;
  description: string;
  priority: Priority;
  status: TicketStatus;
  createdAt: string | Date;
  targetDate?: string | Date | null;
  isOverdue?: boolean;
  ageDays: number;
  ageHours: number;
  reporter: { name: string };
  assignee?: { name: string; specialization?: string | null } | null;
  building: { code: string };
  room: { name: string };
  category: { name: string };
}

export function UnresolvedTicketsTable({
  tickets,
}: {
  tickets: UnresolvedTicket[];
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 py-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-burgundy" aria-hidden="true" />
          <CardTitle id="unresolved-table-heading" className="text-sm font-semibold text-ink">
            Unresolved & Overdue Queue ({tickets.length})
          </CardTitle>
        </div>
        <span className="text-xs text-muted">Ordered by priority, oldest first</span>
      </CardHeader>

      <CardContent className="p-0">
        {tickets.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            All active facility tickets are resolved or closed.
          </div>
        ) : (
          <>
            {/* Desktop Semantic Table */}
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="unresolved-table-heading"
              className="hidden md:block cf-table-region"
            >
              <table className="min-w-full divide-y divide-borderline text-xs">
                <caption className="visually-hidden">
                  Unresolved and overdue facility tickets awaiting completion
                </caption>
                <thead className="bg-ivory/70 sticky top-0 z-10">
                  <tr className="text-left font-semibold text-ink">
                    <th scope="col" className="px-4 py-3">Ticket ID</th>
                    <th scope="col" className="px-4 py-3">Age</th>
                    <th scope="col" className="px-4 py-3">Priority</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Category & Area</th>
                    <th scope="col" className="px-4 py-3">Assignee</th>
                    <th scope="col" className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderline bg-parchment">
                  {tickets.slice(0, 15).map((t) => (
                    <tr key={t.id} className="hover:bg-ivory/50 transition-colors">
                      <td className="px-4 py-3.5 font-mono font-bold text-burgundy whitespace-nowrap tabular-nums">
                        {t.ticketNo}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-sm font-semibold border ${
                            t.ageDays >= 3
                              ? "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border"
                              : t.ageDays >= 1
                              ? "bg-semantic-amber-light text-[#6B440E] border-semantic-amber-border"
                              : "bg-ivory text-ink border-borderline"
                          }`}
                        >
                          {t.ageDays > 0 ? `${t.ageDays}d old` : `${t.ageHours}h old`}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <PriorityChip priority={t.priority} isOverdue={t.isOverdue} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusChip status={t.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-ink block">
                          {t.category.name}
                        </span>
                        <span className="text-muted text-[11px]">
                          {t.building.code} — {t.room.name}
                        </span>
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
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Link
                          href={`/tickets/${t.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-burgundy hover:underline"
                        >
                          <span>Inspect</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-borderline md:hidden bg-parchment">
              {tickets.slice(0, 15).map((t) => (
                <div key={t.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-burgundy tabular-nums">
                      {t.ticketNo}
                    </span>
                    <StatusChip status={t.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityChip priority={t.priority} isOverdue={t.isOverdue} />
                    <span className="text-muted tabular-nums">
                      • {t.ageDays > 0 ? `${t.ageDays}d old` : `${t.ageHours}h old`}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">{t.category.name}</p>
                    <p className="text-muted">
                      {t.building.code} — {t.room.name} • {t.assignee?.name || "Unassigned"}
                    </p>
                  </div>
                  <Link
                    href={`/tickets/${t.id}`}
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-sm bg-paper hover:bg-ivory text-ink font-semibold border border-borderline"
                  >
                    <span>Inspect Ticket</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
