import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { formatPhMobile, normalizePhMobile, toE164 } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { generateReference, normalizeReference, REFERENCE_PATTERN } from "@/lib/reference";
import { nextStatus, timelineState, timelineSteps } from "@/lib/status";
import { addDays, dayOfWeek, isValidYmd, manilaDateString, manilaStartOfDay, startOfWeek } from "@/lib/time";
import { renderTemplate, textToHtmlEmail } from "@/lib/notifications/templates";
import { formatPeso, toCents } from "@/lib/money";

describe("PH mobile numbers", () => {
  it.each([
    ["09957728535", "09957728535"],
    ["0995 772 8535", "09957728535"],
    ["+639957728535", "09957728535"],
    ["639957728535", "09957728535"],
    ["9957728535", "09957728535"],
    ["(0995) 772-8535", "09957728535"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizePhMobile(input)).toBe(expected);
  });
  it.each(["0295772853", "12345", "0895772853", "099577285351", "abc"])("rejects %s", (input) => {
    expect(normalizePhMobile(input)).toBeNull();
  });
  it("formats", () => {
    expect(formatPhMobile("09957728535")).toBe("0995 772 8535");
    expect(toE164("09957728535")).toBe("+639957728535");
  });
});

describe("booking references", () => {
  it("uses the Manila date and the allowed alphabet", () => {
    // 2026-12-16 20:00 UTC is 2026-12-17 04:00 in Manila
    const ref = generateReference(new Date("2026-12-16T20:00:00Z"));
    expect(ref).toMatch(/^DK-261217-[2-9A-HJKMNP-Z]{4}$/);
    expect(REFERENCE_PATTERN.test(ref)).toBe(true);
  });
  it("is reasonably unique", () => {
    const set = new Set(Array.from({ length: 2000 }, () => generateReference()));
    expect(set.size).toBeGreaterThan(1990);
  });
  it("normalizes user input", () => {
    expect(normalizeReference(" dk-261216-7kq4 ")).toBe("DK-261216-7KQ4");
  });
});

describe("Asia/Manila time helpers", () => {
  it("computes the Manila calendar date", () => {
    expect(manilaDateString(new Date("2026-12-16T15:59:00Z"))).toBe("2026-12-16");
    expect(manilaDateString(new Date("2026-12-16T16:00:00Z"))).toBe("2026-12-17");
  });
  it("computes start of day", () => {
    expect(manilaStartOfDay("2026-12-17").toISOString()).toBe("2026-12-16T16:00:00.000Z");
  });
  it("handles calendar math", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayOfWeek("2026-12-16")).toBe(3);
    expect(startOfWeek("2026-12-20")).toBe("2026-12-14");
    expect(isValidYmd("2026-02-30")).toBe(false);
    expect(isValidYmd("2028-02-29")).toBe(true);
  });
});

describe("order status timeline", () => {
  const full = { pickupRequired: true, deliveryRequired: true };
  const dropOff = { pickupRequired: false, deliveryRequired: false };

  it("omits pickup and delivery steps when not requested", () => {
    const steps = timelineSteps(dropOff);
    expect(steps).not.toContain("PICKED_UP");
    expect(steps).not.toContain("OUT_FOR_DELIVERY");
    expect(steps).not.toContain("CANCELLED");
  });
  it("marks done/current/upcoming", () => {
    const t = timelineState("WASHING", full);
    expect(t.find((s) => s.status === "PICKED_UP")?.state).toBe("done");
    expect(t.find((s) => s.status === "WASHING")?.state).toBe("current");
    expect(t.find((s) => s.status === "COMPLETED")?.state).toBe("upcoming");
  });
  it("marks everything done when completed", () => {
    expect(timelineState("COMPLETED", full).every((s) => s.state === "done")).toBe(true);
  });
  it("suggests the next status", () => {
    expect(nextStatus("CONFIRMED", full)).toBe("SCHEDULED_FOR_PICKUP");
    expect(nextStatus("CONFIRMED", dropOff)).toBe("WASHING");
    expect(nextStatus("READY_FOR_COLLECTION", dropOff)).toBe("COMPLETED");
    expect(nextStatus("COMPLETED", full)).toBeNull();
  });
});

describe("CSV export", () => {
  it("escapes quotes, commas and newlines", () => {
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });
  it("neutralizes spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+639957728535")).toBe("'+639957728535");
    expect(csvCell("-12.50")).toBe("-12.50");
  });
  it("adds a BOM and CRLF rows", () => {
    expect(toCsv(["a", "b"], [[1, null]])).toBe("﻿a,b\r\n1,\r\n");
  });
});

describe("notification templates", () => {
  it("renders placeholders", () => {
    expect(renderTemplate("Hi {{customerName}}, ref {{ reference }} {{unknown}}", { customerName: "Ana", reference: "DK-1" })).toBe("Hi Ana, ref DK-1 ");
  });
  it("escapes HTML in emails", () => {
    const html = textToHtmlEmail("<script>x</script>", "Shop & Co");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Shop &amp; Co");
  });
});

describe("rate limiter", () => {
  it("blocks after the limit within the window", () => {
    const key = `t-${Math.random()}`;
    const now = 1_000_000;
    expect(rateLimit(key, 2, 1000, now).allowed).toBe(true);
    expect(rateLimit(key, 2, 1000, now).allowed).toBe(true);
    const third = rateLimit(key, 2, 1000, now);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBe(1);
    expect(rateLimit(key, 2, 1000, now + 1001).allowed).toBe(true);
  });
});

describe("money", () => {
  it("formats pesos", () => {
    expect(formatPeso(1234.5)).toBe("₱1,234.50");
    expect(toCents("10.005")).toBe(1001);
  });
});
