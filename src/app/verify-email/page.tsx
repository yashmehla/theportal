"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token ? "Verifying your email..." : "Missing verification token."
  );

  useEffect(() => {
    if (!token) return;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "Invalid or expired verification link.");
          return;
        }
        setStatus("success");
        setMessage(`Your email (${data.email}) is verified. You can now sign in.`);
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error while verifying email.");
      });
  }, [token]);

  return (
    <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center">
        {status === "success" ? (
          <CheckCircle2 className="h-8 w-8 text-[#5c8a73]" />
        ) : status === "error" ? (
          <AlertCircle className="h-8 w-8 text-red-600" />
        ) : (
          <img
            src="/portal-logo.png"
            alt="The Portal"
            className="h-10 w-10 object-contain"
          />
        )}
      </div>

      <h1 className="text-lg font-bold text-zinc-900">
        {status === "success"
          ? "Email Verified"
          : status === "error"
            ? "Verification Failed"
            : "Verifying Account"}
      </h1>
      <p className="mt-1.5 text-sm text-zinc-600">{message}</p>

      <Link
        href="/"
        className="mt-5 inline-block rounded-md bg-[#5c8a73] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
      >
        Go to The Portal
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] p-4">
      <Suspense
        fallback={
          <div className="rounded-lg border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
            Verifying...
          </div>
        }
      >
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}
