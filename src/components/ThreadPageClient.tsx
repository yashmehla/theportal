"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  MessageSquare,
  CornerDownRight,
  ExternalLink,
  LogOut,
  Share2,
  Check,
  Pin,
  Trash2,
  Shield,
  Lock,
  Unlock,
  Settings,
} from "lucide-react";
import type { CommentDTO, PostDTO, SessionUser } from "@/types/portal";
import { getTagStyle } from "@/lib/tag-colors";
import { AuthModal } from "./AuthModal";
import { ProfileModal } from "./ProfileModal";
import { VerifiedBadge } from "./VerifiedBadge";

interface SidebarPostSummary {
  _id: string;
  title: string;
  flair: string;
  score: number;
  commentsCount: number;
  createdAt: string;
  community?: {
    slug: string;
    name: string;
  };
}

interface ThreadPageClientProps {
  postId: string;
  user: SessionUser | null;
  googleEnabled: boolean;
  allowedDomain: string | null;
}

function CommentNode({
  comment,
  childrenMap,
  depth,
  user,
  onReply,
  onVote,
  onDelete,
}: {
  comment: CommentDTO;
  childrenMap: Map<string, CommentDTO[]>;
  depth: number;
  user: SessionUser | null;
  onReply: (parentId: string, content: string) => Promise<void>;
  onVote: (commentId: string, val: 1 | -1) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const replies = childrenMap.get(comment._id) ?? [];
  const isUnverified = Boolean(user && user.emailVerified === false);
  const isModOrAdmin = user?.role === "admin" || user?.role === "mod";
  const canDelete =
    !isUnverified &&
    (isModOrAdmin ||
      (user?.id && comment.author?._id === user.id));

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await onReply(comment._id, replyText);
      setReplyText("");
      setReplyOpen(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={
        depth > 0 ? "mt-3 border-l-2 border-zinc-200 pl-4 sm:pl-5" : "mt-4"
      }
    >
      <div className="rounded-lg border border-zinc-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
          <span className="inline-flex items-center gap-1 font-semibold text-zinc-900">
            {comment.author?.name || "JMIT Student"}
            <VerifiedBadge verified={comment.author?.emailVerified} />
          </span>
          {comment.author?.department && (
            <span className="text-zinc-400">
              ({comment.author.department} &apos;
              {comment.author.batchYear?.slice(-2) || "27"})
            </span>
          )}
          <span>·</span>
          <span>{new Date(comment.createdAt).toLocaleString()}</span>
        </div>

        <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-zinc-800">
          {comment.content}
        </p>

        <div className="mt-2.5 flex items-center gap-3 text-xs text-zinc-500">
          <div className="inline-flex items-center gap-1">
            <button
              disabled={isUnverified}
              onClick={() => onVote(comment._id, 1)}
              className={`rounded p-1 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 ${
                comment.userVote === 1 ? "text-[#5c8a73]" : ""
              }`}
              aria-label="Upvote comment"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-xs font-semibold tabular-nums text-zinc-800">
              {comment.score}
            </span>
            <button
              disabled={isUnverified}
              onClick={() => onVote(comment._id, -1)}
              className={`rounded p-1 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 ${
                comment.userVote === -1 ? "text-blue-600" : ""
              }`}
              aria-label="Downvote comment"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {!isUnverified && (
            <button
              onClick={() => setReplyOpen((v) => !v)}
              className="flex items-center gap-1 rounded px-2 py-1 font-medium hover:bg-zinc-100 hover:text-zinc-900"
            >
              <CornerDownRight className="h-3.5 w-3.5" />
              Reply
            </button>
          )}

          {canDelete && (
            <button
              onClick={() => onDelete(comment._id)}
              className="flex items-center gap-1 rounded px-2 py-1 font-medium text-zinc-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>

        {replyOpen && (
          <form onSubmit={submitReply} className="mt-3 flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a reply..."
              className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="rounded-md bg-[#5c8a73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
            >
              {sending ? "..." : "Reply"}
            </button>
          </form>
        )}
      </div>

      {replies.map((child) => (
        <CommentNode
          key={child._id}
          comment={child}
          childrenMap={childrenMap}
          depth={depth + 1}
          user={user}
          onReply={onReply}
          onVote={onVote}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

export function ThreadPageClient({
  postId,
  user,
  googleEnabled,
  allowedDomain,
}: ThreadPageClientProps) {
  const router = useRouter();
  const [post, setPost] = useState<PostDTO | null>(null);
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [relatedPosts, setRelatedPosts] = useState<SidebarPostSummary[]>([]);
  const [latestPosts, setLatestPosts] = useState<SidebarPostSummary[]>([]);
  const [commentSort, setCommentSort] = useState<"top" | "new">("top");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resendMsg, setResendMsg] = useState("");
  const [resending, setResending] = useState(false);

  const isUnverified = Boolean(user && user.emailVerified === false);
  const isModOrAdmin = user?.role === "admin" || user?.role === "mod";

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) setLoading(true);
    }, 0);
    fetch(`/api/posts/${postId}`)
      .then(async (r) => {
        if (!r.ok) {
          if (active) setNotFound(true);
          return;
        }
        const data = await r.json();
        if (!active) return;
        setPost(data.post ?? null);
        setComments(data.comments ?? []);
        setRelatedPosts(data.relatedPosts ?? []);
        setLatestPosts(data.latestPosts ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [postId]);

  const { topLevel, childrenMap } = useMemo(() => {
    const map = new Map<string, CommentDTO[]>();
    const roots: CommentDTO[] = [];
    for (const c of comments) {
      if (!c.parentId) {
        roots.push(c);
      } else {
        const list = map.get(c.parentId) ?? [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    if (commentSort === "new") {
      roots.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      roots.sort((a, b) => b.score - a.score);
    }
    return { topLevel: roots, childrenMap: map };
  }, [comments, commentSort]);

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

  async function handlePostVote(val: 1 | -1) {
    if (!user) return setAuthOpen(true);
    if (isUnverified) return;
    if (!post) return;
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetId: post._id,
        targetType: "post",
        value: val,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setPost({ ...post, score: data.score, userVote: data.userVote });
    }
  }

  async function handleCommentVote(commentId: string, val: 1 | -1) {
    if (!user) return setAuthOpen(true);
    if (isUnverified) return;
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetId: commentId,
        targetType: "comment",
        value: val,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setComments((prev) =>
        prev.map((c) =>
          c._id === commentId
            ? { ...c, score: data.score, userVote: data.userVote }
            : c
        )
      );
    }
  }

  async function submitComment(parentId: string | null, content: string) {
    if (!user) return setAuthOpen(true);
    if (isUnverified) return;
    if (!post || !content.trim()) return;
    const res = await fetch(`/api/posts/${post._id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentId, content }),
    });
    if (res.ok) {
      const data = await res.json();
      setComments((prev) => [...prev, data.comment]);
      setPost({ ...post, commentsCount: post.commentsCount + 1 });
    }
  }

  async function handleTogglePin() {
    if (!post || !isModOrAdmin) return;
    const res = await fetch(`/api/posts/${post._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !post.isPinned }),
    });
    if (res.ok) {
      const data = await res.json();
      setPost({ ...post, isPinned: data.isPinned });
    }
  }

  async function handleToggleLock() {
    if (!post || !isModOrAdmin) return;
    const res = await fetch(`/api/posts/${post._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isLocked: !post.isLocked }),
    });
    if (res.ok) {
      const data = await res.json();
      setPost({ ...post, isLocked: data.isLocked });
    }
  }

  async function handleDeletePost() {
    if (!post) return;
    const res = await fetch(`/api/posts/${post._id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/");
    }
  }

  async function handleDeleteComment(commentId: string) {
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      const deleted = new Set<string>(data.deletedIds ?? [commentId]);
      setComments((prev) => prev.filter((c) => !deleted.has(c._id)));
      if (post) {
        setPost({
          ...post,
          commentsCount: Math.max(0, post.commentsCount - deleted.size),
        });
      }
    }
  }

  function handleShare() {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#111111]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-left">
          <img
            src="/portal-logo.png"
            alt="The Portal"
            className="h-10 w-10 object-contain"
          />
          <span className="text-[15px] font-bold tracking-tight text-zinc-900">
            The Portal
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {isModOrAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              <Shield className="h-3.5 w-3.5 text-[#5c8a73]" />
              {user?.role === "admin" ? "Admin" : "Mod"}
            </Link>
          )}
          <Link
            href="/"
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            All Posts
          </Link>

          {user ? (
            <div className="flex items-center gap-1 rounded-md border border-zinc-200 bg-white py-1 pl-2.5 pr-1">
              <button
                onClick={() => setProfileOpen(true)}
                className="flex items-center gap-1.5 text-left"
                title="Account Settings"
              >
                <span className="hidden text-xs font-medium text-zinc-800 sm:inline">
                  {user.name}
                </span>
                <span className="font-mono text-[11px] text-zinc-500">
                  {user.department || "GEN"} &apos;
                  {user.batchYear?.slice(-2) || "27"}
                </span>
              </button>
              <button
                onClick={() => setProfileOpen(true)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
                title="Account Settings"
                aria-label="Account Settings"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => signOut()}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
                title="Log out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAuthOpen(true)}
              className="rounded-md bg-[#5c8a73] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661]"
            >
              Log In
            </button>
          )}
        </div>
      </header>

      {isUnverified && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-6">
          <span>
            Your email (<strong>{user?.email}</strong>) is not verified.
            Voting and commenting are disabled until you verify.
            {resendMsg && (
              <span className="ml-2 font-semibold text-emerald-700">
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

      {/* Main Content */}
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to feed
          </Link>

          {post && (
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#5c8a73]" />
                  Copied link
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </>
              )}
            </button>
          )}
        </div>

        {loading ? (
          <div className="rounded-lg border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
            Loading thread...
          </div>
        ) : notFound || !post ? (
          <div className="rounded-lg border border-zinc-200 bg-white p-12 text-center">
            <h1 className="text-lg font-bold text-zinc-900">Post not found</h1>
            <p className="mt-1 text-sm text-zinc-500">
              This post may have been removed or the link is invalid.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-md bg-[#5c8a73] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
            >
              Return to The Portal
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left 2 cols: Full Post + Comment Tree */}
            <div className="lg:col-span-2">
              <article className="flex rounded-lg border border-zinc-200 bg-white">
                {/* Vote Rail */}
                <div className="flex w-12 shrink-0 flex-col items-center gap-0.5 border-r border-zinc-100 py-4">
                  <button
                    disabled={isUnverified}
                    onClick={() => handlePostVote(1)}
                    className={`rounded p-1 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 ${
                      post.userVote === 1
                        ? "text-[#5c8a73]"
                        : "text-zinc-400 hover:text-zinc-700"
                    }`}
                    aria-label="Upvote"
                  >
                    <ArrowUp className="h-5 w-5" />
                  </button>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      post.userVote === 1
                        ? "text-[#5c8a73]"
                        : post.userVote === -1
                          ? "text-blue-600"
                          : "text-zinc-800"
                    }`}
                  >
                    {post.score}
                  </span>
                  <button
                    disabled={isUnverified}
                    onClick={() => handlePostVote(-1)}
                    className={`rounded p-1 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 ${
                      post.userVote === -1
                        ? "text-blue-600"
                        : "text-zinc-400 hover:text-zinc-700"
                    }`}
                    aria-label="Downvote"
                  >
                    <ArrowDown className="h-5 w-5" />
                  </button>
                </div>

                {/* Post Body */}
                <div className="min-w-0 flex-1 p-5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                    <Link
                      href={`/?space=${post.community?.slug || "general"}`}
                      className="font-semibold text-zinc-900 hover:underline"
                    >
                      {post.community?.name || "General"}
                    </Link>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      {post.author?.name || "JMIT Student"}
                      <VerifiedBadge verified={post.author?.emailVerified} />
                      {post.author?.department && (
                        <span className="text-zinc-400">
                          ({post.author.department} &apos;
                          {post.author.batchYear?.slice(-2) || "27"})
                        </span>
                      )}
                    </span>
                    <span>·</span>
                    <span>{new Date(post.createdAt).toLocaleString()}</span>
                    <span
                      className={`ml-auto rounded border px-2 py-0.5 text-[11px] font-medium ${getTagStyle(
                        post.flair
                      )}`}
                    >
                      {post.flair}
                    </span>
                  </div>

                  <h1 className="mt-2.5 text-2xl font-bold leading-snug tracking-tight text-zinc-950">
                    {post.title}
                  </h1>

                  <div className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-zinc-800">
                    {post.content}
                  </div>

                  {post.mediaUrl && (
                    <a
                      href={post.mediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs font-medium text-[#5c8a73] hover:border-[#5c8a73]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {post.mediaUrl}
                    </a>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 text-xs font-medium text-zinc-500">
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare className="h-4 w-4" />
                      {post.commentsCount}{" "}
                      {post.commentsCount === 1 ? "comment" : "comments"}
                    </span>

                    <div className="flex items-center gap-2">
                      {isModOrAdmin && (
                        <>
                          <button
                            onClick={handleTogglePin}
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold transition ${
                              post.isPinned
                                ? "bg-[#5c8a73] text-white"
                                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                            {post.isPinned ? "Pinned" : "Pin"}
                          </button>

                          <button
                            onClick={handleToggleLock}
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold transition ${
                              post.isLocked
                                ? "bg-zinc-700 text-white"
                                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                            }`}
                          >
                            {post.isLocked ? (
                              <>
                                <Unlock className="h-3.5 w-3.5" />
                                Locked
                              </>
                            ) : (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                Lock
                              </>
                            )}
                          </button>
                        </>
                      )}
                      {(isModOrAdmin ||
                        (user?.id && post.author?._id === user.id)) && (
                        <button
                          onClick={handleDeletePost}
                          className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1 text-xs font-semibold text-zinc-600 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>

              {/* Comment Composer */}
              <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
                {isUnverified ? (
                  <p className="text-xs font-medium text-amber-800">
                    Verify your email address to post comments.
                  </p>
                ) : post.isLocked && !isModOrAdmin ? (
                  <p className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                    <Lock className="h-3.5 w-3.5" />
                    Comments are locked on this post by an administrator.
                  </p>
                ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSubmitting(true);
                    try {
                      await submitComment(null, newComment);
                      setNewComment("");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="space-y-2.5"
                >
                  <label className="block text-xs font-semibold text-zinc-700">
                    {user ? `Comment as ${user.name}` : "Add a comment"}
                  </label>
                  <textarea
                    rows={3}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder={
                      user
                        ? "Share your thoughts..."
                        : "Log in to join the discussion..."
                    }
                    className="w-full rounded-md border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-md bg-[#5c8a73] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
                    >
                      {submitting ? "Posting..." : "Post Comment"}
                    </button>
                  </div>
                </form>
                )}
              </div>

              {/* Comments Section */}
              <section className="mt-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Discussion ({post.commentsCount})
                  </h2>
                  <div className="flex items-center gap-1 text-xs font-semibold">
                    <button
                      onClick={() => setCommentSort("top")}
                      className={`rounded px-2 py-1 ${
                        commentSort === "top"
                          ? "bg-zinc-200/80 text-zinc-900"
                          : "text-zinc-500 hover:bg-zinc-200/50"
                      }`}
                    >
                      Top
                    </button>
                    <button
                      onClick={() => setCommentSort("new")}
                      className={`rounded px-2 py-1 ${
                        commentSort === "new"
                          ? "bg-zinc-200/80 text-zinc-900"
                          : "text-zinc-500 hover:bg-zinc-200/50"
                      }`}
                    >
                      Newest
                    </button>
                  </div>
                </div>

                {topLevel.length === 0 ? (
                  <div className="mt-3 rounded-lg border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-400">
                    No comments yet. Be the first to reply.
                  </div>
                ) : (
                  topLevel.map((c) => (
                    <CommentNode
                      key={c._id}
                      comment={c}
                      childrenMap={childrenMap}
                      depth={0}
                      user={user}
                      onReply={async (parentId, content) =>
                        submitComment(parentId, content)
                      }
                      onVote={handleCommentVote}
                      onDelete={handleDeleteComment}
                    />
                  ))
                )}
              </section>
            </div>

            {/* Right Sidebar: Space, Related, and Latest */}
            <aside className="space-y-4">
              <div className="rounded-lg border border-zinc-200 border-t-[3px] border-t-[#5c8a73] bg-white p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-zinc-900">
                    {post.community?.name || "General"}
                  </h2>
                  <span className="rounded border border-[#d1b0b3]/70 bg-[#d1b0b3]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#6b4347]">
                    ::{post.community?.slug || "general"}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                  Posted in {post.community?.name || "General"} on The Portal.
                </p>
                <Link
                  href={`/?space=${post.community?.slug || "general"}`}
                  className="mt-4 block w-full rounded-md bg-[#5c8a73] py-2 text-center text-xs font-semibold text-white transition hover:bg-[#4d7661]"
                >
                  View Space
                </Link>
              </div>

              {relatedPosts.length > 0 && (
                <div className="rounded-lg border border-zinc-200 bg-white p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Related Threads
                  </h3>
                  <div className="mt-3 divide-y divide-zinc-100">
                    {relatedPosts.map((rp) => (
                      <Link
                        key={rp._id}
                        href={`/post/${rp._id}`}
                        className="block py-2.5 first:pt-0 last:pb-0 group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-zinc-500">
                            {rp.community?.name || "Campus"}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${getTagStyle(
                              rp.flair
                            )}`}
                          >
                            {rp.flair}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-zinc-900 group-hover:text-[#5c8a73]">
                          {rp.title}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-zinc-400">
                          {rp.score} votes · {rp.commentsCount} comments
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {latestPosts.length > 0 && (
                <div className="rounded-lg border border-zinc-200 bg-white p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Latest on The Portal
                  </h3>
                  <div className="mt-3 divide-y divide-zinc-100">
                    {latestPosts.map((lp) => (
                      <Link
                        key={lp._id}
                        href={`/post/${lp._id}`}
                        className="block py-2.5 first:pt-0 last:pb-0 group"
                      >
                        <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-zinc-900 group-hover:text-[#5c8a73]">
                          {lp.title}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-zinc-400">
                          {lp.community?.name || "Campus"} · {lp.commentsCount}{" "}
                          comments
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </div>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        googleEnabled={googleEnabled}
        allowedDomain={allowedDomain}
      />

      {user && (
        <ProfileModal
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          user={user}
        />
      )}
    </div>
  );
}
