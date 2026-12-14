import React from "react";
import { format } from "date-fns";
import { StatusChip } from "../ui/status-chip";
import { TicketStatus, Role } from "@prisma/client";
import { Clock } from "lucide-react";
import { STRINGS } from "@/lib/constants/strings";

export interface StatusHistoryItem {
  id: string;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus;
  note: string | null;
  createdAt: string | Date;
  changedBy: {
    id: string;
    name: string;
    role: Role;
  };
}

export function Timeline({ history }: { history: StatusHistoryItem[] }) {
  if (!history || history.length === 0) {
    return (
      <div className="text-xs text-muted py-4 italic">
        No status history recorded yet.
      </div>
    );
  }

  return (
    <ol className="relative pl-6 space-y-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-borderline">
      {history.map((item, index) => {
        const isLatest = index === history.length - 1;

        return (
          <li key={item.id} className="relative group">
            {/* Timeline anchor node */}
            <span
              aria-hidden="true"
              className={`absolute -left-6 top-2 w-3.5 h-3.5 rounded-full border-2 border-paper transition-colors ${
                isLatest
                  ? "bg-burgundy ring-4 ring-stone/35"
                  : "bg-stone group-hover:bg-burgundy"
              }`}
            />

            <div className="bg-parchment border border-borderline rounded-sm p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink">
                    {item.changedBy.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-medium bg-ivory border border-borderline text-muted">
                    {STRINGS.roles[item.changedBy.role] || item.changedBy.role}
                  </span>
                </div>

                <div className="flex items-center gap-1 text-muted text-[11px] tabular-nums">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  <time dateTime={new Date(item.createdAt).toISOString()}>
                    {format(new Date(item.createdAt), "MMM d, yyyy HH:mm")}
                  </time>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {item.fromStatus && (
                  <>
                    <StatusChip status={item.fromStatus} />
                    <span className="text-muted" aria-hidden="true">
                      →
                    </span>
                  </>
                )}
                <StatusChip status={item.toStatus} />
              </div>

              {item.note && (
                <p className="text-ink text-xs pt-2 border-t border-borderline whitespace-pre-wrap leading-relaxed">
                  {item.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
