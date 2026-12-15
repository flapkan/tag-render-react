import { describe, expect, it, vi } from "vitest";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagContext } from "../lib/types";

describe("splitByTags", () => {
  const renderer = new TagRenderer();
  it("should split as expected", () => {
    const warn = vi.spyOn(console, "warn");

    const string = "Hello {@b World}";
    const expected: (string | TagContext<string>)[] = [
      "Hello ",
      {
        name: "b",
        params: ["World"],
        normalisedParams: ["world"],
        tagString: "{@b World}",
      },
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
    expect(warn).not.toHaveBeenCalled();
    warn.mockReset();
  });

  it("should split as expected with multiple tags", () => {
    const warn = vi.spyOn(console, "warn");

    const string =
      "Hello {@b World}. My Proficiency Bonus is {@prof} and words are {@concat one|two}.";
    const expected: (string | TagContext<string>)[] = [
      "Hello ",
      {
        name: "b",
        params: ["World"],
        normalisedParams: ["world"],
        tagString: "{@b World}",
      },
      ". My Proficiency Bonus is ",
      {
        name: "prof",
        params: [],
        normalisedParams: [],
        tagString: "{@prof}",
      },
      " and words are ",
      {
        name: "concat",
        params: ["one", "two"],
        normalisedParams: ["one", "two"],
        tagString: "{@concat one|two}",
      },
      ".",
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
    expect(warn).not.toHaveBeenCalled();
    warn.mockReset();
  });

  it("should not split on inner tags", () => {
    const warn = vi.spyOn(console, "warn");

    const string = "Hello {@b {@mod constitution}}";
    const expected: (string | TagContext<string>)[] = [
      "Hello ",
      {
        name: "b",
        params: ["{@mod constitution}"],
        normalisedParams: ["{@mod constitution}"],
        tagString: "{@b {@mod constitution}}",
      },
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
    expect(warn).not.toHaveBeenCalled();
    warn.mockReset();
  });

  it("should split expression as expected", () => {
    const string = "1 + max(1, {@mod charisma}) + {@classLevel sorcerer}";

    const expected: (string | TagContext<string>)[] = [
      "1 + max(1, ",
      {
        name: "mod",
        params: ["charisma"],
        normalisedParams: ["charisma"],
        tagString: "{@mod charisma}",
      },
      ") + ",
      {
        name: "classLevel",
        params: ["sorcerer"],
        normalisedParams: ["sorcerer"],
        tagString: "{@classLevel sorcerer}",
      },
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it("should not increase braceDepth unless a tag is actually starting", () => {
    const string = "an open brace { and then a {@tag}";

    const expected: (string | TagContext<string>)[] = [
      "an open brace { and then a ",
      { name: "tag", params: [], normalisedParams: [], tagString: "{@tag}" },
    ];

    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it("should not decrease braceDepth below 0 and therefore allow closing braces", () => {
    const string = "a close brace } and then a {@tag}";

    const expected: (string | TagContext<string>)[] = [
      "a close brace } and then a ",
      { name: "tag", params: [], normalisedParams: [], tagString: "{@tag}" },
    ];

    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it("should correctly split a tag within braces", () => {
    const string = "{ {@tag} }";

    const expected: (string | TagContext<string>)[] = [
      "{ ",
      { name: "tag", params: [], normalisedParams: [], tagString: "{@tag}" },
      " }",
    ];

    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it("should correctly split a tag that contains braces", () => {
    const string = "{@tag if (x) { y }}";

    const expected: (string | TagContext<string>)[] = [
      {
        name: "tag",
        params: ["if (x) { y }"],
        normalisedParams: ["if (x) { y }"],
        tagString: "{@tag if (x) { y }}",
      },
    ];

    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it.each([
    ["{@b\nx test}", ["{@b\nx test}"]],
    ["{@ foo}", ["{@ foo}"]],
    ["{@}", ["{@}"]],
    ["email {@example.com}", ["email {@example.com}"]],
    ["{@a|b c}", ["{@a|b c}"]],
  ])(
    "should not split a tag with an invalid name (%s)",
    (string, expected) => {
      const actual = renderer.splitByTags(string);

      expect(actual).toEqual(expected);
    },
  );

  it("should split a valid tag inside a tag with an invalid name", () => {
    const string = "{@ {@b x}}";

    const expected: (string | TagContext<string>)[] = [
      "{@ ",
      {
        name: "b",
        params: ["x"],
        normalisedParams: ["x"],
        tagString: "{@b x}",
      },
      "}",
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it("should split a tag whose params span more than one line", () => {
    const string = "{@b first line\nsecond line}";

    const expected: (string | TagContext<string>)[] = [
      {
        name: "b",
        params: ["first line\nsecond line"],
        normalisedParams: ["first line\nsecond line"],
        tagString: "{@b first line\nsecond line}",
      },
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });

  it("should not have an empty string between two tags", () => {
    const string = "{@a}{@b}";

    const expected: (string | TagContext<string>)[] = [
      { name: "a", params: [], normalisedParams: [], tagString: "{@a}" },
      { name: "b", params: [], normalisedParams: [], tagString: "{@b}" },
    ];
    const actual = renderer.splitByTags(string);

    expect(actual).toEqual(expected);
  });
});
