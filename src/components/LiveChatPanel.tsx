"use client";

import { useEffect, useRef, useState } from "react";
import {
  acquirePusherClient,
  releasePusherClient,
} from "@/lib/pusher-client";
import {
  Send,
  Radio,
  Trash2,
  Flag,
  SmilePlus,
  CornerUpLeft,
  Copy,
  X,
  Plus,
  Upload,
  MoreHorizontal,
  MessageSquare,
} from "lucide-react";
import type {
  ChatMessageDTO,
  ChatReactionDTO,
  CustomEmojiDTO,
  SessionUser,
} from "@/types/portal";
import { VerifiedBadge } from "./VerifiedBadge";

interface LiveChatPanelProps {
  communitySlug: string;
  communityName: string;
  joined: boolean;
  onJoin: () => void;
  user: SessionUser | null;
  onRequireAuth: () => void;
  onStartDM?: (userId: string) => void;
  onViewed?: (syncServer?: boolean) => void;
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

async function resizeImageToDataUrl(file: File): Promise<string> {
  if (file.type === "image/gif") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read GIF."));
      reader.readAsDataURL(file);
    });
  }
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Invalid image file."));
      el.src = bitmapUrl;
    });
    const maxDim = 128;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported.");
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function LiveChatPanel({
  communitySlug,
  communityName,
  joined,
  onJoin,
  user,
  onRequireAuth,
  onStartDM,
  onViewed,
}: LiveChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typingUsers, setTypingUsers] = useState<
    { userId: string; name: string; expiresAt: number }[]
  >([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatNotice, setChatNotice] = useState("");
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessageDTO | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    message: ChatMessageDTO;
    x: number;
    y: number;
  } | null>(null);
  const [customEmojis, setCustomEmojis] = useState<CustomEmojiDTO[]>([]);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [addEmojiOpen, setAddEmojiOpen] = useState(false);
  const [newEmojiName, setNewEmojiName] = useState("");
  const [newEmojiUrl, setNewEmojiUrl] = useState("");
  const [savingEmoji, setSavingEmoji] = useState(false);
  const [activeMobileMsgId, setActiveMobileMsgId] = useState<string | null>(
    null
  );
  const realtimeMode: "pusher" | "polling" =
    process.env.NEXT_PUBLIC_PUSHER_KEY &&
    process.env.NEXT_PUBLIC_PUSHER_CLUSTER
      ? "pusher"
      : "polling";
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const emojiFileRef = useRef<HTMLInputElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingPingRef = useRef<number>(0);

  function notifyTyping() {
    if (realtimeMode !== "pusher" || !user) return;
    const now = Date.now();
    if (now - lastTypingPingRef.current < 2500) return;
    lastTypingPingRef.current = now;
    fetch("/api/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ communitySlug }),
    }).catch(() => {});
  }

  async function loadOlderMessages() {
    if (loadingOlder || !hasMore || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const oldestId = messages[0]._id;
      const res = await fetch(
        `/api/chat?community=${encodeURIComponent(communitySlug)}&before=${encodeURIComponent(oldestId)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const older: ChatMessageDTO[] = data.messages ?? [];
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

  function openMessageMenuAt(m: ChatMessageDTO, clientX: number, clientY: number) {
    const menuWidth = 224;
    const menuHeight = 250;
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
    let active = true;
    const initT = setTimeout(() => {
      if (active) setLoadingMessages(true);
    }, 0);

    async function fetchMessages() {
      try {
        const res = await fetch(
          `/api/chat?community=${encodeURIComponent(communitySlug)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setMessages(data.messages ?? []);
          setHasMore(Boolean(data.hasMore));
          onViewed?.(false);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        if (active) setLoadingMessages(false);
      }
    }

    fetchMessages();

    const pusher = acquirePusherClient();

    if (pusher) {
      const channel = pusher.subscribe(`chat-${communitySlug}`);
      channel.bind("new-message", (incoming: ChatMessageDTO) => {
        setMessages((prev) =>
          prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
        );
        setTypingUsers((prev) =>
          prev.filter((t) => t.userId !== incoming.author?._id)
        );
        onViewed?.(true);
      });
      channel.bind(
        "typing",
        (payload: { userId: string; name: string }) => {
          if (!payload?.userId || payload.userId === user?.id) return;
          const expiresAt = Date.now() + 3500;
          setTypingUsers((prev) => [
            ...prev.filter(
              (t) => t.userId !== payload.userId && t.expiresAt > Date.now()
            ),
            { userId: payload.userId, name: payload.name || "Someone", expiresAt },
          ]);
        }
      );
      channel.bind(
        "delete-message",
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
        "react-message",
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
                      reacted: user?.id ? r.userIds.includes(user.id) : false,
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
        pusher.unsubscribe(`chat-${communitySlug}`);
        releasePusherClient();
      };
    }

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchMessages();
    }, 4000);
    return () => {
      active = false;
      clearTimeout(initT);
      clearInterval(timer);
    };
  }, [communitySlug, user?.id]);

  useEffect(() => {
    if (typingUsers.length === 0) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => prev.filter((t) => t.expiresAt > now));
    }, 1000);
    return () => clearInterval(timer);
  }, [typingUsers.length]);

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
      if (e.key === "Escape") {
        setContextMenu(null);
      }
    }
    window.addEventListener("click", handleClose);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("click", handleClose);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [contextMenu]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    if (!text.trim() || sending) return;

    const draft = text.trim();
    const prevReply = replyingTo;
    setText("");
    setReplyingTo(null);
    setChatError("");
    setChatNotice("");
    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communitySlug,
          content: draft,
          replyTo: prevReply?._id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error || "Could not send message.");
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

  async function handleDeleteMessage(messageId: string) {
    const res = await fetch(`/api/chat/${messageId}`, { method: "DELETE" });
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
    if (!user) return onRequireAuth();
    if (user.emailVerified === false) return;
    setOpenPickerId(null);

    const res = await fetch(`/api/chat/${messageId}/react`, {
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

  async function handleReportSubmit(e: React.FormEvent, messageId: string) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    setChatError("");
    setChatNotice("");
    const res = await fetch(`/api/chat/${messageId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: reportReason.trim() || "Inappropriate message",
      }),
    });
    const data = await res.json();
    setReportingId(null);
    setReportReason("");
    if (!res.ok) {
      setChatError(data.error || "Could not report message.");
      return;
    }
    setChatNotice("Message reported to moderators and admins.");
  }

  const canInteract = Boolean(user && user.emailVerified !== false);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
        <span>
          Room: <strong className="text-zinc-900 dark:text-zinc-100">{communityName}</strong>{" "}
          <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
            ::{communitySlug}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
          <Radio className="h-3 w-3" />
          {realtimeMode === "pusher" ? "WEBSOCKET" : "LIVE"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto bg-white p-4 dark:bg-zinc-900">
        {loadingMessages && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-zinc-400 animate-pulse dark:text-zinc-500">
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-zinc-400 dark:text-zinc-500">
            No messages in {communityName} yet. Start the conversation.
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
                    className="flex items-center gap-2 border-t border-zinc-100 bg-zinc-50/70 px-3 py-1.5 text-xs italic text-zinc-400 first:border-t-0 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-500"
                  >
                    <span>Message deleted by {m.deletedBy || "a user"}</span>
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
              const isContextSelected = contextMenu?.message._id === m._id;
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
                    setActiveMobileMsgId((prev) =>
                      prev === m._id ? null : m._id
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
                  {/* Quick action bar (React + Reply + More) */}
                  {canInteract && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-md border border-zinc-200 bg-white p-0.5 shadow-sm transition dark:border-zinc-700 dark:bg-zinc-800 ${
                        activeMobileMsgId === m._id || openPickerId === m._id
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
                        aria-label="Add reaction"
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
                        aria-label="Reply"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          openMessageMenuAt(m, rect.left, rect.bottom + 4);
                        }}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                        title="More actions"
                        aria-label="More actions"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Discord-style Reply Preview */}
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

                  {/* Quick Reaction Picker */}
                  {openPickerId === m._id && (
                    <div className="absolute right-2 top-5 z-20 flex max-w-[260px] flex-wrap items-center gap-1 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-md animate-[pop-in_0.14s_ease-out] dark:border-zinc-700 dark:bg-zinc-800">
                      {REACTION_OPTIONS.map(({ key, label, code, fallback }) => (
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
                      ))}
                      {customEmojis.map((ce) => (
                        <button
                          key={ce._id}
                          type="button"
                          onClick={() => handleReact(m._id, `custom:${ce.name}`)}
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
                          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-zinc-900 ${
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
                          {m.author?.department && (
                            <span className="text-[11px] leading-none text-zinc-400 dark:text-zinc-500">
                              ({m.author.department} &apos;
                              {m.author.batchYear?.slice(-2) || "27"})
                            </span>
                          )}
                          <span className="font-mono text-[10px] leading-none text-zinc-400 dark:text-zinc-500">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="break-words text-sm leading-snug text-zinc-800 dark:text-zinc-200">
                          {renderMessageContent(m.content, customEmojis)}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Active Reactions Row */}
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

                  {/* Inline Report Form */}
                  {reportingId === m._id && (
                    <form
                      onSubmit={(e) => handleReportSubmit(e, m._id)}
                      className="mt-2 flex items-center gap-2 pl-[38px]"
                    >
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Reason for reporting..."
                        className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                      <button
                        type="submit"
                        className="rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Submit Report
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportingId(null)}
                        className="rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {typingUsers.length > 0 && (
        <div className="border-t border-zinc-100 bg-white px-3.5 py-1 text-[11px] italic text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          {typingUsers.length === 1
            ? `${typingUsers[0].name} is typing...`
            : `${typingUsers.map((t) => t.name).slice(0, 2).join(", ")} are typing...`}
        </div>
      )}

      {chatNotice && (
        <div className="border-t border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {chatNotice}
        </div>
      )}

      {chatError && (
        <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {chatError}
        </div>
      )}

      {user && user.emailVerified === false ? (
        <div className="border-t border-zinc-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-zinc-800 dark:bg-amber-950/40 dark:text-amber-200">
          Verify your email address to send messages in this live room.
        </div>
      ) : user && !joined && user.role !== "admin" && user.role !== "mod" ? (
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
          <span className="text-xs text-zinc-600 dark:text-zinc-400">
            Join <strong className="text-zinc-900 dark:text-zinc-100">{communityName}</strong> to send messages in this live
            room.
          </span>
          <button
            type="button"
            onClick={onJoin}
            className="rounded-md bg-[#5c8a73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661]"
          >
            Join Space
          </button>
        </div>
      ) : (
        <div className="relative border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/60">
          {composerEmojiOpen && (
            <div className="absolute bottom-full right-3 z-30 mb-2 w-72 rounded-lg border border-zinc-200 bg-white p-3 shadow-lg animate-[pop-in_0.14s_ease-out] dark:border-zinc-700 dark:bg-zinc-900">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Emojis
                </span>
                <div className="flex items-center gap-1">
                  {user?.role === "admin" && (
                    <button
                      type="button"
                      onClick={() => setAddEmojiOpen((v) => !v)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#5c8a73] hover:bg-[#5c8a73]/10 dark:text-[#7fb399]"
                    >
                      <Plus className="h-3 w-3" />
                      Custom
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setComposerEmojiOpen(false)}
                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {addEmojiOpen && user?.role === "admin" && (
                  <div className="mb-2.5 space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-700 dark:bg-zinc-800/60">
                    <input
                      type="text"
                      value={newEmojiName}
                      onChange={(e) => setNewEmojiName(e.target.value)}
                      placeholder="name (e.g. jmit_logo)"
                      className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newEmojiUrl}
                        onChange={(e) => setNewEmojiUrl(e.target.value)}
                        placeholder="Image URL or upload"
                        className="min-w-0 flex-1 rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                      <input
                        ref={emojiFileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const dataUrl = await resizeImageToDataUrl(file);
                            setNewEmojiUrl(dataUrl);
                          } catch {
                            setChatError("Could not process emoji image.");
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => emojiFileRef.current?.click()}
                        className="rounded border border-zinc-300 bg-white p-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-700"
                        title="Upload image"
                      >
                        <Upload className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={savingEmoji}
                      onClick={async () => {
                        if (!newEmojiName.trim() || !newEmojiUrl.trim()) return;
                        setSavingEmoji(true);
                        setChatError("");
                        try {
                          const res = await fetch("/api/emojis", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              name: newEmojiName,
                              imageUrl: newEmojiUrl,
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            setChatError(data.error || "Could not add emoji.");
                            return;
                          }
                          setCustomEmojis((prev) => [data.emoji, ...prev]);
                          setNewEmojiName("");
                          setNewEmojiUrl("");
                          setAddEmojiOpen(false);
                        } finally {
                          setSavingEmoji(false);
                        }
                      }}
                      className="w-full rounded bg-[#5c8a73] py-1 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
                    >
                      {savingEmoji ? "Saving..." : "Save Custom Emoji"}
                    </button>
                  </div>
                )}

              <div className="mb-2 flex flex-wrap gap-1">
                {REACTION_OPTIONS.map(({ key, label, code, fallback }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setText((prev) => `${prev}${fallback}`);
                      inputRef.current?.focus();
                    }}
                    className="rounded p-1.5 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    title={label}
                  >
                    <AppleEmojiImg
                      code={code}
                      label={label}
                      fallback={fallback}
                      className="h-5 w-5"
                    />
                  </button>
                ))}
              </div>

              {customEmojis.length > 0 && (
                <div className="border-t border-zinc-100 pt-2 dark:border-zinc-800">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Portal Custom Emojis
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                    {customEmojis.map((ce) => (
                      <div key={ce._id} className="group/ce relative">
                        <button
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
                        {user?.role === "admin" && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch(
                                `/api/emojis?id=${encodeURIComponent(ce._id)}`,
                                { method: "DELETE" }
                              );
                              if (res.ok) {
                                setCustomEmojis((prev) =>
                                  prev.filter((item) => item._id !== ce._id)
                                );
                              }
                            }}
                            className="absolute -right-1 -top-1 hidden rounded-full bg-red-600 p-0.5 text-white group-hover/ce:block"
                            title="Delete custom emoji"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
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
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                aria-label="Cancel reply"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 px-2.5 pt-2.5 pb-7 [html[data-keyboard-open='1']_&]:pb-2.5 sm:p-3"
          >
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim()) notifyTyping();
              }}
              placeholder={
                user
                  ? `Message ${communityName}...`
                  : `Log in to chat in ${communityName}...`
              }
              className="flex-1 rounded-md border border-zinc-300 bg-white px-3.5 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
            />
            {canInteract && (
              <button
                type="button"
                onClick={() => setComposerEmojiOpen((v) => !v)}
                className="rounded-md border border-zinc-300 bg-white p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-[#5c8a73] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-[#7fb399]"
                title="Emojis & custom emojis"
                aria-label="Emojis & custom emojis"
              >
                <SmilePlus className="h-4 w-4" />
              </button>
            )}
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

      {/* Right-click / Long-press Discord-style Context Menu */}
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
            {REACTION_OPTIONS.slice(0, 5).map(({ key, label, code, fallback }) => (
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
            ))}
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
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <CornerUpLeft className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            Reply
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(contextMenu.message.content);
              setChatNotice("Message copied to clipboard.");
              setContextMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <Copy className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            Copy Message
          </button>

          {contextMenu.message.author?._id &&
            contextMenu.message.author._id !== user?.id &&
            onStartDM && (
              <button
                type="button"
                onClick={() => {
                  const partnerId = contextMenu.message.author._id;
                  setContextMenu(null);
                  if (partnerId) onStartDM(partnerId);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#3d5e4d] hover:bg-[#5c8a73]/10 dark:text-[#9ed0b6] dark:hover:bg-[#5c8a73]/20"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#5c8a73] dark:text-[#7fb399]" />
                Message {contextMenu.message.author.name || "User"}
              </button>
            )}

          {contextMenu.message.author?._id !== user?.id && (
            <button
              type="button"
              onClick={() => {
                setReportingId(contextMenu.message._id);
                setReportReason("");
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Message
            </button>
          )}

          {(user?.role === "admin" ||
            user?.role === "mod" ||
            (user?.id && contextMenu.message.author?._id === user.id)) && (
            <button
              type="button"
              onClick={() => {
                handleDeleteMessage(contextMenu.message._id);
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
