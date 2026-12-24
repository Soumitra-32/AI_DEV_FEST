import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { HEALTH_BANDS } from "@/lib/health-bands";

it("starts each band where the backend does", () => {
  const source = readFileSync(path.resolve(process.cwd(), "../backend/rules/health_score.py"), "utf8");
  const block = /^BANDS\b[^=]*= \(\n([\s\S]*?)^\)/m.exec(source)?.[1] ?? "";
  const backend = [...block.matchAll(/\((\d+), "(\w+)"\)/g)].map(([, from, band]) => ({ band, from: Number(from) }));
  expect([...HEALTH_BANDS].reverse()).toEqual(backend);
});
