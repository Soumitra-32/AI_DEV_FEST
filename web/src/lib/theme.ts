import type { DeviceEntry } from "./device-store";

export type Theme = "light" | "dark";

/** Nothing saved means: follow the device. */
export const themeEntry: DeviceEntry<Theme> = {
  key: "shonchoy_theme",
  parse: (raw) => (raw === "light" || raw === "dark" ? raw : null),
};

export const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Runs in `<head>` before the first paint, so a dark page never flashes white. */
export const THEME_SCRIPT = `(function(){var t;try{t=JSON.parse(localStorage.getItem("${themeEntry.key}"))}catch(e){}
if(t!=="light"&&t!=="dark")t=matchMedia("${DARK_QUERY}").matches?"dark":"light";
document.documentElement.dataset.theme=t})()`;
