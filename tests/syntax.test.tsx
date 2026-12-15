import { describe, expect, it } from "vitest";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagContext } from "../lib/types";
import { boldTextTag } from "./fixtures";

describe("syntax", () => {
  const squareSyntax = {
    openingTagCharacter: "[",
    tagStartCharacter: "#",
    closingTagCharacter: "]",
    paramDelimiterCharacter: ";",
  };

  it("should split tags written with custom characters", () => {
    const renderer = new TagRenderer({ syntax: squareSyntax });

    const expected: (string | TagContext<string>)[] = [
      "Hello ",
      {
        name: "concat",
        params: ["one", "[#b two]"],
        normalisedParams: ["one", "[#b two]"],
        tagString: "[#concat one;[#b two]]",
      },
      " {@b plain}",
    ];
    const actual = renderer.splitByTags(
      "Hello [#concat one;[#b two]] {@b plain}",
    );

    expect(actual).toEqual(expected);
  });

  it("should render nested tags written with custom characters", () => {
    const renderer = new TagRenderer({
      tags: [boldTextTag],
      syntax: squareSyntax,
    });

    const expected = "Text: B(a|b,B(c)B)B";
    const actual = renderer.render("Text: [#bT a|b;[#bT c]]");

    expect(actual).toBe(expected);
  });

  it("should keep default characters that aren't overridden", () => {
    const renderer = new TagRenderer({
      tags: [boldTextTag],
      syntax: { paramDelimiterCharacter: ";", tagStartCharacter: undefined },
    });

    const expected = "B(a|b,c)B";
    const actual = renderer.render("{@bT a|b;c}");

    expect(actual).toBe(expected);
  });

  it.each([
    ["empty", { openingTagCharacter: "" }],
    ["more than one character", { tagStartCharacter: "@@" }],
    ["a space", { paramDelimiterCharacter: " " }],
    ["a line break", { closingTagCharacter: "\n" }],
    ["an emoji (two UTF-16 code units)", { tagStartCharacter: "😀" }],
  ])("should throw if a character is %s", (_, syntax) => {
    expect(() => new TagRenderer({ syntax })).toThrow(
      "must be a single character that isn't whitespace",
    );
  });

  it("should throw if two characters are the same", () => {
    expect(
      () =>
        new TagRenderer({
          syntax: { openingTagCharacter: "[", closingTagCharacter: "[" },
        }),
    ).toThrow(
      "TagRenderer: 'openingTagCharacter' and 'closingTagCharacter' must be different characters, both are '['.",
    );
  });

  // Characters with special meanings in a regex, to check they're escaped
  it.each([
    ["(", "@", ")"],
    ["[", ".", "]"],
    ["{", "$", "}"],
    ["^", "*", "?"],
  ])(
    "should only render valid tags with regex characters %s %s %s",
    (openingTagCharacter, tagStartCharacter, closingTagCharacter) => {
      const renderer = new TagRenderer({
        tags: [boldTextTag],
        syntax: {
          openingTagCharacter,
          tagStartCharacter,
          closingTagCharacter,
        },
      });
      const tag = (content: string) =>
        `${openingTagCharacter}${content}${closingTagCharacter}`;

      // A valid tag, a missing name, and a different character in place of the tag start (which a "." would match if it wasn't escaped)
      const text = `${tag(`${tagStartCharacter}bT x`)} ${tag(`${tagStartCharacter} y`)} ${tag("XbT z")}`;

      const expected = `B(x)B ${tag(`${tagStartCharacter} y`)} ${tag("XbT z")}`;
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
    },
  );
});
