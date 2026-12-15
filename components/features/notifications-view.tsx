"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Role } from "@prisma/client";
import { Bell, CheckCheck, ExternalLink, Inbox } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface NotificationItem {
  id: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  ticketId?: string | null;
  ticket?: {
    id: string;
    ticketNo: string;
    status: string;
  } | null;
}

export function NotificationsView({ userRole }: { userRole: Role }) {
  const { success: toastSuccess, error: toastError } = useToast();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const getTicketHref = (ticketId: string) => {
    if (userRole === Role.ADMIN || userRole === Role.UNIT_HEAD) {
      return `/tickets/${ticketId}`;
    }
    if (userRole === Role.TECHNICIAN) {
      return `/jobs/${ticketId}`;
    }
    return `/requests/${ticketId}`;
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      const data = await res.json();
      if (data.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      toastError("Failed to load notifications");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch {
      toastError("Failed to update notification");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        toastSuccess("All notifications marked as read");
      }
    } catch {
      toastError("Failed to mark all as read");
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-borderline pb-5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Activity Feed
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight flex items-center gap-2.5 mt-1">
            <Bell className="w-6 h-6 text-burgundy" aria-hidden="true" />
            Notifications
          </h1>
          <p className="text-sm text-muted mt-1">
            Real-time updates on assignments, priority changes, status updates, and technician notes.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleMarkAllRead}
            className="flex items-center gap-1.5 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-burgundy" aria-hidden="true" />
            <span>Mark All as Read ({unreadCount})</span>
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0 divide-y divide-borderline">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-12 text-center space-y-3 bg-parchment">
              <Inbox className="w-9 h-9 text-muted mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">No notifications yet</p>
              <p className="text-xs text-muted">
                You will be notified whenever tickets are triaged, assigned, or updated.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                  n.isRead ? "bg-parchment" : "bg-ivory/75 hover:bg-ivory"
                }`}
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-start gap-2.5">
                    {!n.isRead && (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-burgundy flex-shrink-0 mt-1.5"
                      />
                    )}
                    <p
                      className={`text-xs leading-relaxed ${
                        n.isRead ? "text-ink font-normal" : "text-ink font-semibold"
                      }`}
                    >
                      {n.message}
                    </p>
                  </div>

                  <span className="text-[11px] text-muted block pl-4 tabular-nums">
                    {format(new Date(n.createdAt), "MMM d, yyyy HH:mm")}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {n.ticketId && (
                    <Link
                      href={getTicketHref(n.ticketId)}
                      aria-label={`Open ticket ${n.ticket?.ticketNo || ""}`}
                      onClick={() => {
                        if (!n.isRead) handleMarkRead(n.id);
                      }}
                      className="p-2 rounded-sm text-burgundy hover:bg-paper border border-transparent hover:border-borderline transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="text-xs font-semibold text-muted hover:text-ink px-2.5 py-1.5 rounded-sm border border-borderline bg-paper hover:bg-ivory transition-colors"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
