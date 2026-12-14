import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "./button";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center p-10 border border-dashed border-stone bg-paper rounded-md",
        className
      )}
    >
      <div className="p-3 bg-ivory border border-borderline rounded-sm text-burgundy mb-4">
        {icon || <Inbox className="w-6 h-6 text-burgundy" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-muted max-w-md mt-1.5 mb-5 leading-relaxed">{description}</p>
      {action && <div>{action}</div>}
    </div>
  );
}
