"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "the-portal-visited";

export function FirstVisitPreloader() {
  const [fading, setFading] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const isFirst =
      document.documentElement.getAttribute("data-first-visit") === "1";

    if (!isFirst) {
      const hideImmediately = setTimeout(() => setRemoved(true), 0);
      return () => clearTimeout(hideImmediately);
    }

    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }

    const fadeTimer = setTimeout(() => setFading(true), 1200);
    const hideTimer = setTimeout(() => {
      document.documentElement.removeAttribute("data-first-visit");
      setRemoved(true);
    }, 1700);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (removed) return null;

  return (
    <div
      id="portal-preloader"
      className={`fixed inset-0 z-[100] flex-col items-center justify-center bg-white transition-opacity duration-500 dark:bg-zinc-950 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      aria-label="Loading The Portal"
    >
      <div className="flex flex-col items-center">
        <img
          src="/portal-logo.png"
          alt="The Portal"
          className="h-48 w-48 animate-[logo-reveal_1.1s_ease-out_forwards] object-contain dark:invert sm:h-64 sm:w-64"
        />
        <span className="mt-4 text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          The Portal
        </span>
        <div className="mt-4 h-1 w-36 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full w-full origin-left animate-[preloader_1.2s_ease-out_forwards] bg-[#5c8a73]" />
        </div>
      </div>
    </div>
  );
}
