"use client";

import { useEffect, useRef, useState } from "react";
import {
  acquirePusherClient,
  releasePusherClient,
} from "@/lib/pusher-client";
import {
  Send,
  Search,
  Radio,
  Trash2,
  SmilePlus,
  CornerUpLeft,
  Copy,
  X,
  ArrowLeft,
  MoreHorizontal,
  MessageSquare,
} from "lucide-react";
import type {
  AuthorDTO,
  ChatReactionDTO,
  CustomEmojiDTO,
  DirectMessageDTO,
  DmConversationDTO,
  SessionUser,
} from "@/types/portal";
import { VerifiedBadge } from "./VerifiedBadge";

interface DirectMessagesPanelProps {
  user: SessionUser | null;
  initialPartnerId?: string | null;
  onSelectPartner?: (partnerId: string | null) => void;
  onRequireAuth: () => void;
  onUnreadChange?: (count: number) => void;
}

const APPLE_EMOJI_CDN =
  "https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64";

const REACTION_OPTIONS = [
  { key: "like", label: "Like", code: "1f44d", fallback: "\u{1F44D}" },
  { key: "heart", label: "Love", code: "2764-fe0f", fallback: "\u{2764}\u{FE0F}" },
  { key: "fire", label: "Fire", code: "1f525", fallback: "\u{1F525}" },
  { key: "laugh", label: "Haha", code: "1f602", fallback: "\u{1F602}" },
  { key: "celebrate", label: "Celebrate", code: "1f389", fallback: "\u{1F389}" },
  { key: "wow", label: "Wow", code: "1f62e", fallback: "\u{1F62E}" },
  { key: "clap", label: "Clap", code: "1f44f", fallback: "\u{1F44F}" },
  { key: "hundred", label: "100", code: "1f4af", fallback: "\u{1F4AF}" },
  { key: "check", label: "Agree", code: "2705", fallback: "\u{2705}" },
] as const;

