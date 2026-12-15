import * as React from "react";
import { Priority } from "@prisma/client";
import { cn } from "./button";
import { STRINGS } from "@/lib/constants/strings";

interface PriorityChipProps {
  priority: Priority;
  isOverdue?: boolean;
  className?: string;
}

export function PriorityChip({ priority, isOverdue = false, className }: PriorityChipProps) {
  const getStyles = (p: Priority) => {
    switch (p) {
      case Priority.CRITICAL:
        return "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border";
      case Priority.HIGH:
        return "bg-semantic-orange-light text-[#7A3510] border-semantic-orange-border";
      case Priority.MEDIUM:
        return "bg-semantic-amber-light text-[#6B440E] border-semantic-amber-border";
      case Priority.LOW:
      default:
        return "bg-semantic-slate-light text-ink border-semantic-slate-border";
    }
  };

  const label = STRINGS.priority[priority] || priority;

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-xs font-semibold border whitespace-nowrap",
          getStyles(priority),
          className
        )}
      >
        {priority === Priority.CRITICAL && (
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="cf-live-dot absolute inline-flex h-full w-full rounded-full bg-semantic-red opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-semantic-red" />
          </span>
        )}
        {label}
      </span>
      {isOverdue && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[11px] font-bold bg-semantic-red text-paper tracking-wide uppercase">
          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-paper/90 cf-pulse-urgent" />
          {STRINGS.priority.overdue}
        </span>
      )}
    </div>
  );
}
