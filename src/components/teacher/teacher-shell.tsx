"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
} from "lucide-react";
import { NotificationBell } from "@/components/shared/notification-bell";
import { SignOutButton } from "@/components/shared/sign-out-button";
import { TeacherCodeBadge } from "@/components/shared/teacher-code-badge";
import type { DashboardNotificationItem } from "@/server/dal/dashboards";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

interface TeacherNavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  enabled: boolean;
}

const TEACHER_NAV_ITEMS: readonly TeacherNavItem[] = [
  {
    label: "Dashboard",
    href: "/teacher/dashboard",
    icon: LayoutDashboard,
    enabled: true,
  },
  {
    label: "Roster",
    href: "/teacher/students",
    icon: Users,
    enabled: true,
  },
  {
    label: "Subjects",
    href: "/teacher/subjects",
    icon: BookOpen,
    enabled: true,
  },
  {
    label: "Checklists",
    href: "/teacher/checklists",
    icon: CheckSquare,
    enabled: true,
  },
  {
    label: "Exams",
    href: "/teacher/exams",
    icon: FileText,
    enabled: true,
  },
  {
    label: "Grading",
    href: "/teacher/grading",
    icon: ClipboardCheck,
    enabled: false,
  },
] as const;

const MOBILE_BOTTOM_ITEMS = TEACHER_NAV_ITEMS.filter((item) =>
  ["Dashboard", "Roster", "Checklists", "Exams"].includes(item.label),
);

interface TeacherShellProps {
  user: {
    name?: string | null;
    email?: string | null;
    teacherCode: string | null;
  };
  notifications?: {
    unreadCount: number;
    items: DashboardNotificationItem[];
  };
  children: ReactNode;
}

export function TeacherShell({
  user,
  notifications = { unreadCount: 0, items: [] },
  children,
}: TeacherShellProps) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const displayName = user.name?.trim() || "Teacher";

  function renderNavItems(isCollapsed: boolean, closeDrawerOnClick = false) {
    return (
      <ul className="space-y-1">
        {TEACHER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          if (!item.enabled) {
            return (
              <li key={item.label}>
                <span
                  aria-disabled="true"
                  title={isCollapsed ? `${item.label} (Upcoming)` : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground/70 select-none",
                    isCollapsed && "justify-center px-0",
                  )}
                >
                  <Icon
                    className="size-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {!isCollapsed && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Soon
                      </span>
                    </>
                  )}
                </span>
              </li>
            );
          }

          return (
            <li key={item.label}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                title={isCollapsed ? item.label : undefined}
                onClick={() => {
                  if (closeDrawerOnClick) setDrawerOpen(false);
                }}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isCollapsed && "justify-center px-0",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted",
                )}
              >
                <Icon
                  className="size-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {!isCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to main content
      </a>
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Teacher workspace navigation"
        className={cn(
          "hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-150 lg:flex",
          sidebarCollapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-sidebar-border px-3",
            sidebarCollapsed ? "justify-center" : "justify-between",
          )}
        >
          {!sidebarCollapsed && (
            <Link
              href="/teacher/dashboard"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-md px-1 font-heading text-base font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
          )}

          <Button
            type="button"
            variant="ghost"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="min-h-11 w-11 px-0 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen
                className="size-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <PanelLeftClose
                className="size-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
          </Button>
        </div>

        <nav className="flex-1 p-3">{renderNavItems(sidebarCollapsed)}</nav>

        <div className="border-t border-sidebar-border p-3">
          {!sidebarCollapsed && (
            <div className="mb-3 rounded-md border border-border bg-muted/60 px-3 py-2">
              <p className="truncate text-sm font-medium text-foreground">
                {displayName}
              </p>
              {user.email && (
                <p className="truncate text-xs text-muted-foreground">
                  {user.email}
                </p>
              )}
            </div>
          )}
          <SignOutButton
            compact={sidebarCollapsed}
            className="w-full justify-center"
          />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header (Mobile + Desktop) */}
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              {/* Mobile Drawer Trigger */}
              <div className="lg:hidden">
                <Drawer
                  open={drawerOpen}
                  onOpenChange={setDrawerOpen}
                  swipeDirection="left"
                >
                  <DrawerTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label="Open navigation menu"
                        className="min-h-11 w-11 px-0 text-foreground hover:bg-muted"
                      >
                        <Menu
                          className="size-5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    }
                  />

                  <DrawerContent className="bg-card">
                    <DrawerHeader className="border-b border-border pb-4 text-left">
                      <DrawerTitle className="flex items-center gap-2.5 font-heading text-base font-semibold">
                        <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                          <GraduationCap
                            className="size-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </span>
                        <span>TuitionLMS</span>
                      </DrawerTitle>
                    </DrawerHeader>

                    <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
                      <nav aria-label="Mobile teacher navigation">
                        {renderNavItems(false, true)}
                      </nav>

                      <div className="space-y-3 border-t border-border pt-4">
                        {user.teacherCode && (
                          <TeacherCodeBadge
                            teacherCode={user.teacherCode}
                            className="w-full justify-between"
                          />
                        )}
                        <div className="rounded-md border border-border bg-muted/60 px-3 py-2">
                          <p className="truncate text-sm font-medium text-foreground">
                            {displayName}
                          </p>
                          {user.email && (
                            <p className="truncate text-xs text-muted-foreground">
                              {user.email}
                            </p>
                          )}
                        </div>
                        <DrawerClose
                          render={<SignOutButton className="w-full" />}
                        />
                      </div>
                    </div>
                  </DrawerContent>
                </Drawer>
              </div>

              <Link
                href="/teacher/dashboard"
                className="inline-flex min-h-11 items-center gap-2 rounded-md font-heading text-base font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
              >
                <span>Teacher</span>
              </Link>

              <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
                Teacher Workspace
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {user.teacherCode && (
                <>
                  <TeacherCodeBadge
                    teacherCode={user.teacherCode}
                    showLabel={false}
                    className="sm:hidden"
                  />
                  <TeacherCodeBadge
                    teacherCode={user.teacherCode}
                    showLabel
                    className="hidden sm:inline-flex"
                  />
                </>
              )}
              <NotificationBell
                role="TEACHER"
                initialUnreadCount={notifications.unreadCount}
                initialItems={notifications.items}
              />
              <div className="hidden sm:block lg:hidden">
                <SignOutButton compact />
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8"
        >
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Teacher primary mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="grid grid-cols-4">
            {MOBILE_BOTTOM_ITEMS.map((item) => {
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
    </div>
  );
}