function AppleEmojiImg({
  code,
  label,
  fallback,
  className = "h-4 w-4",
}: {
  code: string;
  label: string;
  fallback: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="text-sm leading-none">{fallback}</span>;
  }
  return (
    <img
      src={`${APPLE_EMOJI_CDN}/${code}.png`}
      alt={label}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} shrink-0 select-none object-contain`}
    />
  );
}

function ReactionEmoji({
  k,
  customEmojis,
  className = "h-4 w-4",
}: {
  k: string;
  customEmojis: CustomEmojiDTO[];
  className?: string;
}) {
  if (k.startsWith("custom:")) {
    const name = k.slice(7);
    const custom = customEmojis.find((e) => e.name === name);
    if (custom) {
      return (
        <img
          src={custom.imageUrl}
          alt={`:${custom.name}:`}
          title={`:${custom.name}:`}
          className={`${className} shrink-0 rounded-sm object-contain`}
        />
      );
    }
    return <span className="font-mono text-[10px]">:{name}:</span>;
  }
  const found = REACTION_OPTIONS.find((r) => r.key === k);
  if (!found) return <span className="text-xs">{k}</span>;
  return (
    <AppleEmojiImg
      code={found.code}
      label={found.label}
      fallback={found.fallback}
      className={className}
    />
  );
}

function renderMessageContent(
  content: string,
  customEmojis: CustomEmojiDTO[]
) {
  if (customEmojis.length === 0 || !content.includes(":")) {
    return content;
  }
  const parts = content.split(/(:[a-z0-9_]{2,24}:)/g);
  return parts.map((part, idx) => {
    if (part.startsWith(":") && part.endsWith(":")) {
      const name = part.slice(1, -1);
      const custom = customEmojis.find((e) => e.name === name);
      if (custom) {
        return (
          <img
            key={`${idx}-${name}`}
            src={custom.imageUrl}
            alt={part}
            title={part}
            className="mx-0.5 inline-block h-5 w-5 align-text-bottom object-contain"
          />
        );
      }
    }
    return <span key={idx}>{part}</span>;
  });
}

export function DirectMessagesPanel({
  user,
  initialPartnerId,
  onSelectPartner,
  onRequireAuth,
  onUnreadChange,
}: DirectMessagesPanelProps) {
  const [conversations, setConversations] = useState<DmConversationDTO[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [searchResults, setSearchResults] = useState<AuthorDTO[]>([]);
  const [activePartnerId, setActivePartnerId] = useState<string | null>(
    initialPartnerId ?? null
  );
  const [partner, setPartner] = useState<AuthorDTO | null>(null);
  const [messages, setMessages] = useState<DirectMessageDTO[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [dmError, setDmError] = useState("");
  const [dmNotice, setDmNotice] = useState("");
  const [replyingTo, setReplyingTo] = useState<DirectMessageDTO | null>(null);
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [customEmojis, setCustomEmojis] = useState<CustomEmojiDTO[]>([]);
  const [activeMobileMsgId, setActiveMobileMsgId] = useState<string | null>(
    null
  );
  const [contextMenu, setContextMenu] = useState<{
    message: DirectMessageDTO;
    x: number;
    y: number;
  } | null>(null);
  const realtimeMode: "pusher" | "polling" =
    process.env.NEXT_PUBLIC_PUSHER_KEY &&
    process.env.NEXT_PUBLIC_PUSHER_CLUSTER
      ? "pusher"
      : "polling";

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dmSwipeRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTypingPingRef = useRef<number>(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function notifyTyping() {
    if (realtimeMode !== "pusher" || !user || !activePartnerId) return;
    const now = Date.now();
    if (now - lastTypingPingRef.current < 2500) return;
    lastTypingPingRef.current = now;
    fetch(`/api/dm/${activePartnerId}/typing`, { method: "POST" }).catch(
      () => {}
    );
  }

  async function loadOlderMessages() {
    if (
      loadingOlder ||
      !hasMore ||
      !activePartnerId ||
      messages.length === 0
    ) {
      return;
    }
    setLoadingOlder(true);
    try {
      const oldestId = messages[0]._id;
      const res = await fetch(
        `/api/dm/${activePartnerId}?before=${encodeURIComponent(oldestId)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const older: DirectMessageDTO[] = data.messages ?? [];
      setHasMore(Boolean(data.hasMore));
      if (older.length > 0) {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m._id));
          return [...older.filter((m) => !seen.has(m._id)), ...prev];
        });
      }
    } finally {
      setLoadingOlder(false);
    }
  }

  useEffect(() => {
    if (initialPartnerId !== undefined && initialPartnerId !== activePartnerId) {
      const t = setTimeout(() => setActivePartnerId(initialPartnerId), 0);
      return () => clearTimeout(t);
    }
  }, [initialPartnerId, activePartnerId]);

  useEffect(() => {
    let active = true;
    fetch("/api/emojis")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.emojis) {
          setCustomEmojis(data.emojis);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function loadList() {
      try {
        const url = debouncedSearch
          ? `/api/dm?q=${encodeURIComponent(debouncedSearch)}`
          : "/api/dm";
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        const convs: DmConversationDTO[] = data.conversations ?? [];
        setConversations(convs);
        setSearchResults(data.users ?? []);
        const totalUnread = convs.reduce((acc, c) => acc + c.unreadCount, 0);
        onUnreadChange?.(totalUnread);
      } catch {
        // Ignore transient network errors
      } finally {
        if (active) setLoadingList(false);
      }
    }

    loadList();
    const listPollMs = process.env.NEXT_PUBLIC_PUSHER_KEY ? 20000 : 6000;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadList();
    }, listPollMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") loadList();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, debouncedSearch, onUnreadChange]);

  useEffect(() => {
    if (!user || !activePartnerId) {
      const clearT = setTimeout(() => {
        setPartner(null);
        setMessages([]);
      }, 0);
      return () => clearTimeout(clearT);
    }

    let active = true;
    const initT = setTimeout(() => {
      if (active) {
        setMessages([]);
        setPartner(null);
        setLoadingThread(true);
      }
    }, 0);

    async function loadThread() {
      try {
        const res = await fetch(`/api/dm/${activePartnerId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setPartner(data.partner ?? null);
        setMessages(data.messages ?? []);
        setHasMore(Boolean(data.hasMore));
        setConversations((prev) =>
          prev.map((c) =>
            c.partner._id === activePartnerId ? { ...c, unreadCount: 0 } : c
          )
        );
      } catch {
        // Ignore transient network errors
      } finally {
        if (active) setLoadingThread(false);
      }
    }

    loadThread();

    const pusher = acquirePusherClient();

    if (pusher) {
      const convKey = [user.id, activePartnerId].sort().join("_");
      const channel = pusher.subscribe(`dm-${convKey}`);

      channel.bind("new-dm", (incoming: DirectMessageDTO) => {
        setMessages((prev) =>
          prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
        );
        if (incoming.author?._id !== user.id) {
          setPartnerTyping(false);
        }
      });

      channel.bind("typing", (payload: { userId: string }) => {
        if (!payload?.userId || payload.userId === user.id) return;
        setPartnerTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(
          () => setPartnerTyping(false),
          3500
        );
      });

      channel.bind(
        "delete-dm",
        (payload: { messageId: string; deletedBy?: string }) => {
          setMessages((prev) =>
            prev.map((m) =>
              m._id === payload.messageId
                ? {
                    ...m,
                    content: "",
                    isDeleted: true,
                    deletedBy: payload.deletedBy || "User",
                  }
                : m
            )
          );
        }
      );

      channel.bind(
        "react-dm",
        (payload: {
          messageId: string;
          reactions: { key: string; count: number; userIds: string[] }[];
        }) => {
          setMessages((prev) =>
            prev.map((m) =>
              m._id === payload.messageId
                ? {
                    ...m,
                    reactions: payload.reactions.map((r) => ({
                      key: r.key,
                      count: r.count,
                      reacted: r.userIds.includes(user.id),
                    })),
                  }
                : m
            )
          );
        }
      );

      return () => {
        active = false;
        clearTimeout(initT);
        channel.unbind_all();
        pusher.unsubscribe(`dm-${convKey}`);
        releasePusherClient();
      };
    }

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadThread();
    }, 4000);
    return () => {
      active = false;
      clearTimeout(initT);
      clearInterval(timer);
    };
  }, [user, activePartnerId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      bottomRef.current?.scrollIntoView({ block: "end" });
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    function handleClose() {
      setContextMenu(null);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setContextMenu(null);
    }
    window.addEventListener("click", handleClose);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("click", handleClose);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  function selectPartner(id: string | null) {
    setActivePartnerId(id);
    setReplyingTo(null);
    setDmError("");
    setDmNotice("");
    onSelectPartner?.(id);
  }

  function openMessageMenuAt(
    m: DirectMessageDTO,
    clientX: number,
    clientY: number
  ) {
    const menuWidth = 224;
    const menuHeight = 230;
    const x = Math.min(clientX, window.innerWidth - menuWidth - 12);
    const y = Math.min(clientY, window.innerHeight - menuHeight - 12);
    setOpenPickerId(null);
    setActiveMobileMsgId(null);
    if (typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges();
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(15);
    }
    setContextMenu({
      message: m,
      x: Math.max(12, x),
      y: Math.max(12, y),
    });
  }

  function clearLongPress() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    if (!activePartnerId || !text.trim() || sending) return;

    const draft = text.trim();
    const prevReply = replyingTo;
    setText("");
    setReplyingTo(null);
    setDmError("");
    setDmNotice("");
    setSending(true);
    try {
      const res = await fetch(`/api/dm/${activePartnerId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: draft,
          replyTo: prevReply?._id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDmError(data.error || "Could not send message.");
        setText(draft);
        setReplyingTo(prevReply);
        return;
      }
      setMessages((prev) =>
        prev.some((m) => m._id === data.message._id)
          ? prev
          : [...prev, data.message]
      );
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(messageId: string) {
    const res = await fetch(`/api/dm/message/${messageId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? {
                ...m,
                content: "",
                isDeleted: true,
                deletedBy: data.deletedBy || user?.name || "User",
              }
            : m
        )
      );
    }
  }

  async function handleReact(messageId: string, key: string) {
    if (!user || user.emailVerified === false) return;
    setOpenPickerId(null);
    const res = await fetch(`/api/dm/message/${messageId}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? { ...m, reactions: data.reactions as ChatReactionDTO[] }
            : m
        )
      );
    }
  }

  if (!user) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-white p-6 text-center dark:bg-zinc-950">
        <MessageSquare className="mb-3 h-8 w-8 text-zinc-400 dark:text-zinc-500" />
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Direct Messages
        </h2>
        <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
          Sign in with your JMIT account to send private messages to classmates.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-4 rounded-md bg-[#5c8a73] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
        >
          Log in to continue
        </button>
      </div>
    );
  }

  const canInteract = user.emailVerified !== false;

  return (
    <div className="flex h-full w-full overflow-hidden bg-white dark:bg-zinc-950">
      {/* Left Conversation & User Search List */}
      <div
        className={`flex w-full flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 md:w-72 lg:w-80 md:shrink-0 ${
          activePartnerId ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="border-b border-zinc-200 p-3 dark:border-zinc-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find student to DM..."
              className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {searchQuery.trim() && (
            <div className="mb-3">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                People
              </div>
              {searchResults.length === 0 ? (
                <div className="px-2 py-2 text-xs text-zinc-400 dark:text-zinc-500">
                  No students found.
                </div>
              ) : (
                searchResults.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() => {
                      selectPartner(u._id);
                      setSearchQuery("");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
                  >
                    <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#5c8a73]/15 font-mono text-xs font-semibold text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]">
                      {(u.name?.[0] || "J").toUpperCase()}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-zinc-50 dark:ring-zinc-900 ${
                          u.isOnline ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
                        }`}
                        title={u.isOnline ? "Online" : "Offline"}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        <span className="truncate">{u.name}</span>
                        <VerifiedBadge verified={u.emailVerified} />
                      </div>
                      {u.department && (
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {u.department} &apos;{u.batchYear?.slice(-2) || "27"}
                        </div>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Conversations
          </div>
          {loadingList && conversations.length === 0 ? (
            <div className="space-y-1.5 px-2 py-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-md px-2 py-2 animate-pulse"
                >
                  <div className="h-9 w-9 shrink-0 rounded-md bg-zinc-200 dark:bg-zinc-800" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-28 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-2.5 w-40 rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="px-2 py-4 text-xs text-zinc-400 dark:text-zinc-500">
              No direct messages yet. Search for a student above to start
              chatting.
            </div>
          ) : (
            conversations.map((c) => {
              const isSelected = activePartnerId === c.partner._id;
              return (
                <button
                  key={c.partner._id}
                  type="button"
                  onClick={() => selectPartner(c.partner._id)}
                  className={`mb-0.5 flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition ${
                    isSelected
                      ? "bg-[#5c8a73]/15 text-zinc-900 dark:bg-[#5c8a73]/20 dark:text-zinc-50"
                      : "hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
                  }`}
                >
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-zinc-200 font-mono text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                    {(c.partner.name?.[0] || "J").toUpperCase()}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-zinc-50 dark:ring-zinc-900 ${
                        c.partner.isOnline ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
                      }`}
                      title={c.partner.isOnline ? "Online" : "Offline"}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex min-w-0 items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        <span className="truncate">{c.partner.name}</span>
                        <VerifiedBadge verified={c.partner.emailVerified} />
                      </span>
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {c.lastMessageFromMe
                          ? "You: "
                          : `${c.partner.name?.split(" ")[0] || "Them"}: `}
                      </span>
                      {c.lastMessage}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Thread Pane */}
      <div
        key={activePartnerId || "empty"}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (!t) return;
          dmSwipeRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
        }}
        onTouchEnd={(e) => {
          const start = dmSwipeRef.current;
          dmSwipeRef.current = null;
          if (!start || !activePartnerId) return;
          const t = e.changedTouches[0];
          if (!t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          const dt = Date.now() - start.time;
          if (
            dt <= 500 &&
            start.x > 64 &&
            dx > 70 &&
            Math.abs(dx) > Math.abs(dy) * 1.5
          ) {
            selectPartner(null);
          }
        }}
        className={`flex min-w-0 flex-1 flex-col bg-white animate-[tab-fade_0.18s_ease-out] dark:bg-zinc-950 ${
          activePartnerId ? "flex" : "hidden md:flex"
        }`}
      >
        {!activePartnerId ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-zinc-400 dark:text-zinc-500">
            <MessageSquare className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Select a conversation or search for a student to message
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectPartner(null)}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 md:hidden"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="relative flex h-7 w-7 items-center justify-center rounded-md bg-zinc-200 font-mono text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {(partner?.name?.[0] || "J").toUpperCase()}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-zinc-50 dark:ring-zinc-900 ${
                      partner?.isOnline ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
                    }`}
                    title={partner?.isOnline ? "Online" : "Offline"}
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                    <span>{partner?.name || "Loading..."}</span>
                    <VerifiedBadge verified={partner?.emailVerified} />
                  </div>
                  {partner?.department && (
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {partner.department} &apos;
                      {partner.batchYear?.slice(-2) || "27"}
                    </div>
                  )}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                <Radio className="h-3 w-3" />
                {realtimeMode === "pusher" ? "WEBSOCKET" : "LIVE"}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto bg-white p-4 dark:bg-zinc-950">
              {loadingThread && messages.length === 0 ? (
                <div className="space-y-4 py-2">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-start gap-2.5 animate-pulse">
                      <div className="h-7 w-7 shrink-0 rounded-md bg-zinc-200 dark:bg-zinc-800" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
                        <div className="h-3.5 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800/60" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-zinc-400 dark:text-zinc-500">
                  Start your direct message with {partner?.name || "this user"}.
                </div>
              ) : (
                <div>
                  {hasMore && (
                    <div className="mb-2 flex justify-center">
                      <button
                        type="button"
                        disabled={loadingOlder}
                        onClick={loadOlderMessages}
                        className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                      >
                        {loadingOlder ? "Loading..." : "Load older messages"}
                      </button>
                    </div>
                  )}
                  {messages.map((m, idx) => {
                    if (m.isDeleted) {
                      return (
                        <div
                          key={m._id}
                          className="flex items-center gap-2 border-t border-zinc-100 bg-zinc-50/70 px-3 py-1.5 text-xs italic text-zinc-400 first:border-t-0 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-500"
                        >
                          <span>
                            Message deleted by {m.deletedBy || "a user"}
                          </span>
                          <span className="ml-auto font-mono text-[10px] not-italic text-zinc-400 dark:text-zinc-500">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      );
                    }

                    const prev = idx > 0 ? messages[idx - 1] : null;
                    const isSameAuthor =
                      prev &&
                      !prev.isDeleted &&
                      prev.author?._id &&
                      prev.author._id === m.author?._id;
                    const withinFiveMins =
                      prev &&
                      new Date(m.createdAt).getTime() -
                        new Date(prev.createdAt).getTime() <
                        5 * 60 * 1000;
                    const isGrouped = Boolean(
                      isSameAuthor && withinFiveMins && !m.replyTo
                    );
                    const isContextSelected =
                      contextMenu?.message._id === m._id;
                    const isReplyTarget = replyingTo?._id === m._id;

                    return (
                      <div
                        key={m._id}
                        onContextMenu={(e) => {
                          if (!canInteract) return;
                          e.preventDefault();
                          openMessageMenuAt(m, e.clientX, e.clientY);
                        }}
                        onTouchStart={(e) => {
                          if (!canInteract) return;
                          clearLongPress();
                          const touch = e.touches[0];
                          if (!touch) return;
                          const cx = touch.clientX;
                          const cy = touch.clientY;
                          longPressTimerRef.current = setTimeout(() => {
                            openMessageMenuAt(m, cx, cy);
                          }, 420);
                        }}
                        onTouchMove={clearLongPress}
                        onTouchEnd={clearLongPress}
                        onTouchCancel={clearLongPress}
                        onClick={() => {
                          if (!canInteract) return;
                          setActiveMobileMsgId((prevId) =>
                            prevId === m._id ? null : m._id
                          );
                        }}
                        className={`group relative px-2 transition max-sm:select-none max-sm:[-webkit-touch-callout:none] ${
                          isGrouped
                            ? "border-t border-zinc-100 py-1.5 dark:border-zinc-800/60"
                            : "border-t border-zinc-200/90 pb-2 pt-2.5 first:border-t-0 first:pt-1 dark:border-zinc-800"
                        } ${
                          isContextSelected
                            ? "border-l-2 border-l-[#5c8a73] bg-[#5c8a73]/10 dark:bg-[#5c8a73]/20"
                            : isReplyTarget
                              ? "border-l-2 border-l-[#5c8a73]/60 bg-[#5c8a73]/5 dark:bg-[#5c8a73]/15"
                              : activeMobileMsgId === m._id
                                ? "bg-zinc-50 dark:bg-zinc-800/60"
                                : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                        }`}
                      >
                        {canInteract && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-md border border-zinc-200 bg-white p-0.5 shadow-sm transition dark:border-zinc-700 dark:bg-zinc-800 ${
                              activeMobileMsgId === m._id ||
                              openPickerId === m._id
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenPickerId(
                                  openPickerId === m._id ? null : m._id
                                )
                              }
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                              title="Add reaction"
                            >
                              <SmilePlus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingTo(m);
                                setOpenPickerId(null);
                                setActiveMobileMsgId(null);
                                setTimeout(() => inputRef.current?.focus(), 0);
                              }}
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-[#5c8a73] dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-[#7fb399]"
                              title="Reply"
                            >
                              <CornerUpLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                const rect =
                                  e.currentTarget.getBoundingClientRect();
                                openMessageMenuAt(
                                  m,
                                  rect.left,
                                  rect.bottom + 4
                                );
                              }}
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                              title="More actions"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {m.replyTo && (
                          <div className="mb-1 flex items-center gap-1.5 pl-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                            <div className="h-2.5 w-3 rounded-tl border-l-2 border-t-2 border-zinc-300 dark:border-zinc-700" />
                            <CornerUpLeft className="h-3 w-3 shrink-0 text-zinc-400 dark:text-zinc-500" />
                            <span className="shrink-0 font-semibold text-zinc-700 dark:text-zinc-300">
                              {m.replyTo.author?.name || "JMIT Student"}
                            </span>
                            <span className="truncate text-zinc-500 dark:text-zinc-400">
                              {m.replyTo.isDeleted
                                ? "Original message was deleted"
                                : m.replyTo.content}
                            </span>
                          </div>
                        )}

                        {openPickerId === m._id && (
                          <div className="absolute right-2 top-5 z-20 flex max-w-[260px] flex-wrap items-center gap-1 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-md animate-[pop-in_0.14s_ease-out] dark:border-zinc-700 dark:bg-zinc-800">
                            {REACTION_OPTIONS.map(
                              ({ key, label, code, fallback }) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => handleReact(m._id, key)}
                                  className="rounded p-1.5 transition hover:scale-110 hover:bg-zinc-100 dark:hover:bg-zinc-700"
                                  title={label}
                                >
                                  <AppleEmojiImg
                                    code={code}
                                    label={label}
                                    fallback={fallback}
                                    className="h-4 w-4"
                                  />
                                </button>
                              )
                            )}
                            {customEmojis.map((ce) => (
                              <button
                                key={ce._id}
                                type="button"
                                onClick={() =>
                                  handleReact(m._id, `custom:${ce.name}`)
                                }
                                className="rounded p-1.5 transition hover:scale-110 hover:bg-zinc-100 dark:hover:bg-zinc-700"
                                title={`:${ce.name}:`}
                              >
                                <img
                                  src={ce.imageUrl}
                                  alt={`:${ce.name}:`}
                                  className="h-4 w-4 object-contain"
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        {isGrouped ? (
                          <div className="flex items-start gap-2.5">
                            <span className="w-7 shrink-0 pt-0.5 text-right font-mono text-[9px] text-zinc-400 opacity-0 group-hover:opacity-100 dark:text-zinc-500">
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-sm leading-snug text-zinc-800 dark:text-zinc-200">
                                {renderMessageContent(m.content, customEmojis)}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2.5">
                            <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                              {(m.author?.name?.[0] || "J").toUpperCase()}
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-zinc-950 ${
                                  m.author?.isOnline
                                    ? "bg-emerald-500"
                                    : "bg-zinc-300 dark:bg-zinc-600"
                                }`}
                                title={m.author?.isOnline ? "Online" : "Offline"}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold leading-none text-zinc-900 dark:text-zinc-100">
                                  {m.author?.name || "JMIT Student"}
                                  <VerifiedBadge
                                    verified={m.author?.emailVerified}
                                  />
                                </span>
                                <span className="font-mono text-[10px] leading-none text-zinc-400 dark:text-zinc-500">
                                  {new Date(m.createdAt).toLocaleTimeString(
                                    [],
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    }
                                  )}
                                </span>
                              </div>
                              <p className="break-words text-sm leading-snug text-zinc-800 dark:text-zinc-200">
                                {renderMessageContent(m.content, customEmojis)}
                              </p>
                            </div>
                          </div>
                        )}

                        {m.reactions && m.reactions.length > 0 && (
                          <div className="mt-1 flex flex-wrap items-center gap-1 pl-[38px]">
                            {m.reactions.map((r) => (
                              <button
                                key={r.key}
                                type="button"
                                onClick={() => handleReact(m._id, r.key)}
                                className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 font-mono text-[11px] transition ${
                                  r.reacted
                                    ? "border-[#5c8a73] bg-[#5c8a73]/15 font-semibold text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]"
                                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600"
                                }`}
                              >
                                <ReactionEmoji
                                  k={r.key}
                                  customEmojis={customEmojis}
                                  className="h-3.5 w-3.5"
                                />
                                <span>{r.count}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {partnerTyping && (
              <div className="border-t border-zinc-100 bg-white px-3.5 py-1 text-[11px] italic text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                {partner?.name || "User"} is typing...
              </div>
            )}

            {dmNotice && (
              <div className="border-t border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                {dmNotice}
              </div>
            )}

            {dmError && (
              <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {dmError}
              </div>
            )}

            {!canInteract ? (
              <div className="border-t border-zinc-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-zinc-800 dark:bg-amber-950/40 dark:text-amber-200">
                Verify your email address to send direct messages.
              </div>
            ) : (
              <div className="relative border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                {composerEmojiOpen && (
                  <div className="absolute bottom-full right-3 z-30 mb-2 w-72 rounded-lg border border-zinc-200 bg-white p-3 shadow-lg animate-[pop-in_0.14s_ease-out] dark:border-zinc-700 dark:bg-zinc-900">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                        Emojis
                      </span>
                      <button
                        type="button"
                        onClick={() => setComposerEmojiOpen(false)}
                        className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mb-2 flex flex-wrap gap-1">
                      {REACTION_OPTIONS.map(
                        ({ key, label, code, fallback }) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setText((prev) => `${prev}${fallback}`);
                              inputRef.current?.focus();
                            }}
                            className="rounded p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            title={label}
                          >
                            <AppleEmojiImg
                              code={code}
                              label={label}
                              fallback={fallback}
                              className="h-5 w-5"
                            />
                          </button>
                        )
                      )}
                    </div>
                    {customEmojis.length > 0 && (
                      <div className="border-t border-zinc-100 pt-2 dark:border-zinc-800">
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                          Portal Custom Emojis
                        </div>
                        <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                          {customEmojis.map((ce) => (
                            <button
                              key={ce._id}
                              type="button"
                              onClick={() => {
                                setText((prev) => `${prev}:${ce.name}: `);
                                inputRef.current?.focus();
                              }}
                              className="rounded p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              title={`:${ce.name}:`}
                            >
                              <img
                                src={ce.imageUrl}
                                alt={`:${ce.name}:`}
                                className="h-5 w-5 object-contain"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {replyingTo && (
                  <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100/80 px-3.5 py-1.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/70 dark:text-zinc-300">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#5c8a73] dark:text-[#7fb399]" />
                      <span className="shrink-0">
                        Replying to{" "}
                        <strong className="text-zinc-900 dark:text-zinc-100">
                          {replyingTo.author?.name || "JMIT Student"}
                        </strong>
                      </span>
                      <span className="truncate text-zinc-500 dark:text-zinc-400">
                        : {replyingTo.content}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 px-2.5 pt-2.5 pb-7 [html[data-keyboard-open='1']_&]:pb-2.5 sm:p-3.5"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      if (e.target.value.trim()) notifyTyping();
                    }}
                    placeholder={`Message @${partner?.name || "user"}...`}
                    className="flex-1 rounded-md border border-zinc-300 bg-white px-3.5 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                  <button
                    type="button"
                    onClick={() => setComposerEmojiOpen((v) => !v)}
                    className="rounded-md border border-zinc-300 bg-white p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-[#5c8a73] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-[#7fb399]"
                    title="Emojis"
                  >
                    <SmilePlus className="h-4 w-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#5c8a73] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>

      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/30 animate-[fade-in_0.16s_ease-out] dark:bg-black/60 sm:hidden"
            onClick={() => setContextMenu(null)}
          />
          <div
            style={{ top: contextMenu.y, left: contextMenu.x }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-50 w-56 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg max-sm:inset-x-3 max-sm:bottom-3 max-sm:left-auto max-sm:top-auto max-sm:w-auto max-sm:rounded-xl max-sm:p-2 max-sm:animate-[slide-up-sheet_0.2s_cubic-bezier(0.16,1,0.3,1)] dark:border-zinc-700 dark:bg-zinc-900 sm:animate-[pop-in_0.14s_ease-out]"
          >
            <div className="mb-1 flex flex-wrap items-center gap-1 border-b border-zinc-100 pb-1.5 dark:border-zinc-800">
              {REACTION_OPTIONS.slice(0, 5).map(
                ({ key, label, code, fallback }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      handleReact(contextMenu.message._id, key);
                      setContextMenu(null);
                    }}
                    className="flex flex-1 items-center justify-center rounded p-1.5 transition hover:scale-110 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    title={label}
                  >
                    <AppleEmojiImg
                      code={code}
                      label={label}
                      fallback={fallback}
                      className="h-4 w-4"
                    />
                  </button>
                )
              )}
              {customEmojis.slice(0, 5).map((ce) => (
                <button
                  key={ce._id}
                  type="button"
                  onClick={() => {
                    handleReact(contextMenu.message._id, `custom:${ce.name}`);
                    setContextMenu(null);
                  }}
                  className="flex items-center justify-center rounded p-1.5 transition hover:scale-110 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  title={`:${ce.name}:`}
                >
                  <img
                    src={ce.imageUrl}
                    alt={`:${ce.name}:`}
                    className="h-4 w-4 object-contain"
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setReplyingTo(contextMenu.message);
                setContextMenu(null);
                setTimeout(() => inputRef.current?.focus(), 0);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <CornerUpLeft className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              Reply
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(contextMenu.message.content);
                setDmNotice("Message copied to clipboard.");
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Copy className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              Copy Message
            </button>

            {(user.role === "admin" ||
              contextMenu.message.author?._id === user.id) && (
              <button
                type="button"
                onClick={() => {
                  handleDelete(contextMenu.message._id);
                  setContextMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Message
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
