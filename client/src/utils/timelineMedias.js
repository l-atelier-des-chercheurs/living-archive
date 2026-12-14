// Dates of a folder's medias on the timeline (TimelineView.vue), the import
// window (UploadFilesModal.vue) and a media's window (TimelineDateField.vue).
// Ported from Les Cahiers du Studio v3 (client-vue3/src/medias.js).

// where a media sits in time: its date on the timeline, or when it was made
export function dateOf(media) {
  return media?.date_timeline || media?.$date_created;
}

export function timeOf(media) {
  const time = +new Date(dateOf(media));
  return isNaN(time) ? NaN : time;
}

// oldest first, as on the timeline; undated medias last
export function sortByDate(medias) {
  return [...medias].sort((a, b) => {
    const ta = timeOf(a);
    const tb = timeOf(b);
    if (isNaN(ta)) return isNaN(tb) ? 0 : 1;
    if (isNaN(tb)) return -1;
    return ta - tb;
  });
}

// the local day: "2026-11-18"
export function dayKey(date) {
  if (date === undefined || date === null || date === "") return "";
  const d = new Date(date);
  if (isNaN(d)) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// A local day as a number of days, to count the empty days between two
// days with medias rather than build each of them: one media dated 1970
// by mistake meant 20 000 days, and seconds of work at each change.
// set(UTC)FullYear, and not Date.UTC, for years before 100
const DAY_MS = 24 * 60 * 60 * 1000;
export function dayNumber(date) {
  const d = new Date(date);
  const utc = new Date(0);
  utc.setUTCFullYear(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round(utc / DAY_MS);
}
// back to that day, at local midnight
export function dayOfNumber(n) {
  const utc = new Date(n * DAY_MS);
  const day = new Date(0);
  day.setFullYear(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  day.setHours(0, 0, 0, 0);
  return day;
}

// a datetime-local field's value: its date, as ISO; "" when empty or not a
// date
export function readDateInput(value) {
  const date = new Date(value);
  return !value || isNaN(date) ? "" : date.toISOString();
}

// datetime-local wants the local time, without zone
export function toInputValue(date) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d)) return "";
  return new Date(d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

// two dates closer than this are the same one (seconds are not shown)
const SAME_DATE_MS = 60 * 1000;
export function isSameDate(a, b) {
  return !!a && !!b && Math.abs(new Date(a) - new Date(b)) < SAME_DATE_MS;
}

// A date typed far from a folder's medias is confirmed before it is saved:
// a mistyped year (25 for 2025: a marker 2000 years before the others).
// Once a media is there, the next ones from that time are no longer far.
// Far: more than FAR_YEARS before its first media or after its last; from
// today in an empty folder. The media whose date changes doesn't count.
// Asked when saving, not at each change: typed one digit at a time, 2025
// goes through 0002, 0020 and 0202.
const FAR_YEARS = 10;
const YEAR_MS = 365.25 * DAY_MS;
// null when close; else { year, years, before, from_today }
export function farDate(date, medias = [], except_path = "", now = Date.now()) {
  const time = +new Date(date);
  if (!date || isNaN(time)) return null;
  const times = medias
    .filter((media) => media.$path !== except_path)
    .map(timeOf)
    .filter((t) => !isNaN(t));
  const from_today = !times.length;
  if (from_today) times.push(now);
  const first = Math.min(...times);
  const last = Math.max(...times);
  const before = time < first - FAR_YEARS * YEAR_MS;
  if (!before && time <= last + FAR_YEARS * YEAR_MS) return null;
  return {
    year: new Date(time).getFullYear(),
    years: Math.round(Math.abs(time - (before ? first : last)) / YEAR_MS),
    before,
    from_today,
  };
}

// "Tuesday 18 November 2026"
export function formatDay(date, locale) {
  const d = new Date(date);
  if (isNaN(d)) return "";
  return d.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// "14:32"
export function formatTime(date, locale) {
  const d = new Date(date);
  if (isNaN(d)) return "";
  return d.toLocaleTimeString(locale, { timeStyle: "short" });
}

// "18 Nov 2026, 14:32"
export function formatDateTime(date, locale) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d)) return "";
  return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

// A day's medias, split at each marker: [{ marker?, medias }]
export function segmentsOf(medias) {
  const segments = [{ medias: [] }];
  for (const media of medias) {
    if (media.$type === "marker") segments.push({ marker: media, medias: [] });
    else segments[segments.length - 1].medias.push(media);
  }
  if (!segments[0].medias.length) segments.shift();
  return segments;
}
