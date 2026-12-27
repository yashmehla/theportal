export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "the-portal-theme";
export const LIGHT_THEME_COLOR = "#ffffff";
export const DARK_THEME_COLOR = "#09090b";

export function normalizeThemePreference(value: unknown): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return "system";
}

export function getSystemIsDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  return getSystemIsDark() ? "dark" : "light";
}

export function readStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    return normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

export function writeStoredThemePreference(pref: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage restrictions
  }
}

export function syncThemeColorMeta(resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const color = resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  const existing = document.querySelectorAll('meta[name="theme-color"]');
  if (existing.length === 0) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    meta.setAttribute("data-theme-managed", "1");
    document.head.appendChild(meta);
    return;
  }
  existing.forEach((node) => {
    const meta = node as HTMLMetaElement;
    if (!meta.hasAttribute("media")) {
      meta.content = color;
    } else if (
      (meta.getAttribute("media") || "").includes("dark") &&
      resolved === "dark"
    ) {
      meta.content = DARK_THEME_COLOR;
    } else if (
      (meta.getAttribute("media") || "").includes("light") &&
      resolved === "light"
    ) {
      meta.content = LIGHT_THEME_COLOR;
    } else {
      // Keep non-matching media meta aligned when user explicitly overrides OS theme
      meta.content = color;
    }
  });
}

export function applyThemeToDocument(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.setAttribute("data-theme-pref", pref);
    root.style.colorScheme = resolved;
    syncThemeColorMeta(resolved);
  }
  return resolved;
}
