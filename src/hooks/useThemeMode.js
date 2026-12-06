'use client';

import { useState, useEffect, useCallback } from "react";
const THEME_MODE_STORAGE_KEY = "almiftah_ui_color_mode";
function getInitialColorMode() {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
  }
  return "light";
}
function useThemeMode() {
  const [colorMode, setColorMode] = useState(getInitialColorMode);
  useEffect(() => {
    const root = document.documentElement;
    if (colorMode === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", colorMode === "dark" ? "#0F0E1A" : "#1E1B4B");
    }
    try {
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, colorMode);
    } catch {
    }
  }, [colorMode]);
  const toggleColorMode = useCallback(() => {
    setColorMode((prev) => prev === "dark" ? "light" : "dark");
  }, []);
  return {
    colorMode,
    isDark: colorMode === "dark",
    setColorMode,
    toggleColorMode
  };
}
export {
  useThemeMode
};
