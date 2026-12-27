"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  Search,
  ChevronLeft,
  ChevronRight,
  Database,
  Radio,
  Mail,
  ShieldCheck,
  Globe,
  Megaphone,
  Lock,
  Save,
  RefreshCw,
} from "lucide-react";
import { ActivityAreaChart, HorizontalBarList } from "./charts";
import type {
  AuditLogRow,
  OverviewResponse,
  SiteConfigState,
} from "./types";

export function AdminAnalyticsView({ data }: { data: OverviewResponse }) {
  const { stats, dailySeries, departments, batches, communities } = data;
  const sum14Users = dailySeries.reduce((s, d) => s + d.users, 0);
  const sum14Posts = dailySeries.reduce((s, d) => s + d.posts, 0);
  const sum14Comments = dailySeries.reduce((s, d) => s + d.comments, 0);
  const sum14Chats = dailySeries.reduce((s, d) => s + d.chats, 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "14d New Users", v: sum14Users },
          { label: "14d Posts", v: sum14Posts },
          { label: "14d Comments", v: sum14Comments },
          { label: "14d Room Messages", v: sum14Chats },
        ].map((c) => (
          <div
            key={c.label}
            className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {c.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
              {c.v.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Multi-Metric 14-Day Trend
        </h2>
        <p className="mb-3 text-[11px] text-zinc-500 dark:text-zinc-400">
          Toggle any series below to compare activity volumes across The Portal.
        </p>
        <ActivityAreaChart
          data={dailySeries}
          height={270}
          defaultKeys={["chats", "posts", "comments", "users"]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Department Distribution
          </h3>
          <HorizontalBarList
            items={departments.map((d) => ({ label: d.name, value: d.count }))}
          />
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Batch Distribution
          </h3>
          <HorizontalBarList
            items={batches.map((b) => ({
              label: `Batch ${b.year}`,
              value: b.count,
            }))}
            barClassName="bg-zinc-900 dark:bg-zinc-300"
          />
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Engagement Ratios
          </h3>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <span className="text-zinc-600 dark:text-zinc-400">Comments per Post</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {stats.postsCount > 0
                  ? (stats.commentsCount / stats.postsCount).toFixed(2)
                  : "0.00"}
              </span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <span className="text-zinc-600 dark:text-zinc-400">Messages per User</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {stats.usersCount > 0
                  ? (
                      (stats.chatMessagesCount + stats.dmsCount) /
                      stats.usersCount
                    ).toFixed(1)
                  : "0.0"}
              </span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <span className="text-zinc-600 dark:text-zinc-400">Verification Rate</span>
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {stats.usersCount > 0
                  ? `${Math.round((stats.verifiedUsersCount / stats.usersCount) * 100)}%`
                  : "0%"}
              </span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <span className="text-zinc-600 dark:text-zinc-400">Total DMs Sent</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {stats.dmsCount.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Custom Emojis</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {stats.emojisCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Space Activity Breakdown
          </h3>
        </div>
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-2.5">Space</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5 text-right">Members</th>
              <th className="px-3 py-2.5 text-right">Posts</th>
              <th className="px-3 py-2.5 text-right">Room Msgs</th>
              <th className="px-4 py-2.5 text-right">Mods</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {communities.map((c) => (
              <tr key={c._id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                  {c.name}{" "}
                  <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                    ::{c.slug}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-mono text-[10px] uppercase text-zinc-500 dark:text-zinc-400">
                  {c.type}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  {c.memberCount}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  {c.postsCount}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  {c.chatsCount}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  {c.channelMods.length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSiteControlsView({
  initialConfig,
  onToast,
  onRefreshOverview,
}: {
  initialConfig: SiteConfigState;
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
  onRefreshOverview: () => void;
}) {
  const [config, setConfig] = useState<SiteConfigState>(initialConfig);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const d = await res.json();
      if (!res.ok) {
        onToast(d.error || "Failed to save site controls.", "error");
        return;
      }
      setConfig(d.config);
      onToast("Site controls saved and applied live.", "success");
      onRefreshOverview();
    } finally {
      setSaving(false);
    }
  }

  const bannerStyles: Record<string, string> = {
    info: "border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200",
    success: "border-[#5c8a73]/40 bg-[#5c8a73]/10 text-[#2d483a] dark:border-[#5c8a73]/50 dark:bg-[#5c8a73]/20 dark:text-[#b2dec6]",
    warning: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200",
    urgent: "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200",
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Campus Announcement Banner */}
      <div className="space-y-4 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#5c8a73] dark:text-[#7fb399]" />
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Global Announcement Banner
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Shown live below the top navbar across The Portal for all users.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={config.announcementEnabled}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  announcementEnabled: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-[#5c8a73]"
            />
            Enabled
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Banner Message
            </label>
            <input
              type="text"
              maxLength={280}
              value={config.announcementText}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  announcementText: e.target.value,
                }))
              }
              placeholder="e.g. Semester exams start Monday. Check ::general for schedule updates."
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Tone
            </label>
            <select
              value={config.announcementType}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  announcementType: e.target.value as SiteConfigState["announcementType"],
                }))
              }
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="info">Neutral / Info</option>
              <option value="success">Portal Sage</option>
              <option value="warning">Warning</option>
              <option value="urgent">Urgent Alert</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Optional Link URL
          </label>
          <input
            type="text"
            value={config.announcementLink}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                announcementLink: e.target.value,
              }))
            }
            placeholder="/?space=general or https://..."
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        {config.announcementText && (
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Live Preview
            </p>
            <div
              className={`rounded-md border px-4 py-2 text-xs font-medium ${
                bannerStyles[config.announcementType] || bannerStyles.info
              }`}
            >
              {config.announcementText}
              {config.announcementLink && (
                <span className="ml-2 underline">Learn more</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Operational Safety Switches */}
      <div className="space-y-4 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Operational &amp; Safety Controls
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Enforced server-side across registration, posts, comments, live
              chat, and DMs (admins bypass locks).
            </p>
          </div>
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Maintenance / Read-Only Mode
            </p>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Pauses creating new posts, comments, chat messages, and DMs for
              non-admins while keeping the portal readable.
            </p>
          </div>
          <input
            type="checkbox"
            checked={config.readOnlyMode}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, readOnlyMode: e.target.checked }))
            }
            className="mt-0.5 h-4 w-4 accent-red-600"
          />
        </label>

        {config.readOnlyMode && (
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Maintenance Notice Message
            </label>
            <input
              type="text"
              maxLength={280}
              value={config.readOnlyMessage}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  readOnlyMessage: e.target.value,
                }))
              }
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        )}

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Lock New Account Registrations
            </p>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Temporarily blocks new signups via email registration. Existing
              accounts continue to sign in normally.
            </p>
          </div>
          <input
            type="checkbox"
            checked={config.registrationLocked}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                registrationLocked: e.target.checked,
              }))
            }
            className="mt-0.5 h-4 w-4 accent-amber-600"
          />
        </label>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Global Live Chat Slow Mode (seconds, 0 = disabled)
          </label>
          <input
            type="number"
            min={0}
            max={120}
            value={config.chatSlowModeSeconds}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                chatSlowModeSeconds: Math.max(
                  0,
                  Math.min(120, Number(e.target.value) || 0)
                ),
              }))
            }
            className="w-28 rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            Applies across every room unless a room sets a stricter slow mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {config.updatedBy ? (
            <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
              Last saved by {config.updatedBy}
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#5c8a73] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Site Controls"}
          </button>
        </div>
      </div>
    </form>
  );
}

