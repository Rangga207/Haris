"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import {
  MoreHorizontal,
  X,
  ShieldAlert,
  LogOut,
  ChevronRight,
  User as UserIcon,
} from "lucide-react";
import {
  getRoleNavLinks,
  getRolePortalSubtitle,
  getEmergencyPhone,
} from "@/lib/constants/navigation";
import { STRINGS } from "@/lib/constants/strings";
import { cn } from "../ui/button";

interface MobileBottomNavProps {
  userName: string;
  userRole: Role;
  unreadCount: number;
  onLogout: () => Promise<void> | void;
}

export function MobileBottomNav({
  userName,
  userRole,
  unreadCount,
  onLogout,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const sheetRef = useRef<HTMLDialogElement>(null);

  const allLinks = getRoleNavLinks(userRole);
  const primaryTabs = allLinks.filter((item) => item.showInMobileBar !== false);
  const secondaryLinks = allLinks.filter((item) => item.showInMobileBar === false);

  const isSecondaryActive = secondaryLinks.some((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.matchPrefix)
  );

  useEffect(() => {
    const dialog = sheetRef.current;
    if (!dialog) return;

    if (moreOpen) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
  }, [moreOpen]);

  const roleLabel = STRINGS.roles[userRole] || userRole;
  const emergencyPhone = getEmergencyPhone();

  return (
    <>
      {/* Native-App Docked Bottom Tab Bar (Mobile Only) */}
      <nav
        aria-label="Mobile app navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-espresso/95 backdrop-blur-md border-t border-white/15 text-paper shadow-[0_-8px_28px_-6px_rgba(33,28,25,0.28)] pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className="grid items-stretch max-w-lg mx-auto px-1.5"
          style={{
            gridTemplateColumns: `repeat(${primaryTabs.length + 1}, minmax(0, 1fr))`,
          }}
        >
          {primaryTabs.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.matchPrefix);
            const Icon = item.icon;
            const isNotifications = item.href === "/notifications";

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 py-2 px-1 min-h-[60px] text-[11px] font-medium transition-transform duration-150 active:scale-95 select-none",
                  isActive ? "text-paper" : "text-stone hover:text-paper"
                )}
              >
                {/* Top active pill accent */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-b-full bg-paper"
                  />
                )}

                <span
                  className={cn(
                    "relative inline-flex items-center justify-center rounded-md px-3 py-1 transition-colors",
                    item.isPrimaryAction
                      ? isActive
                        ? "bg-paper text-espresso shadow-sm"
                        : "bg-burgundy text-paper border border-white/15 shadow-sm"
                      : isActive
                      ? "bg-white/15 text-paper"
                      : "text-stone"
                  )}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {isNotifications && unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} unread`}
                      className="absolute -top-1 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-semantic-red text-paper text-[9px] font-bold flex items-center justify-center tabular-nums ring-2 ring-espresso"
                    >
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </span>

                <span
                  className={cn(
                    "truncate max-w-full leading-none",
                    isActive ? "font-semibold text-paper" : "text-stone/90"
                  )}
                >
                  {item.mobileLabel}
                </span>
              </Link>
            );
          })}

          {/* More / Account Sheet Trigger */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-sheet"
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 py-2 px-1 min-h-[60px] text-[11px] font-medium transition-transform duration-150 active:scale-95 select-none",
              moreOpen || isSecondaryActive ? "text-paper" : "text-stone hover:text-paper"
            )}
          >
            {isSecondaryActive && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-b-full bg-paper"
              />
            )}
            <span
              className={cn(
                "inline-flex items-center justify-center rounded-md px-3 py-1 transition-colors",
                moreOpen || isSecondaryActive ? "bg-white/15 text-paper" : "text-stone"
              )}
            >
              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="truncate max-w-full leading-none">
              {secondaryLinks.length > 0 ? "More" : "Menu"}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Native Bottom-Sheet Menu Dialog */}
      <dialog
        id="mobile-more-sheet"
        ref={sheetRef}
        aria-label="Account and additional navigation"
        onCancel={(e) => {
          e.preventDefault();
          setMoreOpen(false);
        }}
        onClick={(e) => {
          if (e.target === sheetRef.current) {
            setMoreOpen(false);
          }
        }}
        className="cf-dialog md:hidden m-0 p-0 bg-transparent max-w-none max-h-none w-full h-full border-0"
      >
        <div className="fixed inset-x-0 bottom-0 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-lg rounded-t-xl bg-paper border-t border-x border-borderline shadow-editorial-lg p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5 cf-sheet-enter">
            {/* Sheet Drag Handle + Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-espresso text-paper flex items-center justify-center flex-shrink-0">
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">{userName}</p>
                  <p className="text-xs text-muted">
                    {roleLabel} • {getRolePortalSubtitle(userRole)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                autoFocus
                aria-label="Close menu"
                onClick={() => setMoreOpen(false)}
                className="p-2 rounded-sm text-muted hover:text-ink hover:bg-ivory min-w-[40px] min-h-[40px] inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Secondary Admin Tools (when present) */}
            {secondaryLinks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted px-1">
                  Administration Tools
                </p>
                <div className="rounded-md border border-borderline bg-parchment divide-y divide-borderline overflow-hidden">
                  {secondaryLinks.map((item) => {
                    const Icon = item.icon;
                    const active = pathname.startsWith(item.matchPrefix);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "flex items-center justify-between px-4 py-3 text-sm font-medium transition-colors min-h-[48px]",
                          active
                            ? "bg-burgundy/10 text-burgundy font-semibold"
                            : "text-ink hover:bg-ivory"
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="w-4 h-4 text-burgundy" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Emergency Contact Card */}
            <div className="rounded-md bg-semantic-red-light border border-semantic-red-border p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldAlert className="w-4 h-4 text-[#7D1F19] mt-0.5 flex-shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#7D1F19]">
                    Life-Safety & Campus Emergency
                  </p>
                  <p className="text-xs text-[#7D1F19]/90 tabular-nums mt-0.5">
                    {emergencyPhone}
                  </p>
                </div>
              </div>
            </div>

            {/* Sign Out Button */}
            <button
              type="button"
              onClick={async () => {
                setMoreOpen(false);
                await onLogout();
              }}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-sm border border-borderline bg-parchment hover:bg-semantic-red-light/70 hover:border-semantic-red-border hover:text-[#7D1F19] text-sm font-semibold text-ink transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{STRINGS.auth.signOutButton}</span>
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
