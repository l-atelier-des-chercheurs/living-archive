import { timeOf } from "@/utils/timelineMedias.js";

// "2026-03-01" at local midnight, or the end of that day
function localDay(date, end = false) {
  const [y, m, d] = String(date).slice(0, 10).split("-").map(Number);
  return end
    ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
    : new Date(y, m - 1, d).getTime();
}

// the phases with their times: [{ key, label, from, to, start, end }]
export function phasesWithTimes(phases = []) {
  return phases
    .map((phase, index) => ({
      ...phase,
      key: `${index}-${phase.from}`,
      start: localDay(phase.from),
      end: localDay(phase.to, true),
    }))
    .filter((p) => !isNaN(p.start) && !isNaN(p.end) && p.end >= p.start);
}

// from the first phase's start to the last one's end
export function phasesSpan(phases) {
  if (!phases.length) return null;
  return {
    start: Math.min(...phases.map((p) => p.start)),
    end: Math.max(...phases.map((p) => p.end)),
  };
}

// the medias dated within a range ({ start, end }, both included)
export function inRange(medias, range) {
  if (!range) return medias;
  return medias.filter((media) => {
    const time = timeOf(media);
    return !isNaN(time) && time >= range.start && time <= range.end;
  });
}

// the range covering some phases: from the earliest start to the latest end
export function rangeOfPhases(phases) {
  if (!phases.length) return null;
  return {
    start: Math.min(...phases.map((p) => p.start)),
    end: Math.max(...phases.map((p) => p.end)),
  };
}

// a time's place along the span, from 0 to 1
export function ratioIn(span, time) {
  if (!span || span.end <= span.start) return 0;
  return Math.max(0, Math.min(1, (time - span.start) / (span.end - span.start)));
}
