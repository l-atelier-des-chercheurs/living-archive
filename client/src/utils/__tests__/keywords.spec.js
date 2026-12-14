import { describe, it, expect } from "vitest";
import {
  cleanKeyword,
  keywordSuggestions,
  normalizeKeyword,
  rankKeywords,
} from "@/utils/keywords.js";

const fixed = ["hub", "Casa Capitão", "L’Art Rue"];

describe("rankKeywords", () => {
  it("puts the most used first", () => {
    expect(
      rankKeywords([
        { keywords: ["son"] },
        { keywords: ["atelier", "son"] },
        { keywords: "not a list" },
        {},
      ])
    ).toEqual(["son", "atelier"]);
  });
});

describe("normalizeKeyword", () => {
  it("ignores case, accents and apostrophe variants", () => {
    expect(normalizeKeyword("Casa Capitão")).toBe("casa capitao");
    expect(normalizeKeyword("L’Art Rue")).toBe(normalizeKeyword("l'art rue"));
  });
});

describe("keywordSuggestions", () => {
  const used = ["a", "b", "hub", "c", "d", "e", "f"];
  it("shows the fixed list and the 5 most used of the folder", () => {
    const s = keywordSuggestions({ used, fixed });
    expect(s.fixed).toEqual(fixed);
    expect(s.folder).toEqual(["a", "b", "c", "d", "e"]);
  });
  it("leaves out what is chosen", () => {
    const s = keywordSuggestions({ chosen: ["HUB", "a"], used, fixed });
    expect(s.fixed).toEqual(["Casa Capitão", "L’Art Rue"]);
    expect(s.folder[0]).toBe("b");
  });
  it("searches every keyword once something is typed", () => {
    const s = keywordSuggestions({ used, typed: "f", fixed });
    expect(s.folder).toEqual(["f"]);
    expect(keywordSuggestions({ typed: "capitao", fixed }).fixed).toEqual([
      "Casa Capitão",
    ]);
  });
});

describe("cleanKeyword", () => {
  it("takes the fixed list's spelling", () => {
    expect(cleanKeyword("  casa capitao ", fixed)).toBe("Casa Capitão");
  });
  it("keeps a free keyword, without commas", () => {
    expect(cleanKeyword("sound,  walk", fixed)).toBe("sound walk");
    expect(cleanKeyword("   ", fixed)).toBe("");
  });
});
