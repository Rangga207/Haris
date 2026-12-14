import * as React from "react";
import { cn } from "./button";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options?: { value: string; label: string }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, id, options, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    const hintId = hint ? `${selectId}-hint` : undefined;
    const errorId = error ? `${selectId}-error` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-xs font-semibold tracking-wide text-ink">
            {label}
            {props.required && (
              <span aria-hidden="true" className="text-semantic-red ml-1">
                *
              </span>
            )}
          </label>
        )}
        <select
          id={selectId}
          ref={ref}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : hintId}
          className={cn(
            "w-full min-h-[40px] rounded-sm border border-borderline bg-parchment px-3 py-2 text-sm text-ink focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:bg-ivory disabled:text-muted transition-colors",
            error && "border-semantic-red focus:border-semantic-red focus:ring-semantic-red/20",
            className
          )}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {hint && !error && (
          <p id={hintId} className="text-xs text-muted leading-snug">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-xs font-medium text-semantic-red">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
