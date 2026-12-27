"use client";

import { useState, useEffect } from "react";
import { X, Link as LinkIcon } from "lucide-react";
import type { CommunityDTO, PostDTO } from "@/types/portal";

interface NewPostModalProps {
  open: boolean;
  onClose: () => void;
  communities: CommunityDTO[];
  defaultCommunitySlug: string;
  isAdmin?: boolean;
  onCreated: (post: PostDTO) => void;
}

export function NewPostModal({
  open,
  onClose,
  communities,
  defaultCommunitySlug,
  isAdmin = false,
  onCreated,
}: NewPostModalProps) {
  const postableCommunities = isAdmin
    ? communities
    : communities.filter((c) => c.joined);

  const initialSlug =
    defaultCommunitySlug === "all" || defaultCommunitySlug === "home"
      ? postableCommunities[0]?.slug || ""
      : postableCommunities.some((c) => c.slug === defaultCommunitySlug)
        ? defaultCommunitySlug
        : postableCommunities[0]?.slug || "";

  const [communitySlug, setCommunitySlug] = useState(initialSlug);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [flair, setFlair] = useState("Discussion");
  const [mediaUrl, setMediaUrl] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedCommunity = communities.find((c) => c.slug === communitySlug);
  const flairs = selectedCommunity?.flairs?.length
    ? selectedCommunity.flairs
    : ["Discussion", "Question", "Resource", "Showcase"];

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const slug =
        defaultCommunitySlug === "all" || defaultCommunitySlug === "home"
          ? postableCommunities[0]?.slug || ""
          : postableCommunities.some((c) => c.slug === defaultCommunitySlug)
            ? defaultCommunitySlug
            : postableCommunities[0]?.slug || "";
      setCommunitySlug(slug);
      const comm = postableCommunities.find((c) => c.slug === slug);
      setFlair(comm?.flairs?.[0] || "Discussion");
    }, 0);
    return () => clearTimeout(t);
  }, [open, defaultCommunitySlug, postableCommunities]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communitySlug,
          title,
          content,
          flair,
          mediaUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to publish post.");
        setSubmitting(false);
        return;
      }

      setTitle("");
      setContent("");
      setMediaUrl("");
      onCreated(data.post);
      onClose();
    } catch {
      setError("Network error while publishing post.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 dark:bg-black/70">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-zinc-200 bg-white p-6 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-base font-bold dark:text-zinc-50">Create a Post</h2>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Share a project, question, notes, or campus update.
        </p>

        {postableCommunities.length === 0 ? (
          <div className="mt-4 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-800/50">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Join at least one space before creating a post.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-3 rounded-md bg-[#5c8a73] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661]"
            >
              Got it
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Community
              </label>
              <select
                value={communitySlug}
                onChange={(e) => {
                  const next = e.target.value;
                  setCommunitySlug(next);
                  const c = postableCommunities.find((item) => item.slug === next);
                  if (c?.flairs?.[0]) setFlair(c.flairs[0]);
                }}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {postableCommunities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Flair
              </label>
              <select
                value={flair}
                onChange={(e) => setFlair(e.target.value)}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {flairs.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Title
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title..."
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Body
            </label>
            <textarea
              required
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your post..."
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Link URL (optional)
            </label>
            <div className="relative">
              <LinkIcon className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
              <input
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
              />
            </div>
          </div>

          {error && (
            <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#5c8a73] px-5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:opacity-60"
            >
              {submitting ? "Posting..." : "Post"}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
