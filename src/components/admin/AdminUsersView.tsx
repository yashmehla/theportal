"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Download,
  X,
  Ban,
  CheckCircle2,
  Clock,
  Shield,
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import type {
  AdminUserRow,
  ConfirmDialogState,
  UserDossierData,
} from "./types";

const ROLE_RANKS: Record<string, number> = {
  student: 0,
  faculty: 1,
  mod: 2,
  admin: 3,
};

const DEPARTMENTS = [
  "General",
  "CSE",
  "IT",
  "ECE",
  "ME",
  "CE",
  "BBA/MBA",
  "Faculty",
];

export function AdminUsersView({
  actorId,
  isAdmin,
  isSuperAdmin,
  isPrimarySuperAdmin,
  onToast,
  onConfirm,
  onRefreshOverview,
}: {
  actorId: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isPrimarySuperAdmin: boolean;
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
  onConfirm: (cfg: ConfirmDialogState) => void;
  onRefreshOverview: () => void;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [departments, setDepartments] = useState<string[]>([]);
  const [batches, setBatches] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");

  // User Dossier Drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dossier, setDossier] = useState<UserDossierData | null>(null);
  const [loadingDossier, setLoadingDossier] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDept, setEditDept] = useState("General");
  const [customTimeoutMins, setCustomTimeoutMins] = useState(30);
  const [actionNote, setActionNote] = useState("");
  const [savingDossier, setSavingDossier] = useState(false);

  const actorRank = isPrimarySuperAdmin ? 5 : isSuperAdmin ? 4 : isAdmin ? 3 : 2;

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
        role: roleFilter,
        status: statusFilter,
        dept: deptFilter,
        batch: batchFilter,
      });
      if (debouncedQ) params.set("q", debouncedQ);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (!res.ok) return;
      const d = await res.json();
      setUsers(d.users ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.totalPages ?? 1);
      setDepartments(d.departments ?? []);
      setBatches(d.batches ?? []);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, roleFilter, statusFilter, deptFilter, batchFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const openDossier = useCallback(async (userId: string) => {
    setSelectedId(userId);
    setDossier(null);
    setLoadingDossier(true);
    setActionNote("");
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      if (!res.ok) {
        onToast("Could not load user dossier.", "error");
        setSelectedId(null);
        return;
      }
      const d = (await res.json()) as UserDossierData;
      setDossier(d);
      setEditName(d.user.name);
      setEditDept(d.user.department || "General");
    } finally {
      setLoadingDossier(false);
    }
  }, [onToast]);

  async function patchUser(
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setSavingDossier(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Update failed.", "error");
        return false;
      }
      onToast(successMsg, "success");
      loadUsers();
      onRefreshOverview();
      if (selectedId === userId) {
        openDossier(userId);
      }
      return true;
    } finally {
      setSavingDossier(false);
    }
  }

  function handleExportCsv() {
    const params = new URLSearchParams({
      export: "csv",
      role: roleFilter,
      status: statusFilter,
      dept: deptFilter,
      batch: batchFilter,
    });
    if (debouncedQ) params.set("q", debouncedQ);
    const link = document.createElement("a");
    link.href = `/api/admin/users?${params.toString()}`;
    link.download = "portal-users.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function canManageRow(u: AdminUserRow): boolean {
    if (u._id === actorId || u.isPrimarySuperAdmin) return false;
    const tRank = u.isPrimarySuperAdmin
      ? 5
      : u.isSuperAdmin
        ? 4
        : (ROLE_RANKS[u.role] ?? 0);
    return actorRank > tRank;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header & Filter Bar */}
        <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                User Directory ({total.toLocaleString()})
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Click any user row to open their full dossier, activity history,
                verification controls, and moderation actions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadUsers}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative sm:col-span-2 lg:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, email, dept, batch..."
                className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="all">All Roles</option>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="mod">Moderator</option>
              <option value="admin">Admin</option>
              <option value="superadmin">Super Admin</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="all">All Statuses</option>
              <option value="online">Online Now</option>
              <option value="verified">Verified Email</option>
              <option value="unverified">Unverified</option>
              <option value="timed_out">Timed Out</option>
              <option value="banned">Banned</option>
            </select>

            <div className="flex gap-2">
              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setPage(1);
                }}
                className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="all">Dept</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={batchFilter}
                onChange={(e) => {
                  setBatchFilter(e.target.value);
                  setPage(1);
                }}
                className="w-20 rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="all">Batch</option>
                {batches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-2.5">User</th>
                <th className="px-3 py-2.5">Dept / Batch</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Strikes</th>
                <th className="px-4 py-2.5 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {loading && users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="animate-pulse px-4 py-10 text-center text-zinc-400 dark:text-zinc-500"
                  >
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-zinc-400 dark:text-zinc-500"
                  >
                    No users match these filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const manageable = canManageRow(u);
                  const isTimedOut = Boolean(
                    u.timeoutUntil && new Date(u.timeoutUntil) > new Date()
                  );
                  return (
                    <tr
                      key={u._id}
                      onClick={() => openDossier(u._id)}
                      className="cursor-pointer transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                            {(u.name?.[0] || "U").toUpperCase()}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-zinc-900 ${
                                u.isOnline ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                              <span className="truncate">{u.name}</span>
                              <VerifiedBadge verified={u.emailVerified} />
                            </div>
                            <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                        {u.department} &apos;{u.batchYear?.slice(-2) || "--"}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            u.isSuperAdmin
                              ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                              : u.role === "admin"
                                ? "border-[#5c8a73] bg-[#5c8a73]/15 text-[#3d5e4d] dark:border-[#5c8a73]/60 dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]"
                                : u.role === "mod"
                                  ? "border-[#d1b0b3] bg-[#d1b0b3]/25 text-[#6b4347] dark:border-[#d1b0b3]/40 dark:bg-[#d1b0b3]/20 dark:text-[#e6cacc]"
                                  : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {(u.isSuperAdmin || u.role === "admin") && (
                            <Shield className="h-2.5 w-2.5" />
                          )}
                          {u.isPrimarySuperAdmin
                            ? "primary super admin"
                            : u.isSuperAdmin
                              ? "super admin"
                              : u.role}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {u.isBanned && (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                              BANNED
                            </span>
                          )}
                          {isTimedOut && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              TIMEOUT
                            </span>
                          )}
                          {!u.emailVerified && !u.isBanned && (
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                              UNVERIFIED
                            </span>
                          )}
                          {u.emailVerified && !u.isBanned && !isTimedOut && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              ACTIVE
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-400">
                        {u.moderationStrikes}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDossier(u._id)}
                            className="rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          >
                            Inspect
                          </button>
                          {manageable && isAdmin && (
                            <button
                              type="button"
                              onClick={() =>
                                onConfirm({
                                  title: u.isBanned
                                    ? `Unban ${u.name}?`
                                    : `Ban ${u.name}?`,
                                  description: u.isBanned
                                    ? `${u.email} will regain access to The Portal.`
                                    : `${u.email} will be blocked from signing in and posting.`,
                                  confirmLabel: u.isBanned ? "Unban User" : "Ban User",
                                  danger: !u.isBanned,
                                  onConfirm: async () => {
                                    await patchUser(
                                      u._id,
                                      { isBanned: !u.isBanned },
                                      u.isBanned
                                        ? "User unbanned."
                                        : "User banned."
                                    );
                                  },
                                })
                              }
                              className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                                u.isBanned
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
                                  : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                              }`}
                            >
                              {u.isBanned ? "Unban" : "Ban"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          <span className="font-mono text-[11px]">
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* User Dossier Slide-Over Drawer */}
      {selectedId && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 animate-[fade-in_0.15s_ease-out] dark:bg-black/70"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">User Dossier</h3>
                <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  ID: {selectedId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {loadingDossier || !dossier ? (
                <div className="space-y-3 py-8">
                  <div className="h-14 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-24 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-40 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Profile Summary */}
                  <div className="flex items-start gap-3">
                    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#5c8a73]/15 font-mono text-lg font-bold text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]">
                      {(dossier.user.name?.[0] || "U").toUpperCase()}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white dark:ring-zinc-900 ${
                          dossier.user.isOnline
                            ? "bg-emerald-500"
                            : "bg-zinc-300 dark:bg-zinc-600"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
                          {dossier.user.name}
                        </h4>
                        <VerifiedBadge verified={dossier.user.emailVerified} />
                      </div>
                      <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        {dossier.user.email}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {dossier.user.department} · Batch{" "}
                        {dossier.user.batchYear || "N/A"} · Joined{" "}
                        {new Date(dossier.user.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {/* Activity KPI Row */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { label: "Posts", v: dossier.activity.postsCount },
                      { label: "Comments", v: dossier.activity.commentsCount },
                      { label: "Chats", v: dossier.activity.chatsCount },
                      {
                        label: "Reports",
                        v: dossier.activity.reportsAgainstCount,
                        warn: dossier.activity.reportsAgainstCount > 0,
                      },
                    ].map((s) => (
                      <div
                        key={s.label}
                        className="rounded-md border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/60"
                      >
                        <div
                          className={`font-mono text-base font-bold tabular-nums ${
                            s.warn ? "text-amber-700 dark:text-amber-400" : "text-zinc-900 dark:text-zinc-100"
                          }`}
                        >
                          {s.v}
                        </div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Controls */}
                  {canManageRow(dossier.user) ? (
                    <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Administrative Controls
                      </h5>

                      {isAdmin && (
                        <>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                                Direct Rename
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                                Department
                              </label>
                              <select
                                value={editDept}
                                onChange={(e) => setEditDept(e.target.value)}
                                className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                              >
                                {DEPARTMENTS.map((d) => (
                                  <option key={d} value={d}>
                                    {d}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                                Role
                              </label>
                              <select
                                value={
                                  dossier.user.isSuperAdmin
                                    ? "superadmin"
                                    : dossier.user.role
                                }
                                disabled={savingDossier}
                                onChange={(e) =>
                                  patchUser(
                                    dossier.user._id,
                                    { role: e.target.value, note: actionNote },
                                    `Role updated to ${e.target.value}.`
                                  )
                                }
                                className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                              >
                                <option value="student">Student</option>
                                <option value="faculty">Faculty</option>
                                <option value="mod">Moderator</option>
                                {actorRank > 3 && (
                                  <option value="admin">Admin</option>
                                )}
                                {actorRank > 4 && (
                                  <option value="superadmin">
                                    Super Admin
                                  </option>
                                )}
                              </select>
                            </div>
                            <div className="flex items-end gap-2">
                              <button
                                type="button"
                                disabled={savingDossier}
                                onClick={() =>
                                  patchUser(
                                    dossier.user._id,
                                    {
                                      name: editName,
                                      department: editDept,
                                      note: actionNote,
                                    },
                                    "Profile details updated."
                                  )
                                }
                                className="w-full rounded-md bg-[#5c8a73] py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-50"
                              >
                                Save Identity
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={savingDossier}
                              onClick={() =>
                                patchUser(
                                  dossier.user._id,
                                  {
                                    emailVerified: !dossier.user.emailVerified,
                                    note: actionNote,
                                  },
                                  dossier.user.emailVerified
                                    ? "Email marked unverified."
                                    : "Email manually verified."
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#5c8a73] dark:text-[#7fb399]" />
                              {dossier.user.emailVerified
                                ? "Mark Unverified"
                                : "Verify Email"}
                            </button>
                          </div>
                        </>
                      )}

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                          Moderation Note (logged in Audit Log)
                        </label>
                        <input
                          type="text"
                          value={actionNote}
                          onChange={(e) => setActionNote(e.target.value)}
                          placeholder="Reason for action..."
                          className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={10080}
                            value={customTimeoutMins}
                            onChange={(e) =>
                              setCustomTimeoutMins(
                                Math.max(1, Number(e.target.value) || 10)
                              )
                            }
                            className="w-16 rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          />
                          <button
                            type="button"
                            disabled={savingDossier}
                            onClick={() =>
                              patchUser(
                                dossier.user._id,
                                {
                                  timeoutMinutes: customTimeoutMins,
                                  note: actionNote,
                                },
                                `User timed out for ${customTimeoutMins} minutes.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                          >
                            <Clock className="h-3.5 w-3.5" /> Timeout (min)
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={savingDossier}
                          onClick={() =>
                            patchUser(
                              dossier.user._id,
                              { timeoutMinutes: 0, resetStrikes: true },
                              "Timeout and strikes cleared."
                            )
                          }
                          className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                        >
                          Clear Timeout &amp; Strikes ({dossier.user.moderationStrikes})
                        </button>
                      </div>

                      {isAdmin && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() =>
                              onConfirm({
                                title: dossier.user.isBanned
                                  ? `Unban ${dossier.user.name}?`
                                  : `Suspend ${dossier.user.name}?`,
                                description: dossier.user.isBanned
                                  ? "They will be able to sign in again immediately."
                                  : "They will be blocked from signing in, posting, and chatting.",
                                confirmLabel: dossier.user.isBanned
                                  ? "Unban"
                                  : "Ban Account",
                                danger: !dossier.user.isBanned,
                                onConfirm: async () => {
                                  await patchUser(
                                    dossier.user._id,
                                    {
                                      isBanned: !dossier.user.isBanned,
                                      note: actionNote,
                                    },
                                    dossier.user.isBanned
                                      ? "User unbanned."
                                      : "User banned."
                                  );
                                },
                              })
                            }
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                              dossier.user.isBanned
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "bg-red-600 text-white hover:bg-red-700"
                            }`}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            {dossier.user.isBanned ? "Unban Account" : "Ban Account"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onConfirm({
                                title: `Permanently delete ${dossier.user.email}?`,
                                description:
                                  "This deletes the user account, memberships, votes, and pending name requests. This cannot be undone.",
                                confirmLabel: "Delete Account",
                                danger: true,
                                onConfirm: async () => {
                                  const res = await fetch(
                                    `/api/admin/users/${dossier.user._id}`,
                                    { method: "DELETE" }
                                  );
                                  const d = await res.json();
                                  if (!res.ok) {
                                    onToast(
                                      d.error || "Failed to delete user.",
                                      "error"
                                    );
                                    return;
                                  }
                                  onToast("User account deleted.", "success");
                                  setSelectedId(null);
                                  loadUsers();
                                  onRefreshOverview();
                                },
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-300 dark:hover:bg-red-950/60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                      Protected account. You cannot modify yourself or users of
                      equal or higher rank.
                    </div>
                  )}

                  {/* Memberships */}
                  {dossier.memberships.length > 0 && (
                    <div>
                      <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Spaces ({dossier.memberships.length})
                      </h5>
                      <div className="flex flex-wrap gap-1.5">
                        {dossier.memberships.map((m) => (
                          <span
                            key={m.slug}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                              m.role === "mod" || m.role === "admin"
                                ? "border-[#5c8a73] bg-[#5c8a73]/10 font-semibold text-[#3d5e4d] dark:border-[#5c8a73]/60 dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]"
                                : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                            }`}
                          >
                            ::{m.slug}
                            {m.role !== "member" ? ` (${m.role})` : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent Posts */}
                  {dossier.recentPosts.length > 0 && (
                    <div>
                      <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Recent Posts
                      </h5>
                      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                        {dossier.recentPosts.map((p) => (
                          <a
                            key={p._id}
                            href={`/post/${p._id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                                {p.title}
                              </p>
                              <p className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                                ::{p.communitySlug} · {p.score} pts ·{" "}
                                {new Date(p.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent Chat Messages */}
                  {dossier.recentChats.length > 0 && (
                    <div>
                      <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Recent Chat Messages
                      </h5>
                      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                        {dossier.recentChats.map((c) => (
                          <div key={c._id} className="px-3 py-2 text-xs">
                            <p className="break-words text-zinc-800 dark:text-zinc-200">
                              {c.content}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                              ::{c.communitySlug} ·{" "}
                              {new Date(c.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Name History */}
                  {dossier.nameHistory.length > 0 && (
                    <div>
                      <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Name Change History
                      </h5>
                      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                        {dossier.nameHistory.map((n) => (
                          <div
                            key={n._id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <span className="truncate text-zinc-700 dark:text-zinc-300">
                              {n.currentName} -&gt;{" "}
                              <strong>{n.requestedName}</strong>
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                                n.status === "approved"
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : n.status === "rejected"
                                    ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                                    : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}
                            >
                              {n.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
