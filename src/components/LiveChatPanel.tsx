"use client";

import { useEffect, useRef, useState } from "react";
import PusherClient from "pusher-js";
import {
  Send,
  Radio,
  Trash2,
  Flag,
  SmilePlus,
  ThumbsUp,
  Heart,
  Flame,
  Laugh,
  Check,
  CornerUpLeft,
  Copy,
  X,
} from "lucide-react";
import type {
  ChatMessageDTO,
  ChatReactionDTO,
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
}

const REACTION_OPTIONS = [
  { key: "like", label: "Like", Icon: ThumbsUp },
  { key: "heart", label: "Love", Icon: Heart },
  { key: "fire", label: "Fire", Icon: Flame },
  { key: "laugh", label: "Haha", Icon: Laugh },
  { key: "check", label: "Agree", Icon: Check },
] as const;

function ReactionIcon({ k }: { k: string }) {
  const found = REACTION_OPTIONS.find((r) => r.key === k);
  if (!found) return null;
  const Icon = found.Icon;
  return <Icon className="h-3 w-3" />;
}

export function LiveChatPanel({
  communitySlug,
  communityName,
  joined,
  onJoin,
  user,
  onRequireAuth,
}: LiveChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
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
  const [realtimeMode, setRealtimeMode] = useState<"pusher" | "polling">(
    "polling"
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchMessages() {
      try {
        const res = await fetch(
          `/api/chat?community=${encodeURIComponent(communitySlug)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setMessages(data.messages ?? []);
        }
      } catch {
        // Ignore transient network errors
      }
    }

    fetchMessages();

    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

    if (key && cluster) {
      setRealtimeMode("pusher");
      const pusher = new PusherClient(key, { cluster });
      const channel = pusher.subscribe(`chat-${communitySlug}`);
      channel.bind("new-message", (incoming: ChatMessageDTO) => {
        setMessages((prev) =>
          prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
        );
      });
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
        channel.unbind_all();
        pusher.unsubscribe(`chat-${communitySlug}`);
        pusher.disconnect();
      };
    }

    setRealtimeMode("polling");
    const timer = setInterval(fetchMessages, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [communitySlug, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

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
    <div className="flex h-[calc(100vh-17rem)] flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-600">
        <span>
          Room: <strong className="text-zinc-900">{communityName}</strong>{" "}
          <span className="font-mono text-[11px] text-zinc-400">
            ::{communitySlug}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-emerald-700">
          <Radio className="h-3 w-3" />
          {realtimeMode === "pusher" ? "WEBSOCKET" : "LIVE"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto bg-white p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">
            No messages in {communityName} yet. Start the conversation.
          </div>
        ) : (
          <div className="space-y-0.5">
            {messages.map((m, idx) => {
              if (m.isDeleted) {
                return (
                  <div
                    key={m._id}
                    className="my-1.5 flex items-center gap-2 rounded bg-zinc-50 px-3 py-1.5 text-xs italic text-zinc-400"
                  >
                    <span>Message deleted by {m.deletedBy || "a user"}</span>
                    <span className="ml-auto font-mono text-[10px] not-italic text-zinc-400">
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
                    const menuWidth = 210;
                    const menuHeight = 230;
                    const x = Math.min(
                      e.clientX,
                      window.innerWidth - menuWidth - 12
                    );
                    const y = Math.min(
                      e.clientY,
                      window.innerHeight - menuHeight - 12
                    );
                    setOpenPickerId(null);
                    setContextMenu({
                      message: m,
                      x: Math.max(12, x),
                      y: Math.max(12, y),
                    });
                  }}
                  className={`group relative rounded-md px-2 py-0.5 transition ${
                    isGrouped ? "mt-0" : "mt-3 first:mt-0"
                  } ${
                    isContextSelected
                      ? "border-l-2 border-[#5c8a73] bg-[#5c8a73]/10"
                      : isReplyTarget
                        ? "border-l-2 border-[#5c8a73]/60 bg-[#5c8a73]/5"
                        : "hover:bg-zinc-50"
                  }`}
                >
                  {/* Minimal hover action bar (React + Reply only) */}
                  {canInteract && (
                    <div className="absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-md border border-zinc-200 bg-white p-0.5 opacity-0 shadow-sm transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPickerId(
                            openPickerId === m._id ? null : m._id
                          )
                        }
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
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
                          setTimeout(() => inputRef.current?.focus(), 0);
                        }}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-[#5c8a73]"
                        title="Reply"
                        aria-label="Reply"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Discord-style Reply Preview */}
                  {m.replyTo && (
                    <div className="mb-1 flex items-center gap-1.5 pl-3 text-[11px] text-zinc-500">
                      <div className="h-2.5 w-3 rounded-tl border-l-2 border-t-2 border-zinc-300" />
                      <CornerUpLeft className="h-3 w-3 shrink-0 text-zinc-400" />
                      <span className="shrink-0 font-semibold text-zinc-700">
                        {m.replyTo.author?.name || "JMIT Student"}
                      </span>
                      <span className="truncate text-zinc-500">
                        {m.replyTo.isDeleted
                          ? "Original message was deleted"
                          : m.replyTo.content}
                      </span>
                    </div>
                  )}

                  {/* Quick Reaction Picker */}
                  {openPickerId === m._id && (
                    <div className="absolute right-2 top-5 z-20 flex items-center gap-1 rounded-md border border-zinc-200 bg-white p-1 shadow-md">
                      {REACTION_OPTIONS.map(({ key, label, Icon }) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleReact(m._id, key)}
                          className="rounded p-1.5 text-zinc-600 hover:bg-zinc-100 hover:text-[#5c8a73]"
                          title={label}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  )}

                  {isGrouped ? (
                    <div className="flex items-start gap-2.5">
                      <span className="w-7 shrink-0 pt-0.5 text-right font-mono text-[9px] text-zinc-400 opacity-0 group-hover:opacity-100">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm leading-snug text-zinc-800">
                          {m.content}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-700">
                        {(m.author?.name?.[0] || "J").toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold leading-none text-zinc-900">
                            {m.author?.name || "JMIT Student"}
                            <VerifiedBadge
                              verified={m.author?.emailVerified}
                            />
                          </span>
                          {m.author?.department && (
                            <span className="text-[11px] leading-none text-zinc-400">
                              ({m.author.department} &apos;
                              {m.author.batchYear?.slice(-2) || "27"})
                            </span>
                          )}
                          <span className="font-mono text-[10px] leading-none text-zinc-400">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="break-words text-sm leading-snug text-zinc-800">
                          {m.content}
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
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] transition ${
                            r.reacted
                              ? "border-[#5c8a73] bg-[#5c8a73]/15 font-semibold text-[#3d5e4d]"
                              : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300"
                          }`}
                        >
                          <ReactionIcon k={r.key} />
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
                        className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs focus:border-[#5c8a73] focus:outline-none"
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
                        className="rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100"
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

      {chatNotice && (
        <div className="border-t border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {chatNotice}
        </div>
      )}

      {chatError && (
        <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {chatError}
        </div>
      )}

      {user && user.emailVerified === false ? (
        <div className="border-t border-zinc-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Verify your email address to send messages in this live room.
        </div>
      ) : user && !joined && user.role !== "admin" && user.role !== "mod" ? (
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-3">
          <span className="text-xs text-zinc-600">
            Join <strong>{communityName}</strong> to send messages in this live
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
        <div className="border-t border-zinc-200 bg-zinc-50">
          {replyingTo && (
            <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100/80 px-3.5 py-1.5 text-xs text-zinc-600">
              <div className="flex min-w-0 items-center gap-1.5">
                <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#5c8a73]" />
                <span className="shrink-0">
                  Replying to{" "}
                  <strong className="text-zinc-900">
                    {replyingTo.author?.name || "JMIT Student"}
                  </strong>
                </span>
                <span className="truncate text-zinc-500">
                  : {replyingTo.content}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"
                aria-label="Cancel reply"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <form onSubmit={handleSend} className="flex items-center gap-2 p-3">
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                user
                  ? `Message ${communityName}...`
                  : `Log in to chat in ${communityName}...`
              }
              className="flex-1 rounded-md border border-zinc-300 bg-white px-3.5 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none"
            />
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

      {/* Right-click Discord-style Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-52 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg"
        >
          <div className="flex items-center justify-between gap-1 border-b border-zinc-100 pb-1.5 mb-1">
            {REACTION_OPTIONS.map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  handleReact(contextMenu.message._id, key);
                  setContextMenu(null);
                }}
                className="flex-1 rounded p-1.5 text-zinc-600 transition hover:bg-zinc-100 hover:text-[#5c8a73] flex items-center justify-center"
                title={label}
              >
                <Icon className="h-3.5 w-3.5" />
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
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <CornerUpLeft className="h-3.5 w-3.5 text-zinc-500" />
            Reply
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(contextMenu.message.content);
              setChatNotice("Message copied to clipboard.");
              setContextMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <Copy className="h-3.5 w-3.5 text-zinc-500" />
            Copy Message
          </button>

          {contextMenu.message.author?._id !== user?.id && (
            <button
              type="button"
              onClick={() => {
                setReportingId(contextMenu.message._id);
                setReportReason("");
                setContextMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-amber-700 hover:bg-amber-50"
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
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Message
            </button>
          )}
        </div>
      )}
    </div>
  );
}
