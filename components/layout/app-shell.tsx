"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { ShieldCheck } from "lucide-react";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { JWTPayload } from "@/lib/auth";

interface AppShellProps {
  user:
    | JWTPayload
    | {
        id: string;
        name: string;
        email: string;
        role: Role;
        specialization?: string | null;
      };
  children: React.ReactNode;
  pageTitle?: string;
}

export function AppShell({ user, children, pageTitle }: AppShellProps) {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadUnreadCount() {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok && active) {
          const data = await res.json();
          if (typeof data.unreadCount === "number") {
            setUnreadCount(data.unreadCount);
          }
        }
      } catch {
        // Silently ignore background poll failures
      }
    }
    loadUnreadCount();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch (e) {
      console.error("Logout error", e);
    }
  };

  return (
    <div className="min-h-screen bg-ivory flex flex-col md:flex-row font-sans overflow-x-clip">
      {/* Desktop Persistent Sidebar */}
      <div className="hidden md:flex flex-col flex-shrink-0 w-64 fixed inset-y-0 z-40">
        <Sidebar userRole={user.role} unreadCount={unreadCount} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 min-h-screen">
        <TopBar
          userName={user.name}
          userRole={user.role}
          unreadCount={unreadCount}
          onLogout={handleLogout}
          title={pageTitle}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 pt-5 pb-6 sm:px-8 sm:pt-7 md:pb-10 max-w-[1280px] w-full mx-auto focus:outline-none"
        >
          {children}
        </main>

        {/* Institutional Operations Footer */}
        <footer className="border-t border-borderline/80 bg-paper/40 px-4 sm:px-8 py-4 pb-24 md:pb-4">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted">
            <p className="text-center sm:text-left">
              <span className="font-semibold text-ink">CampusFix</span>
              <span aria-hidden="true" className="mx-1.5 text-stone-deep">·</span>
              Campus Facilities &amp; Service Operations
            </p>
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-semantic-green" aria-hidden="true" />
              Secure authenticated session
              <span aria-hidden="true" className="mx-1 text-stone-deep">/</span>
              <span className="tabular-nums">v1.0.0</span>
            </p>
          </div>
        </footer>
      </div>

      {/* Native-App Docked Bottom Tab Bar (Mobile Only) */}
      <MobileBottomNav
        userName={user.name}
        userRole={user.role}
        unreadCount={unreadCount}
        onLogout={handleLogout}
      />
    </div>
  );
}
