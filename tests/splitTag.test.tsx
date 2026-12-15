import { describe, expect, it } from "vitest";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagContext } from "../lib/types";

describe("splitTag", () => {
  const renderer = new TagRenderer();
  it("should return expected object with no params", () => {
    const tag = "{@prof}";
    const expected: TagContext<string> = {
      name: "prof",
      params: [],
      normalisedParams: [],
      tagString: tag,
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should return expected object with single param", () => {
    const tag = "{@score wisdom}";
    const expected: TagContext<string> = {
      name: "score",
      params: ["wisdom"],
      normalisedParams: ["wisdom"],
      tagString: tag,
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should return expected normalised params with single param with spaces around the param", () => {
    const tag = "{@score    wisdom   }";
    const expected: TagContext<string> = {
      name: "score",
      params: ["   wisdom   "],
      normalisedParams: ["wisdom"],
      tagString: tag,
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should return expected normalised params with single param with accented characters", () => {
    const tag = "{@score čöñşťíťùțǐòń}";
    const expected: TagContext<string> = {
      name: "score",
      params: ["čöñşťíťùțǐòń"],
      normalisedParams: ["constitution"],
      tagString: tag,
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should return expected object with multiple params", () => {
    const tag = "{@source PHB|123}";
    const expected: TagContext<string> = {
      name: "source",
      params: ["PHB", "123"],
      normalisedParams: ["phb", "123"],
      tagString: tag,
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should return expected object with empty first parameter", () => {
    const tag = "{@show |a}";
    const expected: TagContext<string> = {
      name: "show",
      params: ["", "a"],
      normalisedParams: ["", "a"],
      tagString: tag,
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should have empty params array if the tag has no parameters but does have trailing spaces", () => {
    const tag = "{@show     }";
    const expected: TagContext<string> = {
      name: "show",
      params: [],
      normalisedParams: [],
      tagString: "{@show     }",
    };
    const actual = renderer.splitTag(tag);

    expect(actual).toEqual(expected);
  });

  it("should throw if a non-tag string is passed", () => {
    const notATag = "not a tag";

    expect(() => renderer.splitTag(notATag)).toThrow(
      "'not a tag' is not a tag, so it can't be split.",
    );
  });
});
