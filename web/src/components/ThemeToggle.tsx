"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useDeviceEntry } from "@/lib/device-store";
import { DARK_QUERY, themeEntry } from "@/lib/theme";
import Icon from "./icons";
import { useLanguage } from "./Language";

function watchDevice(notify: () => void) {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export default function ThemeToggle() {
  const { tr } = useLanguage();
  const [saved, setTheme] = useDeviceEntry(themeEntry);
  const deviceIsDark = useSyncExternalStore(
    watchDevice,
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
  const dark = saved === null ? deviceIsDark : saved === "dark";

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  return (
    <button
      type="button"
      className="btn w-11 px-0"
      aria-label={tr(dark ? "theme.light" : "theme.dark")}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Icon name={dark ? "sun" : "moon"} size={18} />
    </button>
  );
}
