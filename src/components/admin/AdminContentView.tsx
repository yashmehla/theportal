"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Pin,
  Lock,
  Unlock,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type { AdminCommunityRow, ConfirmDialogState } from "./types";

interface ContentItem {
  _id: string;
  title?: string;
  content?: string;
  flair?: string;
  score?: number;
  commentsCount?: number;
  isPinned?: boolean;
  isLocked?: boolean;
  createdAt: string;
  author: { name: string; email: string; department: string };
  community?: { slug: string; name: string };
  post?: { _id: string; title: string };
}

export function AdminContentView({
  communities,
  onToast,
  onConfirm,
  onRefreshOverview,
}: {
  communities: AdminCommunityRow[];
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
  onConfirm: (cfg: ConfirmDialogState) => void;
  onRefreshOverview: () => void;
}) {
  const [contentType, setContentType] = useState<"posts" | "comments" | "chat">(
    "posts"
  );
  const [items, setItems] = useState<ContentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [commSlug, setCommSlug] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [moveSlug, setMoveSlug] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        type: contentType,
        community: commSlug,
        page: String(page),
        limit: "25",
      });
      if (debouncedQ) params.set("q", debouncedQ);
      const res = await fetch(`/api/admin/content?${params.toString()}`);
      if (!res.ok) return;
      const d = await res.json();
      setItems(d.items ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.totalPages ?? 1);
      setSelected(new Set());
    } finally {
      setLoading(false);
    }
  }, [contentType, commSlug, page, debouncedQ]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadContent();
    }, 0);
    return () => clearTimeout(t);
  }, [loadContent]);

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i._id)));
    }
  }

  async function runBulkPostAction(
    action: "pin" | "unpin" | "lock" | "unlock" | "move",
    ids: string[],
    targetSlug?: string
  ) {
    const res = await fetch("/api/admin/content", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, action, communitySlug: targetSlug }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast(d.error || "Action failed.", "error");
      return;
    }
    onToast(`Applied "${action}" to ${ids.length} item(s).`, "success");
    loadContent();
    onRefreshOverview();
  }

  function confirmDelete(ids: string[]) {
    onConfirm({
      title: `Delete ${ids.length} ${contentType === "chat" ? "chat message" : contentType.replace(/s$/, "")}${ids.length === 1 ? "" : "s"}?`,
      description:
        contentType === "chat"
          ? "Selected messages will be soft-deleted in real time across connected rooms."
          : "Selected items (and associated comments/votes for posts) will be permanently deleted.",
      confirmLabel: `Delete (${ids.length})`,
      danger: true,
      onConfirm: async () => {
        const res = await fetch("/api/admin/content", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: contentType, ids }),
        });
        const d = await res.json();
        if (!res.ok) {
          onToast(d.error || "Delete failed.", "error");
          return;
        }
        onToast(`Deleted ${d.deleted ?? ids.length} item(s).`, "success");
        loadContent();
        onRefreshOverview();
      },
    });
  }

  const selectedIds = Array.from(selected);

  return (
    <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800">
            {(
              [
                { id: "posts", label: "Posts" },
                { id: "comments", label: "Comments" },
                { id: "chat", label: "Live Chat" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setContentType(t.id);
                  setPage(1);
                }}
                className={`rounded px-3 py-1 transition ${
                  contentType === t.id
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-900 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`Search ${contentType}...`}
                className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <select
              value={commSlug}
              onChange={(e) => {
                setCommSlug(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="all">All Spaces</option>
              {communities.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} (::{c.slug})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={loadContent}
              className="rounded-md border border-zinc-300 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-[#5c8a73]/40 bg-[#5c8a73]/10 px-3 py-2 text-xs dark:bg-[#5c8a73]/15">
            <span className="font-semibold text-[#3d5e4d] dark:text-[#9ed0b6]">
              {selectedIds.length} selected
            </span>
            {contentType === "posts" && (
              <>
                <button
                  type="button"
                  onClick={() => runBulkPostAction("pin", selectedIds)}
                  className="rounded bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  Pin
                </button>
                <button
                  type="button"
                  onClick={() => runBulkPostAction("unpin", selectedIds)}
                  className="rounded bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  Unpin
                </button>
                <button
                  type="button"
                  onClick={() => runBulkPostAction("lock", selectedIds)}
                  className="rounded bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  Lock
                </button>
                <button
                  type="button"
                  onClick={() => runBulkPostAction("unlock", selectedIds)}
                  className="rounded bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  Unlock
                </button>
                <div className="flex items-center gap-1">
                  <select
                    value={moveSlug}
                    onChange={(e) => setMoveSlug(e.target.value)}
                    className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  >
                    <option value="">Move to...</option>
                    {communities.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        ::{c.slug}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!moveSlug}
                    onClick={() =>
                      runBulkPostAction("move", selectedIds, moveSlug)
                    }
                    className="rounded bg-[#5c8a73] px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                  >
                    Move
                  </button>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => confirmDelete(selectedIds)}
              className="ml-auto inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="h-3 w-3" /> Delete Selected
            </button>
          </div>
        )}
      </div>

      {/* Items List */}
      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {items.length > 0 && (
          <div className="flex items-center gap-3 bg-zinc-50 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-950/50 dark:text-zinc-400">
            <input
              type="checkbox"
              checked={selected.size === items.length && items.length > 0}
              onChange={toggleAll}
              className="h-3.5 w-3.5 accent-[#5c8a73]"
            />
            <span>
              {total} total {contentType}
            </span>
          </div>
        )}

        {loading && items.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400 animate-pulse dark:text-zinc-500">
            Loading {contentType}...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
            No {contentType} match these filters.
          </div>
        ) : (
          items.map((item) => {
            const checked = selected.has(item._id);
            return (
              <div
                key={item._id}
                className={`flex flex-wrap items-start gap-3 px-4 py-3 transition ${
                  checked ? "bg-[#5c8a73]/5 dark:bg-[#5c8a73]/15" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleOne(item._id)}
                  className="mt-1 h-3.5 w-3.5 shrink-0 accent-[#5c8a73]"
                />

                <div className="min-w-0 flex-1">
                  {contentType === "posts" ? (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.isPinned && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                            <Pin className="h-2.5 w-2.5" /> PIN
                          </span>
                        )}
                        {item.isLocked && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-zinc-700 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white dark:bg-zinc-600">
                            <Lock className="h-2.5 w-2.5" /> LOCK
                          </span>
                        )}
                        <a
                          href={`/post/${item._id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-900 hover:text-[#5c8a73] dark:text-zinc-100 dark:hover:text-[#7fb399]"
                        >
                          {item.title}
                          <ExternalLink className="h-3 w-3 text-zinc-400 dark:text-zinc-500" />
                        </a>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        ::{item.community?.slug} · {item.author.name} (
                        {item.author.email}) · {item.flair} · {item.score} pts ·{" "}
                        {item.commentsCount} comments
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="break-words text-sm text-zinc-900 dark:text-zinc-100">
                        {item.content}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {contentType === "comments"
                          ? `on "${item.post?.title || "Post"}"`
                          : `::${item.community?.slug}`}{" "}
                        · {item.author.name} ({item.author.email}) ·{" "}
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {contentType === "posts" && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runBulkPostAction(
                            item.isPinned ? "unpin" : "pin",
                            [item._id]
                          )
                        }
                        className={`rounded border p-1.5 ${
                          item.isPinned
                            ? "border-[#5c8a73] bg-[#5c8a73] text-white"
                            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                        }`}
                        title={item.isPinned ? "Unpin" : "Pin"}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runBulkPostAction(
                            item.isLocked ? "unlock" : "lock",
                            [item._id]
                          )
                        }
                        className={`rounded border p-1.5 ${
                          item.isLocked
                            ? "border-zinc-800 bg-zinc-800 text-white dark:border-zinc-500 dark:bg-zinc-600"
                            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                        }`}
                        title={item.isLocked ? "Unlock" : "Lock"}
                      >
                        {item.isLocked ? (
                          <Unlock className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => confirmDelete([item._id])}
                    className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        <span className="font-mono text-[11px]">
          Page {page} of {totalPages}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
