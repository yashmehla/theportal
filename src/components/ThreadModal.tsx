"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  ArrowUp,
  ArrowDown,
  MessageSquare,
  CornerDownRight,
  ExternalLink,
} from "lucide-react";
import type { CommentDTO, PostDTO, SessionUser } from "@/types/portal";
import { getTagStyle } from "@/lib/tag-colors";

interface ThreadModalProps {
  postId: string | null;
  onClose: () => void;
  user: SessionUser | null;
  onRequireAuth: () => void;
  onVoteUpdated: (postId: string, score: number, userVote: 1 | -1 | 0) => void;
}

function CommentNode({
  comment,
  childrenMap,
  depth,
  onReply,
  onVote,
}: {
  comment: CommentDTO;
  childrenMap: Map<string, CommentDTO[]>;
  depth: number;
  onReply: (parentId: string, content: string) => Promise<void>;
  onVote: (commentId: string, val: 1 | -1) => Promise<void>;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const replies = childrenMap.get(comment._id) ?? [];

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
        depth > 0 ? "mt-3 border-l-2 border-zinc-200 pl-3.5 dark:border-zinc-800 sm:pl-4" : "mt-4"
      }
    >
      <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/50">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {comment.author?.name || "JMIT Student"}
          </span>
          {comment.author?.department && (
            <span className="text-zinc-400 dark:text-zinc-500">
              ({comment.author.department} &apos;
              {comment.author.batchYear?.slice(-2) || "27"})
            </span>
          )}
          <span>·</span>
          <span>{new Date(comment.createdAt).toLocaleDateString()}</span>
        </div>

        <p className="mt-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[14px] leading-relaxed text-zinc-800 dark:text-zinc-200">
          {comment.content}
        </p>

        <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="inline-flex items-center gap-1">
            <button
              onClick={() => onVote(comment._id, 1)}
              className={`rounded p-0.5 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70 ${
                comment.userVote === 1 ? "text-[#5c8a73] dark:text-[#7fb399]" : ""
              }`}
              aria-label="Upvote comment"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-xs font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
              {comment.score}
            </span>
            <button
              onClick={() => onVote(comment._id, -1)}
              className={`rounded p-0.5 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70 ${
                comment.userVote === -1 ? "text-blue-600 dark:text-blue-400" : ""
              }`}
              aria-label="Downvote comment"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            onClick={() => setReplyOpen((v) => !v)}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 font-medium hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-700/70 dark:hover:text-zinc-100"
          >
            <CornerDownRight className="h-3.5 w-3.5" />
            Reply
          </button>
        </div>

        {replyOpen && (
          <form onSubmit={submitReply} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write a reply..."
              className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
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
          onReply={onReply}
          onVote={onVote}
        />
      ))}
    </div>
  );
}

export function ThreadModal({
  postId,
  onClose,
  user,
  onRequireAuth,
  onVoteUpdated,
}: ThreadModalProps) {
  const [post, setPost] = useState<PostDTO | null>(null);
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!postId) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) setLoading(true);
    }, 0);
    fetch(`/api/posts/${postId}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setPost(data.post ?? null);
        setComments(data.comments ?? []);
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
    return { topLevel: roots, childrenMap: map };
  }, [comments]);

  if (!postId) return null;

  async function handlePostVote(val: 1 | -1) {
    if (!user) return onRequireAuth();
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
      onVoteUpdated(post._id, data.score, data.userVote);
    }
  }

  async function handleCommentVote(commentId: string, val: 1 | -1) {
    if (!user) return onRequireAuth();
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
    if (!user) return onRequireAuth();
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

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 dark:bg-black/70">
      <div className="flex-1" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-2xl flex-col border-l border-zinc-200 bg-white text-zinc-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {post?.community?.name || "Thread"}
            </span>
            {post?.community?.slug && (
              <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                ::{post.community.slug}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            aria-label="Close thread"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-6">
          {loading || !post ? (
            <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Loading post...
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {post.author?.name || "JMIT Student"}
                </span>
                {post.author?.department && (
                  <span className="text-zinc-400 dark:text-zinc-500">
                    ({post.author.department} &apos;
                    {post.author.batchYear?.slice(-2) || "27"})
                  </span>
                )}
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

              <h2 className="mt-2.5 break-words [overflow-wrap:anywhere] text-xl font-bold leading-snug tracking-tight text-zinc-950 dark:text-zinc-50">
                {post.title}
              </h2>

              <p className="mt-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                {post.content}
              </p>

              {post.mediaUrl && (
                <a
                  href={post.mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs font-medium text-[#5c8a73] hover:border-[#5c8a73] dark:border-zinc-700 dark:bg-zinc-800 dark:text-[#7fb399]"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-all">{post.mediaUrl}</span>
                </a>
              )}

              <div className="mt-4 flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                <div className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-1.5 py-0.5 dark:border-zinc-700 dark:bg-zinc-800">
                  <button
                    onClick={() => handlePostVote(1)}
                    className={`rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-700 ${
                      post.userVote === 1 ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <span className="min-w-[20px] text-center font-mono text-xs font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {post.score}
                  </span>
                  <button
                    onClick={() => handlePostVote(-1)}
                    className={`rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-700 ${
                      post.userVote === -1 ? "text-blue-600 dark:text-blue-400" : "text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>

                <span className="flex items-center gap-1.5 font-medium">
                  <MessageSquare className="h-4 w-4" />
                  {post.commentsCount}{" "}
                  {post.commentsCount === 1 ? "comment" : "comments"}
                </span>
              </div>

              <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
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
                  <textarea
                    rows={3}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder={
                      user ? "Add a comment..." : "Log in to comment..."
                    }
                    className="w-full rounded-md border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-md bg-[#5c8a73] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
                    >
                      {submitting ? "Posting..." : "Comment"}
                    </button>
                  </div>
                </form>

                <div className="mt-4">
                  {topLevel.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
                      No comments yet. Be the first to reply.
                    </p>
                  ) : (
                    topLevel.map((c) => (
                      <CommentNode
                        key={c._id}
                        comment={c}
                        childrenMap={childrenMap}
                        depth={0}
                        onReply={async (parentId, content) =>
                          submitComment(parentId, content)
                        }
                        onVote={handleCommentVote}
                      />
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
