"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "@/components/icons";
import { THEME_KEY } from "./theme";

type Theme = "light" | "dark";
const KEY = THEME_KEY;
const EVENT = "layer1-theme";

function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null; // storage blocked: follow the system
  }
}

function systemTheme(): Theme {
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// The theme in effect: the one picked here, else the system's.
function current(): Theme {
  return saved() ?? systemTheme();
}

function subscribe(onChange: () => void) {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", onChange);
  window.addEventListener(EVENT, onChange);
  // another tab picked one: apply it here too
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    const t = saved();
    if (t) document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    mq.removeEventListener("change", onChange);
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Switches the docs between light and dark. Until it's used, the docs follow the system. */
export function ThemeToggle() {
  // null on the server and while hydrating: the button renders without an icon until then
  const theme = useSyncExternalStore(subscribe, current, () => null);
  const next: Theme = theme === "dark" ? "light" : "dark";

  function toggle() {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // can't remember it; it still applies to this page
    }
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={next === "dark" ? "Switch to Dark Theme" : "Switch to Light Theme"}
      title={next === "dark" ? "Dark Theme" : "Light Theme"}
    >
      {theme === "dark" ? <Sun size={18} /> : theme === "light" ? <Moon size={18} /> : null}
    </button>
  );
}