export function AdminAuditView({ isAdmin }: { isAdmin: boolean }) {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionTypes, setActionTypes] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [targetType, setTargetType] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "40",
        targetType,
        action: actionFilter,
      });
      if (debouncedQ) params.set("q", debouncedQ);
      const res = await fetch(`/api/admin/audit?${params.toString()}`);
      if (!res.ok) return;
      const d = await res.json();
      setLogs(d.logs ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.totalPages ?? 1);
      setActionTypes(d.actionTypes ?? []);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, targetType, actionFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadLogs();
    }, 0);
    return () => clearTimeout(t);
  }, [loadLogs]);

  function exportCsv() {
    const params = new URLSearchParams({
      export: "csv",
      targetType,
      action: actionFilter,
    });
    if (debouncedQ) params.set("q", debouncedQ);
    const link = document.createElement("a");
    link.href = `/api/admin/audit?${params.toString()}`;
    link.download = "portal-audit-log.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Audit Log ({total.toLocaleString()})
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Immutable trail of administrative, moderation, and configuration
              actions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadLogs}
              className="rounded-md border border-zinc-300 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search actor, target, details..."
              className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
          <select
            value={targetType}
            onChange={(e) => {
              setTargetType(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="all">All Target Types</option>
            <option value="user">User</option>
            <option value="post">Post</option>
            <option value="comment">Comment</option>
            <option value="chat">Chat</option>
            <option value="space">Space</option>
            <option value="report">Report</option>
            <option value="emoji">Emoji</option>
            <option value="config">Config</option>
          </select>
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="all">All Actions</option>
            {actionTypes.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {loading && logs.length === 0 ? (
          <div className="animate-pulse p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
            Loading audit log...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
            No matching audit entries.
          </div>
        ) : (
          logs.map((log) => (
            <div
              key={log._id}
              className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                    {log.action}
                  </span>
                  <span className="rounded border border-zinc-200 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                    {log.targetType}
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {log.targetLabel}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  By <strong className="text-zinc-700 dark:text-zinc-200">{log.actorEmail}</strong>
                  {log.details ? ` · ${log.details}` : ""}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </div>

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

export function AdminHealthView({
  data,
  onRefresh,
}: {
  data: OverviewResponse;
  onRefresh: () => void;
}) {
  const { health, stats } = data;
  const services = [
    {
      name: "MongoDB Atlas",
      status: health.dbStatus === "connected",
      detail: `${health.dbLatencyMs} ms ping`,
      Icon: Database,
    },
    {
      name: "Pusher WebSockets",
      status: health.pusherConfigured,
      detail: health.pusherConfigured
        ? "Server credentials active"
        : "Falling back to polling",
      Icon: Radio,
    },
    {
      name: "Resend Email",
      status: health.resendConfigured,
      detail: health.resendConfigured
        ? "Verification & reset emails active"
        : "Not configured",
      Icon: Mail,
    },
    {
      name: "Google OAuth",
      status: health.googleConfigured,
      detail: health.googleConfigured ? "Enabled" : "Email/password only",
      Icon: ShieldCheck,
    },
    {
      name: "Domain Restriction",
      status: true,
      detail: health.allowedDomain
        ? `@${health.allowedDomain} enforced`
        : "Open registration",
      Icon: Globe,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            System Diagnostics
          </h2>
          <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
            Snapshot: {new Date(health.serverTime).toLocaleString()} · ENV:{" "}
            {health.nodeEnv}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Re-check
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => {
          const Icon = s.Icon;
          return (
            <div
              key={s.name}
              className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  <Icon className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  {s.name}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    s.status
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  }`}
                >
                  {s.status ? "OK" : "OFF"}
                </span>
              </div>
              <p className="mt-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {s.detail}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Collection Counts
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Users", v: stats.usersCount },
            { label: "Spaces", v: stats.communitiesCount },
            { label: "Posts", v: stats.postsCount },
            { label: "Comments", v: stats.commentsCount },
            { label: "Chat Messages", v: stats.chatMessagesCount },
            { label: "Direct Messages", v: stats.dmsCount },
            { label: "Custom Emojis", v: stats.emojisCount },
            { label: "Open Reports", v: stats.openReportsCount },
          ].map((row) => (
            <div
              key={row.label}
              className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{row.label}</p>
              <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {row.v.toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
