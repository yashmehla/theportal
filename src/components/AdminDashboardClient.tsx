"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  LayoutDashboard,
  BarChart3,
  Flag,
  Pencil,
  FileText,
  Filter,
  Users,
  Layers,
  SmilePlus,
  Sliders,
  History,
  Activity,
  Search,
  RefreshCw,
  Shield,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  FlaskConical,
  Save,
  Lock,
} from "lucide-react";
import { AdminCommandPalette, type PaletteCommand } from "./admin/AdminCommandPalette";
import { AdminOverviewView } from "./admin/AdminOverviewView";
import { AdminUsersView } from "./admin/AdminUsersView";
import { AdminContentView } from "./admin/AdminContentView";
import { AdminEmojisView, AdminSpacesView } from "./admin/AdminSpacesEmojisView";
import {
  AdminAnalyticsView,
  AdminAuditView,
  AdminHealthView,
  AdminSiteControlsView,
} from "./admin/AdminSettingsHealthView";
import type {
  AdminTabId,
  ChatReportRow,
  ConfirmDialogState,
  NameChangeRequestRow,
  OverviewResponse,
  ToastItem,
} from "./admin/types";

function doesEmailPrefixMatchName(name: string, email: string): boolean {
  const local = (email || "").trim().toLowerCase().split("@")[0] || "";
  const alphaPrefix = local.match(/^[a-z]+/)?.[0] || "";
  if (alphaPrefix.length < 2) return true;
  const first =
    (name || "")
      .trim()
      .toLowerCase()
      .split(/\s+/)[0]
      ?.replace(/[^a-z]/g, "") || "";
  if (first.length < 2) return false;
  if (first === alphaPrefix) return true;
  if (alphaPrefix.length === 2) return first.startsWith(alphaPrefix);
  return (
    first.length >= 3 &&
    (first.startsWith(alphaPrefix) || alphaPrefix.startsWith(first))
  );
}

interface NavItemDef {
  id: AdminTabId;
  label: string;
  group: "Command" | "Moderation" | "Community" | "Platform";
  Icon: React.ComponentType<{ className?: string }>;
  visible: (perms: { isGlobalMod: boolean; isAdmin: boolean }) => boolean;
}

const NAV_ITEMS: NavItemDef[] = [
  {
    id: "overview",
    label: "Overview",
    group: "Command",
    Icon: LayoutDashboard,
    visible: ({ isGlobalMod }) => isGlobalMod,
  },
  {
    id: "analytics",
    label: "Analytics",
    group: "Command",
    Icon: BarChart3,
    visible: ({ isGlobalMod }) => isGlobalMod,
  },
  {
    id: "reports",
    label: "Reports",
    group: "Moderation",
    Icon: Flag,
    visible: () => true,
  },
  {
    id: "nameRequests",
    label: "Name Reviews",
    group: "Moderation",
    Icon: Pencil,
    visible: ({ isAdmin }) => isAdmin,
  },
  {
    id: "content",
    label: "Content",
    group: "Moderation",
    Icon: FileText,
    visible: ({ isGlobalMod }) => isGlobalMod,
  },
  {
    id: "automod",
    label: "AutoMod & Filter",
    group: "Moderation",
    Icon: Filter,
    visible: ({ isGlobalMod }) => isGlobalMod,
  },
  {
    id: "users",
    label: "Users",
    group: "Community",
    Icon: Users,
    visible: ({ isGlobalMod }) => isGlobalMod,
  },
  {
    id: "spaces",
    label: "Spaces",
    group: "Community",
    Icon: Layers,
    visible: ({ isAdmin }) => isAdmin,
  },
  {
    id: "emojis",
    label: "Custom Emojis",
    group: "Community",
    Icon: SmilePlus,
    visible: ({ isAdmin }) => isAdmin,
  },
  {
    id: "settings",
    label: "Site Controls",
    group: "Platform",
    Icon: Sliders,
    visible: ({ isAdmin }) => isAdmin,
  },
  {
    id: "audit",
    label: "Audit Log",
    group: "Platform",
    Icon: History,
    visible: ({ isGlobalMod }) => isGlobalMod,
  },
  {
    id: "health",
    label: "System Health",
    group: "Platform",
    Icon: Activity,
    visible: ({ isAdmin }) => isAdmin,
  },
];

