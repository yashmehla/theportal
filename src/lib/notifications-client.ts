import type { NotificationDTO } from "@/types/portal";

export const NOTIFICATIONS_SYNC_EVENT = "portal-notifications-sync";

export interface NotificationsSyncDetail {
  link: string;
  unreadCount?: number;
}

// Tracks known unread notification links in memory so opening unrelated chats
// or threads makes zero unnecessary PATCH requests.
let notificationsLoaded = false;
const unreadLinks = new Set<string>();
const inflightByLink = new Set<string>();

export function syncUnreadLinksFromList(notifications: NotificationDTO[]): void {
  notificationsLoaded = true;
  unreadLinks.clear();
  for (const n of notifications) {
    if (!n.isRead && n.link) {
      unreadLinks.add(n.link);
    }
  }
}

export function trackIncomingUnreadLink(link: string): void {
  if (link) {
    unreadLinks.add(link);
  }
}

export function clearTrackedUnreadLink(link?: string): void {
  if (link) {
    unreadLinks.delete(link);
  } else {
    unreadLinks.clear();
  }
}

export async function markNotificationsReadByLink(link: string): Promise<void> {
  if (typeof window === "undefined" || !link.startsWith("/")) return;
  if (notificationsLoaded && !unreadLinks.has(link)) return;
  if (inflightByLink.has(link)) return;

  inflightByLink.add(link);
  try {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link }),
    });
    if (!res.ok) return;
    unreadLinks.delete(link);
    const data = await res.json();
    window.dispatchEvent(
      new CustomEvent<NotificationsSyncDetail>(NOTIFICATIONS_SYNC_EVENT, {
        detail: {
          link,
          unreadCount:
            typeof data.unreadCount === "number" ? data.unreadCount : undefined,
        },
      })
    );
  } catch {
    // Non-fatal
  } finally {
    inflightByLink.delete(link);
  }
}
