"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TicketStatus } from "@prisma/client";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { FileDropzone } from "../ui/file-dropzone";
import { useToast } from "../ui/toast";
import { apiRequest, submitFormDataWithTimeout } from "@/lib/client-api";
import {
  Play,
  Pause,
  CheckCircle2,
  AlertCircle,
  MessageSquarePlus,
  Loader2,
  ArrowRight,
} from "lucide-react";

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
  const [, startRefreshTransition] = useTransition();

  const [activeStatus, setActiveStatus] = useState<TicketStatus>(status);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [startOrResumeNote, setStartOrResumeNote] = useState("");
  const [progressNote, setProgressNote] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [completionNotes, setCompletionNotes] = useState("");
  const [afterPhotoFile, setAfterPhotoFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultNotice, setResultNotice] = useState<{
    title: string;
    detail: string;
    showJobsLink?: boolean;
  } | null>(null);
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Sync local state whenever SSR prop updates after router.refresh()
  useEffect(() => {
    setActiveStatus(status);
  }, [status]);

  const openMode = (mode: ModalMode) => {
    if (isLoading) return;
    setErrorMessage(null);
    setResultNotice(null);
    setModalMode((prev) => (prev === mode ? null : mode));
  };

  const triggerBackgroundRefresh = () => {
    startRefreshTransition(() => {
      router.refresh();
    });
  };

  // 1. Start Job (ASSIGNED -> IN_PROGRESS) or Resume (ON_HOLD -> IN_PROGRESS)
  const handleStartOrResume = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResultNotice(null);
    setIsLoading(true);
    setLoadingStep(
      activeStatus === TicketStatus.ON_HOLD
        ? "Resuming job status..."
        : "Starting work on site..."
    );

    const defaultNote =
      activeStatus === TicketStatus.ON_HOLD
        ? "Technician resumed work"
        : "Technician started work on site";

    try {
      const data = await apiRequest<{ ticket: { status: TicketStatus } }>(
        `/api/tickets/${ticketId}/status`,
        {
          method: "POST",
          body: JSON.stringify({
            status: TicketStatus.IN_PROGRESS,
            note: startOrResumeNote.trim() || defaultNote,
          }),
        }
      );

      const nextStatus = data.ticket?.status || TicketStatus.IN_PROGRESS;
      setActiveStatus(nextStatus);
      setStartOrResumeNote("");
      setModalMode(null);

      const title =
        activeStatus === TicketStatus.ON_HOLD
          ? "Work resumed"
          : "Work started";
      setResultNotice({
        title,
        detail: "Ticket status updated to In Progress and recorded in timeline.",
      });
      toastSuccess(`${title} — marked In Progress!`);
      triggerBackgroundRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update status.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
      setLoadingStep(null);
    }
  };

  // 2. Add interim progress note without changing status
  const handleAddProgressNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResultNotice(null);

    if (!progressNote.trim()) {
      const msg = "Please enter a work progress note.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    setLoadingStep("Saving progress note...");
    try {
      await apiRequest(`/api/tickets/${ticketId}/history`, {
        method: "POST",
        body: JSON.stringify({ note: progressNote.trim() }),
      });

      setProgressNote("");
      setModalMode(null);
      setResultNotice({
        title: "Progress note saved",
        detail: "Your field update has been appended to the ticket timeline.",
      });
      toastSuccess("Progress note added to timeline.");
      triggerBackgroundRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add progress note.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
      setLoadingStep(null);
    }
  };

  // 3. Put On Hold (IN_PROGRESS -> ON_HOLD)
  const handlePutOnHold = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResultNotice(null);

    if (!holdReason.trim()) {
      const msg = "Please provide a reason for placing this job on hold.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    setLoadingStep("Placing ticket On Hold...");
    try {
      const data = await apiRequest<{ ticket: { status: TicketStatus } }>(
        `/api/tickets/${ticketId}/status`,
        {
          method: "POST",
          body: JSON.stringify({
            status: TicketStatus.ON_HOLD,
            reason: holdReason.trim(),
          }),
        }
      );

      const nextStatus = data.ticket?.status || TicketStatus.ON_HOLD;
      setActiveStatus(nextStatus);
      setHoldReason("");
      setModalMode(null);
      setResultNotice({
        title: "Job placed On Hold",
        detail: "Hold reason saved and reporter has been notified. You can resume anytime.",
        showJobsLink: true,
      });
      toastSuccess("Job placed On Hold.");
      triggerBackgroundRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to place job on hold.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
      setLoadingStep(null);
    }
  };

  // 4. Mark Resolved (IN_PROGRESS -> RESOLVED)
  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResultNotice(null);

    if (!completionNotes.trim()) {
      const msg = "Please describe what was repaired before marking Resolved.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    setLoadingStep(
      afterPhotoFile
        ? "Uploading after-photo to Supabase & resolving..."
        : "Marking ticket as Resolved..."
    );

    try {
      const formData = new FormData();
      formData.append("status", TicketStatus.RESOLVED);
      formData.append("note", completionNotes.trim());
      if (afterPhotoFile) {
        formData.append("photo", afterPhotoFile);
      }

      const data = await submitFormDataWithTimeout<{ ticket: { status: TicketStatus } }>(
        `/api/tickets/${ticketId}/status`,
        formData,
        25000
      );

      const nextStatus = data.ticket?.status || TicketStatus.RESOLVED;
      setActiveStatus(nextStatus);
      setCompletionNotes("");
      setAfterPhotoFile(null);
      setModalMode(null);
      setResultNotice({
        title: "Job marked Resolved!",
        detail:
          "Completion notes" +
          (afterPhotoFile ? " and after-photo" : "") +
          " saved. Reporter has been notified to review & close.",
        showJobsLink: true,
      });
      toastSuccess("Job marked as RESOLVED! Reporter notified.");
      triggerBackgroundRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to resolve job.";
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
      setLoadingStep(null);
    }
  };

  const canAddProgressNote =
    activeStatus === TicketStatus.ASSIGNED ||
    activeStatus === TicketStatus.IN_PROGRESS ||
    activeStatus === TicketStatus.ON_HOLD;

  return (
    <div className="bg-parchment border border-borderline rounded-md p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Field Actions</h3>
          <p className="text-xs text-muted mt-0.5">
            Status:{" "}
            <span className="font-semibold text-ink">
              {activeStatus.replace(/_/g, " ")}
            </span>
          </p>
        </div>

        {/* Mobile-first Responsive Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {activeStatus === TicketStatus.ASSIGNED && (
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

          {activeStatus === TicketStatus.ON_HOLD && (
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

          {activeStatus === TicketStatus.IN_PROGRESS && (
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

      {/* Live Step Feedback while Submitting */}
      {isLoading && loadingStep && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-sm bg-ivory border border-borderline text-xs font-medium text-ink flex items-center gap-2"
        >
          <Loader2 className="w-4 h-4 animate-spin text-burgundy flex-shrink-0" aria-hidden="true" />
          <span>{loadingStep}</span>
        </div>
      )}

      {/* Clear Outcome Banner after Loading Completes */}
      {!isLoading && resultNotice && (
        <div
          role="status"
          className="p-3.5 rounded-sm bg-semantic-green-light border border-semantic-green-border text-[#1F4B36] text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 cf-animate-enter"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-semantic-green flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">{resultNotice.title}</p>
              <p className="text-[#1F4B36]/90 mt-0.5">{resultNotice.detail}</p>
            </div>
          </div>

          {resultNotice.showJobsLink && (
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1 font-semibold underline flex-shrink-0"
            >
              <span>Back to My Jobs</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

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
            label={activeStatus === TicketStatus.ON_HOLD ? "Note (Optional)" : "Start Note (Optional)"}
            placeholder={
              activeStatus === TicketStatus.ON_HOLD
                ? "e.g. Spare part arrived..."
                : "e.g. On site checking circuit..."
            }
            value={startOrResumeNote}
            onChange={(e) => setStartOrResumeNote(e.target.value)}
            rows={2}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              {isLoading
                ? "Updating..."
                : activeStatus === TicketStatus.ON_HOLD
                ? "Confirm Resume"
                : "Start Now"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLoading}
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
              {isLoading ? "Saving..." : "Save Note"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLoading}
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
              {isLoading ? "Submitting..." : "Confirm Hold"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLoading}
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
              {isLoading ? "Resolving..." : "Mark Resolved"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLoading}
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
