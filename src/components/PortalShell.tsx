"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Flame,
  Clock,
  Trophy,
  Search,
  Plus,
  MessageSquare,
  ArrowUp,
  ArrowDown,
  Menu,
  X,
  LogOut,
  SlidersHorizontal,
  Home,
  Bookmark,
  Radio,
  Users,
  ExternalLink,
  Layers,
  Shield,
  Pin,
  Lock,
  Unlock,
  Trash2,
  Settings,
  Check,
} from "lucide-react";
import type {
  CommunityDTO,
  CommunityType,
  PostDTO,
  SessionUser,
} from "@/types/portal";
import { getTagStyle } from "@/lib/tag-colors";
import { markNotificationsReadByLink } from "@/lib/notifications-client";
import { AuthModal } from "./AuthModal";
import { ProfileModal } from "./ProfileModal";
import { NewPostModal } from "./NewPostModal";
import { LiveChatPanel } from "./LiveChatPanel";
import { DirectMessagesPanel } from "./DirectMessagesPanel";
import { NotificationsBell } from "./NotificationsBell";
import { VerifiedBadge } from "./VerifiedBadge";

interface PortalShellProps {
  user: SessionUser | null;
  googleEnabled: boolean;
  allowedDomain: string | null;
}

const SECTION_LABELS: { type: CommunityType; label: string }[] = [
  { type: "college", label: "Campus" },
  { type: "department", label: "Departments" },
  { type: "year", label: "Batches" },
  { type: "club", label: "Clubs" },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export function PortalShell({
  user,
  googleEnabled,
  allowedDomain,
}: PortalShellProps) {
  const [communities, setCommunities] = useState<CommunityDTO[]>([]);
  const [loadingCommunities, setLoadingCommunities] = useState(true);
  const [activeSlug, setActiveSlug] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"feed" | "chat">("feed");
  const [sort, setSort] = useState<"hot" | "new" | "top">("hot");
  const [flairFilter, setFlairFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [postsPage, setPostsPage] = useState(1);
  const [postsHasMore, setPostsHasMore] = useState(false);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dmPartnerId, setDmPartnerId] = useState<string | null>(null);
  const [dmUnread, setDmUnread] = useState(0);
  const [chatUnread, setChatUnread] = useState<Record<string, number>>({});
  const [siteConfig, setSiteConfig] = useState<{
    announcementEnabled: boolean;
    announcementText: string;
    announcementType: "info" | "success" | "warning" | "urgent";
    announcementLink: string;
    readOnlyMode: boolean;
    readOnlyMessage: string;
  } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const urlInitializedRef = useRef(false);
  const swipeRef = useRef<{ x: number; y: number; time: number } | null>(null);

  function markChannelRead(slug: string, syncServer = true) {
    if (
      !user ||
      !slug ||
      slug === "all" ||
      slug === "home" ||
      slug === "__dm__"
    ) {
      return;
    }
    setChatUnread((prev) => {
      if (!prev[slug]) return prev;
      const next = { ...prev };
      delete next[slug];
      return next;
    });
    if (syncServer) {
      fetch("/api/chat/unread", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markReadSlug: slug }),
      }).catch(() => {});
      void markNotificationsReadByLink(
        `/?space=${encodeURIComponent(slug)}&tab=chat`
      );
    }
  }

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const openAuth = (mode: "login" | "register" = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  };
  const [profileOpen, setProfileOpen] = useState(false);
  const [newPostOpen, setNewPostOpen] = useState(false);
  const [createCommunityOpen, setCreateCommunityOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState("");
  const [resending, setResending] = useState(false);

  const isUnverified = Boolean(user && user.emailVerified === false);
  const isModOrAdmin = user?.role === "admin" || user?.role === "mod";

  const [newCommName, setNewCommName] = useState("");
  const [newCommType, setNewCommType] = useState<CommunityType>("club");
  const [newCommDesc, setNewCommDesc] = useState("");
  const [newCommIcon, setNewCommIcon] = useState("CLB");
  const [commError, setCommError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const spaceParam = params.get("space");
      const tabParam = params.get("tab");
      const dmParam = params.get("dm");
      const sortParam = params.get("sort");
      const flairParam = params.get("flair");
      const queryParam = params.get("q");

      if (spaceParam) {
        setActiveSlug(spaceParam);
        if (spaceParam === "__dm__" && dmParam) {
          setDmPartnerId(dmParam);
        } else if (tabParam === "chat" && spaceParam !== "all") {
          setActiveTab("chat");
        }
      }
      if (sortParam === "hot" || sortParam === "new" || sortParam === "top") {
        setSort(sortParam);
      }
      if (flairParam) {
        setFlairFilter(flairParam);
      }
      if (queryParam) {
        setSearchQuery(queryParam);
      }
      urlInitializedRef.current = true;
    }, 0);

    fetch("/api/communities")
      .then((r) => r.json())
      .then((d) => {
        setCommunities(d.communities ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingCommunities(false));

    fetch("/api/site-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.config) {
          setSiteConfig(d.config);
        }
      })
      .catch(() => {});

    if (user) {
      fetch("/api/dm")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.conversations) {
            const total = (d.conversations as { unreadCount: number }[]).reduce(
              (acc, c) => acc + (c.unreadCount || 0),
              0
            );
            setDmUnread(total);
          }
        })
        .catch(() => {});
    }

    return () => clearTimeout(t);
  }, [user]);

  useEffect(() => {
    if (!urlInitializedRef.current) return;
    const params = new URLSearchParams();
    if (activeSlug && activeSlug !== "all") {
      params.set("space", activeSlug);
      if (activeSlug === "__dm__" && dmPartnerId) {
        params.set("dm", dmPartnerId);
      } else if (activeTab === "chat") {
        params.set("tab", "chat");
      }
    }
    if (sort !== "hot") params.set("sort", sort);
    if (flairFilter) params.set("flair", flairFilter);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());

    const qs = params.toString();
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [activeSlug, activeTab, dmPartnerId, sort, flairFilter, searchQuery]);

  useEffect(() => {
    if (!user) return;
    const ping = () => {
      if (document.visibilityState === "visible") {
        fetch("/api/presence", { method: "POST" }).catch(() => {});
      }
    };
    ping();
    const timer = setInterval(ping, 45000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [user]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const syncViewport = () => {
      document.documentElement.style.setProperty(
        "--vv-height",
        `${vv.height}px`
      );
      document.documentElement.style.setProperty(
        "--vv-offset-top",
        `${vv.offsetTop}px`
      );
      const isKb = vv.height < window.innerHeight - 120;
      document.documentElement.dataset.keyboardOpen = isKb ? "1" : "0";
      setKeyboardOpen(isKb);
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };
    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, []);

  useEffect(() => {
    if (activeTab === "chat" && activeSlug && activeSlug !== "__dm__") {
      const t = setTimeout(() => {
        markChannelRead(activeSlug);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [activeSlug, activeTab]);

  useEffect(() => {
    if (!user || communities.length === 0) return;
    let active = true;

    async function fetchUnreadCounts() {
      const joinedSlugs = communities
        .filter((c) => c.joined || user?.role === "admin")
        .map((c) => c.slug);

      if (joinedSlugs.length > 0) {
        try {
          const isViewingChat = activeTab === "chat" && activeSlug !== "__dm__";
          const res = await fetch("/api/chat/unread", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slugs: joinedSlugs,
              markReadSlug: isViewingChat ? activeSlug : undefined,
            }),
          });
          if (res.ok && active) {
            const data = await res.json();
            const counts = (data.counts ?? {}) as Record<string, number>;
            if (isViewingChat) {
              delete counts[activeSlug];
            }
            setChatUnread(counts);
          }
        } catch {
          // Ignore transient network errors
        }
      }

      if (activeSlug !== "__dm__") {
        try {
          const dmRes = await fetch("/api/dm");
          if (dmRes.ok && active) {
            const d = await dmRes.json();
            const total = (
              (d.conversations ?? []) as { unreadCount: number }[]
            ).reduce((acc, c) => acc + (c.unreadCount || 0), 0);
            setDmUnread(total);
          }
        } catch {
          // Ignore transient network errors
        }
      }
    }

    fetchUnreadCounts();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchUnreadCounts();
    }, 30000);

    const onVisible = () => {
      if (document.visibilityState === "visible") fetchUnreadCounts();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, communities, activeSlug, activeTab]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    if (activeSlug === "__dm__") return;
    let active = true;
    const t = setTimeout(() => {
      if (active) {
        setLoadingPosts(true);
        setPostsPage(1);
      }
    }, 0);
    const params = new URLSearchParams({
      community: activeSlug,
      sort,
      page: "1",
    });
    if (flairFilter) params.set("flair", flairFilter);
    if (debouncedSearch) params.set("q", debouncedSearch);

    fetch(`/api/posts?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setPosts(d.posts ?? []);
        setPostsHasMore(Boolean(d.hasMore));
      })
      .finally(() => {
        if (active) setLoadingPosts(false);
      });

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [activeSlug, sort, flairFilter, debouncedSearch]);

  async function loadMorePosts() {
    if (loadingMorePosts || !postsHasMore || activeSlug === "__dm__") return;
    setLoadingMorePosts(true);
    const nextPage = postsPage + 1;
    try {
      const params = new URLSearchParams({
        community: activeSlug,
        sort,
        page: String(nextPage),
      });
      if (flairFilter) params.set("flair", flairFilter);
      if (debouncedSearch) params.set("q", debouncedSearch);

      const res = await fetch(`/api/posts?${params.toString()}`);
      if (!res.ok) return;
      const d = await res.json();
      const incoming: PostDTO[] = d.posts ?? [];
      setPostsHasMore(Boolean(d.hasMore));
      setPostsPage(nextPage);
      if (incoming.length > 0) {
        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p._id));
          return [...prev, ...incoming.filter((p) => !seen.has(p._id))];
        });
      }
    } finally {
      setLoadingMorePosts(false);
    }
  }

  const activeCommunity = useMemo(
    () => communities.find((c) => c.slug === activeSlug) ?? null,
    [communities, activeSlug]
  );

  const groupedCommunities = useMemo(() => {
    const map = new Map<CommunityType, CommunityDTO[]>();
    for (const { type } of SECTION_LABELS) map.set(type, []);
    for (const c of communities) {
      map.get(c.type)?.push(c);
    }
    return map;
  }, [communities]);

  async function handleResendVerification() {
    if (!user?.email || resending) return;
    setResending(true);
    setResendMsg("");
    try {
      await fetch("/api/auth/verify-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email }),
      });
      setResendMsg(`Verification link sent to ${user.email}.`);
    } finally {
      setResending(false);
    }
  }

  async function handleVote(postId: string, value: 1 | -1) {
    if (!user) return setAuthOpen(true);
    if (isUnverified) return;
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetId: postId, targetType: "post", value }),
    });
    if (res.ok) {
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) =>
          p._id === postId
            ? { ...p, score: data.score, userVote: data.userVote }
            : p
        )
      );
    }
  }

  async function handleToggleJoin(slug: string) {
    if (!user) return setAuthOpen(true);
    if (isUnverified) return;
    const res = await fetch(`/api/communities/${slug}/join`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      setCommunities((prev) =>
        prev.map((c) =>
          c.slug === slug
            ? { ...c, joined: data.joined, memberCount: data.memberCount }
            : c
        )
      );
    }
  }

  async function handleCreateCommunity(e: React.FormEvent) {
    e.preventDefault();
    setCommError("");
    const res = await fetch("/api/communities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCommName,
        type: newCommType,
        description: newCommDesc,
        icon: newCommIcon.slice(0, 4).toUpperCase(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCommError(data.error || "Could not create community.");
      return;
    }
    setCommunities((prev) => [...prev, data.community]);
    setActiveSlug(data.community.slug);
    setCreateCommunityOpen(false);
    setNewCommName("");
    setNewCommDesc("");
  }

  async function handleAdminModeratePost(
    postId: string,
    updates: { isPinned?: boolean; isLocked?: boolean }
  ) {
    const res = await fetch(`/api/posts/${postId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) =>
          p._id === postId
            ? { ...p, isPinned: data.isPinned, isLocked: data.isLocked }
            : p
        )
      );
    }
  }

  async function handleAdminDeletePost(postId: string) {
    const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      setConfirmDeleteId(null);
    }
  }

  function selectSpace(slug: string) {
    setActiveSlug(slug);
    setFlairFilter("");
    if (slug === "all" || slug === "home") {
      setActiveTab("feed");
    }
    setMobileMenuOpen(false);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 lg:hidden">
        <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Communities</span>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div className="space-y-0.5">
          <button
            onClick={() => selectSpace("all")}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
              activeSlug === "all"
                ? "bg-[#5c8a73]/12 font-semibold text-zinc-950 dark:bg-[#5c8a73]/20 dark:text-zinc-50"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
            }`}
          >
            <Home
              className={`h-4 w-4 ${
                activeSlug === "all" ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
              }`}
            />
            <span>Home Feed</span>
          </button>

          <button
            onClick={() => (user ? selectSpace("home") : setAuthOpen(true))}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
              activeSlug === "home"
                ? "bg-[#5c8a73]/12 font-semibold text-zinc-950 dark:bg-[#5c8a73]/20 dark:text-zinc-50"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${
                activeSlug === "home" ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
              }`}
            />
            <span>Joined</span>
          </button>

          <button
            onClick={() => (user ? selectSpace("__dm__") : setAuthOpen(true))}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
              activeSlug === "__dm__"
                ? "bg-[#5c8a73]/12 font-semibold text-zinc-950 dark:bg-[#5c8a73]/20 dark:text-zinc-50"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
            }`}
          >
            <MessageSquare
              className={`h-4 w-4 ${
                activeSlug === "__dm__" ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
              }`}
            />
            <span>Direct Messages</span>
            {dmUnread > 0 && (
              <span className="ml-auto rounded-full bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                {dmUnread}
              </span>
            )}
          </button>
        </div>

        {loadingCommunities && communities.length === 0 ? (
          <div className="space-y-2 px-2.5 py-2">
            <div className="h-3 w-24 rounded bg-zinc-200 animate-pulse dark:bg-zinc-800" />
            <div className="h-7 w-full rounded bg-zinc-100 animate-pulse dark:bg-zinc-800/70" />
            <div className="h-7 w-full rounded bg-zinc-100 animate-pulse dark:bg-zinc-800/70" />
            <div className="h-7 w-4/5 rounded bg-zinc-100 animate-pulse dark:bg-zinc-800/70" />
          </div>
        ) : communities.length === 0 ? (
          <div className="rounded-md border border-dashed border-zinc-200 p-3 text-center dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">No spaces created yet.</p>
            <button
              disabled={isUnverified}
              onClick={() =>
                user ? setCreateCommunityOpen(true) : setAuthOpen(true)
              }
              className="mt-2 inline-flex items-center gap-1 rounded-md bg-[#5c8a73] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New Space
            </button>
          </div>
        ) : (
          SECTION_LABELS.map(({ type, label }) => {
          const items = groupedCommunities.get(type) ?? [];
          if (items.length === 0) return null;
          return (
            <div key={type}>
              <div className="mb-1 flex items-center justify-between px-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {label}
                </span>
                {type === "club" && !isUnverified && (
                  <button
                    onClick={() =>
                      user ? setCreateCommunityOpen(true) : setAuthOpen(true)
                    }
                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    title="Create community"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="space-y-0.5">
                {items.map((c) => {
                  const isActive = activeSlug === c.slug;
                  const unread = chatUnread[c.slug] || 0;
                  return (
                    <button
                      key={c.slug}
                      onClick={() => selectSpace(c.slug)}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition ${
                        isActive
                          ? "border-l-2 border-[#5c8a73] bg-[#5c8a73]/10 font-semibold text-zinc-950 dark:bg-[#5c8a73]/15 dark:text-zinc-50"
                          : unread > 0
                            ? "font-bold text-zinc-950 hover:bg-zinc-100 dark:text-zinc-50 dark:hover:bg-zinc-800/80"
                            : c.joined
                              ? "font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
                              : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                      }`}
                    >
                      <span className="truncate">{c.name}</span>
                      {unread > 0 ? (
                        <span className="shrink-0 rounded-full bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      ) : c.joined ? (
                        <span
                          className="inline-flex shrink-0 items-center text-zinc-400 dark:text-zinc-500"
                          title="Joined"
                          aria-label="Joined"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })
        )}
      </div>

      {/* Bottom Account & Settings Bar (Discord-style) */}
      <div className="shrink-0 border-t border-zinc-200 bg-zinc-50/90 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-950/70">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(true);
                setMobileMenuOpen(false);
              }}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 text-left transition hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
              title="Account Settings"
            >
              <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#5c8a73]/15 font-mono text-xs font-semibold text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]">
                {(user.name?.[0] || "J").toUpperCase()}
                <span
                  className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-zinc-50 dark:ring-zinc-950"
                  title="Online"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <span className="truncate">{user.name}</span>
                  <VerifiedBadge verified={user.emailVerified} />
                </div>
                <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  {user.department || "GEN"} &apos;
                  {user.batchYear?.slice(-2) || "27"}
                </div>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              {isModOrAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-[#5c8a73] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-[#7fb399]"
                  title={user.role === "admin" ? "Admin Panel" : "Mod Panel"}
                  aria-label="Admin Panel"
                >
                  <Shield className="h-4 w-4" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="rounded p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                title="Account Settings"
                aria-label="Account Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => signOut()}
                className="rounded p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                openAuth("login");
                setMobileMenuOpen(false);
              }}
              className="flex-1 rounded-md border border-zinc-300 bg-white py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                openAuth("register");
                setMobileMenuOpen(false);
              }}
              className="flex-1 rounded-md bg-[#5c8a73] py-1.5 text-xs font-semibold text-white transition hover:bg-[#4d7661]"
            >
              Sign Up
            </button>
          </div>
        )}
        <div className="mt-2 flex items-center justify-center gap-2.5 text-[10px] text-zinc-400 dark:text-zinc-500">
          <Link href="/terms" className="hover:text-zinc-600 hover:underline dark:hover:text-zinc-300">
            Terms
          </Link>
          <span>·</span>
          <Link href="/privacy" className="hover:text-zinc-600 hover:underline dark:hover:text-zinc-300">
            Privacy
          </Link>
        </div>
      </div>
    </div>
  );

  const totalChannelUnread = Object.values(chatUnread).reduce(
    (sum, n) => sum + n,
    0
  );
  const totalUnseen = dmUnread + totalChannelUnread;

  return (
    <div
      style={{
        height: "var(--vv-height, 100dvh)",
        top: "var(--vv-offset-top, 0px)",
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (!t) return;
        swipeRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
      }}
      onTouchEnd={(e) => {
        const start = swipeRef.current;
        swipeRef.current = null;
        if (!start) return;
        const t = e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        const dt = Date.now() - start.time;
        if (dt > 500 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) {
          return;
        }
        if (mobileMenuOpen) {
          if (dx < -55) setMobileMenuOpen(false);
          return;
        }
        if (dx > 60 && start.x <= 64) {
          setMobileMenuOpen(true);
          return;
        }
        if (activeCommunity && activeSlug !== "__dm__") {
          if (dx < -70 && activeTab === "feed") {
            setActiveTab("chat");
          } else if (dx > 70 && start.x > 64 && activeTab === "chat") {
            setActiveTab("feed");
          }
        }
      }}
      className="fixed inset-x-0 flex flex-col overflow-hidden bg-[#f5f5f5] text-[#111111] dark:bg-zinc-950 dark:text-zinc-100"
    >
      {/* Top Navbar */}
      <header className="relative z-20 flex h-[52px] shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="relative rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
            aria-label="Open communities"
          >
            <Menu className="h-5 w-5" />
            {totalUnseen > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-[#5c8a73] px-1 py-0.2 font-mono text-[9px] font-bold leading-tight text-white">
                {totalUnseen > 99 ? "99+" : totalUnseen}
              </span>
            )}
          </button>

          <button
            onClick={() => selectSpace("all")}
            className="flex items-center gap-2 text-left"
          >
            <img
              src="/portal-logo.png"
              alt="The Portal"
              className="h-10 w-10 object-contain dark:invert"
            />
            <span className="hidden text-[15px] font-bold tracking-tight text-zinc-900 dark:text-zinc-100 sm:inline">
              The Portal
            </span>
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-lg flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search The Portal..."
            className="w-full rounded-md border border-transparent bg-zinc-100 py-1.5 pl-8 pr-3 text-[13px] text-zinc-900 placeholder-zinc-500 transition focus:border-[#5c8a73] focus:bg-white focus:outline-none dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-400 dark:focus:bg-zinc-900"
          />
        </div>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {user && (
            <NotificationsBell
              userId={user.id}
              activeLink={
                activeTab === "chat" && activeSlug && activeSlug !== "__dm__"
                  ? `/?space=${encodeURIComponent(activeSlug)}&tab=chat`
                  : undefined
              }
              onNavigateLink={(link) => {
                if (link.startsWith("/?space=")) {
                  const qs = link.split("?")[1] || "";
                  const p = new URLSearchParams(qs);
                  const sp = p.get("space");
                  const tab = p.get("tab");
                  if (sp) {
                    setActiveSlug(sp);
                    setFlairFilter("");
                    setActiveTab(tab === "chat" ? "chat" : "feed");
                    setMobileMenuOpen(false);
                    return true;
                  }
                }
                return false;
              }}
            />
          )}

          {user && (
            <button
              type="button"
              onClick={() => selectSpace("__dm__")}
              className={`relative rounded-md border p-1.5 transition ${
                activeSlug === "__dm__"
                  ? "border-[#5c8a73] bg-[#5c8a73]/10 text-[#3d5e4d] dark:bg-[#5c8a73]/20 dark:text-[#9ed0b6]"
                  : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
              }`}
              title="Direct Messages"
              aria-label="Direct Messages"
            >
              <MessageSquare className="h-4 w-4" />
              {dmUnread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#5c8a73] px-1.5 py-0.2 font-mono text-[10px] font-bold leading-tight text-white">
                  {dmUnread > 99 ? "99+" : dmUnread}
                </span>
              )}
            </button>
          )}

          {isModOrAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 sm:px-2.5"
              title={user?.role === "admin" ? "Admin Panel" : "Mod Panel"}
            >
              <Shield className="h-3.5 w-3.5 text-[#5c8a73] dark:text-[#7fb399]" />
              <span className="hidden sm:inline">
                {user?.role === "admin" ? "Admin" : "Mod"}
              </span>
            </Link>
          )}

          {user && (
            <button
              disabled={isUnverified}
              onClick={() => setNewPostOpen(true)}
              title={
                isUnverified
                  ? "Verify your email address to publish posts"
                  : "Create new post"
              }
              aria-label="Create new post"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#5c8a73] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3"
            >
              <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">New Post</span>
            </button>
          )}

          {!user && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => openAuth("login")}
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 sm:px-3"
              >
                Log In
              </button>
              <button
                onClick={() => openAuth("register")}
                className="rounded-md bg-[#5c8a73] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4d7661] sm:px-3"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      </header>

      {siteConfig?.readOnlyMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            {siteConfig.readOnlyMessage ||
              "The Portal is temporarily in read-only mode for maintenance."}
          </span>
        </div>
      )}

      {siteConfig?.announcementEnabled &&
        siteConfig.announcementText &&
        !bannerDismissed && (
          <div
            className={`flex items-center justify-between gap-3 border-b px-4 py-2 text-xs font-medium ${
              siteConfig.announcementType === "urgent"
                ? "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
                : siteConfig.announcementType === "warning"
                  ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                  : siteConfig.announcementType === "success"
                    ? "border-[#5c8a73]/30 bg-[#5c8a73]/10 text-[#2d483a] dark:border-[#5c8a73]/40 dark:bg-[#5c8a73]/20 dark:text-[#b4dec8]"
                    : "border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
          >
            <div className="min-w-0 flex-1">
              <span>{siteConfig.announcementText}</span>
              {siteConfig.announcementLink && (
                <a
                  href={siteConfig.announcementLink}
                  target={
                    siteConfig.announcementLink.startsWith("http")
                      ? "_blank"
                      : undefined
                  }
                  rel={
                    siteConfig.announcementLink.startsWith("http")
                      ? "noreferrer"
                      : undefined
                  }
                  className="ml-2 font-semibold underline"
                >
                  Open
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss announcement"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

      {isUnverified && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <span>
            Your email (<strong>{user?.email}</strong>) is not verified.
            Posting, voting, commenting, joining spaces, and live chat are
            disabled until you verify.
            {resendMsg && (
              <span className="ml-2 font-semibold text-emerald-700 dark:text-emerald-400">
                {resendMsg}
              </span>
            )}
          </span>
          <button
            type="button"
            disabled={resending}
            onClick={handleResendVerification}
            className="rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {resending ? "Sending..." : "Resend Verification Email"}
          </button>
        </div>
      )}

      {/* 3-Column Workspace */}
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-56 shrink-0 border-r border-zinc-200 dark:border-zinc-800 lg:block">
          {sidebarContent}
        </aside>

        <div
          className={`fixed inset-0 z-40 lg:hidden ${
            mobileMenuOpen ? "pointer-events-auto" : "pointer-events-none"
          }`}
          aria-hidden={!mobileMenuOpen}
        >
          <div
            className={`fixed inset-0 bg-black/40 transition-opacity duration-200 ease-out dark:bg-black/60 ${
              mobileMenuOpen ? "opacity-100" : "opacity-0"
            }`}
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            className={`fixed inset-y-0 left-0 w-64 border-r border-zinc-200 bg-white transition-transform duration-200 ease-out will-change-transform dark:border-zinc-800 dark:bg-zinc-900 ${
              mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            {sidebarContent}
          </div>
        </div>

        {/* Center Feed / Full-bleed DM Workspace */}
        <main
          className={
            activeSlug === "__dm__"
              ? "flex min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-zinc-950"
              : activeTab === "chat" && activeCommunity
                ? "flex min-w-0 flex-1 flex-col overflow-hidden px-2.5 py-2.5 sm:px-6 sm:py-4"
                : "min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
          }
        >
          <div
            key={`${activeSlug}-${activeTab}`}
            className={
              activeSlug === "__dm__"
                ? "flex h-full w-full flex-1 flex-col overflow-hidden animate-[tab-fade_0.18s_ease-out]"
                : activeTab === "chat" && activeCommunity
                  ? "mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col animate-[tab-fade_0.18s_ease-out]"
                  : "mx-auto w-full min-w-0 max-w-3xl animate-[tab-fade_0.18s_ease-out]"
            }
          >
            {/* Active Community Header */}
            {activeCommunity && (
              <div
                className={`rounded-lg border border-zinc-200 border-t-[3px] border-t-[#5c8a73] bg-white dark:border-zinc-800 dark:border-t-[#5c8a73] dark:bg-zinc-900 ${
                  activeTab === "chat"
                    ? `mb-2 shrink-0 p-3 sm:mb-3 sm:p-4 ${
                        keyboardOpen ? "hidden sm:block" : ""
                      }`
                    : "mb-3 p-4"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                        {activeCommunity.name}
                      </h1>
                      <span className="rounded border border-[#d1b0b3]/70 bg-[#d1b0b3]/20 px-1.5 py-0.5 font-mono text-[11px] text-[#6b4347] dark:border-[#d1b0b3]/35 dark:bg-[#d1b0b3]/15 dark:text-[#e6c9cc]">
                        ::{activeCommunity.slug}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-sm text-zinc-600 dark:text-zinc-400 ${
                        activeTab === "chat" ? "hidden sm:block" : ""
                      }`}
                    >
                      {activeCommunity.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="flex items-center gap-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      <Users className="h-3.5 w-3.5" />
                      {activeCommunity.memberCount}
                    </span>
                    <button
                      disabled={isUnverified}
                      onClick={() => handleToggleJoin(activeCommunity.slug)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        activeCommunity.joined
                          ? "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          : "bg-[#5c8a73] text-white hover:bg-[#4d7661]"
                      }`}
                    >
                      {activeCommunity.joined ? "Joined" : "Join"}
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-4 border-t border-zinc-100 pt-2.5 text-xs font-semibold dark:border-zinc-800">
                  <button
                    onClick={() => setActiveTab("feed")}
                    className={`flex items-center gap-1.5 pb-1 transition ${
                      activeTab === "feed"
                        ? "border-b-2 border-[#5c8a73] text-zinc-900 dark:text-zinc-100"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Posts
                  </button>
                  <button
                    onClick={() => setActiveTab("chat")}
                    className={`flex items-center gap-1.5 pb-1 transition ${
                      activeTab === "chat"
                        ? "border-b-2 border-[#5c8a73] text-zinc-900 dark:text-zinc-100"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Live Chat</span>
                    {(chatUnread[activeCommunity.slug] || 0) > 0 && (
                      <span className="rounded-full bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                        {chatUnread[activeCommunity.slug] > 99
                          ? "99+"
                          : chatUnread[activeCommunity.slug]}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}

            {activeSlug === "__dm__" ? (
              <DirectMessagesPanel
                user={user}
                initialPartnerId={dmPartnerId}
                onSelectPartner={setDmPartnerId}
                onRequireAuth={() => setAuthOpen(true)}
                onUnreadChange={setDmUnread}
              />
            ) : activeTab === "chat" && activeCommunity ? (
              <LiveChatPanel
                communitySlug={activeCommunity.slug}
                communityName={activeCommunity.name}
                joined={activeCommunity.joined}
                onJoin={() => handleToggleJoin(activeCommunity.slug)}
                user={user}
                onRequireAuth={() => setAuthOpen(true)}
                onViewed={(syncServer = false) =>
                  markChannelRead(activeCommunity.slug, syncServer)
                }
                onStartDM={(partnerId) => {
                  setDmPartnerId(partnerId);
                  setActiveSlug("__dm__");
                  setActiveTab("feed");
                }}
              />
            ) : (
              <>
                {/* Sort & Filter Bar */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-center gap-1 text-xs font-semibold">
                    <button
                      onClick={() => setSort("hot")}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                        sort === "hot"
                          ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200"
                      }`}
                    >
                      <Flame
                        className={`h-3.5 w-3.5 ${
                          sort === "hot" ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
                        }`}
                      />
                      Hot
                    </button>
                    <button
                      onClick={() => setSort("new")}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                        sort === "new"
                          ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200"
                      }`}
                    >
                      <Clock
                        className={`h-3.5 w-3.5 ${
                          sort === "new" ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
                        }`}
                      />
                      New
                    </button>
                    <button
                      onClick={() => setSort("top")}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                        sort === "top"
                          ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200"
                      }`}
                    >
                      <Trophy
                        className={`h-3.5 w-3.5 ${
                          sort === "top" ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
                        }`}
                      />
                      Top
                    </button>
                  </div>

                  {activeCommunity && activeCommunity.flairs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        onClick={() => setFlairFilter("")}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          flairFilter === ""
                            ? "bg-[#5c8a73] text-white"
                            : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                        }`}
                      >
                        All
                      </button>
                      {activeCommunity.flairs.map((f) => (
                        <button
                          key={f}
                          onClick={() =>
                            setFlairFilter(flairFilter === f ? "" : f)
                          }
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                            flairFilter === f
                              ? "ring-2 ring-zinc-900 ring-offset-1 dark:ring-zinc-100 dark:ring-offset-zinc-900 " +
                                getTagStyle(f)
                              : getTagStyle(f) + " opacity-85 hover:opacity-100"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Feed List */}
                {loadingPosts ? (
                  <div className="rounded-lg border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    Loading posts...
                  </div>
                ) : posts.length === 0 ? (
                  <div className="rounded-lg border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
                    <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                      No posts here yet
                    </h3>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                      {communities.length === 0
                        ? "Create your first campus space to start posting."
                        : "Be the first to start a discussion in this community."}
                    </p>
                    <button
                      disabled={isUnverified}
                      onClick={() => {
                        if (!user) return setAuthOpen(true);
                        if (communities.length === 0) {
                          setCreateCommunityOpen(true);
                        } else {
                          setNewPostOpen(true);
                        }
                      }}
                      className="mt-4 rounded-md bg-[#5c8a73] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isUnverified
                        ? "Verify Email to Post"
                        : communities.length === 0
                          ? "Create First Space"
                          : "Create Post"}
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                    {posts.map((post) => (
                      <article
                        key={post._id}
                        className="flex min-w-0 transition hover:bg-zinc-50/60 dark:hover:bg-zinc-800/40"
                      >
                        {/* Left Vote Rail */}
                        <div className="flex w-11 shrink-0 flex-col items-center gap-0.5 py-3.5">
                          <button
                            disabled={isUnverified}
                            onClick={() => handleVote(post._id, 1)}
                            className={`rounded p-1 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-zinc-800 ${
                              post.userVote === 1
                                ? "text-[#5c8a73] dark:text-[#7fb399]"
                                : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200"
                            }`}
                            aria-label="Upvote"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              post.userVote === 1
                                ? "text-[#5c8a73] dark:text-[#7fb399]"
                                : post.userVote === -1
                                  ? "text-blue-600 dark:text-blue-400"
                                  : "text-zinc-700 dark:text-zinc-300"
                            }`}
                          >
                            {post.score}
                          </span>
                          <button
                            disabled={isUnverified}
                            onClick={() => handleVote(post._id, -1)}
                            className={`rounded p-1 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-zinc-800 ${
                              post.userVote === -1
                                ? "text-blue-600 dark:text-blue-400"
                                : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200"
                            }`}
                            aria-label="Downvote"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Post Content */}
                        <div className="min-w-0 flex-1 py-3.5 pr-4">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                            <button
                              onClick={() =>
                                selectSpace(post.community?.slug || "general")
                              }
                              className="font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
                            >
                              {post.community?.name || "General"}
                            </button>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              {post.author?.name || "JMIT Student"}
                              <VerifiedBadge
                                verified={post.author?.emailVerified}
                              />
                              {post.author?.department && (
                                <span className="text-zinc-400 dark:text-zinc-500">
                                  ({post.author.department} &apos;
                                  {post.author.batchYear?.slice(-2) || "27"})
                                </span>
                              )}
                            </span>
                            <span>·</span>
                            <span>{formatRelativeTime(post.createdAt)}</span>
                            {post.isPinned && (
                              <span className="inline-flex items-center gap-1 rounded bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                                <Pin className="h-2.5 w-2.5" />
                                PINNED
                              </span>
                            )}
                            {post.isLocked && (
                              <span className="inline-flex items-center gap-1 rounded bg-zinc-700 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white dark:bg-zinc-600">
                                <Lock className="h-2.5 w-2.5" />
                                LOCKED
                              </span>
                            )}
                            <span
                              className={`ml-auto rounded border px-2 py-0.5 text-[11px] font-medium ${getTagStyle(
                                post.flair
                              )}`}
                            >
                              {post.flair}
                            </span>
                          </div>

                          <Link
                            href={`/post/${post._id}`}
                            className="mt-1.5 block w-full min-w-0 text-left"
                          >
                            <h2 className="break-words [overflow-wrap:anywhere] text-[16px] font-semibold leading-snug tracking-tight text-zinc-900 hover:text-[#4d7661] dark:text-zinc-100 dark:hover:text-[#7fb399]">
                              {post.title}
                            </h2>
                            <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                              {post.content}
                            </p>
                          </Link>

                          <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            <Link
                              href={`/post/${post._id}`}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded px-1.5 py-1 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                            >
                              <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                              <span className="tabular-nums">
                                {post.commentsCount}{" "}
                                {post.commentsCount === 1
                                  ? "comment"
                                  : "comments"}
                              </span>
                            </Link>

                            {post.mediaUrl && (
                              <a
                                href={post.mediaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex max-w-full min-w-0 items-center gap-1 rounded px-1.5 py-1 text-[#5c8a73] hover:bg-zinc-100 dark:text-[#7fb399] dark:hover:bg-zinc-800"
                              >
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">Link</span>
                              </a>
                            )}

                            {(isModOrAdmin ||
                              (user?.id && post.author?._id === user.id)) && (
                              <div className="ml-auto flex items-center gap-1">
                                {isModOrAdmin && (
                                  <>
                                    <button
                                      onClick={() =>
                                        handleAdminModeratePost(post._id, {
                                          isPinned: !post.isPinned,
                                        })
                                      }
                                      className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium transition ${
                                        post.isPinned
                                          ? "bg-[#5c8a73] text-white"
                                          : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                      }`}
                                      title={post.isPinned ? "Unpin" : "Pin"}
                                    >
                                      <Pin className="h-3 w-3" />
                                      {post.isPinned ? "Unpin" : "Pin"}
                                    </button>

                                    <button
                                      onClick={() =>
                                        handleAdminModeratePost(post._id, {
                                          isLocked: !post.isLocked,
                                        })
                                      }
                                      className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium transition ${
                                        post.isLocked
                                          ? "bg-zinc-700 text-white dark:bg-zinc-600"
                                          : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                      }`}
                                      title={
                                        post.isLocked
                                          ? "Unlock replies"
                                          : "Lock replies"
                                      }
                                    >
                                      {post.isLocked ? (
                                        <Unlock className="h-3 w-3" />
                                      ) : (
                                        <Lock className="h-3 w-3" />
                                      )}
                                      {post.isLocked ? "Unlock" : "Lock"}
                                    </button>
                                  </>
                                )}

                                {confirmDeleteId === post._id ? (
                                  <button
                                    onClick={() =>
                                      handleAdminDeletePost(post._id)
                                    }
                                    className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setConfirmDeleteId(post._id)}
                                    className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                                    title="Delete post"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Delete
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}

                    {postsHasMore && (
                      <div className="flex justify-center py-3">
                        <button
                          type="button"
                          disabled={loadingMorePosts}
                          onClick={loadMorePosts}
                          className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                        >
                          {loadingMorePosts ? "Loading..." : "Load more posts"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <AuthModal
        key={`${authOpen}-${authMode}`}
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        googleEnabled={googleEnabled}
        allowedDomain={allowedDomain}
        initialMode={authMode}
      />

      {user && (
        <ProfileModal
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          user={user}
        />
      )}

      <NewPostModal
        open={newPostOpen}
        onClose={() => setNewPostOpen(false)}
        communities={communities}
        defaultCommunitySlug={activeSlug}
        isAdmin={user?.role === "admin"}
        onCreated={(post) => setPosts((prev) => [post, ...prev])}
      />

      {createCommunityOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 dark:bg-black/70">
          <div className="relative w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
            <button
              onClick={() => setCreateCommunityOpen(false)}
              className="absolute right-4 top-4 rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-base font-bold dark:text-zinc-50">Create a Community</h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Start a new club, study group, or batch space.
            </p>
            <form onSubmit={handleCreateCommunity} className="mt-4 space-y-3">
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Code
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={newCommIcon}
                    onChange={(e) => setNewCommIcon(e.target.value)}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-center font-mono text-xs uppercase text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  />
                </div>
                <div className="col-span-3">
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newCommName}
                    onChange={(e) => setNewCommName(e.target.value)}
                    placeholder="AI & ML Club"
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Category
                </label>
                <select
                  value={newCommType}
                  onChange={(e) =>
                    setNewCommType(e.target.value as CommunityType)
                  }
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  <option value="club">Club</option>
                  {user?.role === "admin" && (
                    <>
                      <option value="department">Department</option>
                      <option value="year">Batch / Year</option>
                      <option value="college">Campus-Wide</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Description
                </label>
                <textarea
                  required
                  rows={2}
                  value={newCommDesc}
                  onChange={(e) => setNewCommDesc(e.target.value)}
                  placeholder="What is this community about?"
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
              {commError && (
                <p className="text-xs text-red-600 dark:text-red-400">{commError}</p>
              )}
              <button
                type="submit"
                className="w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
              >
                Create Community
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
