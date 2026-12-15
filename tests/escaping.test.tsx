import { describe, expect, it, vi } from "vitest";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagToRegister, TagContext } from "../lib/types";
import { boldTextTag } from "./fixtures";

describe("escaping", () => {
  it.each([
    [String.raw`a \{ b`, "a { b"],
    [String.raw`a \} b`, "a } b"],
    [String.raw`a \| b`, "a | b"],
    [String.raw`a \\ b`, String.raw`a \ b`],
    [String.raw`C:\Users\me`, String.raw`C:\Users\me`],
    [String.raw`\{@bT x}`, "{@bT x}"],
    [String.raw`\\{@bT x}`, String.raw`\B(x)B`],
    [String.raw`\\\{@bT x}`, String.raw`\{@bT x}`],
    [String.raw`{@bT \{ x}`, "B({ x)B"],
    [String.raw`{@bT x \} y}`, "B(x } y)B"],
    [String.raw`{@bT a\|b|c}`, "B(a|b,c)B"],
    [String.raw`{@bT a\\|b}`, String.raw`B(a\,b)B`],
    [String.raw`{@bT \\}`, String.raw`B(\)B`],
    [String.raw`{@bT \x}`, String.raw`B(\x)B`],
  ])("should render %s as %s", (text, expected) => {
    const renderer = new TagRenderer({ tags: [boldTextTag] });

    const actual = renderer.render(text);

    expect(actual).toBe(expected);
  });

  it("should remove escapes only once in nested tags", () => {
    const renderer = new TagRenderer({ tags: [boldTextTag] });

    const expected = "B(B({@bT y})B)B";
    const actual = renderer.render(String.raw`{@bT {@bT \{@bT y\}}}`);

    expect(actual).toBe(expected);
  });

  it("should treat a tag whose closing character is escaped as unclosed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const renderer = new TagRenderer({ tags: [boldTextTag] });

    const expected = "{@bT x}";
    const actual = renderer.render(String.raw`{@bT x\}`);

    expect(actual).toBe(expected);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("should remove escapes from an unregistered tag shown as text", () => {
    const renderer = new TagRenderer();

    const expected = "{@unknown {x}";
    const actual = renderer.render(String.raw`{@unknown \{x}`);

    expect(actual).toBe(expected);
  });

  it("should keep escapes in splitByTags output", () => {
    const renderer = new TagRenderer();

    const expected: (string | TagContext<string>)[] = [
      String.raw`\{@b x} `,
      {
        name: "b",
        params: [String.raw`a\|b`, "c"],
        normalisedParams: [String.raw`a\|b`, "c"],
        tagString: String.raw`{@b a\|b|c}`,
      },
    ];
    const actual = renderer.splitByTags(String.raw`\{@b x} {@b a\|b|c}`);

    expect(actual).toEqual(expected);
  });

  it.each([
    ["rendered params", true],
    ["renderParams: false", false],
  ])(
    "should pass params without escapes and tagString with them (%s)",
    (_, renderParams) => {
      const func = vi.fn(() => "x");
      const tag = (
        renderParams
          ? { name: "t", func }
          : { name: "t", func, renderParams: false }
      ) as TagToRegister;
      const renderer = new TagRenderer({ tags: [tag] });

      renderer.render(String.raw`{@t A\|B|\{C\}}`);

      expect(func).toHaveBeenCalledWith({
        name: "t",
        params: ["A|B", "{C}"],
        normalisedParams: ["a|b", "{c}"],
        tagString: String.raw`{@t A\|B|\{C\}}`,
      });
    },
  );

  it("should use a custom escape character", () => {
    const renderer = new TagRenderer({
      tags: [boldTextTag],
      syntax: { escapeCharacter: "~" },
    });

    const expected = String.raw`{@bT x} B(a|b)B \B(y)B`;
    const actual = renderer.render(String.raw`~{@bT x} {@bT a~|b} \{@bT y}`);

    expect(actual).toBe(expected);
  });

  it("should throw if the escape character isn't a single character", () => {
    expect(
      () => new TagRenderer({ syntax: { escapeCharacter: "" } }),
    ).toThrow("must be a single character that isn't whitespace");
  });

  it("should throw if the escape character matches another character", () => {
    expect(
      () => new TagRenderer({ syntax: { escapeCharacter: "|" } }),
    ).toThrow(
      "TagRenderer: 'paramDelimiterCharacter' and 'escapeCharacter' must be different characters, both are '|'.",
    );
  });
});
