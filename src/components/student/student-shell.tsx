"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Users,
} from "lucide-react";
import { NotificationBell } from "@/components/shared/notification-bell";
import { SignOutButton } from "@/components/shared/sign-out-button";
import { cn } from "@/lib/utils";
import type { DashboardNotificationItem } from "@/server/dal/dashboards";

interface StudentNavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  enabled: boolean;
}

const STUDENT_NAV_ITEMS: readonly StudentNavItem[] = [
  {
    label: "Dashboard",
    href: "/student/dashboard",
    icon: LayoutDashboard,
    enabled: true,
  },
  {
    label: "Checklists",
    href: "/student/checklists",
    icon: CheckSquare,
    enabled: true,
  },
  {
    label: "Exams",
    href: "/student/exams",
    icon: FileText,
    enabled: true,
  },
  {
    label: "Teachers",
    href: "/student/join",
    icon: Users,
    enabled: true,
  },
] as const;

interface StudentShellProps {
  user: {
    name?: string | null;
  };
  notifications?: {
    unreadCount: number;
    items: DashboardNotificationItem[];
  };
  children: ReactNode;
}

export function StudentShell({
  user,
  notifications = { unreadCount: 0, items: [] },
  children,
}: StudentShellProps) {
  const pathname = usePathname();
  const displayName = user.name?.trim() || "Student";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to main content
      </a>
      {/* Distraction-free Top Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Link
              href="/student/dashboard"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md font-heading text-base font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <GraduationCap
                  className="size-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <span>TuitionLMS</span>
            </Link>

            {/* Desktop Inline Navigation */}
            <nav
              aria-label="Student desktop navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {STUDENT_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                if (!item.enabled) {
                  return (
                    <span
                      key={item.label}
                      aria-disabled="true"
                      className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground/65 select-none"
                    >
                      <Icon
                        className="size-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                  );
                }

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      isActive
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    )}
                  >
                    <Icon
                      className="size-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="max-w-[115px] truncate text-sm font-medium text-muted-foreground sm:max-w-[200px]">
              {displayName}
            </span>
            <NotificationBell
              role="STUDENT"
              initialUnreadCount={notifications.unreadCount}
              initialItems={notifications.items}
            />
            <SignOutButton compact className="sm:hidden" />
            <SignOutButton className="hidden sm:inline-flex" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 md:py-8 md:pb-8"
      >
        {children}
      </main>

      {/* Thumb-friendly Fixed Bottom Navigation Bar (Mobile) */}
      <nav
        aria-label="Student mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-4">
          {STUDENT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            if (!item.enabled) {
              return (
                <li key={item.label}>
                  <span
                    aria-disabled="true"
                    className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground/60 select-none"
                  >
                    <Icon
                      className="size-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                </li>
              );
            }

            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    isActive
                      ? "font-semibold text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary"
                    />
                  )}
                  <Icon
                    className="size-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
