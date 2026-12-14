"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { TicketStatus } from "@prisma/client";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { FileDropzone } from "../ui/file-dropzone";
import { useToast } from "../ui/toast";
import { Play, Pause, CheckCircle2, AlertCircle, MessageSquarePlus } from "lucide-react";

interface TechnicianActionPanelProps {
  ticketId: string;
  status: TicketStatus;
}

type ModalMode = "start" | "note" | "hold" | "resolve" | null;

export function TechnicianActionPanel({
  ticketId,
  status,
}: TechnicianActionPanelProps) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [startOrResumeNote, setStartOrResumeNote] = useState("");
  const [progressNote, setProgressNote] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [completionNotes, setCompletionNotes] = useState("");
  const [afterPhotoFile, setAfterPhotoFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const openMode = (mode: ModalMode) => {
    setErrorMessage(null);
    setModalMode((prev) => (prev === mode ? null : mode));
  };

  // 1. Start Job (ASSIGNED -> IN_PROGRESS) or Resume (ON_HOLD -> IN_PROGRESS)
  const handleStartOrResume = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    const defaultNote =
      status === TicketStatus.ON_HOLD
        ? "Technician resumed work"
        : "Technician started work on site";

    try {
      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: TicketStatus.IN_PROGRESS,
          note: startOrResumeNote.trim() || defaultNote,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.message || "Failed to update status";
        setErrorMessage(msg);
        toastError(msg);
        return;
      }

      toastSuccess(
        status === TicketStatus.ON_HOLD
          ? "Job resumed and marked In Progress!"
          : "Job marked as In Progress!"
      );
      setStartOrResumeNote("");
      setModalMode(null);
      router.refresh();
    } catch {
      const msg = "Network error while updating status.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Add interim progress note without changing status
  const handleAddProgressNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!progressNote.trim()) {
      const msg = "Please enter a work progress note.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/history`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: progressNote.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.message || "Failed to add progress note";
        setErrorMessage(msg);
        toastError(msg);
        return;
      }

      toastSuccess("Progress note added to ticket timeline.");
      setProgressNote("");
      setModalMode(null);
      router.refresh();
    } catch {
      const msg = "Network error while saving note.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Put On Hold (IN_PROGRESS -> ON_HOLD)
  const handlePutOnHold = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!holdReason.trim()) {
      const msg = "Please provide a reason for placing this job on hold.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: TicketStatus.ON_HOLD,
          reason: holdReason.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.message || "Failed to put on hold";
        setErrorMessage(msg);
        toastError(msg);
        return;
      }

      toastSuccess("Job placed on hold.");
      setHoldReason("");
      setModalMode(null);
      router.refresh();
    } catch {
      const msg = "Network error while placing job on hold.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Mark Resolved (IN_PROGRESS -> RESOLVED)
  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!completionNotes.trim()) {
      const msg = "Please describe the work completed and resolution details.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append("status", TicketStatus.RESOLVED);
      formData.append("note", completionNotes.trim());
      if (afterPhotoFile) {
        formData.append("photo", afterPhotoFile);
      }

      const res = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.message || "Failed to resolve job";
        setErrorMessage(msg);
        toastError(msg);
        return;
      }

      toastSuccess("Job marked as RESOLVED! Reporter will be notified.");
      setCompletionNotes("");
      setAfterPhotoFile(null);
      setModalMode(null);
      router.refresh();
    } catch {
      const msg = "Network error while resolving job.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const canAddProgressNote =
    status === TicketStatus.ASSIGNED ||
    status === TicketStatus.IN_PROGRESS ||
    status === TicketStatus.ON_HOLD;

  return (
    <div className="bg-parchment border border-borderline rounded-md p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Field Actions</h3>
          <p className="text-xs text-muted mt-0.5">
            Status:{" "}
            <span className="font-semibold text-ink">{status.replace(/_/g, " ")}</span>
          </p>
        </div>

        {/* Mobile-first Responsive Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {status === TicketStatus.ASSIGNED && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => openMode("start")}
              disabled={isLoading}
            >
              <Play className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Start Work
            </Button>
          )}

          {status === TicketStatus.ON_HOLD && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => openMode("start")}
              disabled={isLoading}
            >
              <Play className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Resume
            </Button>
          )}

          {canAddProgressNote && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => openMode("note")}
              disabled={isLoading}
            >
              <MessageSquarePlus className="w-3.5 h-3.5 mr-1.5 text-burgundy" aria-hidden="true" />
              Add Note
            </Button>
          )}

          {status === TicketStatus.IN_PROGRESS && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full sm:w-auto"
                onClick={() => openMode("hold")}
                disabled={isLoading}
              >
                <Pause className="w-3.5 h-3.5 mr-1.5 text-semantic-amber" aria-hidden="true" />
                Hold
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                className="w-full sm:w-auto bg-semantic-green hover:bg-[#24543D] border-semantic-green text-paper"
                onClick={() => openMode("resolve")}
                disabled={isLoading}
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                Resolve
              </Button>
            </>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-sm bg-semantic-red-light border border-semantic-red-border text-[#7D1F19] text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {modalMode === "start" && (
        <form onSubmit={handleStartOrResume} className="pt-4 border-t border-borderline space-y-3">
          <Textarea
            label={status === TicketStatus.ON_HOLD ? "Note (Optional)" : "Start Note (Optional)"}
            placeholder={
              status === TicketStatus.ON_HOLD
                ? "e.g. Spare part arrived..."
                : "e.g. On site checking circuit..."
            }
            value={startOrResumeNote}
            onChange={(e) => setStartOrResumeNote(e.target.value)}
            rows={2}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              {status === TicketStatus.ON_HOLD ? "Confirm Resume" : "Start Now"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openMode(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {modalMode === "note" && (
        <form onSubmit={handleAddProgressNote} className="pt-4 border-t border-borderline space-y-3">
          <Textarea
            label="Work Note"
            placeholder="e.g. Replaced blown fuse, testing circuit..."
            value={progressNote}
            onChange={(e) => setProgressNote(e.target.value)}
            required
            rows={2}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Save Note
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openMode(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {modalMode === "hold" && (
        <form onSubmit={handlePutOnHold} className="pt-4 border-t border-borderline space-y-3">
          <Textarea
            label="Hold Reason"
            placeholder="e.g. Waiting for replacement part..."
            value={holdReason}
            onChange={(e) => setHoldReason(e.target.value)}
            required
            rows={2}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Confirm Hold
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openMode(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {modalMode === "resolve" && (
        <form onSubmit={handleResolve} className="pt-4 border-t border-borderline space-y-4">
          <Textarea
            label="What did you fix?"
            placeholder="Short summary of work completed..."
            value={completionNotes}
            onChange={(e) => setCompletionNotes(e.target.value)}
            required
            rows={2}
          />

          <FileDropzone
            label="After Photo (Optional)"
            onFileSelect={(file) => setAfterPhotoFile(file)}
          />

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="bg-semantic-green hover:bg-[#24543D] border-semantic-green text-paper"
              isLoading={isLoading}
            >
              Mark Resolved
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openMode(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
