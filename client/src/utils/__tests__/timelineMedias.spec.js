import { describe, it, expect } from "vitest";
import {
  dateOf,
  dayKey,
  dayNumber,
  dayOfNumber,
  farDate,
  isSameDate,
  readDateInput,
  segmentsOf,
  sortByDate,
} from "@/utils/timelineMedias.js";

describe("dateOf", () => {
  it("prefers the date on the timeline", () => {
    expect(
      dateOf({ date_timeline: "2026-01-02", $date_created: "2025-01-01" })
    ).toBe("2026-01-02");
  });
  it("falls back on the creation date", () => {
    expect(dateOf({ $date_created: "2025-01-01" })).toBe("2025-01-01");
  });
});

describe("dayNumber / dayOfNumber", () => {
  it("counts consecutive days across a daylight saving change", () => {
    const before = dayNumber(new Date(2026, 2, 28, 12));
    const after = dayNumber(new Date(2026, 2, 30, 12));
    expect(after - before).toBe(2);
  });
  it("goes back to the same local day, at midnight", () => {
    const day = new Date(2026, 10, 18, 15, 30);
    const back = dayOfNumber(dayNumber(day));
    expect(dayKey(back)).toBe("2026-11-18");
    expect(back.getHours()).toBe(0);
  });
  it("keeps years before 100", () => {
    const day = new Date(0);
    day.setFullYear(25, 0, 1);
    expect(dayOfNumber(dayNumber(day)).getFullYear()).toBe(25);
  });
});

describe("dayKey", () => {
  it("is empty for missing or invalid dates", () => {
    expect(dayKey(undefined)).toBe("");
    expect(dayKey("not a date")).toBe("");
  });
});

describe("sortByDate", () => {
  it("puts undated medias last", () => {
    const sorted = sortByDate([
      { $path: "c" },
      { $path: "b", $date_created: "2026-02-01" },
      { $path: "a", date_timeline: "2026-01-01" },
    ]);
    expect(sorted.map((m) => m.$path)).toEqual(["a", "b", "c"]);
  });
});

describe("farDate", () => {
  const medias = [
    { $path: "x", $date_created: "2026-01-01T00:00:00Z" },
    { $path: "y", $date_created: "2026-06-01T00:00:00Z" },
  ];
  it("is null close to the other medias", () => {
    expect(farDate("2030-01-01T00:00:00Z", medias)).toBe(null);
  });
  it("flags a mistyped year", () => {
    const far = farDate("0025-01-01T00:00:00Z", medias);
    expect(far.before).toBe(true);
    expect(far.year).toBe(25);
  });
  it("ignores the media being changed", () => {
    const far = farDate("2050-01-01T00:00:00Z", [medias[0]], "x", +new Date("2026-01-01"));
    expect(far.from_today).toBe(true);
  });
});

describe("readDateInput / isSameDate", () => {
  it("reads a datetime-local value", () => {
    expect(readDateInput("")).toBe("");
    expect(readDateInput("2026-11-18T14:32")).toMatch(/^2026-11-18T/);
  });
  it("treats dates less than a minute apart as the same", () => {
    expect(isSameDate("2026-01-01T00:00:00Z", "2026-01-01T00:00:30Z")).toBe(
      true
    );
    expect(isSameDate("2026-01-01T00:00:00Z", "2026-01-01T00:02:00Z")).toBe(
      false
    );
  });
});

describe("segmentsOf", () => {
  it("splits a day at each marker", () => {
    const segments = segmentsOf([
      { $path: "a" },
      { $path: "m", $type: "marker" },
      { $path: "b" },
    ]);
    expect(segments).toHaveLength(2);
    expect(segments[0].marker).toBeUndefined();
    expect(segments[1].marker.$path).toBe("m");
    expect(segments[1].medias.map((m) => m.$path)).toEqual(["b"]);
  });
  it("starts with the marker when the day begins with one", () => {
    const segments = segmentsOf([{ $path: "m", $type: "marker" }]);
    expect(segments).toHaveLength(1);
    expect(segments[0].marker.$path).toBe("m");
  });
});
