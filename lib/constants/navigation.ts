import { Role } from "@prisma/client";
import {
  Inbox,
  PlusCircle,
  ClipboardList,
  LayoutDashboard,
  Database,
  Users,
  Bell,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { STRINGS } from "@/lib/constants/strings";

export interface RoleNavItem {
  href: string;
  label: string;
  hint: string;
  mobileLabel: string;
  icon: LucideIcon;
  matchPrefix: string;
  exact?: boolean;
  isPrimaryAction?: boolean;
  showInMobileBar?: boolean;
}

export function getRolePortalSubtitle(userRole: Role): string {
  switch (userRole) {
    case Role.ADMIN:
      return "Dispatch Desk";
    case Role.UNIT_HEAD:
      return "Executive Desk";
    case Role.TECHNICIAN:
      return "Field Desk";
    case Role.REPORTER:
    default:
      return "Reporter Desk";
  }
}

export function getEmergencyPhone(): string {
  return process.env.NEXT_PUBLIC_EMERGENCY_PHONE || "+62 21 555-0911";
}

export function getRoleNavLinks(userRole: Role): RoleNavItem[] {
  switch (userRole) {
    case Role.REPORTER:
      return [
        {
          href: "/requests",
          label: STRINGS.nav.myRequests,
          hint: "Track reports",
          mobileLabel: "Requests",
          icon: ClipboardList,
          matchPrefix: "/requests",
          exact: true,
          showInMobileBar: true,
        },
        {
          href: "/requests/new",
          label: STRINGS.nav.newRequest,
          hint: "Submit problem",
          mobileLabel: "Report",
          icon: PlusCircle,
          matchPrefix: "/requests/new",
          isPrimaryAction: true,
          showInMobileBar: true,
        },
        {
          href: "/notifications",
          label: STRINGS.nav.notifications,
          hint: "Updates & replies",
          mobileLabel: "Alerts",
          icon: Bell,
          matchPrefix: "/notifications",
          showInMobileBar: true,
        },
      ];

    case Role.ADMIN:
      return [
        {
          href: "/inbox",
          label: STRINGS.nav.inbox,
          hint: "Triage queue",
          mobileLabel: "Inbox",
          icon: Inbox,
          matchPrefix: "/inbox",
          showInMobileBar: true,
        },
        {
          href: "/tickets/new",
          label: "New Ticket",
          hint: "Log for user",
          mobileLabel: "New",
          icon: PlusCircle,
          matchPrefix: "/tickets/new",
          isPrimaryAction: true,
          showInMobileBar: true,
        },
        {
          href: "/dashboard",
          label: STRINGS.nav.dashboard,
          hint: "Live charts & SLA",
          mobileLabel: "Overview",
          icon: LayoutDashboard,
          matchPrefix: "/dashboard",
          showInMobileBar: true,
        },
        {
          href: "/admin/master-data",
          label: STRINGS.nav.masterData,
          hint: "Buildings & rooms",
          mobileLabel: "Locations",
          icon: Database,
          matchPrefix: "/admin/master-data",
          showInMobileBar: false,
        },
        {
          href: "/admin/users",
          label: STRINGS.nav.users,
          hint: "Staff & accounts",
          mobileLabel: "Users",
          icon: Users,
          matchPrefix: "/admin/users",
          showInMobileBar: false,
        },
        {
          href: "/notifications",
          label: STRINGS.nav.notifications,
          hint: "Alerts & feed",
          mobileLabel: "Alerts",
          icon: Bell,
          matchPrefix: "/notifications",
          showInMobileBar: true,
        },
      ];

    case Role.TECHNICIAN:
      return [
        {
          href: "/jobs",
          label: STRINGS.nav.myJobs,
          hint: "Assigned repairs",
          mobileLabel: "My Jobs",
          icon: Wrench,
          matchPrefix: "/jobs",
          showInMobileBar: true,
        },
        {
          href: "/notifications",
          label: STRINGS.nav.notifications,
          hint: "Dispatches & notes",
          mobileLabel: "Alerts",
          icon: Bell,
          matchPrefix: "/notifications",
          showInMobileBar: true,
        },
      ];

    case Role.UNIT_HEAD:
      return [
        {
          href: "/dashboard",
          label: STRINGS.nav.dashboard,
          hint: "KPIs & charts",
          mobileLabel: "Overview",
          icon: LayoutDashboard,
          matchPrefix: "/dashboard",
          showInMobileBar: true,
        },
        {
          href: "/inbox",
          label: STRINGS.nav.inbox,
          hint: "All tickets",
          mobileLabel: "Inbox",
          icon: Inbox,
          matchPrefix: "/inbox",
          showInMobileBar: true,
        },
        {
          href: "/notifications",
          label: STRINGS.nav.notifications,
          hint: "Escalations",
          mobileLabel: "Alerts",
          icon: Bell,
          matchPrefix: "/notifications",
          showInMobileBar: true,
        },
      ];

    default:
      return [];
  }
}
