import { describe, expect, it, vi } from "vitest";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagToRegister } from "../lib/types";
import { boldTextTag } from "./fixtures";

describe("tag registration", () => {
  it("should register tags", () => {
    const { aliases: _, ...demoWithoutAliases } = boldTextTag;
    const renderer = new TagRenderer({
      tags: [{ ...demoWithoutAliases }],
    });

    const expected = ["boldText"];
    const actual = renderer.availableTags;

    expect(actual).toEqual(expected);
  });

  it("should register tags with aliases", () => {
    const renderer = new TagRenderer({
      tags: [boldTextTag],
    });

    const expected = ["boldText", "bT"];
    const actual = renderer.availableTags;

    expect(actual).toEqual(expected);
  });

  it("should not register duplicate name tags", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const one: TagToRegister = {
      name: "one",
      func: vi.fn().mockReturnValue("1"),
    };
    const oneDuplicate: TagToRegister = {
      name: "one",
      func: vi.fn().mockReturnValue("2"),
    };

    const renderer = new TagRenderer({
      tags: [one, oneDuplicate],
    });

    const expected = ["one"];
    const actual = renderer.availableTags;

    expect(actual).toEqual(expected);

    const text = "{@one}";

    const expectedValue = "1";
    const value = renderer.render(text);

    expect(value).toBe(expectedValue);
    expect(one.func).toHaveBeenCalledExactlyOnceWith({
      name: "one",
      params: [],
      normalisedParams: [],
      tagString: "{@one}",
    });
    expect(oneDuplicate.func).not.toHaveBeenCalled();

    expect(error).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("name 'one'"));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("already registered"),
    );
  });

  it("should not register duplicate name when alias clashes", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const one: TagToRegister = {
      name: "one",
      func: vi.fn().mockReturnValue("1"),
    };
    const twoWithAlias: TagToRegister = {
      name: "two",
      func: vi.fn().mockReturnValue("2"),
      aliases: ["one"],
    };

    const renderer = new TagRenderer({
      tags: [one, twoWithAlias],
    });

    const expected = ["one", "two"];
    const actual = renderer.availableTags;

    expect(actual).toEqual(expected);

    const text = "{@one}{@two}";

    const expectedValue = "12";
    const value = renderer.render(text);

    expect(value).toBe(expectedValue);
    expect(one.func).toHaveBeenCalledExactlyOnceWith({
      name: "one",
      params: [],
      normalisedParams: [],
      tagString: "{@one}",
    });
    expect(twoWithAlias.func).toHaveBeenCalledExactlyOnceWith({
      name: "two",
      params: [],
      normalisedParams: [],
      tagString: "{@two}",
    });

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("alias 'one'"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("clashes"));
  });

  it("should not register tag that has name that contains invalid characters", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const badTag: TagToRegister = {
      name: "A bad tag name",
      func: vi.fn(),
    };

    const renderer = new TagRenderer({ tags: [badTag] });

    expect(renderer.availableTags).toEqual([]);

    expect(error).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("'A bad tag name'"),
    );
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("invalid characters"),
    );
  });

  it("should not register alias that has name that contains invalid characters", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const badAlias: TagToRegister = {
      name: "goodName",
      func: vi.fn(),
      aliases: ["bad alias"],
    };

    const renderer = new TagRenderer({ tags: [badAlias] });

    expect(renderer.availableTags).toEqual(["goodName"]);

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("'bad alias'"));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("invalid characters"),
    );
  });

  it("should log an error for tags that do not have a 'name' property", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const tagWithNoName = {
      func: vi.fn(),
    };

    // @ts-expect-error: Intentionally passing tag with no 'name' property
    const renderer = new TagRenderer({ tags: [tagWithNoName] });

    expect(renderer.availableTags).toEqual([]);

    expect(error).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("Tag is missing a 'name'"),
    );
  });

  it("should log an error for tags registered with old tag name property 'tagName'", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const tagWithTagNameProperty = {
      tagName: "tagWithTagNameProperty",
      func: vi.fn(),
    };

    // @ts-expect-error: Intentionally passing tag with 'tagName' property
    const renderer = new TagRenderer({ tags: [tagWithTagNameProperty] });

    expect(renderer.availableTags).toEqual([]);

    expect(error).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("Tag is missing a 'name'"),
    );
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("'tagName' was renamed"),
    );
  });
});
