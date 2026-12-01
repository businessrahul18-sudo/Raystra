"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type RaystraTheme = "cream" | "night";

function applyTheme(theme: RaystraTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.raystraTheme = theme;
  document.documentElement.style.colorScheme = theme === "night" ? "dark" : "light";
  try {
    window.localStorage.setItem("raystra-theme", theme);
  } catch {
    // Ignore storage access errors
  }
}

export default function RaystraThemeToggle() {
  const [theme, setTheme] = useState<RaystraTheme>("cream");

  useEffect(() => {
    let initial: RaystraTheme = "cream";
    try {
      const saved = window.localStorage.getItem("raystra-theme");
      if (saved === "night" || saved === "cream") {
        initial = saved;
      }
    } catch {
      initial = "cream";
    }
    setTheme(initial);
    applyTheme(initial);
  }, []);

  function toggleTheme() {
    const next: RaystraTheme = theme === "cream" ? "night" : "cream";
    setTheme(next);
    applyTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="raystra-theme-icon-btn"
      aria-label={theme === "cream" ? "Switch to Night mode" : "Switch to Cream Day mode"}
      title={theme === "cream" ? "Switch to Night mode" : "Switch to Cream Day mode"}
    >
      {theme === "cream" ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}