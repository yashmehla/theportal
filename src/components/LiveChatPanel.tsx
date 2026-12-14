"use client";

import { useEffect, useRef, useState } from "react";
import PusherClient from "pusher-js";
import { Send, Radio, Trash2 } from "lucide-react";
import type { ChatMessageDTO, SessionUser } from "@/types/portal";
import { VerifiedBadge } from "./VerifiedBadge";

interface LiveChatPanelProps {
  communitySlug: string;
  communityName: string;
  joined: boolean;
  onJoin: () => void;
  user: SessionUser | null;
  onRequireAuth: () => void;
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
  const [realtimeMode, setRealtimeMode] = useState<"pusher" | "polling">(
    "polling"
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);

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
  }, [communitySlug]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    if (!text.trim() || sending) return;

    const draft = text.trim();
    setText("");
    setChatError("");
    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ communitySlug, content: draft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error || "Could not send message.");
        setText(draft);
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

      <div className="flex-1 space-y-3 overflow-y-auto bg-white p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">
            No messages in {communityName} yet. Start the conversation.
          </div>
        ) : (
          messages.map((m) => {
            if (m.isDeleted) {
              return (
                <div
                  key={m._id}
                  className="flex items-center gap-2 rounded bg-zinc-50 px-3 py-1.5 text-xs italic text-zinc-400"
                >
                  <span>
                    Message deleted by {m.deletedBy || "a user"}
                  </span>
                  <span className="ml-auto font-mono text-[10px] not-italic text-zinc-400">
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              );
            }

            const canDelete =
              user?.role === "admin" ||
              user?.role === "mod" ||
              (user?.id && m.author?._id === user.id);
            return (
            <div key={m._id} className="group flex items-start gap-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-700">
                {(m.author?.name?.[0] || "J").toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold leading-none text-zinc-900">
                    {m.author?.name || "JMIT Student"}
                    <VerifiedBadge verified={m.author?.emailVerified} />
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
                  {canDelete && (
                    <button
                      onClick={() => handleDeleteMessage(m._id)}
                      className="ml-auto rounded p-1 text-zinc-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                      title="Delete message"
                      aria-label="Delete message"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-0.5 break-words text-sm text-zinc-700">
                  {m.content}
                </p>
              </div>
            </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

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
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-zinc-200 bg-zinc-50 p-3"
        >
          <input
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
      )}
    </div>
  );
}
