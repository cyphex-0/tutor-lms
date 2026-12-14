"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  FileCheck2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/server/actions/notifications";
import type { DashboardNotificationItem } from "@/server/dal/dashboards";

interface NotificationBellProps {
  role: "TEACHER" | "STUDENT";
  initialUnreadCount: number;
  initialItems: DashboardNotificationItem[];
}

function formatRelativeTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function getNotificationHref(
  role: "TEACHER" | "STUDENT",
  item: DashboardNotificationItem,
): string {
  if (role === "TEACHER") {
    if (item.type === "JOIN_REQUEST") {
      return "/teacher/students?tab=pending";
    }
    if (item.metadata?.examId) {
      return `/teacher/exams/${item.metadata.examId}`;
    }
    if (item.metadata?.studentId) {
      return `/teacher/students/${item.metadata.studentId}`;
    }
    return "/teacher/dashboard";
  }

  if (item.metadata?.examId) {
    return `/student/exams/${item.metadata.examId}`;
  }
  return "/student/dashboard";
}

function getNotificationIcon(type: DashboardNotificationItem["type"]) {
  switch (type) {
    case "MISSED_SUBMISSION":
      return {
        Icon: AlertTriangle,
        className: "text-destructive",
        label: "Missed",
      };
    case "EXAM_SUBMITTED":
      return {
        Icon: FileCheck2,
        className: "text-accent-brand",
        label: "Submitted",
      };
    case "JOIN_REQUEST":
      return {
        Icon: UserPlus,
        className: "text-warning",
        label: "Request",
      };
  }
}

export function NotificationBell({
  role,
  initialUnreadCount,
  initialItems,
}: NotificationBellProps) {
  const router = useRouter();
  const [items, setItems] = useState<DashboardNotificationItem[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(initialItems);
    setUnreadCount(initialUnreadCount);
  }, [initialItems, initialUnreadCount]);

  // Gentle 60s refresh + focus revalidation so alerts appear without manual reload
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 60_000);

    const handleFocus = () => {
      router.refresh();
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [router]);

  function handleSelectNotification(item: DashboardNotificationItem) {
    const targetHref = getNotificationHref(role, item);

    if (!item.isRead) {
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, isRead: true } : entry,
        ),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      startTransition(async () => {
        await markNotificationRead(item.id);
        router.push(targetHref);
      });
      return;
    }

    router.push(targetHref);
  }

  function handleMarkAllRead() {
    if (unreadCount === 0 || isPending) return;

    const prevItems = items;
    const prevUnread = unreadCount;

    setItems((prev) => prev.map((entry) => ({ ...entry, isRead: true })));
    setUnreadCount(0);

    startTransition(async () => {
      const result = await markAllNotificationsRead();
      if (!result.ok) {
        setItems(prevItems);
        setUnreadCount(prevUnread);
        toast.error(result.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label={
              unreadCount > 0
                ? `Notifications (${unreadCount} unread)`
                : "Notifications"
            }
            className="relative min-h-11 w-11 touch-manipulation px-0 text-foreground hover:bg-muted"
          >
            <Bell className="size-5" strokeWidth={1.75} aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[10px] leading-4 font-semibold text-white tabular-nums"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Button>
        }
      />

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(22rem,calc(100vw-1.5rem))] border border-border bg-card p-0 shadow-md ring-0"
      >
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="font-heading text-sm font-semibold text-foreground">
              Notifications
            </span>
            {unreadCount > 0 && (
              <span className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                {unreadCount}
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={isPending}
              className="inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-accent-brand transition-colors hover:bg-muted disabled:opacity-50"
            >
              <CheckCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              All caught up
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Missed submissions and exam updates will appear here.
            </p>
          </div>
        ) : (
          <div className="max-h-80 divide-y divide-border overflow-y-auto">
            {items.map((item) => {
              const { Icon, className: iconClass, label } =
                getNotificationIcon(item.type);

              return (
                <DropdownMenuItem
                  key={item.id}
                  onClick={() => handleSelectNotification(item)}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-none px-3.5 py-3 focus:bg-muted/70",
                    !item.isRead && "bg-muted/35",
                  )}
                >
                  <Icon
                    className={cn("mt-0.5 size-4 shrink-0", iconClass)}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {item.message}
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {label}
                      </span>
                      {!item.isRead && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-brand">
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-accent-brand"
                          />
                          Unread
                        </span>
                      )}
                    </div>
                  </div>
                </DropdownMenuItem>
              );
            })}
          </div>
        )}

        <DropdownMenuSeparator className="my-0" />
        <div className="p-1">
          <button
            type="button"
            onClick={() =>
              router.push(
                role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard",
              )
            }
            className="flex min-h-11 w-full items-center justify-center rounded-md text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            View dashboard summary
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
