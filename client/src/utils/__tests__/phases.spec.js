import { describe, it, expect } from "vitest";
import {
  inRange,
  phasesSpan,
  phasesWithTimes,
  rangeOfPhases,
  ratioIn,
} from "@/utils/phases.js";

const phases = phasesWithTimes([
  { label: "A", from: "2025-03-01", to: "2025-10-01" },
  { label: "B", from: "2025-12-08", to: "2025-12-17" },
  { label: "broken", from: "nope", to: "2025-01-01" },
]);

describe("phasesWithTimes", () => {
  it("keeps valid phases, the last day included", () => {
    expect(phases.map((p) => p.label)).toEqual(["A", "B"]);
    expect(new Date(phases[1].end).getDate()).toBe(17);
    expect(new Date(phases[1].end).getHours()).toBe(23);
  });
});

describe("ranges", () => {
  it("spans from the first start to the last end", () => {
    expect(phasesSpan(phases)).toEqual({
      start: phases[0].start,
      end: phases[1].end,
    });
    expect(rangeOfPhases([phases[1]])).toEqual({
      start: phases[1].start,
      end: phases[1].end,
    });
    expect(phasesSpan([])).toBe(null);
  });
  it("keeps the medias dated within the range, by their timeline date", () => {
    const medias = [
      { $path: "in", date_timeline: "2025-12-17T20:00:00" },
      { $path: "out", $date_created: "2025-12-18T09:00:00" },
      { $path: "moved", $date_created: "2025-12-10", date_timeline: "2024-01-01" },
      { $path: "undated" },
    ];
    expect(inRange(medias, rangeOfPhases([phases[1]])).map((m) => m.$path)).toEqual([
      "in",
    ]);
    expect(inRange(medias, null)).toHaveLength(4);
  });
  it("places a time along the span", () => {
    const span = { start: 0, end: 100 };
    expect(ratioIn(span, 25)).toBe(0.25);
    expect(ratioIn(span, -5)).toBe(0);
    expect(ratioIn(span, 500)).toBe(1);
  });
});
