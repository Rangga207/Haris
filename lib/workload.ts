import { TicketStatus } from "@prisma/client";
import { isOverdue } from "./overdue";

export const OPEN_WORKLOAD_STATUSES: TicketStatus[] = [
  TicketStatus.ASSIGNED,
  TicketStatus.IN_PROGRESS,
  TicketStatus.ON_HOLD,
];

export interface TechnicianWorkloadTicketInput {
  id: string;
  status: TicketStatus;
  targetDate: Date | string | null;
}

export interface TechnicianWorkloadInput {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  specialization: string | null;
  assignedTickets: TechnicianWorkloadTicketInput[];
}

export interface TechnicianWorkloadSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  specialization: string;
  assignedCount: number;
  inProgressCount: number;
  onHoldCount: number;
  overdueCount: number;
  totalOpen: number;
  nearestTargetDate: string | null;
}

/**
 * Pure aggregation function that computes per-technician open workload metrics
 * across ASSIGNED, IN_PROGRESS, and ON_HOLD tickets.
 */
export function aggregateTechnicianWorkload(
  technicians: TechnicianWorkloadInput[],
  now: Date = new Date()
): TechnicianWorkloadSummary[] {
  return technicians.map((tech) => {
    let assignedCount = 0;
    let inProgressCount = 0;
    let onHoldCount = 0;
    let overdueCount = 0;
    let earliestTargetTime: number | null = null;

    for (const ticket of tech.assignedTickets) {
      if (ticket.status === TicketStatus.ASSIGNED) {
        assignedCount++;
      } else if (ticket.status === TicketStatus.IN_PROGRESS) {
        inProgressCount++;
      } else if (ticket.status === TicketStatus.ON_HOLD) {
        onHoldCount++;
      } else {
        continue;
      }

      if (isOverdue(ticket.targetDate, ticket.status, now)) {
        overdueCount++;
      }

      if (ticket.targetDate) {
        const ts = new Date(ticket.targetDate).getTime();
        if (!Number.isNaN(ts) && (earliestTargetTime === null || ts < earliestTargetTime)) {
          earliestTargetTime = ts;
        }
      }
    }

    const totalOpen = assignedCount + inProgressCount + onHoldCount;

    return {
      id: tech.id,
      name: tech.name,
      email: tech.email,
      phone: tech.phone,
      specialization: tech.specialization || "general",
      assignedCount,
      inProgressCount,
      onHoldCount,
      overdueCount,
      totalOpen,
      nearestTargetDate:
        earliestTargetTime !== null ? new Date(earliestTargetTime).toISOString() : null,
    };
  });
}
