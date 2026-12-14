"use client";

import React from "react";
import Link from "next/link";
import { Role } from "@prisma/client";
import { LogOut, Bell, Asterisk } from "lucide-react";
import { STRINGS } from "@/lib/constants/strings";

interface TopBarProps {
  userName: string;
  userRole: Role;
  unreadCount: number;
  onLogout: () => Promise<void> | void;
  title?: string;
}

export function TopBar({
  userName,
  userRole,
  unreadCount,
  onLogout,
  title,
}: TopBarProps) {
  const roleLabel = STRINGS.roles[userRole] || userRole;

  return (
    <header className="h-14 md:h-16 bg-paper/95 backdrop-blur-md border-b border-borderline px-4 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
      {/* Left: Mobile Clean Brand Mark + Page Title / Desktop Page Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/"
          className="md:hidden inline-flex items-center gap-2 flex-shrink-0"
          aria-label="CampusFix home"
        >
          <span className="w-7 h-7 rounded-sm bg-espresso text-paper flex items-center justify-center shadow-sm">
            <Asterisk className="w-4 h-4" aria-hidden="true" />
          </span>
          {!title && (
            <span className="font-serif text-lg tracking-tight text-ink leading-none">
              CampusFix.
            </span>
          )}
        </Link>

        {title && (
          <p className="text-sm md:text-base font-semibold tracking-tight text-ink truncate">
            {title}
          </p>
        )}
      </div>

      {/* Right: Alerts + User Identity + Desktop Sign Out */}
      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
        <Link
          href="/notifications"
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className="relative p-2 rounded-sm text-ink hover:bg-ivory border border-transparent hover:border-borderline transition-colors min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
        >
          <Bell className="w-4 h-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-semantic-red text-paper text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Link>

        {/* User Info Badge */}
        <div className="hidden sm:flex flex-col text-right border-l border-borderline pl-4">
          <span className="text-xs font-semibold text-ink leading-tight">
            {userName}
          </span>
          <span className="text-[11px] text-muted font-medium">{roleLabel}</span>
        </div>

        {/* Desktop Logout Button (Mobile Logout is in Bottom Nav Menu Sheet) */}
        <button
          type="button"
          onClick={onLogout}
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium text-ink hover:text-[#7D1F19] hover:bg-semantic-red-light/60 border border-borderline bg-parchment transition-colors min-h-[36px]"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{STRINGS.auth.signOutButton}</span>
        </button>
      </div>
    </header>
  );
}
