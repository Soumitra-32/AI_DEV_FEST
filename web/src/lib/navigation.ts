import type { IconName } from "@/components/icons";
import type { MessageKey } from "./messages";

export interface NavItem {
  href: string;
  label: MessageKey;
}

/** The four screens used most; on a phone they get their own tab. */
export const PRIMARY_NAV: readonly (NavItem & { icon: IconName })[] = [
  { href: "/", label: "nav.home", icon: "home" },
  { href: "/forecast", label: "nav.forecast", icon: "forecast" },
  { href: "/plan", label: "nav.plan", icon: "plan" },
  { href: "/spending", label: "nav.spending", icon: "spending" },
];

export const MORE_NAV: readonly NavItem[] = [
  { href: "/tips", label: "nav.tips" },
  { href: "/health", label: "nav.health" },
  { href: "/signal", label: "nav.signal" },
  { href: "/metrics", label: "nav.metrics" },
];
