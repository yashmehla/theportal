"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { X, Lock, User as UserIcon } from "lucide-react";
import type { SessionUser } from "@/types/portal";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
}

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

export function ProfileModal({ open, onClose, user }: ProfileModalProps) {
  const { update } = useSession();
  const [tab, setTab] = useState<"profile" | "security">("profile");

  // Profile fields
  const [department, setDepartment] = useState(user.department ?? "General");
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  // Name change request fields
  const [nameRequest, setNameRequest] = useState<{
    _id: string;
    currentName: string;
    requestedName: string;
    reason: string;
    status: "pending" | "approved" | "rejected";
    reviewNote: string;
  } | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestedName, setRequestedName] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/profile/name-request")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && "request" in d) {
          setNameRequest(d.request);
        }
      })
      .catch(() => {});
  }, [open]);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwMsg, setPwMsg] = useState("");

  if (!open) return null;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProfileMsg("");
    setProfileErr("");
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department }),
      });
      if (res.ok) {
        await update({ department });
        window.location.reload();
      } else {
        const d = await res.json().catch(() => ({}));
        setProfileErr(d.error || "Failed to update profile.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitNameRequest() {
    if (!requestedName.trim() || submittingReq) return;
    setProfileErr("");
    setProfileMsg("");
    setSubmittingReq(true);
    try {
      const res = await fetch("/api/profile/name-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestedName: requestedName.trim(),
          reason: requestReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileErr(data.error || "Could not submit name change request.");
        return;
      }
      setNameRequest(data.request);
      setRequestOpen(false);
      setRequestedName("");
      setRequestReason("");
      setProfileMsg("Name change request submitted for admin review.");
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleCancelNameRequest() {
    setProfileErr("");
    setProfileMsg("");
    const res = await fetch("/api/profile/name-request", { method: "DELETE" });
    if (res.ok) {
      setNameRequest(null);
      setProfileMsg("Name change request cancelled.");
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError("");
    setPwMsg("");

    if (newPassword.length < 6) {
      setPwError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.error || "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMsg("Password updated successfully.");
    } finally {
      setPwSaving(false);
    }
  }

  async function handleSendResetEmail() {
    if (!user.email) return;
    setPwError("");
    setPwMsg("");
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwError(data.error || "Could not send reset email.");
      return;
    }
    setPwMsg(`Password reset link sent to ${user.email}.`);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-zinc-900 shadow-lg">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1.5 text-zinc-400 hover:bg-zinc-100"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-base font-bold text-zinc-950">Account Settings</h2>
        <p className="mt-0.5 text-xs text-zinc-500">{user.email}</p>

        <div className="mt-4 flex gap-4 border-b border-zinc-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`inline-flex items-center gap-1.5 pb-2 transition ${
              tab === "profile"
                ? "border-b-2 border-[#5c8a73] text-zinc-950"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <UserIcon className="h-3.5 w-3.5" />
            Profile
          </button>
          <button
            type="button"
            onClick={() => setTab("security")}
            className={`inline-flex items-center gap-1.5 pb-2 transition ${
              tab === "security"
                ? "border-b-2 border-[#5c8a73] text-zinc-950"
                : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Password & Security
          </button>
        </div>

        {tab === "profile" ? (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-zinc-700">
                  Display Name
                </label>
                {nameRequest?.status !== "pending" && (
                  <button
                    type="button"
                    onClick={() => setRequestOpen((v) => !v)}
                    className="text-[11px] font-semibold text-[#5c8a73] hover:underline"
                  >
                    {requestOpen ? "Close" : "Request Name Change"}
                  </button>
                )}
              </div>
              <input
                type="text"
                disabled
                value={user.name ?? ""}
                className="w-full cursor-not-allowed rounded-md border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-sm text-zinc-600"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Display names require admin review to prevent impersonation.
              </p>

              {nameRequest?.status === "pending" && (
                <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      Pending review:{" "}
                      <strong>{nameRequest.requestedName}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleCancelNameRequest}
                      className="font-semibold text-amber-800 underline hover:text-amber-950"
                    >
                      Cancel
                    </button>
                  </div>
                  {nameRequest.reason && (
                    <p className="mt-1 text-[11px] text-amber-800">
                      Reason: {nameRequest.reason}
                    </p>
                  )}
                </div>
              )}

              {nameRequest?.status === "rejected" && !requestOpen && (
                <div className="mt-2 rounded-md border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">
                  Last request ({nameRequest.requestedName}) was rejected
                  {nameRequest.reviewNote ? `: ${nameRequest.reviewNote}` : "."}
                </div>
              )}

              {requestOpen && nameRequest?.status !== "pending" && (
                <div className="mt-2 space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-2.5">
                  <input
                    type="text"
                    value={requestedName}
                    onChange={(e) => setRequestedName(e.target.value)}
                    placeholder="New display name"
                    maxLength={60}
                    className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#5c8a73] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={requestReason}
                    onChange={(e) => setRequestReason(e.target.value)}
                    placeholder="Reason for change (optional)"
                    maxLength={250}
                    className="w-full rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#5c8a73] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={submittingReq || requestedName.trim().length < 2}
                    onClick={handleSubmitNameRequest}
                    className="w-full rounded bg-[#5c8a73] py-1.5 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
                  >
                    {submittingReq ? "Submitting..." : "Submit for Admin Review"}
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 font-mono text-[11px] text-zinc-500">
                Detected Batch: {user.batchYear || "2027"} (from campus email)
              </p>
            </div>

            {profileErr && (
              <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">
                {profileErr}
              </p>
            )}

            {profileMsg && (
              <p className="rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {profileMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-2 w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Leave blank if signed up with Google"
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none"
              />
            </div>

            {pwError && (
              <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">
                {pwError}
              </p>
            )}
            {pwMsg && (
              <p className="rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {pwMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={pwSaving}
              className="w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:opacity-60"
            >
              {pwSaving ? "Updating..." : "Update Password"}
            </button>

            <div className="border-t border-zinc-100 pt-2.5 text-center">
              <button
                type="button"
                onClick={handleSendResetEmail}
                className="text-xs font-medium text-[#5c8a73] hover:underline"
              >
                Forgot current password? Email me a reset link
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
