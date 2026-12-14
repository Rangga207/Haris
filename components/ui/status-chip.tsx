import * as React from "react";
import { TicketStatus } from "@prisma/client";
import { cn } from "./button";
import { STRINGS } from "@/lib/constants/strings";

interface StatusChipProps {
  status: TicketStatus;
  className?: string;
}

export function StatusChip({ status, className }: StatusChipProps) {
  const getStyles = (st: TicketStatus) => {
    switch (st) {
      case TicketStatus.SUBMITTED:
        return "bg-ivory text-ink border-stone";
      case TicketStatus.NEEDS_INFO:
      case TicketStatus.ON_HOLD:
        return "bg-semantic-amber-light text-[#6B440E] border-semantic-amber-border";
      case TicketStatus.TRIAGED:
      case TicketStatus.ASSIGNED:
        return "bg-semantic-info-light text-[#1D4263] border-semantic-info-border";
      case TicketStatus.IN_PROGRESS:
        return "bg-burgundy/10 text-burgundy border-burgundy/30 font-semibold";
      case TicketStatus.RESOLVED:
      case TicketStatus.CLOSED:
        return "bg-semantic-green-light text-[#1F4B36] border-semantic-green-border";
      case TicketStatus.REJECTED:
        return "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border";
      case TicketStatus.REOPENED:
        return "bg-semantic-orange-light text-[#7A3510] border-semantic-orange-border";
      case TicketStatus.MERGED:
      case TicketStatus.CANCELLED:
      default:
        return "bg-semantic-slate-light text-ink border-semantic-slate-border";
    }
  };

  const label = STRINGS.status[status] || status;

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-medium border whitespace-nowrap",
        getStyles(status),
        className
      )}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-75"
      />
      {label}
    </span>
  );
}
