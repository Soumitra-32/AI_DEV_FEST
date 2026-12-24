import type { IconName } from "@/components/icons";
import type { MessageKey } from "./messages";

export interface NavItem {
  href: string;
  label: MessageKey;
  icon: IconName;
}

/** The four screens used most; on a phone they get their own tab. */
export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/", label: "nav.home", icon: "home" },
  { href: "/forecast", label: "nav.forecast", icon: "forecast" },
  { href: "/plan", label: "nav.plan", icon: "plan" },
  { href: "/spending", label: "nav.spending", icon: "spending" },
];

export const MORE_NAV: readonly NavItem[] = [
  { href: "/tips", label: "nav.tips", icon: "tips" },
  { href: "/health", label: "nav.health", icon: "health" },
  { href: "/signal", label: "nav.signal", icon: "signal" },
  { href: "/metrics", label: "nav.metrics", icon: "metrics" },
];
