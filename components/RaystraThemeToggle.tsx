"use client";

import { useEffect, useState } from "react";

export type RaystraTheme = "cream" | "night";

function applyTheme(theme: RaystraTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.raystraTheme = theme;
  document.documentElement.style.colorScheme = theme === "night" ? "dark" : "light";
  try {
    window.localStorage.setItem("raystra-theme", theme);
  } catch {
    // Ignore storage errors in restricted contexts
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

  function selectTheme(next: RaystraTheme) {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div className="raystra-theme-toggle" role="group" aria-label="Color mode selector">
      <button
        type="button"
        aria-pressed={theme === "cream"}
        onClick={() => selectTheme("cream")}
        title="Cream Day Mode (Default)"
      >
        ☀ Cream
      </button>
      <button
        type="button"
        aria-pressed={theme === "night"}
        onClick={() => selectTheme("night")}
        title="Night Mode"
      >
        ☾ Night
      </button>
    </div>
  );
}