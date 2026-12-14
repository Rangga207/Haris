"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Priority, TicketStatus } from "@prisma/client";
import { Button } from "../ui/button";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { Input } from "../ui/input";
import { useToast } from "../ui/toast";
import { Wrench } from "lucide-react";
import { calculateSuggestedTargetDate } from "@/lib/priority";

interface Technician {
  id: string;
  name: string;
  specialization: string;
  activeJobsCount: number;
  criticalJobsCount: number;
}

interface TriagePanelProps {
  ticketId: string;
  currentPriority: Priority;
  suggestedPriority: Priority;
  currentStatus: TicketStatus;
  currentAssigneeId?: string | null;
  currentTargetDate?: string | Date | null;
}

export function TriagePanel({
  ticketId,
  currentPriority,
  suggestedPriority,
  currentStatus,
  currentAssigneeId,
  currentTargetDate,
}: TriagePanelProps) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  const [activeTab, setActiveTab] = useState<"assign" | "priority" | "info" | "reject">("assign");
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [selectedTech, setSelectedTech] = useState(currentAssigneeId || "");

  const defaultTargetDate = calculateSuggestedTargetDate(currentPriority)
    .toISOString()
    .slice(0, 10);
  const [targetDate, setTargetDate] = useState(
    currentTargetDate
      ? new Date(currentTargetDate).toISOString().slice(0, 10)
      : defaultTargetDate
  );

  const [assignNote, setAssignNote] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>(currentPriority);
  const [priorityReason, setPriorityReason] = useState("");
  const [infoQuestion, setInfoQuestion] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    async function loadTechnicians() {
      try {
        const res = await fetch("/api/technicians");
        const data = await res.json();
        if (data.technicians) setTechnicians(data.technicians);
      } catch {
        toastError("Failed to load technicians");
      }
    }
    loadTechnicians();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePrioritySelect = (p: Priority) => {
    setNewPriority(p);
    setTargetDate(calculateSuggestedTargetDate(p).toISOString().slice(0, 10));
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTech) {
      toastError("Please select a technician");
      return;
    }
    if (!targetDate) {
      toastError("Please select a target completion date");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technicianId: selectedTech,
          targetDate: new Date(targetDate).toISOString(),
          note: assignNote.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Assignment failed");
        return;
      }

      toastSuccess("Technician assigned and target date set!");
      router.refresh();
    } catch {
      toastError("Network error while assigning technician");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePriority = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPriority !== suggestedPriority && !priorityReason.trim()) {
      toastError("A justification reason is required when departing from suggested priority.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/priority`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priority: newPriority,
          reason: priorityReason.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Priority update failed");
        return;
      }

      toastSuccess("Priority successfully updated!");
      router.refresh();
    } catch {
      toastError("Network error while updating priority");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoQuestion.trim()) {
      toastError("Please enter your question for the reporter");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: TicketStatus.NEEDS_INFO,
          reason: infoQuestion.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to request info");
        return;
      }

      toastSuccess("Information requested from reporter.");
      router.refresh();
    } catch {
      toastError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      toastError("Please enter a reason for rejecting the complaint");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: TicketStatus.REJECTED,
          reason: rejectReason.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || "Failed to reject ticket");
        return;
      }

      toastSuccess("Ticket rejected.");
      router.refresh();
    } catch {
      toastError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-parchment border border-borderline rounded-md p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-borderline pb-3.5">
        <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
          <Wrench className="w-4 h-4 text-burgundy" aria-hidden="true" />
          Dispatcher Actions
        </h3>

        {/* Role Triage Action Tabs */}
        <div
          role="tablist"
          aria-label="Dispatcher actions"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-ivory p-1 rounded-sm border border-borderline text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "assign"}
            onClick={() => setActiveTab("assign")}
            className={`px-3 py-1.5 rounded-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === "assign"
                ? "bg-burgundy text-paper shadow-sm"
                : "text-ink hover:bg-paper"
            }`}
          >
            Assign
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "priority"}
            onClick={() => setActiveTab("priority")}
            className={`px-3 py-1.5 rounded-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === "priority"
                ? "bg-burgundy text-paper shadow-sm"
                : "text-ink hover:bg-paper"
            }`}
          >
            Priority
          </button>
          {currentStatus === TicketStatus.SUBMITTED && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "info"}
                onClick={() => setActiveTab("info")}
                className={`px-3 py-1.5 rounded-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === "info"
                    ? "bg-semantic-amber text-paper shadow-sm"
                    : "text-[#6B440E] hover:bg-semantic-amber-light"
                }`}
              >
                Ask Info
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "reject"}
                onClick={() => setActiveTab("reject")}
                className={`px-3 py-1.5 rounded-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === "reject"
                    ? "bg-semantic-red text-paper shadow-sm"
                    : "text-[#7D1F19] hover:bg-semantic-red-light"
                }`}
              >
                Reject
              </button>
            </>
          )}
        </div>
      </div>

      {/* 1. Assign Technician */}
      {activeTab === "assign" && (
        <form onSubmit={handleAssign} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Technician"
              value={selectedTech}
              onChange={(e) => setSelectedTech(e.target.value)}
              required
            >
              <option value="">Choose technician...</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.specialization}) — {t.activeJobsCount} active
                  {t.criticalJobsCount > 0 ? ` • ${t.criticalJobsCount} crit` : ""}
                </option>
              ))}
            </Select>

            <Input
              type="date"
              label="Due Date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              hint={`Suggested: ${calculateSuggestedTargetDate(
                currentPriority
              ).toLocaleDateString()}`}
              required
            />
          </div>

          <Input
            label="Note (Optional)"
            placeholder="e.g. Bring replacement ballast tubes"
            value={assignNote}
            onChange={(e) => setAssignNote(e.target.value)}
          />

          <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
            {currentAssigneeId ? "Reassign Technician" : "Assign Technician"}
          </Button>
        </form>
      )}

      {/* 2. Adjust Priority with Tactile Pill Grid */}
      {activeTab === "priority" && (
        <form onSubmit={handleUpdatePriority} className="space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Urgency Level</span>
              <span className="text-muted">Suggested: {suggestedPriority}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(Priority).map((p) => {
                const selected = newPriority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePrioritySelect(p)}
                    className={`min-h-[40px] px-3 py-2 rounded-sm border text-xs font-semibold transition-all ${
                      selected
                        ? p === Priority.CRITICAL
                          ? "bg-semantic-red text-paper border-semantic-red"
                          : p === Priority.HIGH
                          ? "bg-semantic-orange text-paper border-semantic-orange"
                          : p === Priority.MEDIUM
                          ? "bg-semantic-amber text-paper border-semantic-amber"
                          : "bg-espresso text-paper border-espresso"
                        : "bg-paper text-ink border-borderline hover:bg-ivory"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          {newPriority !== suggestedPriority && (
            <Textarea
              label="Why change from suggested priority?"
              placeholder="Short reason for priority override..."
              rows={2}
              value={priorityReason}
              onChange={(e) => setPriorityReason(e.target.value)}
              required
            />
          )}

          <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
            Save Priority
          </Button>
        </form>
      )}

      {/* 3. Needs Info */}
      {activeTab === "info" && (
        <form onSubmit={handleRequestInfo} className="space-y-3.5">
          <Textarea
            label="Question for Reporter"
            placeholder="e.g. Which desk row or projector socket has the issue?"
            rows={2}
            value={infoQuestion}
            onChange={(e) => setInfoQuestion(e.target.value)}
            required
          />
          <Button type="submit" variant="secondary" size="sm" isLoading={isLoading}>
            Send Question
          </Button>
        </form>
      )}

      {/* 4. Reject */}
      {activeTab === "reject" && (
        <form onSubmit={handleReject} className="space-y-3.5">
          <Textarea
            label="Rejection Reason"
            placeholder="Short reason why this ticket cannot be serviced..."
            rows={2}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            required
          />
          <Button type="submit" variant="danger" size="sm" isLoading={isLoading}>
            Reject Ticket
          </Button>
        </form>
      )}
    </div>
  );
}
