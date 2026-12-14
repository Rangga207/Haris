import React from "react";
import { format } from "date-fns";
import { StatusChip } from "../ui/status-chip";
import { PriorityChip } from "@/components/ui/priority-chip";
import { Card, CardContent } from "@/components/ui/card";
import { Timeline, StatusHistoryItem } from "./timeline";
import { TicketProgressStepper } from "../ui/ticket-progress-stepper";
import { TicketStatus, Priority, Channel } from "@prisma/client";
import {
  Building2,
  Calendar,
  AlertTriangle,
  User,
  ShieldCheck,
  Image as ImageIcon,
  ExternalLink,
} from "lucide-react";
import { STRINGS } from "@/lib/constants/strings";

export interface TicketDetailData {
  id: string;
  ticketNo: string;
  channel: Channel;
  description: string;
  isSafetyHazard: boolean;
  priority: Priority;
  status: TicketStatus;
  targetDate?: string | Date | null;
  holdReason?: string | null;
  resolvedAt?: string | Date | null;
  closedAt?: string | Date | null;
  createdAt: string | Date;
  isOverdue?: boolean;
  reporter: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
  };
  assignee?: {
    id: string;
    name: string;
    specialization?: string | null;
    phone?: string | null;
  } | null;
  building: {
    id: string;
    code: string;
    name: string;
  };
  room: {
    id: string;
    name: string;
    floor?: string | null;
  };
  category: {
    id: string;
    name: string;
    defaultPriority?: Priority;
  };
  attachments?: {
    id: string;
    fileUrl: string;
    kind: "BEFORE" | "AFTER";
    createdAt: string | Date;
  }[];
  statusHistory?: StatusHistoryItem[];
}

export function TicketDetailView({
  ticket,
  actionSlot,
}: {
  ticket: TicketDetailData;
  actionSlot?: React.ReactNode;
}) {
  const beforePhotos = ticket.attachments?.filter((a) => a.kind === "BEFORE") || [];
  const afterPhotos = ticket.attachments?.filter((a) => a.kind === "AFTER") || [];

  return (
    <div className="space-y-6">
      {/* Hold Reason Warning Banner */}
      {ticket.status === TicketStatus.ON_HOLD && ticket.holdReason && (
        <div
          role="status"
          className="p-4 rounded-md bg-semantic-amber-light border border-semantic-amber-border text-[#6B440E] flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-semantic-amber flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm">
            <span className="font-bold">Ticket Currently On Hold: </span>
            <p className="mt-0.5 leading-relaxed">{ticket.holdReason}</p>
          </div>
        </div>
      )}

      {/* Main Ticket Editorial Dossier */}
      <Card className="overflow-hidden shadow-editorial">
        {/* Espresso-Burgundy Header Strip */}
        <div className="px-6 py-5 bg-espresso text-paper flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-mono font-bold tracking-tight text-paper tabular-nums">
              {ticket.ticketNo}
            </h1>
            <span className="text-[11px] px-2.5 py-0.5 rounded-sm bg-burgundy border border-white/15 text-paper font-medium">
              {STRINGS.channel[ticket.channel] || ticket.channel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PriorityChip priority={ticket.priority} isOverdue={ticket.isOverdue} />
            <StatusChip status={ticket.status} />
          </div>
        </div>

        <CardContent className="p-4 sm:p-6 space-y-6">
          {/* Visual Lifecycle Progress */}
          <div className="p-3.5 sm:p-4 rounded-md bg-parchment border border-borderline">
            <TicketProgressStepper status={ticket.status} />
          </div>

          {/* Action Slot (Triage, Technician Actions, or Reporter Actions) */}
          {actionSlot && <div className="pb-6 border-b border-borderline">{actionSlot}</div>}

          {/* Core Metadata Grid with Hairline Cells */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-sm bg-parchment border border-borderline space-y-1">
              <span className="text-muted font-medium flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                Location
              </span>
              <p className="font-semibold text-ink text-sm">{ticket.building.name}</p>
              <p className="text-muted">
                {ticket.room.name} {ticket.room.floor ? `(${ticket.room.floor})` : ""}
              </p>
            </div>

            <div className="p-3.5 rounded-sm bg-parchment border border-borderline space-y-1">
              <span className="text-muted font-medium flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                Category
              </span>
              <p className="font-semibold text-ink text-sm">{ticket.category.name}</p>
              {ticket.isSafetyHazard && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-semantic-red">
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" /> Safety Hazard
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-sm bg-parchment border border-borderline space-y-1">
              <span className="text-muted font-medium flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                Reported By
              </span>
              <p className="font-semibold text-ink text-sm">{ticket.reporter.name}</p>
              <p className="text-muted truncate">{ticket.reporter.email}</p>
              {ticket.reporter.phone && (
                <p className="text-muted tabular-nums">{ticket.reporter.phone}</p>
              )}
            </div>

            <div className="p-3.5 rounded-sm bg-parchment border border-borderline space-y-1">
              <span className="text-muted font-medium flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                Assignee & Target Date
              </span>
              {ticket.assignee ? (
                <div>
                  <p className="font-semibold text-ink text-sm">{ticket.assignee.name}</p>
                  <p className="text-muted capitalize">
                    {ticket.assignee.specialization || "General"}
                  </p>
                </div>
              ) : (
                <p className="text-muted italic">Unassigned</p>
              )}
              {ticket.targetDate && (
                <p className="text-[11px] font-semibold text-ink mt-1 tabular-nums">
                  Due: {format(new Date(ticket.targetDate), "MMM d, yyyy")}
                </p>
              )}
            </div>
          </div>

          {/* Issue Description */}
          <div className="space-y-2">
            <h2 className="text-[11px] font-semibold text-muted uppercase tracking-[0.12em]">
              Issue Description
            </h2>
            <div className="p-4 rounded-sm bg-parchment border border-borderline text-sm text-ink leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>
          </div>

          {/* Photos Gallery (Before & After) */}
          {(beforePhotos.length > 0 || afterPhotos.length > 0) && (
            <div className="space-y-3 pt-1">
              <h2 className="text-[11px] font-semibold text-muted uppercase tracking-[0.12em] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                Attached Evidence Photos
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {beforePhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="border border-borderline rounded-sm p-3 bg-parchment space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-ink px-2 py-0.5 rounded-sm bg-ivory border border-borderline">
                        Before Inspection
                      </span>
                      <a
                        href={photo.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium text-burgundy hover:underline inline-flex items-center gap-1"
                      >
                        <span>Open full</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                    <a
                      href={photo.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.fileUrl}
                        alt="Before maintenance evidence"
                        className="w-full h-52 object-cover rounded-sm border border-borderline hover:opacity-95 transition-opacity"
                      />
                    </a>
                  </div>
                ))}

                {afterPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="border border-borderline rounded-sm p-3 bg-parchment space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#1F4B36] px-2 py-0.5 rounded-sm bg-semantic-green-light border border-semantic-green-border">
                        After Resolution
                      </span>
                      <a
                        href={photo.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium text-burgundy hover:underline inline-flex items-center gap-1"
                      >
                        <span>Open full</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                    <a
                      href={photo.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.fileUrl}
                        alt="After maintenance completion evidence"
                        className="w-full h-52 object-cover rounded-sm border border-borderline hover:opacity-95 transition-opacity"
                      />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Append-only Timeline */}
          <div className="pt-5 border-t border-borderline space-y-4">
            <h2 className="text-[11px] font-semibold text-muted uppercase tracking-[0.12em]">
              Status & Activity Timeline
            </h2>
            <Timeline history={ticket.statusHistory || []} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
