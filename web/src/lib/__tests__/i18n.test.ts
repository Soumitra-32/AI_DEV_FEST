import { describe, expect, it } from "vitest";
import {
  formatBDT,
  formatCompactBDT,
  formatDate,
  formatDayMonth,
  formatNumber,
  formatPercent,
  parseAmount,
  translate,
} from "@/lib/i18n";
import { messages } from "@/lib/messages";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("copy", () => {
  it.each(Object.entries(messages))("%s has both languages with the same blanks", (_key, [bn, en]) => {
    expect(bn.trim()).not.toBe("");
    expect(en.trim()).not.toBe("");
    expect(placeholders(bn)).toEqual(placeholders(en));
  });

  it("fills in the blanks", () => {
    expect(translate("en", "home.asOfNamed", { name: "Rahim", date: "30 June" })).toContain("Rahim");
  });
});

describe("numbers", () => {
  it("groups digits and uses the reader's own", () => {
    expect(formatNumber(16330, "en")).toBe("16,330");
    expect(formatNumber(16330, "bn")).toBe("১৬,৩৩০");
    expect(formatNumber(1.849, "en", 2)).toBe("1.85");
  });

  it("puts the minus sign before the taka sign", () => {
    expect(formatBDT(-3628.4, "en")).toBe("−৳3,628");
    expect(formatBDT(-0.2, "en")).toBe("৳0");
  });

  it("shortens only large amounts", () => {
    expect(formatCompactBDT(9500, "en")).toBe("৳9,500");
    expect(formatCompactBDT(60000, "en")).toBe("৳60K");
    expect(formatCompactBDT(60000, "bn")).toBe("৳৬০ হাজার");
  });

  it("writes percentages", () => {
    expect(formatPercent(-12.34, "en", 1)).toBe("−12.3%");
  });
});

describe("dates", () => {
  it("names the month without shifting the day", () => {
    expect(formatDayMonth("2025-07-01", "en")).toBe("1 July");
    expect(formatDate("2025-06-30T23:59:00", "bn")).toBe("৩০ জুন ২০২৫");
  });

  it("leaves text it cannot read as it is", () => {
    expect(formatDate("soon", "en")).toBe("soon");
  });
});

describe("parseAmount", () => {
  it.each([
    ["30000", 30000],
    ["৳30,000", 30000],
    ["৩০,০০০", 30000],
    ["12.5", 12.5],
  ])("reads %s", (text, amount) => {
    expect(parseAmount(text)).toBe(amount);
  });

  it.each(["", "abc", "-5", "1e9", "5 lakh"])("refuses %j", (text) => {
    expect(parseAmount(text)).toBeNaN();
  });
});
