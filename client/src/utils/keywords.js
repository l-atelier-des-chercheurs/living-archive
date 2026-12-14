import { slash_keywords } from "@/config/slash_keywords.js";

// the keywords of some medias, most used first: ["son", "atelier"…]
export function rankKeywords(medias = []) {
  const counts = new Map();
  for (const media of medias) {
    if (!Array.isArray(media?.keywords)) continue;
    for (const k of media.keywords)
      if (typeof k === "string" && k.trim())
        counts.set(k.trim(), (counts.get(k.trim()) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([k]) => k);
}

// Lowercase, without accents nor apostrophe variants: "L'art rue" finds
// "L’Art Rue"
export function normalizeKeyword(keyword) {
  return String(keyword || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019`]/g, "'")
    .toLowerCase()
    .trim();
}

// What to suggest: the fixed list, then the folder's most used keywords
// (at most `limit` while nothing is typed; all those that match once
// something is). Never one already chosen.
export function keywordSuggestions({
  chosen = [],
  used = [],
  typed = "",
  limit = 5,
  fixed = slash_keywords,
}) {
  const taken = new Set(chosen.map(normalizeKeyword));
  const query = normalizeKeyword(typed);
  const matches = (k) => !query || normalizeKeyword(k).includes(query);
  const fixed_set = new Set(fixed.map(normalizeKeyword));

  const from_list = fixed.filter((k) => !taken.has(normalizeKeyword(k)));
  const from_folder = used.filter(
    (k) =>
      !taken.has(normalizeKeyword(k)) && !fixed_set.has(normalizeKeyword(k))
  );
  return {
    fixed: from_list.filter(matches),
    folder: query
      ? from_folder.filter(matches)
      : from_folder.slice(0, limit),
  };
}

// a typed keyword: the fixed list's spelling if it is one of them
export function cleanKeyword(value, fixed = slash_keywords) {
  const keyword = String(value || "")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!keyword) return "";
  return (
    fixed.find((k) => normalizeKeyword(k) === normalizeKeyword(keyword)) ||
    keyword
  );
}
