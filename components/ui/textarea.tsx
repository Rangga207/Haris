import * as React from "react";
import { cn } from "./button";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    const hintId = hint ? `${textareaId}-hint` : undefined;
    const errorId = error ? `${textareaId}-error` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={textareaId} className="block text-xs font-semibold tracking-wide text-ink">
            {label}
            {props.required && (
              <span aria-hidden="true" className="text-semantic-red ml-1">
                *
              </span>
            )}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : hintId}
          className={cn(
            "w-full rounded-sm border border-borderline bg-parchment px-3 py-2 text-sm text-ink placeholder:text-taupe/70 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:bg-ivory disabled:text-muted transition-colors",
            error && "border-semantic-red focus:border-semantic-red focus:ring-semantic-red/20",
            className
          )}
          rows={props.rows || 4}
          {...props}
        />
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
Textarea.displayName = "Textarea";
