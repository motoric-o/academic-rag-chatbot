import { useCallback, useState } from "react";
import { smoothSwap } from "./motion";

export type Theme = "light" | "dark";

const THEME_COLOR: Record<Theme, string> = {
  light: "#f2f4f8",
  dark: "#090b10",
};

/**
 * Light/dark theme stored in localStorage("theme"). index.html applies the
 * class before first paint (no flash); this hook toggles it with a cross-fade
 * and syncs <meta name="theme-color"> in the same tick.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  const toggle = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    smoothSwap(() => {
      document.documentElement.classList.toggle("dark", next === "dark");
      const meta = document.querySelector('meta[name="theme-color"]');
      meta?.setAttribute("content", THEME_COLOR[next]);
      setTheme(next);
    }, "theme");
    try {
      localStorage.setItem("theme", next);
    } catch {
      // ponytail: private mode / blocked storage → theme just isn't remembered.
    }
  }, [theme]);

  return { theme, toggle };
}
