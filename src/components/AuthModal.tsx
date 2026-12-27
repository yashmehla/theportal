"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  googleEnabled: boolean;
  allowedDomain: string | null;
  initialMode?: "login" | "register";
}

const DEPARTMENTS = ["CSE", "IT", "ECE", "ME", "CE", "BBA/MBA", "Faculty"];

export function AuthModal({
  open,
  onClose,
  googleEnabled,
  allowedDomain,
  initialMode = "login",
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register" | "forgot">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("CSE");
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setLoading(true);

    try {
      if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not send reset email.");
          setLoading(false);
          return;
        }
        setInfoMsg(
          "If an account exists for that email, a password reset link has been sent."
        );
        setLoading(false);
        return;
      }

      if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            password,
            department,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Registration failed.");
          setLoading(false);
          return;
        }
        if (data.requiresVerification) {
          setPendingVerifyEmail(email.trim().toLowerCase());
          setLoading(false);
          return;
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(
          allowedDomain
            ? `Invalid credentials, unverified email, or not on @${allowedDomain}.`
            : "Invalid email, password, or unverified email."
        );
        setLoading(false);
        return;
      }

      window.location.reload();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!pendingVerifyEmail) return;
    setInfoMsg("");
    await fetch("/api/auth/verify-email", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: pendingVerifyEmail }),
    });
    setInfoMsg("Verification email resent. Check your inbox.");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 dark:bg-black/70">
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-zinc-200 bg-white p-6 text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {pendingVerifyEmail ? (
          <div className="py-2 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-[#5c8a73] dark:text-[#7fb399]" />
            <h2 className="mt-3 text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Check your inbox
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              We sent a verification link to{" "}
              <strong className="text-zinc-900 dark:text-zinc-200">{pendingVerifyEmail}</strong>. Click the link to activate
              your account before signing in.
            </p>
            {infoMsg && (
              <p className="mt-3 rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                {infoMsg}
              </p>
            )}
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleResendVerification}
                className="w-full rounded-md border border-zinc-300 bg-white py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingVerifyEmail("");
                  setMode("login");
                }}
                className="w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
              >
                Back to Log In
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                {mode === "login"
                  ? "Log in to The Portal"
                  : mode === "register"
                    ? "Join The Portal"
                    : "Reset your password"}
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {mode === "login"
                  ? "Sign in to post, vote, comment, and chat."
                  : mode === "register"
                    ? "Create your campus account with your JMIT email."
                    : "Enter your account email and we will send a reset link."}
              </p>
              {allowedDomain && mode !== "forgot" && (
                <div className="mt-3 flex items-center gap-2 rounded-md border border-[#d1b0b3] bg-[#d1b0b3]/15 px-3 py-2 text-xs text-zinc-800 dark:border-[#d1b0b3]/30 dark:bg-[#d1b0b3]/10 dark:text-zinc-200">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#5c8a73] dark:text-[#7fb399]" />
                  <span>
                    Restricted to <strong>@{allowedDomain}</strong> addresses.
                  </span>
                </div>
              )}
            </div>

            {googleEnabled && mode !== "forgot" && (
              <>
                <button
                  type="button"
                  onClick={() => signIn("google")}
                  className="flex w-full items-center justify-center gap-2.5 rounded-md border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="my-4 flex items-center gap-3 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                  <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  <span>OR</span>
                  <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ankit Sharma"
                        className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Department
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
                      Your batch year is detected automatically from your JMIT
                      email.
                    </p>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      allowedDomain ? `you@${allowedDomain}` : "you@jmit.ac.in"
                    }
                    className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                </div>
              </div>

              {mode !== "forgot" && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Password
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setInfoMsg("");
                          setMode("forgot");
                        }}
                        className="text-[11px] font-medium text-[#5c8a73] hover:underline dark:text-[#7fb399]"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#5c8a73] focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
                    />
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </p>
              )}

              {infoMsg && (
                <p className="rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {infoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-[#5c8a73] py-2 text-xs font-semibold text-white transition hover:bg-[#4d7661] disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Log In"
                    : mode === "register"
                      ? "Create Account"
                      : "Send Reset Link"}
              </button>

              {mode === "register" && (
                <p className="text-center text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                  By creating an account, you agree to the{" "}
                  <Link href="/terms" className="underline hover:text-zinc-600 dark:hover:text-zinc-300">
                    Terms &amp; Conditions
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/privacy"
                    className="underline hover:text-zinc-600 dark:hover:text-zinc-300"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              )}
            </form>

            <p className="mt-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {mode === "login"
                ? "New to The Portal?"
                : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setInfoMsg("");
                  setMode(mode === "login" ? "register" : "login");
                }}
                className="font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]"
              >
                {mode === "login" ? "Sign Up" : "Log In"}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
