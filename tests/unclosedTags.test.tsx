import { describe, expect, it, vi } from "vitest";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagContext } from "../lib/types";
import { boldTextTag } from "./fixtures";

describe("unclosed tags", () => {
  const renderer = new TagRenderer();

  it.each<[string, (string | TagContext<string>)[]]>([
    ["{@b", ["{@b"]],
    ["{@b x", ["{@b x"]],
    ["start {@b x", ["start {@b x"]],
    ["{@b { x}", ["{@b { x}"]],
    [
      "{@b {@up x}",
      [
        "{@b ",
        {
          name: "up",
          params: ["x"],
          normalisedParams: ["x"],
          tagString: "{@up x}",
        },
      ],
    ],
    [
      "{@b x and more {@i y} text",
      [
        "{@b x and more ",
        {
          name: "i",
          params: ["y"],
          normalisedParams: ["y"],
          tagString: "{@i y}",
        },
        " text",
      ],
    ],
  ])(
    "should keep an unclosed tag's opening as text and split the rest (%s)",
    (string, expected) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});

      const actual = renderer.splitByTags(string);

      expect(actual).toEqual(expected);
    },
  );

  it("should warn once for an unclosed tag, including its text", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderer.splitByTags("{@b x and more");

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Unclosed tag"),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("'{@b x and more'"),
    );
  });

  it("should warn once for each unclosed tag", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderer.splitByTags("{@b x {@i y {@b z}");

    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("Unclosed tag"),
    );
    expect(warn).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("'{@b x {@i y {@b z}'"),
    );
    expect(warn).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("Unclosed tag"),
    );
    expect(warn).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("'{@i y {@b z}'"),
    );
  });

  it("should not warn when every tag is closed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    renderer.splitByTags("{@b x} and {@code if (x) { y }}");

    expect(warn).not.toHaveBeenCalled();
  });

  it.each<[string, string, number]>([
    ["{@bT {@up x}", "{@bT X", 1],
    ["{@bT x {@bT y}", "{@bT x B(y)B", 1],
    ["{@bT x and more {@bT y} text", "{@bT x and more B(y)B text", 1],
    ["{@bT ok} {@bT unclosed {@bT fine}", "B(ok)B {@bT unclosed B(fine)B", 1],
    ["a {@bT x b {@bT y c {@up z}", "a {@bT x b {@bT y c Z", 2],
    ["{@bT { x}", "{@bT { x}", 1],
    ["{@bT x", "{@bT x", 1],
  ])(
    "should render an unclosed tag as text and still render tags after it (%s)",
    (text, expected, warnings) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const renderer = new TagRenderer({
        tags: [
          boldTextTag,
          {
            name: "up",
            func: ({ params }) => params.join("").toUpperCase(),
          },
        ],
      });

      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      expect(warn).toHaveBeenCalledTimes(warnings);
      warn.mock.calls.forEach(([message]) =>
        expect(message).toContain("Unclosed tag"),
      );
    },
  );

  it("should mention escaping tags with default syntax options", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const renderer = new TagRenderer();

    const actual = renderer.render("{@b");

    expect(actual).toBe("{@b");

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "Tag characters can be escaped with '\\' (e.g. '\\{').",
      ),
    );
  });

  it("should mention escaping tags with custom syntax options", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const renderer = new TagRenderer({
      syntax: {
        escapeCharacter: "~",
        openingTagCharacter: "[",
        tagStartCharacter: "#",
      },
    });

    const actual = renderer.render("[#b");

    expect(actual).toBe("[#b");

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "Tag characters can be escaped with '~' (e.g. '~[').",
      ),
    );
  });
});
