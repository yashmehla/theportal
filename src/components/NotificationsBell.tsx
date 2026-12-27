"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  CornerDownRight,
  MessageSquare,
  Radio,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  clearTrackedUnreadLink,
  NOTIFICATIONS_SYNC_EVENT,
  syncUnreadLinksFromList,
  trackIncomingUnreadLink,
  type NotificationsSyncDetail,
} from "@/lib/notifications-client";
import { acquirePusherClient, releasePusherClient } from "@/lib/pusher-client";
import type { NotificationDTO, NotificationType } from "@/types/portal";

function formatRelativeTime(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function NotificationIcon({ type }: { type: NotificationType }) {
  if (type === "comment_reply") {
    return <CornerDownRight className="h-3.5 w-3.5 text-[#5c8a73] dark:text-[#7fb399]" />;
  }
  if (type === "chat_reply") {
    return <Radio className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
  }
  if (type === "name_review") {
    return <UserCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
  }
  return <MessageSquare className="h-3.5 w-3.5 text-[#5c8a73] dark:text-[#7fb399]" />;
}

export function NotificationsBell({
  userId,
  onNavigateLink,
  activeLink,
  initialMarkReadLink,
}: {
  userId: string;
  onNavigateLink?: (link: string) => boolean;
  activeLink?: string;
  initialMarkReadLink?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeLinkRef = useRef(activeLink);
  const initialMarkReadRef = useRef(initialMarkReadLink);
  const mutationEpochRef = useRef(0);
  const lastLoadedAtRef = useRef(0);
  const hasPusherRef = useRef(false);

  useEffect(() => {
    activeLinkRef.current = activeLink;
  }, [activeLink]);

  const loadNotifications = useCallback(async (markReadLink?: string) => {
    const epoch = mutationEpochRef.current;
    try {
      const url = markReadLink
        ? `/api/notifications?markReadLink=${encodeURIComponent(markReadLink)}`
        : "/api/notifications";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      if (mutationEpochRef.current !== epoch) return;
      const list: NotificationDTO[] = d.notifications ?? [];
      setNotifications(list);
      setUnreadCount(Number(d.unreadCount || 0));
      syncUnreadLinksFromList(list);
      lastLoadedAtRef.current = Date.now();
    } catch {
      // Ignore transient network failures
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<NotificationsSyncDetail>).detail;
      if (!detail?.link) return;
      mutationEpochRef.current += 1;
      clearTrackedUnreadLink(detail.link);
      setNotifications((prev) =>
        prev.map((n) => (n.link === detail.link ? { ...n, isRead: true } : n))
      );
      if (typeof detail.unreadCount === "number") {
        setUnreadCount(detail.unreadCount);
      }
    };
    window.addEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
    return () => window.removeEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
  }, []);

  useEffect(() => {
    const pusher = acquirePusherClient();
    hasPusherRef.current = Boolean(pusher);

    const initialMark = initialMarkReadRef.current;
    initialMarkReadRef.current = undefined;
    const initialTimer = setTimeout(() => {
      void loadNotifications(initialMark);
    }, 0);

    // Only poll when Pusher real-time is unavailable
    const timer = pusher
      ? null
      : setInterval(() => {
          if (document.visibilityState === "visible") {
            void loadNotifications();
          }
        }, 30000);

    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        (!pusher || Date.now() - lastLoadedAtRef.current > 30000)
      ) {
        void loadNotifications();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    const channelName = `user-${userId}`;
    const channel = pusher ? pusher.subscribe(channelName) : null;
    const onNewNotification = (payload: { notification?: NotificationDTO }) => {
      const incoming = payload?.notification;
      if (!incoming) return;

      if (
        activeLinkRef.current &&
        incoming.link === activeLinkRef.current &&
        !incoming.isRead
      ) {
        mutationEpochRef.current += 1;
        const autoRead: NotificationDTO = { ...incoming, isRead: true };
        setNotifications((prev) => {
          if (prev.some((n) => n._id === incoming._id)) return prev;
          return [autoRead, ...prev].slice(0, 30);
        });
        fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: incoming._id }),
        }).catch(() => {});
        return;
      }

      setNotifications((prev) => {
        if (prev.some((n) => n._id === incoming._id)) return prev;
        return [incoming, ...prev].slice(0, 30);
      });
      if (!incoming.isRead) {
        trackIncomingUnreadLink(incoming.link);
        setUnreadCount((c) => c + 1);
      }
    };

    if (channel) {
      channel.bind("new-notification", onNewNotification);
    }

    return () => {
      clearTimeout(initialTimer);
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel && pusher) {
        channel.unbind("new-notification", onNewNotification);
        pusher.unsubscribe(channelName);
        releasePusherClient();
      }
    };
  }, [userId, loadNotifications]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function markAllRead() {
    mutationEpochRef.current += 1;
    clearTrackedUnreadLink();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => {});
  }

  async function clearAll() {
    mutationEpochRef.current += 1;
    clearTrackedUnreadLink();
    setNotifications([]);
    setUnreadCount(0);
    await fetch("/api/notifications", { method: "DELETE" }).catch(() => {});
  }

  async function handleSelect(n: NotificationDTO) {
    if (!n.isRead) {
      mutationEpochRef.current += 1;
      const hasOtherUnreadForLink = notifications.some(
        (item) => item._id !== n._id && !item.isRead && item.link === n.link
      );
      if (!hasOtherUnreadForLink) {
        clearTrackedUnreadLink(n.link);
      }
      setNotifications((prev) =>
        prev.map((item) =>
          item._id === n._id ? { ...item, isRead: true } : item
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n._id }),
      }).catch(() => {});
    }

    setOpen(false);
    if (onNavigateLink && onNavigateLink(n.link)) {
      return;
    }
    router.push(n.link || "/");
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (
            next &&
            (!hasPusherRef.current || Date.now() - lastLoadedAtRef.current > 30000)
          ) {
            void loadNotifications();
          }
        }}
        className={`relative rounded-md border p-1.5 transition ${
          open
            ? "border-[#5c8a73] bg-[#5c8a73]/10 text-[#3d5e4d] dark:bg-[#5c8a73]/20 dark:text-[#9ed0b6]"
            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
        }`}
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#5c8a73] px-1.5 py-0.2 font-mono text-[10px] font-bold leading-tight text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xl animate-[pop-in_0.14s_ease-out] dark:border-zinc-700 dark:bg-zinc-900 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Notifications
              {unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-[#5c8a73]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]">
                  {unreadCount} new
                </span>
              )}
            </span>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-[#5c8a73] hover:bg-[#5c8a73]/10 dark:text-[#7fb399] dark:hover:bg-[#5c8a73]/20"
                  aria-label="Mark all notifications as read"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  title="Clear all notifications"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="max-h-96 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No notifications yet. Replies to your posts, comments, and chat
                messages will appear here.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleSelect(n)}
                  className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60 ${
                    !n.isRead
                      ? "bg-[#5c8a73]/[0.06] dark:bg-[#5c8a73]/10"
                      : ""
                  }`}
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800">
                    <NotificationIcon type={n.type} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                        {n.title}
                      </p>
                      {!n.isRead && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#5c8a73]" />
                      )}
                    </div>
                    {n.body && (
                      <p className="mt-0.5 line-clamp-2 break-words [overflow-wrap:anywhere] text-[11px] text-zinc-600 dark:text-zinc-400">
                        {n.body}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                      {formatRelativeTime(n.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
