"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { ShieldAlert, Asterisk } from "lucide-react";
import { STRINGS } from "@/lib/constants/strings";
import {
  getRoleNavLinks,
  getRolePortalSubtitle,
  getEmergencyPhone,
} from "@/lib/constants/navigation";
import { cn } from "../ui/button";

interface SidebarProps {
  userRole: Role;
  unreadCount?: number;
  className?: string;
  onNavigate?: () => void;
}

export function Sidebar({
  userRole,
  unreadCount = 0,
  className,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();
  const navLinks = getRoleNavLinks(userRole);
  const portalSubtitle = getRolePortalSubtitle(userRole);
  const emergencyPhone = getEmergencyPhone();

  return (
    <aside
      className={cn(
        "relative w-64 bg-espresso text-paper flex flex-col h-full border-r border-espresso-light select-none",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-stone via-burgundy-light to-transparent"
      />
      {/* Institutional Editorial Brand Header */}
      <div className="h-16 flex items-center px-5 border-b border-white/10 gap-3">
        <div className="w-9 h-9 rounded-sm bg-burgundy border border-white/15 flex items-center justify-center text-paper shadow-sm">
          <Asterisk className="w-5 h-5 text-paper" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <span className="font-serif text-xl tracking-tight leading-none text-paper block">
            CampusFix.
          </span>
          <p className="text-[11px] text-stone tracking-wide mt-0.5 truncate">
            {portalSubtitle}
          </p>
        </div>
      </div>

      {/* Primary Role Navigation */}
      <nav aria-label="Workspace navigation" className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone/80">
          {STRINGS.app.facilitiesUnit}
        </p>
        {navLinks.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.matchPrefix);

          const Icon = item.icon;
          const isNotifications = item.href === "/notifications";

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-sm text-sm font-medium transition-all duration-150 min-h-[42px]",
                isActive
                  ? "bg-burgundy text-paper font-semibold border-l-2 border-stone shadow-sm"
                  : "text-stone hover:text-paper hover:bg-white/5 hover:translate-x-0.5"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "w-4 h-4 flex-shrink-0 transition-transform duration-150 group-hover:scale-105",
                    isActive ? "text-paper" : "text-stone/80"
                  )}
                />
                <span className="min-w-0">
                  <span className="block truncate leading-tight">{item.label}</span>
                  <span
                    className={cn(
                      "block text-[10px] truncate mt-0.5",
                      isActive ? "text-stone" : "text-stone/60"
                    )}
                  >
                    {item.hint}
                  </span>
                </span>
              </span>

              {isNotifications && unreadCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-semantic-red text-paper text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Emergency Phone Callout Footer */}
      <div className="px-4 mb-2.5 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-stone/70">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-semantic-green" aria-hidden="true" />
          System Online
        </span>
        <span className="tabular-nums">v1.0</span>
      </div>
      <div className="p-3.5 mx-3 mb-4 rounded-sm bg-black/25 border border-white/10 text-xs space-y-1">
        <div className="flex items-center gap-2 text-paper font-semibold">
          <ShieldAlert aria-hidden="true" className="w-4 h-4 text-[#E7B3AF] flex-shrink-0" />
          <span>Campus Emergency</span>
        </div>
        <p className="text-stone text-[11px] leading-relaxed tabular-nums">
          {emergencyPhone}
        </p>
      </div>
    </aside>
  );
}
