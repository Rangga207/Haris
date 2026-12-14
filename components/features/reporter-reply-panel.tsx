"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { TicketStatus } from "@prisma/client";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { useToast } from "../ui/toast";
import { HelpCircle, Send } from "lucide-react";

interface ReporterReplyPanelProps {
  ticketId: string;
  status: TicketStatus;
  latestNote?: string | null;
}

export function ReporterReplyPanel({
  ticketId,
  status,
  latestNote,
}: ReporterReplyPanelProps) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  const [response, setResponse] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  if (status !== TicketStatus.NEEDS_INFO) {
    return null;
  }

  const handleSendResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!response.trim()) {
      toastError("Please enter your reply for the facilities dispatcher.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: TicketStatus.SUBMITTED,
          note: `Reporter replied: ${response.trim()}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to submit response");
        return;
      }

      toastSuccess("Response sent! Ticket returned to triage queue.");
      router.refresh();
    } catch {
      toastError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-5 rounded-md bg-semantic-amber-light border border-semantic-amber-border text-[#6B440E] space-y-3.5">
      <div className="flex items-start gap-2.5">
        <HelpCircle className="w-5 h-5 text-semantic-amber flex-shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-[#573609]">
            More Info Requested
          </h3>
          {latestNote && (
            <p className="text-xs text-[#6B440E] mt-1.5 italic bg-parchment/80 p-2.5 rounded-sm border border-semantic-amber-border">
              &quot;{latestNote}&quot;
            </p>
          )}
        </div>
      </div>

      <form onSubmit={handleSendResponse} className="space-y-3 pt-1">
        <Textarea
          label="Reply"
          placeholder="Add room detail or clarification..."
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          rows={2}
          required
        />

        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="bg-semantic-amber hover:bg-[#7E4F12] border-semantic-amber text-paper"
          isLoading={isLoading}
        >
          <Send className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
          Send Reply
        </Button>
      </form>
    </div>
  );
}
