"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { X } from "lucide-react";
import type { SessionUser } from "@/types/portal";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
}

const DEPARTMENTS = ["General", "CSE", "IT", "ECE", "ME", "CE", "BBA/MBA", "Faculty"];

export function ProfileModal({ open, onClose, user }: ProfileModalProps) {
  const { update } = useSession();
  const [name, setName] = useState(user.name ?? "");
  const [department, setDepartment] = useState(user.department ?? "General");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, department }),
      });
      if (res.ok) {
        await update({ name, department });
        window.location.reload();
      }
    } finally {
      setSaving(false);
    }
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

        <h2 className="text-base font-bold">Campus Profile</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Your department and batch appear next to your posts and comments.
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Display Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none"
            />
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

          <button
            type="submit"
            disabled={saving}
            className="mt-2 w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