const NAV_GROUPS: NavItemDef["group"][] = [
  "Command",
  "Moderation",
  "Community",
  "Platform",
];

export function AdminDashboardClient({
  actorId,
  adminEmail,
  isGlobalMod,
  isAdmin,
  isSuperAdmin,
  isPrimarySuperAdmin,
}: {
  actorId: string;
  adminEmail: string;
  isGlobalMod: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isPrimarySuperAdmin: boolean;
}) {
  const [activeTab, setActiveTab] = useState<AdminTabId>(
    isGlobalMod ? "overview" : "reports"
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [reports, setReports] = useState<ChatReportRow[]>([]);
  const [nameRequests, setNameRequests] = useState<NameChangeRequestRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Reports UI state
  const [reportFilter, setReportFilter] = useState<
    "all" | "open" | "resolved" | "dismissed"
  >("open");
  const [reportSearch, setReportSearch] = useState("");
  const [selectedReports, setSelectedReports] = useState<Set<string>>(new Set());

  // Name Reviews UI state
  const [nameFilter, setNameFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("pending");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // AutoMod & Filter state
  const [filterEnabled, setFilterEnabled] = useState(true);
  const [filterAction, setFilterAction] = useState<"censor" | "block">("censor");
  const [strikesBeforeTimeout, setStrikesBeforeTimeout] = useState(2);
  const [timeoutMinutes, setTimeoutMinutes] = useState(10);
  const [customWordsText, setCustomWordsText] = useState("");
  const [allowedWordsText, setAllowedWordsText] = useState("");
  const [savingFilter, setSavingFilter] = useState(false);
  const [testInput, setTestInput] = useState("");
  const [testResult, setTestResult] = useState<{
    hasViolation: boolean;
    matchedWords: string[];
    cleanText: string;
    action: string;
  } | null>(null);
  const [testingFilter, setTestingFilter] = useState(false);

  // Toasts & Confirm dialog
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeqRef = useRef(1);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(
    null
  );
  const [confirmBusy, setConfirmBusy] = useState(false);

  const pushToast = useCallback(
    (message: string, tone: "success" | "error" | "info" = "info") => {
      const id = toastSeqRef.current++;
      setToasts((prev) => [...prev, { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, repRes, modRes, nrRes] = await Promise.all([
        isGlobalMod ? fetch("/api/admin/overview") : Promise.resolve(null),
        fetch("/api/admin/reports"),
        isGlobalMod ? fetch("/api/admin/moderation") : Promise.resolve(null),
        isAdmin ? fetch("/api/admin/name-requests") : Promise.resolve(null),
      ]);

      if (ovRes && ovRes.ok) {
        const d = (await ovRes.json()) as OverviewResponse;
        setOverview(d);
      }
      if (repRes.ok) {
        const d = await repRes.json();
        setReports(d.reports ?? []);
      }
      if (modRes && modRes.ok) {
        const d = await modRes.json();
        if (d.config) {
          setFilterEnabled(Boolean(d.config.enabled));
          setFilterAction(d.config.action === "block" ? "block" : "censor");
          setStrikesBeforeTimeout(d.config.strikesBeforeTimeout ?? 2);
          setTimeoutMinutes(d.config.timeoutMinutes ?? 10);
          setCustomWordsText((d.config.customWords ?? []).join(", "));
          setAllowedWordsText((d.config.allowedWords ?? []).join(", "));
        }
      }
      if (nrRes && nrRes.ok) {
        const d = await nrRes.json();
        setNameRequests(d.requests ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [isGlobalMod, isAdmin]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((n) => n.visible({ isGlobalMod, isAdmin })),
    [isGlobalMod, isAdmin]
  );

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === "open").length,
    [reports]
  );
  const pendingNamesCount = useMemo(
    () => nameRequests.filter((r) => r.status === "pending").length,
    [nameRequests]
  );

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return reports.filter((r) => {
      if (reportFilter !== "all" && r.status !== reportFilter) return false;
      if (!q) return true;
      return (
        r.communitySlug.toLowerCase().includes(q) ||
        r.reportedUserName.toLowerCase().includes(q) ||
        r.reporterEmail.toLowerCase().includes(q) ||
        r.messageContent.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [reports, reportFilter, reportSearch]);

  const filteredNameRequests = useMemo(() => {
    return nameRequests.filter((r) =>
      nameFilter === "all" ? true : r.status === nameFilter
    );
  }, [nameRequests, nameFilter]);

  const paletteCommands: PaletteCommand[] = useMemo(() => {
    const navCmds: PaletteCommand[] = visibleNav.map((n) => ({
      id: `nav-${n.id}`,
      label: n.label,
      group: n.group,
      onSelect: () => {
        setActiveTab(n.id);
        setMobileNavOpen(false);
      },
    }));
    return [
      ...navCmds,
      {
        id: "act-refresh",
        label: "Refresh Console Data",
        group: "Action",
        description: "Re-fetch overview metrics, reports, and reviews",
        onSelect: () => loadAll(),
      },
    ];
  }, [visibleNav, loadAll]);

  async function handleReportAction(
    id: string,
    action: "resolve" | "dismiss" | "delete_message",
    timeoutMins?: number
  ) {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        timeoutMinutes: timeoutMins ?? 0,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || "Failed to update report.", "error");
      return;
    }
    pushToast(
      action === "delete_message"
        ? timeoutMins
          ? `Message deleted and author timed out ${timeoutMins}m.`
          : "Reported message deleted."
        : `Report marked ${d.report?.status || action}.`,
      "success"
    );
    await loadAll();
  }

  async function handleBulkReports(
    action: "resolve" | "dismiss" | "delete_message"
  ) {
    const ids = Array.from(selectedReports);
    if (ids.length === 0) return;
    const res = await fetch("/api/admin/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, action }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || "Bulk action failed.", "error");
      return;
    }
    setSelectedReports(new Set());
    pushToast(`Processed ${d.count ?? ids.length} report(s).`, "success");
    await loadAll();
  }

  async function handleReviewName(id: string, action: "approve" | "reject") {
    const res = await fetch(`/api/admin/name-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        reviewNote: reviewNotes[id]?.trim() || "",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || "Could not review request.", "error");
      return;
    }
    pushToast(
      action === "approve"
        ? "Name change approved and applied."
        : "Name change rejected.",
      "success"
    );
    await loadAll();
  }

  async function handleSaveFilter(e: React.FormEvent) {
    e.preventDefault();
    setSavingFilter(true);
    try {
      const customWords = customWordsText
        .split(",")
        .map((w) => w.trim())
        .filter(Boolean);
      const allowedWords = allowedWordsText
        .split(",")
        .map((w) => w.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/moderation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: filterEnabled,
          action: filterAction,
          strikesBeforeTimeout: Number(strikesBeforeTimeout) || 2,
          timeoutMinutes: Number(timeoutMinutes) || 10,
          customWords,
          allowedWords,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        pushToast(d.error || "Failed to save filter settings.", "error");
        return;
      }
      pushToast("AutoMod & word filter settings saved.", "success");
    } finally {
      setSavingFilter(false);
    }
  }

  async function handleRunFilterTest() {
    if (!testInput.trim()) return;
    setTestingFilter(true);
    try {
      const res = await fetch("/api/admin/moderation/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: testInput,
          enabled: filterEnabled,
          action: filterAction,
          customWords: customWordsText
            .split(",")
            .map((w) => w.trim())
            .filter(Boolean),
          allowedWords: allowedWordsText
            .split(",")
            .map((w) => w.trim())
            .filter(Boolean),
        }),
      });
      const d = await res.json();
      if (res.ok) setTestResult(d);
    } finally {
      setTestingFilter(false);
    }
  }

  const currentNavLabel =
    visibleNav.find((n) => n.id === activeTab)?.label || "Console";
  const roleLabel = isPrimarySuperAdmin
    ? "Primary Super Admin"
    : isSuperAdmin
      ? "Super Admin"
      : isAdmin
        ? "Admin"
        : isGlobalMod
          ? "Moderator"
          : "Channel Mod";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
        <Link href="/" className="flex items-center gap-2">
          <img
            src="/portal-logo.png"
            alt="The Portal"
            className="h-7 w-7 object-contain dark:invert"
          />
          <div className="leading-tight">
            <p className="text-xs font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              The Portal
            </p>
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#5c8a73] dark:text-[#7fb399]">
              Command Console
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:bg-zinc-800 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const items = visibleNav.filter((n) => n.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                {group}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.Icon;
                  const active = activeTab === item.id;
                  const badge =
                    item.id === "reports"
                      ? openReportsCount
                      : item.id === "nameRequests"
                        ? pendingNamesCount
                        : 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition ${
                        active
                          ? "border-l-2 border-[#5c8a73] bg-[#5c8a73]/10 font-semibold text-zinc-950 dark:bg-[#5c8a73]/20 dark:text-zinc-50"
                          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-[#5c8a73] dark:text-[#7fb399]" : "text-zinc-400 dark:text-zinc-500"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badge > 0 && (
                        <span className="shrink-0 rounded-full bg-amber-600 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                          {badge > 99 ? "99+" : badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-900 font-mono text-[10px] font-bold text-white dark:bg-zinc-800 dark:text-zinc-100">
            <Shield className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {roleLabel}
            </p>
            <p className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              {adminEmail}
            </p>
          </div>
        </div>
        <Link
          href="/"
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Portal
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] text-[#111111] dark:bg-zinc-950 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-zinc-200 dark:border-zinc-800 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <div
        className={`fixed inset-0 z-40 lg:hidden ${
          mobileNavOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div
          className={`fixed inset-0 bg-black/35 transition-opacity duration-200 dark:bg-black/60 ${
            mobileNavOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setMobileNavOpen(false)}
        />
        <div
          className={`fixed inset-y-0 left-0 w-64 border-r border-zinc-200 bg-white transition-transform duration-200 ease-out dark:border-zinc-800 dark:bg-zinc-900 ${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebarContent}
        </div>
      </div>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Command Header */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                <span className="hidden sm:inline">Admin Console</span>
                <span className="hidden sm:inline">/</span>
                <span className="truncate text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  {currentNavLabel}
                </span>
              </div>
            </div>
            {overview?.siteConfig.readOnlyMode && (
              <span className="hidden items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300 sm:inline-flex">
                <Lock className="h-2.5 w-2.5" /> READ-ONLY
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-500 transition hover:border-zinc-300 hover:bg-white hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Quick Jump...</span>
              <kbd className="hidden rounded border border-zinc-200 bg-white px-1 py-0.2 font-mono text-[9px] text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-500 md:inline">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={loadAll}
              className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              title="Refresh data"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin text-[#5c8a73] dark:text-[#7fb399]" : ""}`}
              />
            </button>

            <span className="hidden rounded-md bg-zinc-900 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-white dark:bg-zinc-100 dark:text-zinc-950 sm:inline-block">
              {roleLabel}
            </span>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <div key={activeTab} className="animate-[tab-fade_0.16s_ease-out]">
            {activeTab === "overview" && isGlobalMod && (
              overview ? (
                <AdminOverviewView
                  data={overview}
                  isAdmin={isAdmin}
                  onNavigate={setActiveTab}
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-24 animate-pulse rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  ))}
                </div>
              )
            )}

            {activeTab === "analytics" && isGlobalMod && overview && (
              <AdminAnalyticsView data={overview} />
            )}

            {activeTab === "reports" && (
              <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800">
                      {(["open", "resolved", "dismissed", "all"] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setReportFilter(st);
                              setSelectedReports(new Set());
                            }}
                            className={`rounded px-3 py-1 capitalize transition ${
                              reportFilter === st
                                ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-900 dark:text-zinc-50"
                                : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                      <input
                        type="text"
                        value={reportSearch}
                        onChange={(e) => setReportSearch(e.target.value)}
                        placeholder="Search reports..."
                        className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                    </div>
                  </div>

                  {isGlobalMod && selectedReports.size > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs dark:border-amber-900/60 dark:bg-amber-950/40">
                      <span className="font-semibold text-amber-900 dark:text-amber-200">
                        {selectedReports.size} selected
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBulkReports("resolve")}
                        className="rounded bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:bg-zinc-900 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkReports("dismiss")}
                        className="rounded bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkReports("delete_message")}
                        className="ml-auto rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Delete Messages
                      </button>
                    </div>
                  )}
                </div>

                {filteredReports.length === 0 ? (
                  <div className="p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
                    No {reportFilter === "all" ? "" : reportFilter} reports
                    found.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredReports.map((r) => (
                      <div
                        key={r._id}
                        className="flex flex-wrap items-start gap-3 px-4 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                      >
                        {isGlobalMod && r.status === "open" && (
                          <input
                            type="checkbox"
                            checked={selectedReports.has(r._id)}
                            onChange={() =>
                              setSelectedReports((prev) => {
                                const next = new Set(prev);
                                if (next.has(r._id)) next.delete(r._id);
                                else next.add(r._id);
                                return next;
                              })
                            }
                            className="mt-1 h-3.5 w-3.5 accent-[#5c8a73]"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                              ::{r.communitySlug}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                r.status === "open"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  : r.status === "resolved"
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                              }`}
                            >
                              {r.status}
                            </span>
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {r.reportedUserName}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                              {new Date(r.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200">
                            {r.messageContent || "(empty message)"}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Reason:{" "}
                            <strong className="text-zinc-700 dark:text-zinc-200">{r.reason}</strong>{" "}
                            · Reported by {r.reporterEmail}
                            {r.resolvedBy ? ` · Handled by ${r.resolvedBy}` : ""}
                          </p>
                        </div>

                        {r.status === "open" && (
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleReportAction(r._id, "delete_message")
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
                            >
                              <Trash2 className="h-3 w-3" /> Delete Msg
                            </button>
                            {isGlobalMod && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleReportAction(r._id, "delete_message", 60)
                                }
                                className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                              >
                                Del + 60m
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleReportAction(r._id, "resolve")}
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReportAction(r._id, "dismiss")}
                              className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "nameRequests" && isAdmin && (
              <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
                  <div>
                    <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      Display Name Change Reviews
                    </h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Includes automatic prefix check against each student&apos;s
                      campus email to flag impersonation risk.
                    </p>
                  </div>
                  <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800">
                    {(["pending", "approved", "rejected", "all"] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setNameFilter(st)}
                          className={`rounded px-3 py-1 capitalize transition ${
                            nameFilter === st
                              ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-900 dark:text-zinc-50"
                              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {filteredNameRequests.length === 0 ? (
                  <div className="p-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
                    No {nameFilter === "all" ? "" : nameFilter} name change
                    requests.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredNameRequests.map((nr) => {
                      const prefixMatches = doesEmailPrefixMatchName(
                        nr.requestedName,
                        nr.user.email
                      );
                      return (
                        <div
                          key={nr._id}
                          className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                {nr.currentName}
                              </span>
                              <span className="text-zinc-400 dark:text-zinc-500">-&gt;</span>
                              <span className="rounded bg-[#5c8a73]/15 px-2 py-0.5 font-semibold text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]">
                                {nr.requestedName}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                  prefixMatches
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                }`}
                              >
                                {prefixMatches ? "EMAIL MATCH" : "PREFIX MISMATCH"}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                  nr.status === "pending"
                                    ? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                                    : nr.status === "approved"
                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                                }`}
                              >
                                {nr.status}
                              </span>
                            </div>
                            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {nr.user.email} · {nr.user.department || "GEN"}{" "}
                              &apos;{nr.user.batchYear?.slice(-2) || "27"}
                            </p>
                            {nr.reason && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                                Reason: {nr.reason}
                              </p>
                            )}
                            {nr.status !== "pending" && nr.reviewedByEmail && (
                              <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                                Reviewed by {nr.reviewedByEmail}
                                {nr.reviewNote ? ` (${nr.reviewNote})` : ""}
                              </p>
                            )}
                          </div>

                          {nr.status === "pending" && (
                            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                              <input
                                type="text"
                                value={reviewNotes[nr._id] || ""}
                                onChange={(e) =>
                                  setReviewNotes((prev) => ({
                                    ...prev,
                                    [nr._id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional note..."
                                className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 sm:w-44"
                              />
                              <button
                                type="button"
                                onClick={() => handleReviewName(nr._id, "approve")}
                                className="rounded-md bg-[#5c8a73] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661]"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewName(nr._id, "reject")}
                                className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === "content" && isGlobalMod && (
              <AdminContentView
                communities={overview?.communities ?? []}
                onToast={pushToast}
                onConfirm={setConfirmState}
                onRefreshOverview={loadAll}
              />
            )}

            {activeTab === "automod" && isGlobalMod && (
              <div className="grid gap-5 lg:grid-cols-3">
                <form
                  onSubmit={handleSaveFilter}
                  className="space-y-4 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        AutoMod Word Filter &amp; Timeouts
                      </h2>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Covers English, Hindi, and Hinglish terms with leetspeak
                        detection across posts, comments, live chat, and DMs.
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={filterEnabled}
                        onChange={(e) => setFilterEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#5c8a73]"
                      />
                      Enabled
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Action on Match
                      </label>
                      <select
                        value={filterAction}
                        onChange={(e) =>
                          setFilterAction(
                            e.target.value === "block" ? "block" : "censor"
                          )
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      >
                        <option value="censor">Censor (***)</option>
                        <option value="block">Block Submission</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Strikes Before Timeout
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={strikesBeforeTimeout}
                        onChange={(e) =>
                          setStrikesBeforeTimeout(Number(e.target.value) || 2)
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Timeout Duration (min)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10080}
                        value={timeoutMinutes}
                        onChange={(e) =>
                          setTimeoutMinutes(Number(e.target.value) || 10)
                        }
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Custom Blocked Words (comma separated)
                    </label>
                    <textarea
                      rows={3}
                      value={customWordsText}
                      onChange={(e) => setCustomWordsText(e.target.value)}
                      placeholder="Add extra campus-specific words..."
                      className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Allowlist Words (comma separated)
                    </label>
                    <textarea
                      rows={2}
                      value={allowedWordsText}
                      onChange={(e) => setAllowedWordsText(e.target.value)}
                      placeholder="Words that should never be flagged..."
                      className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingFilter}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#5c8a73] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingFilter ? "Saving..." : "Save Filter Settings"}
                  </button>
                </form>

                {/* Live Filter Tester */}
                <div className="space-y-3 self-start rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-[#5c8a73] dark:text-[#7fb399]" />
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      Live Filter Tester
                    </h3>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Dry-run any sample message against your current (even
                    unsaved) rules without issuing strikes.
                  </p>
                  <textarea
                    rows={3}
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    placeholder="Type sample text to test..."
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    disabled={testingFilter || !testInput.trim()}
                    onClick={handleRunFilterTest}
                    className="w-full rounded-md bg-zinc-900 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {testingFilter ? "Testing..." : "Run Dry Test"}
                  </button>

                  {testResult && (
                    <div
                      className={`rounded-md border p-3 text-xs ${
                        testResult.hasViolation
                          ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                      }`}
                    >
                      <p className="font-bold">
                        {testResult.hasViolation
                          ? `Flagged (${testResult.action.toUpperCase()})`
                          : "Clean (No Match)"}
                      </p>
                      {testResult.matchedWords.length > 0 && (
                        <p className="mt-1 font-mono text-[11px]">
                          Matched: {testResult.matchedWords.join(", ")}
                        </p>
                      )}
                      <p className="mt-1.5 rounded bg-white/80 px-2 py-1 text-[11px] text-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-200">
                        {testResult.cleanText}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "users" && isGlobalMod && (
              <AdminUsersView
                actorId={actorId}
                isAdmin={isAdmin}
                isSuperAdmin={isSuperAdmin}
                isPrimarySuperAdmin={isPrimarySuperAdmin}
                onToast={pushToast}
                onConfirm={setConfirmState}
                onRefreshOverview={loadAll}
              />
            )}

            {activeTab === "spaces" && isAdmin && (
              <AdminSpacesView
                communities={overview?.communities ?? []}
                onToast={pushToast}
                onConfirm={setConfirmState}
                onRefreshOverview={loadAll}
              />
            )}

            {activeTab === "emojis" && isAdmin && (
              <AdminEmojisView
                onToast={pushToast}
                onConfirm={setConfirmState}
                onRefreshOverview={loadAll}
              />
            )}

            {activeTab === "settings" && isAdmin && overview && (
              <AdminSiteControlsView
                key={overview.siteConfig.updatedAt ?? "default"}
                initialConfig={overview.siteConfig}
                onToast={pushToast}
                onRefreshOverview={loadAll}
              />
            )}

            {activeTab === "audit" && isGlobalMod && (
              <AdminAuditView isAdmin={isAdmin} />
            )}

            {activeTab === "health" && isAdmin && overview && (
              <AdminHealthView data={overview} onRefresh={loadAll} />
            )}
          </div>
        </main>
      </div>

      {/* Command Palette */}
      <AdminCommandPalette
        key={String(paletteOpen)}
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={paletteCommands}
        onJumpTab={setActiveTab}
      />

      {/* In-App Confirmation Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-[fade-in_0.12s_ease-out] dark:bg-black/70"
          onClick={() => !confirmBusy && setConfirmState(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-5 shadow-xl animate-[pop-in_0.14s_ease-out] dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  confirmState.danger
                    ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                    : "bg-[#5c8a73]/15 text-[#3d5e4d] dark:bg-[#5c8a73]/25 dark:text-[#9ed0b6]"
                }`}
              >
                {confirmState.danger ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  {confirmState.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {confirmState.description}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmState.onConfirm();
                  } finally {
                    setConfirmBusy(false);
                    setConfirmState(null);
                  }
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60 ${
                  confirmState.danger
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#5c8a73] hover:bg-[#4d7661]"
                }`}
              >
                {confirmBusy ? "Working..." : confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-lg animate-[slide-up-sheet_0.18s_ease-out] ${
              t.tone === "success"
                ? "border-emerald-200 bg-white text-emerald-800 dark:border-emerald-900/60 dark:bg-zinc-900 dark:text-emerald-300"
                : t.tone === "error"
                  ? "border-red-200 bg-white text-red-700 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-300"
                  : "border-zinc-200 bg-white text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
          >
            {t.tone === "success" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : t.tone === "error" ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
            ) : (
              <Shield className="h-3.5 w-3.5 shrink-0 text-[#5c8a73] dark:text-[#7fb399]" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
