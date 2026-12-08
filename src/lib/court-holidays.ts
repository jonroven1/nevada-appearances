/**
 * Nevada judicial holidays. Nevada state courts (district, justice, municipal)
 * close on the legal holidays in NRS 236.015 (see NRS 1.130). Federal courts
 * in Nevada follow the federal calendar instead (which adds Columbus Day and
 * does not observe Nevada Day or Family Day).
 *
 * A fixed-date holiday falling on Saturday is observed the Friday before; on
 * Sunday, the Monday after (NRS 236.015(3)).
 */

export interface CourtHoliday {
  name: string;
  /** Observed date, YYYY-MM-DD. */
  date: string;
}

function iso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** nth weekday (0 = Sunday) of a month; n = -1 for the last one. */
function nthWeekday(year: number, monthIndex: number, weekday: number, n: number): number {
  if (n > 0) {
    const first = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
    return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  }
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const lastWeekday = new Date(Date.UTC(year, monthIndex, lastDay)).getUTCDay();
  return lastDay - ((lastWeekday - weekday + 7) % 7);
}

function observedFixed(year: number, monthIndex: number, day: number): string {
  const d = new Date(Date.UTC(year, monthIndex, day));
  const dow = d.getUTCDay();
  if (dow === 6) d.setUTCDate(d.getUTCDate() - 1);
  if (dow === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function nevadaCourtHolidays(year: number): CourtHoliday[] {
  const thanksgiving = nthWeekday(year, 10, 4, 4);
  return [
    { name: "New Year's Day", date: observedFixed(year, 0, 1) },
    { name: "Martin Luther King Jr. Day", date: iso(year, 0, nthWeekday(year, 0, 1, 3)) },
    { name: "Presidents' Day (Washington's Birthday)", date: iso(year, 1, nthWeekday(year, 1, 1, 3)) },
    { name: "Memorial Day", date: iso(year, 4, nthWeekday(year, 4, 1, -1)) },
    { name: "Juneteenth", date: observedFixed(year, 5, 19) },
    { name: "Independence Day", date: observedFixed(year, 6, 4) },
    { name: "Labor Day", date: iso(year, 8, nthWeekday(year, 8, 1, 1)) },
    { name: "Nevada Day", date: iso(year, 9, nthWeekday(year, 9, 5, -1)) },
    { name: "Veterans Day", date: observedFixed(year, 10, 11) },
    { name: "Thanksgiving Day", date: iso(year, 10, thanksgiving) },
    { name: "Family Day", date: iso(year, 10, thanksgiving + 1) },
    { name: "Christmas Day", date: observedFixed(year, 11, 25) },
  ];
}

/** Holiday observed on a YYYY-MM-DD date (Pacific calendar day), if any. */
export function nevadaCourtHolidayOn(isoDate: string): CourtHoliday | undefined {
  const year = Number(isoDate.slice(0, 4));
  if (!Number.isInteger(year)) return undefined;
  // Jan 1 of next year can be observed on Dec 31.
  return [...nevadaCourtHolidays(year), ...nevadaCourtHolidays(year + 1)].find(
    (h) => h.date === isoDate
  );
}
