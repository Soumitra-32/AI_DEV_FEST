import type { HealthBand } from "./api-types";

/** Where each band starts. The API sends only the band reached, so these repeat `BANDS` in backend/rules/health_score.py. */
export const HEALTH_BANDS: readonly { band: HealthBand; from: number }[] = [
  { band: "Fragile", from: 0 },
  { band: "Building", from: 30 },
  { band: "Steady", from: 55 },
  { band: "Strong", from: 80 },
];
