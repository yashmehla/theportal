"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, CheckCircle2 } from "lucide-react";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reset password.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      {done ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-9 w-9 text-[#5c8a73] dark:text-[#7fb399]" />
          <h1 className="mt-3 text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Password Updated
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Your password has been reset. You can now sign in to The Portal.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-md bg-[#5c8a73] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
          >
            Sign In on The Portal
          </Link>
        </div>
      ) : !token ? (
        <div className="text-center">
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Invalid Link</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            This password reset link is missing a token.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-[#5c8a73] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
          >
            Back to The Portal
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Set New Password</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Choose a new password for your account on The Portal.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
            </div>

            {error && (
              <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white hover:bg-[#4d7661] disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Reset Password"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] p-4 dark:bg-zinc-950">
      <Suspense
        fallback={
          <div className="rounded-lg border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Loading...
          </div>
        }
      >
        <ResetPasswordInner />
      </Suspense>
    </div>
  );
}
