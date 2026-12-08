import { describe, expect, it } from "vitest";
import { nevadaCourtHolidayOn, nevadaCourtHolidays } from "@/lib/court-holidays";

describe("nevadaCourtHolidays", () => {
  it("matches the Eighth and Second Judicial District 2026 holiday calendars", () => {
    expect(nevadaCourtHolidays(2026).map((h) => h.date)).toEqual([
      "2026-01-01",
      "2026-01-19",
      "2026-02-16",
      "2026-05-25",
      "2026-06-19",
      "2026-07-03",
      "2026-09-07",
      "2026-10-30",
      "2026-11-11",
      "2026-11-26",
      "2026-11-27",
      "2026-12-25",
    ]);
  });

  it("includes Nevada Day and Family Day, not Cesar Chavez Day or Lincoln's Birthday", () => {
    const names = nevadaCourtHolidays(2027).map((h) => h.name);
    expect(names).toContain("Nevada Day");
    expect(names).toContain("Family Day");
    expect(names.some((n) => /Chavez|Lincoln|Columbus/.test(n))).toBe(false);
  });

  it("observes Saturday holidays on Friday and Sunday holidays on Monday", () => {
    // 2027: Juneteenth is Saturday, Christmas is Saturday; 2028: New Year's is Saturday.
    expect(nevadaCourtHolidayOn("2027-06-18")?.name).toBe("Juneteenth");
    expect(nevadaCourtHolidayOn("2027-12-24")?.name).toBe("Christmas Day");
    expect(nevadaCourtHolidayOn("2027-12-31")?.name).toBe("New Year's Day");
    // 2033: Juneteenth is Sunday → Monday the 20th.
    expect(nevadaCourtHolidayOn("2033-06-20")?.name).toBe("Juneteenth");
  });

  it("puts Nevada Day on the last Friday in October", () => {
    expect(nevadaCourtHolidays(2027).find((h) => h.name === "Nevada Day")?.date).toBe(
      "2027-10-29"
    );
    expect(nevadaCourtHolidayOn("2026-10-31")).toBeUndefined();
  });
});
