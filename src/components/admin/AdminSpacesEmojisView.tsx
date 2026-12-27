"use client";

import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  Clock,
  Shield,
  X,
  Upload,
  Copy,
  Check,
} from "lucide-react";
import type { CommunityType } from "@/types/portal";
import type {
  AdminCommunityRow,
  ConfirmDialogState,
  CustomEmojiRow,
} from "./types";

export function AdminSpacesView({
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
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<CommunityType>("department");
  const [description, setDescription] = useState("");
  const [flairsInput, setFlairsInput] = useState(
    "Notes, Doubt, Project, Resource"
  );
  const [slowModeSeconds, setSlowModeSeconds] = useState(0);
  const [isChatLocked, setIsChatLocked] = useState(false);
  const [isPostLocked, setIsPostLocked] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modEmailBySlug, setModEmailBySlug] = useState<Record<string, string>>(
    {}
  );

  function resetForm() {
    setEditingSlug(null);
    setName("");
    setSlug("");
    setType("department");
    setDescription("");
    setFlairsInput("Notes, Doubt, Project, Resource");
    setSlowModeSeconds(0);
    setIsChatLocked(false);
    setIsPostLocked(false);
  }

  function startEdit(c: AdminCommunityRow) {
    setEditingSlug(c.slug);
    setName(c.name);
    setSlug(c.slug);
    setType(c.type);
    setDescription(c.description);
    setFlairsInput(c.flairs.join(", "));
    setSlowModeSeconds(c.slowModeSeconds || 0);
    setIsChatLocked(Boolean(c.isChatLocked));
    setIsPostLocked(Boolean(c.isPostLocked));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const flairs = flairsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingSlug) {
        const res = await fetch(`/api/communities/${editingSlug}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            type,
            description,
            flairs,
            slowModeSeconds: Number(slowModeSeconds) || 0,
            isChatLocked,
            isPostLocked,
          }),
        });
        const d = await res.json();
        if (!res.ok) {
          onToast(d.error || "Failed to update space.", "error");
          return;
        }
        onToast(`Updated ::${editingSlug}.`, "success");
      } else {
        const res = await fetch("/api/communities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            slug: slug || name,
            type,
            description,
            icon: name.slice(0, 3).toUpperCase(),
            flairs,
          }),
        });
        const d = await res.json();
        if (!res.ok) {
          onToast(d.error || "Failed to create space.", "error");
          return;
        }
        onToast(`Created space ::${d.community.slug}.`, "success");
      }
      resetForm();
      onRefreshOverview();
    } finally {
      setSaving(false);
    }
  }

  async function quickToggleSpace(
    c: AdminCommunityRow,
    patch: { isChatLocked?: boolean; isPostLocked?: boolean }
  ) {
    const res = await fetch(`/api/communities/${c.slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onToast("Could not update space lock.", "error");
      return;
    }
    onToast(`Updated ::${c.slug}.`, "success");
    onRefreshOverview();
  }

  async function manageChannelMod(
    spaceSlug: string,
    email: string,
    action: "assign" | "revoke"
  ) {
    if (!email.trim()) return;
    const res = await fetch(`/api/admin/communities/${spaceSlug}/mods`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userEmail: email.trim(), action }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast(d.error || "Failed to update channel moderator.", "error");
      return;
    }
    onToast(
      action === "assign"
        ? `Assigned ${email} as mod in ::${spaceSlug}.`
        : `Revoked mod role for ${email} in ::${spaceSlug}.`,
      "success"
    );
    setModEmailBySlug((prev) => ({ ...prev, [spaceSlug]: "" }));
    onRefreshOverview();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 self-start rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {editingSlug ? `Edit ::${editingSlug}` : "Create Space"}
          </h2>
          {editingSlug && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Cancel
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Space Name
          </label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. CSE Core"
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        {!editingSlug && (
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Slug
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. cse-core"
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Category
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as CommunityType)}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="college">Campus</option>
            <option value="department">Department</option>
            <option value="year">Batch</option>
            <option value="club">Club</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Description
          </label>
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Tags / Flairs (comma separated)
          </label>
          <input
            type="text"
            value={flairsInput}
            onChange={(e) => setFlairsInput(e.target.value)}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        {editingSlug && (
          <div className="space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
            <label className="flex items-center justify-between gap-2">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Lock Live Chat</span>
              <input
                type="checkbox"
                checked={isChatLocked}
                onChange={(e) => setIsChatLocked(e.target.checked)}
                className="h-4 w-4 accent-[#5c8a73]"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Lock New Posts</span>
              <input
                type="checkbox"
                checked={isPostLocked}
                onChange={(e) => setIsPostLocked(e.target.checked)}
                className="h-4 w-4 accent-[#5c8a73]"
              />
            </label>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                Room Slow Mode (seconds, 0 = off)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={slowModeSeconds}
                onChange={(e) =>
                  setSlowModeSeconds(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-24 rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          {saving
            ? "Saving..."
            : editingSlug
              ? "Save Changes"
              : "Create Space"}
        </button>
      </form>

      {/* Space List */}
      <div className="space-y-3 lg:col-span-2">
        {communities.length === 0 ? (
          <div className="rounded-lg border border-zinc-200 bg-white p-10 text-center text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500">
            No spaces created yet.
          </div>
        ) : (
          communities.map((c) => (
            <div
              key={c._id}
              className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{c.name}</h3>
                    <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                      ::{c.slug}
                    </span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {c.type}
                    </span>
                    {c.isChatLocked && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        CHAT LOCKED
                      </span>
                    )}
                    {c.isPostLocked && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        POSTS LOCKED
                      </span>
                    )}
                    {c.slowModeSeconds > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        <Clock className="h-2.5 w-2.5" /> {c.slowModeSeconds}s
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{c.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {c.memberCount} members · {c.postsCount} posts ·{" "}
                    {c.chatsCount} chat msgs
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      quickToggleSpace(c, { isChatLocked: !c.isChatLocked })
                    }
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                      c.isChatLocked
                        ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                    }`}
                    title={c.isChatLocked ? "Unlock Chat" : "Lock Chat"}
                  >
                    {c.isChatLocked ? (
                      <Unlock className="h-3 w-3" />
                    ) : (
                      <Lock className="h-3 w-3" />
                    )}
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      quickToggleSpace(c, { isPostLocked: !c.isPostLocked })
                    }
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                      c.isPostLocked
                        ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                        : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                    }`}
                    title={c.isPostLocked ? "Unlock Posts" : "Lock Posts"}
                  >
                    {c.isPostLocked ? (
                      <Unlock className="h-3 w-3" />
                    ) : (
                      <Lock className="h-3 w-3" />
                    )}
                    Posts
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="rounded border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                    title="Edit Space"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: `Delete ::${c.slug}?`,
                        description:
                          "All posts, comments, memberships, and chat messages inside this space will be permanently deleted.",
                        confirmLabel: "Delete Space",
                        danger: true,
                        onConfirm: async () => {
                          const res = await fetch(`/api/communities/${c.slug}`, {
                            method: "DELETE",
                          });
                          if (!res.ok) {
                            onToast("Failed to delete space.", "error");
                            return;
                          }
                          onToast(`Deleted ::${c.slug}.`, "success");
                          onRefreshOverview();
                        },
                      })
                    }
                    className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                    title="Delete Space"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Channel Moderators */}
              <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    <Shield className="h-3 w-3" /> Channel Mods:
                  </span>
                  {c.channelMods.length === 0 ? (
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500">None</span>
                  ) : (
                    c.channelMods.map((mod) => (
                      <span
                        key={mod.userId}
                        className="inline-flex items-center gap-1 rounded border border-[#5c8a73]/40 bg-[#5c8a73]/10 px-2 py-0.5 font-mono text-[10px] text-[#3d5e4d] dark:border-[#5c8a73]/50 dark:bg-[#5c8a73]/20 dark:text-[#9ed0b6]"
                      >
                        {mod.email}
                        <button
                          type="button"
                          onClick={() =>
                            manageChannelMod(c.slug, mod.email, "revoke")
                          }
                          className="rounded hover:bg-[#5c8a73]/20"
                          title="Revoke mod"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    ))
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    <input
                      type="email"
                      value={modEmailBySlug[c.slug] || ""}
                      onChange={(e) =>
                        setModEmailBySlug((prev) => ({
                          ...prev,
                          [c.slug]: e.target.value,
                        }))
                      }
                      placeholder="Assign mod email..."
                      className="w-44 rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        manageChannelMod(
                          c.slug,
                          modEmailBySlug[c.slug] || "",
                          "assign"
                        )
                      }
                      className="rounded bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

async function resizeEmojiFile(file: File): Promise<string> {
  if (file.type === "image/gif") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read GIF."));
      reader.readAsDataURL(file);
    });
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Invalid image."));
      el.src = url;
    });
    const maxDim = 128;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AdminEmojisView({
  onToast,
  onConfirm,
  onRefreshOverview,
}: {
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
  onConfirm: (cfg: ConfirmDialogState) => void;
  onRefreshOverview: () => void;
}) {
  const [emojis, setEmojis] = useState<CustomEmojiRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  async function loadEmojis() {
    setLoading(true);
    try {
      const res = await fetch("/api/emojis", { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      setEmojis(d.emojis ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void loadEmojis();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !imageUrl.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/emojis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, imageUrl }),
      });
      const d = await res.json();
      if (!res.ok) {
        onToast(d.error || "Could not add emoji.", "error");
        return;
      }
      setEmojis((prev) => [d.emoji, ...prev]);
      setName("");
      setImageUrl("");
      onToast(`Created custom emoji :${d.emoji.name}:`, "success");
      onRefreshOverview();
    } finally {
      setSaving(false);
    }
  }

  async function handleRename(id: string) {
    const res = await fetch("/api/emojis", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, name: renameVal }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast(d.error || "Rename failed.", "error");
      return;
    }
    setEmojis((prev) => prev.map((e) => (e._id === id ? d.emoji : e)));
    setEditingId(null);
    onToast(`Renamed to :${d.emoji.name}:`, "success");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <form
        onSubmit={handleCreate}
        className="space-y-3 self-start rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Upload Custom Emoji</h2>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Use lowercase letters, numbers, or underscores (2 to 24 chars).
          Uploaded PNG/WebP/JPEG images are resized to 128px automatically.
        </p>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Shortcode Name
          </label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. jmit_badge"
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Image URL or Upload
          </label>
          <div className="flex gap-2">
            <input
              required
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... or upload"
              className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const dataUrl = await resizeEmojiFile(file);
                  setImageUrl(dataUrl);
                } catch {
                  onToast("Could not process image file.", "error");
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-md border border-zinc-300 bg-white px-2.5 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              title="Upload image"
            >
              <Upload className="h-4 w-4" />
            </button>
          </div>
        </div>

        {imageUrl && (
          <div className="flex items-center gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex h-10 w-10 items-center justify-center rounded border border-zinc-200 bg-white dark:border-zinc-700">
              <img src={imageUrl} alt="Preview" className="h-7 w-7 object-contain" />
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded bg-zinc-900 dark:bg-zinc-950">
              <img src={imageUrl} alt="Dark preview" className="h-7 w-7 object-contain" />
            </div>
            <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300">
              :{name || "preview"}:
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
        >
          {saving ? "Uploading..." : "Save Custom Emoji"}
        </button>
      </form>

      <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-2">
        <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Emoji Studio ({emojis.length})
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Only administrators can upload, rename, or delete custom emojis.
          </p>
        </div>

        {loading ? (
          <div className="animate-pulse p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
            Loading custom emojis...
          </div>
        ) : emojis.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
            No custom emojis uploaded yet.
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            {emojis.map((ce) => (
              <div
                key={ce._id}
                className="flex items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/60">
                  <img
                    src={ce.imageUrl}
                    alt={`:${ce.name}:`}
                    className="h-7 w-7 object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  {editingId === ce._id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={renameVal}
                        onChange={(e) => setRenameVal(e.target.value)}
                        className="w-28 rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(ce._id)}
                        className="rounded bg-[#5c8a73] px-2 py-0.5 text-[10px] font-semibold text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded px-1.5 py-0.5 text-[10px] text-zinc-500 dark:text-zinc-400"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <p className="truncate font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      :{ce.name}:
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`:${ce.name}:`);
                      setCopiedId(ce._id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="rounded border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    title="Copy shortcode"
                  >
                    {copiedId === ce._id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(ce._id);
                      setRenameVal(ce.name);
                    }}
                    className="rounded border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    title="Rename"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirm({
                        title: `Delete :${ce.name}:?`,
                        description:
                          "Existing messages using this shortcode will display the text shortcode.",
                        confirmLabel: "Delete",
                        danger: true,
                        onConfirm: async () => {
                          const res = await fetch(
                            `/api/emojis?id=${encodeURIComponent(ce._id)}`,
                            { method: "DELETE" }
                          );
                          if (!res.ok) {
                            onToast("Failed to delete emoji.", "error");
                            return;
                          }
                          setEmojis((prev) =>
                            prev.filter((item) => item._id !== ce._id)
                          );
                          onToast(`Deleted :${ce.name}:`, "success");
                          onRefreshOverview();
                        },
                      })
                    }
                    className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
