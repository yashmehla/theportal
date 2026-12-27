"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSession } from "next-auth/react";
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  normalizeThemePreference,
  readStoredThemePreference,
  resolveTheme,
  writeStoredThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (
    pref: ThemePreference,
    options?: { persistRemote?: boolean }
  ) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: "system",
  resolvedTheme: "light",
  setPreference: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status, update } = useSession();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const syncedUserIdRef = useRef<string | null>(null);
  const updatingRemoteRef = useRef(false);

  // Sync client state with pre-hydration DOM/storage on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      const stored = readStoredThemePreference();
      const resolved = applyThemeToDocument(stored);
      setPreferenceState(stored);
      setResolvedTheme(resolved);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Follow OS theme changes when preference is "system"
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (preference === "system") {
        const resolved = applyThemeToDocument("system");
        setResolvedTheme(resolved);
      }
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [preference]);

  // Keep tabs in sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return;
      const next = normalizeThemePreference(e.newValue);
      const resolved = applyThemeToDocument(next);
      setPreferenceState(next);
      setResolvedTheme(resolved);
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Pull user's saved DB preference once per signed-in user session
  useEffect(() => {
    if (status === "unauthenticated") {
      syncedUserIdRef.current = null;
      return;
    }
    if (status !== "authenticated" || !session?.user?.id) return;
    if (updatingRemoteRef.current) return;
    if (syncedUserIdRef.current === session.user.id) return;

    syncedUserIdRef.current = session.user.id;
    const raw = (session.user as { themePreference?: unknown }).themePreference;
    if (raw === "light" || raw === "dark" || raw === "system") {
      const pref = normalizeThemePreference(raw);
      writeStoredThemePreference(pref);
      const resolved = applyThemeToDocument(pref);
      const timer = setTimeout(() => {
        setPreferenceState(pref);
        setResolvedTheme(resolved);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [status, session]);

  const setPreference = useCallback(
    async (
      pref: ThemePreference,
      options: { persistRemote?: boolean } = {}
    ) => {
      const normalized = normalizeThemePreference(pref);
      writeStoredThemePreference(normalized);
      const resolved = applyThemeToDocument(normalized);
      setPreferenceState(normalized);
      setResolvedTheme(resolved);

      const shouldPersist =
        options.persistRemote !== false && status === "authenticated";
      if (!shouldPersist) return;

      updatingRemoteRef.current = true;
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ themePreference: normalized }),
        });
        if (res.ok) {
          await update({ themePreference: normalized });
        }
      } catch {
        // Local theme already applied; ignore transient network failure
      } finally {
        updatingRemoteRef.current = false;
      }
    },
    [status, update]
  );

  // Fallback derived value if state hasn't hydrated yet
  const effectiveResolved =
    preference === "system" ? resolvedTheme : resolveTheme(preference);

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme: effectiveResolved,
        setPreference,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
