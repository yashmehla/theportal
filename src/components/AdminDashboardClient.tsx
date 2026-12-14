"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Shield,
  Users,
  Layers,
  MessageSquare,
  FileText,
  Search,
  Ban,
  CheckCircle2,
  Pin,
  Lock,
  Unlock,
  History,
  Pencil,
} from "lucide-react";
import type { CommunityType } from "@/types/portal";

interface AdminUserRow {
  _id: string;
  name: string;
  email: string;
  department: string;
  batchYear: string;
  role: "student" | "faculty" | "admin";
  isSuperAdmin: boolean;
  isBanned: boolean;
  createdAt: string;
}

interface AdminCommunityRow {
  _id: string;
  slug: string;
  name: string;
  description: string;
  type: CommunityType;
  icon: string;
  flairs: string[];
  memberCount: number;
}

interface AdminPostRow {
  _id: string;
  title: string;
  flair: string;
  score: number;
  commentsCount: number;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: string;
  author?: { name: string; email?: string; department?: string };
  community?: { slug: string; name: string };
}

interface AuditLogRow {
  _id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetLabel: string;
  details?: string;
  createdAt: string;
}

interface AdminStats {
  usersCount: number;
  communitiesCount: number;
  postsCount: number;
  commentsCount: number;
}

export function AdminDashboardClient({
  actorId,
  adminEmail,
  isSuperAdmin,
}: {
  actorId: string;
  adminEmail: string;
  isSuperAdmin: boolean;
}) {
  const [stats, setStats] = useState<AdminStats>({
    usersCount: 0,
    communitiesCount: 0,
    postsCount: 0,
    commentsCount: 0,
  });
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [communities, setCommunities] = useState<AdminCommunityRow[]>([]);
  const [posts, setPosts] = useState<AdminPostRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "spaces" | "posts" | "users" | "audit"
  >("spaces");
  const [userSearch, setUserSearch] = useState("");
  const [postSearch, setPostSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Create / Edit Space form
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<CommunityType>("department");
  const [description, setDescription] = useState("");
  const [flairsInput, setFlairsInput] = useState(
    "Notes, Doubt, Project, Resource"
  );
  const [savingSpace, setSavingSpace] = useState(false);

  async function loadOverview() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setUsers(data.users ?? []);
        setCommunities(data.communities ?? []);
        setPosts(data.posts ?? []);
        setAuditLogs(data.auditLogs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredPosts = useMemo(() => {
    const q = postSearch.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.author?.name ?? "").toLowerCase().includes(q) ||
        (p.community?.name ?? "").toLowerCase().includes(q)
    );
  }, [posts, postSearch]);

  function startEditSpace(c: AdminCommunityRow) {
    setEditingSlug(c.slug);
    setName(c.name);
    setSlug(c.slug);
    setType(c.type);
    setDescription(c.description);
    setFlairsInput(c.flairs.join(", "));
  }

  function resetSpaceForm() {
    setEditingSlug(null);
    setName("");
    setSlug("");
    setType("department");
    setDescription("");
    setFlairsInput("Notes, Doubt, Project, Resource");
  }

  async function handleSaveSpace(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    setSavingSpace(true);
    try {
      const flairs = flairsInput
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean);

      if (editingSlug) {
        const res = await fetch(`/api/communities/${editingSlug}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, type, description, flairs }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStatusMsg(data.error || "Could not update space.");
          return;
        }
        setCommunities((prev) =>
          prev.map((c) =>
            c.slug === editingSlug ? { ...c, ...data.community } : c
          )
        );
        setStatusMsg(`Updated space "${name}".`);
        resetSpaceForm();
      } else {
        const res = await fetch("/api/communities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            slug: slug || name,
            type,
            description,
            flairs,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setStatusMsg(data.error || "Could not create space.");
          return;
        }
        setCommunities((prev) => [...prev, data.community]);
        setStats((s) => ({ ...s, communitiesCount: s.communitiesCount + 1 }));
        setStatusMsg(`Created space "${data.community.name}".`);
        resetSpaceForm();
      }
    } finally {
      setSavingSpace(false);
    }
  }

  async function handleDeleteSpace(targetSlug: string) {
    setStatusMsg("");
    const res = await fetch(`/api/communities/${targetSlug}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCommunities((prev) => prev.filter((c) => c.slug !== targetSlug));
      setStats((s) => ({
        ...s,
        communitiesCount: Math.max(0, s.communitiesCount - 1),
      }));
      setStatusMsg(`Deleted space "::${targetSlug}".`);
    }
  }

  async function handleModeratePost(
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

  async function handleDeletePost(postId: string) {
    const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      setStats((s) => ({ ...s, postsCount: Math.max(0, s.postsCount - 1) }));
      setStatusMsg("Post deleted.");
    }
  }

  async function handleUpdateUser(
    id: string,
    updates: { role?: "student" | "faculty" | "admin"; isBanned?: boolean }
  ) {
    setStatusMsg("");
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || "Failed to update user.");
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u._id === id ? { ...u, ...data.user } : u))
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#111111]">
      <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-zinc-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2">
            <img
              src="/portal-logo.png"
              alt="The Portal"
              className="h-10 w-10 object-contain"
            />
            <span className="text-[15px] font-bold tracking-tight text-zinc-900">
              The Portal
            </span>
          </Link>
          <span className="rounded bg-[#5c8a73] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
            {isSuperAdmin ? "Super Admin" : "Admin"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-xs text-zinc-500 sm:inline">
            {adminEmail}
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Feed
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Portal Administration
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage spaces, moderate posts, enforce role hierarchy, and review
            audit logs.
          </p>
        </div>

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium text-zinc-500">Users</span>
              <Users className="h-4 w-4 text-[#5c8a73]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900">
              {stats.usersCount}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium text-zinc-500">Spaces</span>
              <Layers className="h-4 w-4 text-[#5c8a73]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900">
              {stats.communitiesCount}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium text-zinc-500">Posts</span>
              <FileText className="h-4 w-4 text-[#5c8a73]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900">
              {stats.postsCount}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium text-zinc-500">
                Comments
              </span>
              <MessageSquare className="h-4 w-4 text-[#5c8a73]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-zinc-900">
              {stats.commentsCount}
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="mb-4 rounded-md border border-[#d1b0b3] bg-[#d1b0b3]/20 px-4 py-2.5 text-xs font-medium text-zinc-800">
            {statusMsg}
          </div>
        )}

        {/* Section Tabs */}
        <div className="mb-4 flex flex-wrap items-center gap-5 border-b border-zinc-200 text-sm font-semibold">
          <button
            onClick={() => setActiveTab("spaces")}
            className={`pb-2.5 transition ${
              activeTab === "spaces"
                ? "border-b-2 border-[#5c8a73] text-zinc-950"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            Spaces ({communities.length})
          </button>
          <button
            onClick={() => setActiveTab("posts")}
            className={`pb-2.5 transition ${
              activeTab === "posts"
                ? "border-b-2 border-[#5c8a73] text-zinc-950"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            Moderation ({posts.length})
          </button>
          <button
            onClick={() => setActiveTab("users")}
            className={`pb-2.5 transition ${
              activeTab === "users"
                ? "border-b-2 border-[#5c8a73] text-zinc-950"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            Users & Roles ({users.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("audit");
              loadOverview();
            }}
            className={`inline-flex items-center gap-1.5 pb-2.5 transition ${
              activeTab === "audit"
                ? "border-b-2 border-[#5c8a73] text-zinc-950"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Audit Log
          </button>
        </div>

        {loading ? (
          <div className="rounded-lg border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
            Loading administration data...
          </div>
        ) : activeTab === "spaces" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Create / Edit Space Form */}
            <div className="rounded-lg border border-zinc-200 border-t-[3px] border-t-[#5c8a73] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-zinc-900">
                  {editingSlug ? `Edit ::${editingSlug}` : "Create Space"}
                </h2>
                {editingSlug && (
                  <button
                    type="button"
                    onClick={resetSpaceForm}
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-800"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Create or update Campus, Department, Batch, or Club spaces.
              </p>

              <form onSubmit={handleSaveSpace} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Space Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Computer Science"
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm focus:border-[#5c8a73] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                      Slug
                    </label>
                    <input
                      type="text"
                      disabled={Boolean(editingSlug)}
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="cse"
                      className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs disabled:bg-zinc-100 focus:border-[#5c8a73] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                      Category
                    </label>
                    <select
                      value={type}
                      onChange={(e) =>
                        setType(e.target.value as CommunityType)
                      }
                      className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#5c8a73] focus:outline-none"
                    >
                      <option value="college">Campus</option>
                      <option value="department">Department</option>
                      <option value="year">Batch / Cohort</option>
                      <option value="club">Club</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Description
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Notes, discussions, and project help..."
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm focus:border-[#5c8a73] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={flairsInput}
                    onChange={(e) => setFlairsInput(e.target.value)}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs focus:border-[#5c8a73] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingSpace}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {savingSpace
                    ? "Saving..."
                    : editingSlug
                      ? "Save Changes"
                      : "Create Space"}
                </button>
              </form>
            </div>

            {/* Existing Spaces */}
            <div className="rounded-lg border border-zinc-200 bg-white lg:col-span-2">
              <div className="border-b border-zinc-200 px-5 py-3.5">
                <h2 className="text-sm font-bold text-zinc-900">
                  Existing Spaces
                </h2>
              </div>
              {communities.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-400">
                  No spaces created yet. Use the form on the left to add your
                  first Campus, Department, Batch, or Club space.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {communities.map((c) => (
                    <div
                      key={c._id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/?space=${c.slug}`}
                            className="text-sm font-semibold text-zinc-900 hover:text-[#5c8a73]"
                          >
                            {c.name}
                          </Link>
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
                            ::{c.slug}
                          </span>
                          <span className="rounded bg-[#d1b0b3]/25 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#6b4347]">
                            {c.type}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">
                          {c.description}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-xs text-zinc-500">
                          {c.memberCount}
                        </span>
                        <button
                          onClick={() => startEditSpace(c)}
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
                          title="Edit space"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSpace(c.slug)}
                          className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          title="Delete space"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === "posts" ? (
          <div className="rounded-lg border border-zinc-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-zinc-900">
                Content Moderation
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={postSearch}
                  onChange={(e) => setPostSearch(e.target.value)}
                  placeholder="Search posts or authors..."
                  className="w-full rounded-md border border-zinc-300 bg-white py-1 pl-8 pr-3 text-xs focus:border-[#5c8a73] focus:outline-none"
                />
              </div>
            </div>

            {filteredPosts.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                No posts found.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {filteredPosts.map((p) => (
                  <div
                    key={p._id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/post/${p._id}`}
                          className="text-sm font-semibold text-zinc-900 hover:text-[#5c8a73]"
                        >
                          {p.title}
                        </Link>
                        {p.isPinned && (
                          <span className="rounded bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                            PINNED
                          </span>
                        )}
                        {p.isLocked && (
                          <span className="rounded bg-zinc-700 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                            LOCKED
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {p.community?.name || "Campus"} ·{" "}
                        {p.author?.name || "Student"} · {p.score} votes ·{" "}
                        {p.commentsCount} comments
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          handleModeratePost(p._id, { isPinned: !p.isPinned })
                        }
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition ${
                          p.isPinned
                            ? "border-[#5c8a73] bg-[#5c8a73] text-white"
                            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                        }`}
                      >
                        <Pin className="h-3 w-3" />
                        {p.isPinned ? "Unpin" : "Pin"}
                      </button>

                      <button
                        onClick={() =>
                          handleModeratePost(p._id, { isLocked: !p.isLocked })
                        }
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition ${
                          p.isLocked
                            ? "border-zinc-700 bg-zinc-700 text-white"
                            : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                        }`}
                      >
                        {p.isLocked ? (
                          <>
                            <Unlock className="h-3 w-3" />
                            Unlock
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            Lock
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleDeletePost(p._id)}
                        className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === "users" ? (
          <div className="rounded-lg border border-zinc-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-zinc-900">
                  Registered Users
                </h2>
                <p className="text-[11px] text-zinc-500">
                  You cannot modify your own role or anyone of equal or higher
                  rank.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, dept..."
                  className="w-full rounded-md border border-zinc-300 bg-white py-1 pl-8 pr-3 text-xs focus:border-[#5c8a73] focus:outline-none"
                />
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                No matching users found.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {filteredUsers.map((u) => {
                  const isSelf = u._id === actorId;
                  const actorRank = isSuperAdmin ? 3 : 2;
                  const targetRank = u.isSuperAdmin
                    ? 3
                    : u.role === "admin"
                      ? 2
                      : u.role === "faculty"
                        ? 1
                        : 0;
                  const canEdit = !isSelf && !u.isSuperAdmin && actorRank > targetRank;

                  return (
                    <div
                      key={u._id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-900">
                            {u.name}
                          </span>
                          {isSelf && (
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                              YOU
                            </span>
                          )}
                          {u.isSuperAdmin ? (
                            <span className="inline-flex items-center gap-1 rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                              <Shield className="h-2.5 w-2.5" />
                              SUPER ADMIN
                            </span>
                          ) : u.role === "admin" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#5c8a73] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                              <Shield className="h-2.5 w-2.5" />
                              ADMIN
                            </span>
                          ) : null}
                          {u.isBanned && (
                            <span className="rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                              BANNED
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500">
                          {u.email} · {u.department} &apos;
                          {u.batchYear?.slice(-2) || "27"}
                        </p>
                      </div>

                      {canEdit ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={u.role}
                            onChange={(e) =>
                              handleUpdateUser(u._id, {
                                role: e.target.value as
                                  | "student"
                                  | "faculty"
                                  | "admin",
                              })
                            }
                            className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 focus:border-[#5c8a73] focus:outline-none"
                          >
                            <option value="student">Student</option>
                            <option value="faculty">Faculty</option>
                            {isSuperAdmin && (
                              <option value="admin">Admin</option>
                            )}
                          </select>

                          <button
                            onClick={() =>
                              handleUpdateUser(u._id, { isBanned: !u.isBanned })
                            }
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                              u.isBanned
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-zinc-300 bg-white text-zinc-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                            }`}
                          >
                            {u.isBanned ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Unban
                              </>
                            ) : (
                              <>
                                <Ban className="h-3.5 w-3.5" />
                                Ban
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-400">
                          Protected
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-zinc-900">
                Moderation Audit Log
              </h2>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400">
                No admin actions recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {auditLogs.map((l) => (
                  <div
                    key={l._id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-zinc-900">
                        {l.actorEmail}
                      </span>{" "}
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700">
                        {l.action}
                      </span>{" "}
                      <span className="text-zinc-600">
                        {l.targetType}: <strong>{l.targetLabel}</strong>
                      </span>
                      {l.details && (
                        <span className="ml-2 font-mono text-[11px] text-zinc-500">
                          ({l.details})
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {new Date(l.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
