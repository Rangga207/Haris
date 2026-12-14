"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { Button } from "../ui/button";
import { useToast } from "../ui/toast";

interface DuplicateTicket {
  id: string;
  ticketNo: string;
  description: string;
  createdAt: string;
  reporter: { name: string };
}

interface DuplicateSuggestionBannerProps {
  ticketId: string;
  isPrimary?: boolean;
}

export function DuplicateSuggestionBanner({
  ticketId,
}: DuplicateSuggestionBannerProps) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  const [duplicates, setDuplicates] = useState<DuplicateTicket[]>([]);
  const [selectedPrimary, setSelectedPrimary] = useState("");
  const [isMerging, setIsMerging] = useState(false);

  useEffect(() => {
    async function checkDuplicates() {
      try {
        const res = await fetch(`/api/tickets/${ticketId}/duplicates`);
        if (res.ok) {
          const data = await res.json();
          if (data.duplicates && data.duplicates.length > 0) {
            setDuplicates(data.duplicates);
            setSelectedPrimary(data.duplicates[0].id);
          }
        }
      } catch {
        // Silently skip duplicate check
      }
    }
    checkDuplicates();
  }, [ticketId]);

  if (duplicates.length === 0) {
    return null;
  }

  const handleMerge = async () => {
    if (!selectedPrimary) return;
    setIsMerging(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryTicketId: selectedPrimary,
          reason: "Identified duplicate complaint in identical campus room & category.",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to merge tickets");
        return;
      }

      toastSuccess("Ticket merged as duplicate successfully!");
      router.refresh();
    } catch {
      toastError("Network error while merging tickets");
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div className="p-4 rounded-md bg-semantic-info-light border border-semantic-info-border text-ink space-y-3">
      <div className="flex items-center gap-2">
        <Copy className="w-4 h-4 text-semantic-info flex-shrink-0" aria-hidden="true" />
        <h3 className="text-xs sm:text-sm font-semibold text-[#1D4263]">
          Potential Duplicate Detected ({duplicates.length} open tickets in same room & category)
        </h3>
      </div>

      <p className="text-xs text-muted leading-relaxed">
        Earlier active tickets exist for this exact room and category. Select a primary ticket below to merge this duplicate and prevent double dispatch.
      </p>

      <fieldset className="space-y-2">
        <legend className="visually-hidden">Select primary ticket to merge into</legend>
        {duplicates.map((d) => (
          <label
            key={d.id}
            className={`p-3 rounded-sm border text-xs cursor-pointer flex items-center justify-between gap-3 transition-colors ${
              selectedPrimary === d.id
                ? "bg-parchment border-burgundy shadow-sm"
                : "bg-parchment/70 border-borderline hover:bg-parchment"
            }`}
          >
            <div className="min-w-0 flex-1">
              <span className="font-mono font-bold text-burgundy mr-2 tabular-nums">
                {d.ticketNo}
              </span>
              <span className="font-medium text-ink">{d.reporter.name}: </span>
              <span className="text-muted truncate inline-block max-w-sm align-bottom">
                {d.description}
              </span>
            </div>

            <input
              type="radio"
              name="primaryTicket"
              value={d.id}
              checked={selectedPrimary === d.id}
              onChange={() => setSelectedPrimary(d.id)}
              className="accent-burgundy flex-shrink-0"
            />
          </label>
        ))}
      </fieldset>

      <div className="pt-1">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handleMerge}
          isLoading={isMerging}
        >
          Merge this Ticket into Primary
        </Button>
      </div>
    </div>
  );
}
