import React from "react";
import { TicketStatus } from "@prisma/client";
import { Check, PauseCircle, AlertCircle, RotateCcw, XCircle } from "lucide-react";
import { cn } from "./button";

interface TicketProgressStepperProps {
  status: TicketStatus;
  compact?: boolean;
  className?: string;
}

const STAGES = [
  { key: "submitted", label: "Submitted" },
  { key: "assigned", label: "Assigned" },
  { key: "in_progress", label: "Fixing" },
  { key: "done", label: "Resolved" },
];

function getStageProgress(status: TicketStatus): {
  activeStep: number;
  completedUpTo: number;
  specialBadge?: { label: string; tone: "amber" | "red" | "neutral"; icon: "pause" | "info" | "reopen" | "reject" };
} {
  switch (status) {
    case TicketStatus.SUBMITTED:
      return { activeStep: 0, completedUpTo: 0 };
    case TicketStatus.TRIAGED:
    case TicketStatus.ASSIGNED:
      return { activeStep: 1, completedUpTo: 1 };
    case TicketStatus.IN_PROGRESS:
      return { activeStep: 2, completedUpTo: 2 };
    case TicketStatus.ON_HOLD:
      return {
        activeStep: 2,
        completedUpTo: 1,
        specialBadge: { label: "Paused (On Hold)", tone: "amber", icon: "pause" },
      };
    case TicketStatus.NEEDS_INFO:
      return {
        activeStep: 0,
        completedUpTo: 0,
        specialBadge: { label: "Waiting on Info", tone: "amber", icon: "info" },
      };
    case TicketStatus.REOPENED:
      return {
        activeStep: 2,
        completedUpTo: 1,
        specialBadge: { label: "Reopened for Review", tone: "red", icon: "reopen" },
      };
    case TicketStatus.RESOLVED:
    case TicketStatus.CLOSED:
      return { activeStep: 3, completedUpTo: 4 };
    case TicketStatus.REJECTED:
      return {
        activeStep: 0,
        completedUpTo: -1,
        specialBadge: { label: "Rejected", tone: "red", icon: "reject" },
      };
    case TicketStatus.MERGED:
      return {
        activeStep: 0,
        completedUpTo: -1,
        specialBadge: { label: "Merged Duplicate", tone: "neutral", icon: "info" },
      };
    case TicketStatus.CANCELLED:
    default:
      return {
        activeStep: 0,
        completedUpTo: -1,
        specialBadge: { label: "Cancelled", tone: "neutral", icon: "reject" },
      };
  }
}

export function TicketProgressStepper({
  status,
  compact = false,
  className,
}: TicketProgressStepperProps) {
  const { activeStep, completedUpTo, specialBadge } = getStageProgress(status);

  if (specialBadge && completedUpTo === -1) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-[11px] font-medium",
          specialBadge.tone === "red"
            ? "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border"
            : "bg-ivory text-muted border-borderline",
          className
        )}
      >
        <XCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
        <span>{specialBadge.label}</span>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {specialBadge && (
        <div
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm border text-[11px] font-semibold",
            specialBadge.tone === "red"
              ? "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border"
              : "bg-semantic-amber-light text-[#6B440E] border-semantic-amber-border"
          )}
        >
          {specialBadge.icon === "pause" && <PauseCircle className="w-3 h-3" aria-hidden="true" />}
          {specialBadge.icon === "info" && <AlertCircle className="w-3 h-3" aria-hidden="true" />}
          {specialBadge.icon === "reopen" && <RotateCcw className="w-3 h-3" aria-hidden="true" />}
          <span>{specialBadge.label}</span>
        </div>
      )}

      <ol
        aria-label="Request progress stages"
        className="grid grid-cols-4 gap-1.5 items-center"
      >
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < completedUpTo;
          const isCurrent = idx === activeStep && completedUpTo < 4;

          return (
            <li key={stage.key} className="space-y-1">
              <div
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  isCompleted
                    ? "bg-semantic-green"
                    : isCurrent
                    ? "bg-burgundy"
                    : "bg-borderline"
                )}
              />
              {!compact && (
                <div className="flex items-center gap-1 text-[10px] sm:text-[11px] leading-tight">
                  {isCompleted ? (
                    <Check className="w-3 h-3 text-semantic-green flex-shrink-0" aria-hidden="true" />
                  ) : isCurrent ? (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-burgundy flex-shrink-0"
                    />
                  ) : null}
                  <span
                    className={cn(
                      "truncate",
                      isCompleted
                        ? "text-ink font-medium"
                        : isCurrent
                        ? "text-burgundy font-semibold"
                        : "text-muted"
                    )}
                  >
                    {stage.label}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
