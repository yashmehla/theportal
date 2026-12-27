"use client";

import {
  Users,
  FileText,
  MessageSquare,
  Flag,
  Pencil,
  Activity,
  ArrowUpRight,
  Layers,
  ShieldAlert,
  Lock,
} from "lucide-react";
import {
  ActivityAreaChart,
  HorizontalBarList,
  VerificationRing,
} from "./charts";
import type { AdminTabId, OverviewResponse } from "./types";

export function AdminOverviewView({
  data,
  isAdmin,
  onNavigate,
}: {
  data: OverviewResponse;
  isAdmin: boolean;
  onNavigate: (tab: AdminTabId) => void;
}) {
  const { stats, dailySeries, departments, batches, topSpaces, recentAudit, health, siteConfig } =
    data;

  const kpis = [
    {
      label: "Total Users",
      value: stats.usersCount,
      sub: `+${stats.newUsers24h} in 24h`,
      icon: Users,
      accent: "text-[#5c8a73] dark:text-[#7fb399]",
      target: "users" as AdminTabId,
    },
    {
      label: "Online Now",
      value: stats.onlineUsersCount,
      sub: `${stats.verifiedUsersCount} verified`,
      icon: Activity,
      accent: "text-emerald-600 dark:text-emerald-400",
      target: "users" as AdminTabId,
    },
    {
      label: "Posts & Comments",
      value: stats.postsCount + stats.commentsCount,
      sub: `+${stats.newPosts24h} posts (24h)`,
      icon: FileText,
      accent: "text-zinc-700 dark:text-zinc-300",
      target: "content" as AdminTabId,
    },
    {
      label: "Chat & DMs",
      value: stats.chatMessagesCount + stats.dmsCount,
      sub: `+${stats.newChats24h} room msgs (24h)`,
      icon: MessageSquare,
      accent: "text-[#5c8a73] dark:text-[#7fb399]",
      target: "content" as AdminTabId,
    },
    {
      label: "Open Reports",
      value: stats.openReportsCount,
      sub: stats.openReportsCount > 0 ? "Needs review" : "Queue clear",
      icon: Flag,
      accent: stats.openReportsCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-zinc-400 dark:text-zinc-500",
      target: "reports" as AdminTabId,
    },
    {
      label: "Name Reviews",
      value: stats.pendingNameRequestsCount,
      sub: stats.pendingNameRequestsCount > 0 ? "Awaiting approval" : "Queue clear",
      icon: Pencil,
      accent:
        stats.pendingNameRequestsCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-zinc-400 dark:text-zinc-500",
      target: "nameRequests" as AdminTabId,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Live Status Alerts */}
      {(siteConfig.readOnlyMode ||
        siteConfig.registrationLocked ||
        siteConfig.announcementEnabled) && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">Active Flags:</span>
          {siteConfig.readOnlyMode && (
            <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
              <Lock className="h-3 w-3" /> READ-ONLY MODE
            </span>
          )}
          {siteConfig.registrationLocked && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <ShieldAlert className="h-3 w-3" /> SIGNUPS PAUSED
            </span>
          )}
          {siteConfig.announcementEnabled && (
            <span className="inline-flex items-center gap-1 rounded bg-[#5c8a73]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]">
              BANNER LIVE
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="ml-auto text-xs font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]"
            >
              Manage Controls
            </button>
          )}
        </div>
      )}

      {/* KPI Deck */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          const canNav =
            k.target !== "nameRequests" || isAdmin;
          return (
            <button
              key={k.label}
              type="button"
              disabled={!canNav}
              onClick={() => canNav && onNavigate(k.target)}
              className="group rounded-lg border border-zinc-200 bg-white p-4 text-left transition hover:border-[#5c8a73]/50 disabled:cursor-default dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-[#5c8a73]/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {k.label}
                </span>
                <Icon className={`h-4 w-4 ${k.accent}`} />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {k.value.toLocaleString()}
                </span>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {k.sub}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Chart + Action Queue */}
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                14-Day Platform Activity
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Daily registrations, posts, comments, and live room messages
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]"
            >
              Full Analytics <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <ActivityAreaChart data={dailySeries} />
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <VerificationRing
              verified={stats.verifiedUsersCount}
              total={stats.usersCount}
            />
          </div>

          <div className="flex-1 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              System Snapshot
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">MongoDB Latency</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {health.dbLatencyMs} ms
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">WebSockets (Pusher)</span>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    health.pusherConfigured
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {health.pusherConfigured ? "ACTIVE" : "POLLING"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Email (Resend)</span>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    health.resendConfigured
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {health.resendConfigured ? "ACTIVE" : "OFF"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Banned / Timed Out</span>
                <span className="font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                  {stats.bannedUsersCount} / {stats.timedOutUsersCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Word Filter Bank</span>
                <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                  {stats.defaultWordListCount}+ built-in
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Top Spaces, Demographics, Recent Audit */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-100">
              <Layers className="h-4 w-4 text-[#5c8a73] dark:text-[#7fb399]" /> Top Spaces
            </h3>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate("spaces")}
                className="text-xs font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]"
              >
                Manage
              </button>
            )}
          </div>
          <HorizontalBarList
            items={topSpaces.map((s) => ({
              label: `${s.name} (::${s.slug})`,
              value: s.postsCount + s.chatsCount,
              meta: `(${s.memberCount}m)`,
            }))}
            emptyText="No spaces created yet."
          />
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="mb-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Users by Department
          </h3>
          <HorizontalBarList
            items={departments.slice(0, 6).map((d) => ({
              label: d.name,
              value: d.count,
            }))}
            barClassName="bg-zinc-900 dark:bg-zinc-200"
          />
          {batches.length > 0 && (
            <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Batches
              </p>
              <div className="flex flex-wrap gap-1.5">
                {batches.slice(0, 6).map((b) => (
                  <span
                    key={b.year}
                    className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    &apos;{b.year.slice(-2)}: <strong>{b.count}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Recent Audit</h3>
            <button
              type="button"
              onClick={() => onNavigate("audit")}
              className="text-xs font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]"
            >
              View All
            </button>
          </div>
          {recentAudit.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
              No moderation actions logged yet.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {recentAudit.slice(0, 6).map((log) => (
                <div key={log._id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[10px] font-semibold text-[#3d5e4d] dark:text-[#9ed0b6]">
                      {log.action}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                      {new Date(log.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-700 dark:text-zinc-300">
                    {log.targetLabel}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
