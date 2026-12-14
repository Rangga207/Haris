"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { TicketStatus } from "@prisma/client";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { useToast } from "../ui/toast";
import { Star, CheckCircle2, RotateCcw, AlertCircle } from "lucide-react";
import { isWithinReopenWindow } from "@/lib/closure-window";

interface ClosureFeedbackPanelProps {
  ticketId: string;
  status: TicketStatus;
  resolvedAt?: string | Date | null;
  existingFeedback?: { rating: number; comment?: string | null } | null;
}

export function ClosureFeedbackPanel({
  ticketId,
  status,
  resolvedAt,
  existingFeedback,
}: ClosureFeedbackPanelProps) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  const [rating, setRating] = useState<number>(existingFeedback?.rating || 5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>(existingFeedback?.comment || "");
  const [reopenReason, setReopenReason] = useState("");
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const canReopen = status === TicketStatus.RESOLVED && isWithinReopenWindow(resolvedAt);

  const handleConfirmClose = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to confirm resolution");
        return;
      }

      toastSuccess("Thank you! Ticket verified and closed.");
      router.refresh();
    } catch {
      toastError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReopen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reopenReason.trim()) {
      toastError("Please provide a reason explaining why the issue is not resolved.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/reopen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reopenReason.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to reopen ticket");
        return;
      }

      toastSuccess("Ticket reopened and sent back to dispatch queue.");
      setShowReopenModal(false);
      router.refresh();
    } catch {
      toastError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to submit feedback");
        return;
      }

      toastSuccess("Feedback rating saved!");
      router.refresh();
    } catch {
      toastError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  if (status !== TicketStatus.RESOLVED && status !== TicketStatus.CLOSED) {
    return null;
  }

  return (
    <div className="bg-parchment border border-borderline rounded-md p-5 space-y-5">
      {status === TicketStatus.RESOLVED && (
        <div className="p-4 rounded-sm bg-semantic-green-light border border-semantic-green-border text-[#1F4B36] space-y-1">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-semantic-green flex-shrink-0" aria-hidden="true" />
            <h3 className="font-semibold text-sm">
              Fix Completed — Confirm & Rate
            </h3>
          </div>
          <p className="text-xs leading-relaxed">
            Happy with the repair? Rate and close below. Need more work? Reopen within 3 days.
          </p>
        </div>
      )}

      <form
        onSubmit={status === TicketStatus.RESOLVED ? handleConfirmClose : handleUpdateFeedback}
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Rate Repair Quality
          </span>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5" role="radiogroup" aria-label="Service rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                aria-label={`${star} star${star > 1 ? "s" : ""}`}
                className="p-1 rounded-sm transition-transform hover:scale-105"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
              >
                <Star
                  className={`w-6 h-6 ${
                    (hoverRating || rating) >= star
                      ? "text-semantic-amber fill-semantic-amber"
                      : "text-stone"
                  }`}
                />
              </button>
            ))}
            <span className="text-xs font-semibold text-ink ml-2">
              {rating === 5
                ? "Excellent (5/5)"
                : rating === 4
                ? "Good (4/5)"
                : rating === 3
                ? "Average (3/5)"
                : rating === 2
                ? "Poor (2/5)"
                : "Unsatisfactory (1/5)"}
            </span>
          </div>
        </div>

        <Textarea
          label="Comment (Optional)"
          placeholder="How was the repair?"
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {status === TicketStatus.RESOLVED ? (
            <>
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="bg-semantic-green hover:bg-[#24543D] border-semantic-green text-paper w-full sm:w-auto"
                isLoading={isLoading}
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" aria-hidden="true" />
                Confirm & Close
              </Button>

              {canReopen ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setShowReopenModal(true)}
                  className="text-semantic-red border-semantic-red-border hover:bg-semantic-red-light w-full sm:w-auto"
                >
                  <RotateCcw className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  Reopen Issue
                </Button>
              ) : (
                <span className="text-xs text-muted italic">
                  3-day reopen window has expired.
                </span>
              )}
            </>
          ) : (
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Update Rating
            </Button>
          )}
        </div>
      </form>

      {showReopenModal && (
        <div className="p-4 rounded-sm bg-semantic-red-light border border-semantic-red-border space-y-3">
          <div className="flex items-center gap-2 text-[#7D1F19] font-semibold text-xs">
            <AlertCircle className="w-4 h-4" aria-hidden="true" />
            <span>State Reason for Reopening Ticket</span>
          </div>

          <Textarea
            label="Reopen Reason"
            placeholder="Explain what was not fixed or what problem reoccurred..."
            rows={3}
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            required
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleReopen}
              isLoading={isLoading}
            >
              Confirm Reopen
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowReopenModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
