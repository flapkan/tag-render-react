import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TagRenderer } from "./TagRenderer";
import type {
  FallbackTagFunction,
  TagToRegister,
  TagFunction,
  TagContext,
} from "./types";
import { render, within } from "@testing-library/react";
import { NORMALISED_REACT_ELEMENT_STRING } from "./constants";

const boldTextTag: TagToRegister = {
  name: "boldText",
  func: ({ params }) => `B(${params.join()})B`,
  aliases: ["bT"],
};

const boldReactTag: TagToRegister = {
  name: "bold",
  func: ({ params }) => <b>{...params}</b>,
  aliases: ["b"],
};

describe("TagRenderer", () => {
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

    it.each<[string, (string | TagContext<string>)[]]>([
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
  });

  describe("tags", () => {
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

  describe("render", () => {
    // React only logs each key warning once, so check every test: a warning from an earlier test would otherwise hide it from later ones
    beforeEach(() => {
      vi.spyOn(console, "error");
    });

    afterEach(() => {
      const calls = vi.mocked(console.error).mock.calls.slice();
      expect(calls).toEqual([]);
    });

    it("should render text as-is with no registered tags", () => {
      const renderer = new TagRenderer();
      const text = "TagRenderer {@bT test text}";

      const expected = "TagRenderer {@bT test text}";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
    });

    it("should render text as expected with string tag", () => {
      const renderer = new TagRenderer({ tags: [boldTextTag] });
      const text = "TagRenderer {@bT test text}";

      const expected = "TagRenderer B(test text)B";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
    });

    it("should render text as expected with React component tag", () => {
      const renderer = new TagRenderer({ tags: [boldReactTag] });
      const text = "TagRenderer {@b test text}";

      const actual = renderer.render(text);

      const { getByText } = render(actual);

      const mainDiv = getByText("TagRenderer");
      const boldElement = within(mainDiv).getByText("test text");

      expect(mainDiv).toBeInTheDocument();
      expect(boldElement).toBeInTheDocument();
      expect(boldElement.tagName).toBe("B");
    });

    it("should call tags with expected parameters", () => {
      const one: TagToRegister = {
        name: "one",
        func: vi.fn<TagFunction>().mockReturnValue("1"),
      };
      const two: TagToRegister = {
        name: "two",
        func: vi.fn<TagFunction>().mockReturnValue("2"),
      };
      const three: TagToRegister = {
        name: "three",
        func: vi.fn<TagFunction>().mockReturnValue("3"),
      };
      const join: TagToRegister = {
        name: "join",
        func: vi
          .fn<TagFunction>()
          .mockImplementation(({ params }) => params.join(", ")),
      };

      const renderer = new TagRenderer({ tags: [one, two, three, join] });

      const text = "Test: {@join {@one}|{@two}|{@three}}";

      const expected = "Test: 1, 2, 3";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      expect(one.func).toHaveBeenCalledExactlyOnceWith({
        name: "one",
        params: [],
        normalisedParams: [],
        tagString: "{@one}",
      });
      expect(two.func).toHaveBeenCalledExactlyOnceWith({
        name: "two",
        params: [],
        normalisedParams: [],
        tagString: "{@two}",
      });
      expect(three.func).toHaveBeenCalledExactlyOnceWith({
        name: "three",
        params: [],
        normalisedParams: [],
        tagString: "{@three}",
      });
      expect(join.func).toHaveBeenCalledExactlyOnceWith({
        name: "join",
        params: ["1", "2", "3"],
        normalisedParams: ["1", "2", "3"],
        tagString: "{@join {@one}|{@two}|{@three}}",
      });
    });

    it("should not call functions if tag has 'renderParams' as false", () => {
      const one: TagToRegister = {
        name: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const two: TagToRegister = {
        name: "two",
        func: vi.fn().mockReturnValue("2"),
      };
      const three: TagToRegister = {
        name: "three",
        func: vi.fn().mockReturnValue("3"),
      };
      const join: TagToRegister = {
        name: "join",
        func: vi
          .fn<TagFunction<string>>()
          .mockImplementation(({ params }) => params.join(", ")),
        renderParams: false,
      };

      const renderer = new TagRenderer({ tags: [one, two, three, join] });

      const text = "Test: {@join {@one}|{@two}|{@three}}";

      const expected = "Test: {@one}, {@two}, {@three}";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      expect(one.func).not.toHaveBeenCalled();
      expect(two.func).not.toHaveBeenCalled();
      expect(three.func).not.toHaveBeenCalled();
      expect(join.func).toHaveBeenCalledExactlyOnceWith({
        name: "join",
        params: ["{@one}", "{@two}", "{@three}"],
        normalisedParams: ["{@one}", "{@two}", "{@three}"],
        tagString: "{@join {@one}|{@two}|{@three}}",
      });
    });

    it("should call fallback function if unknown tag render attempted", () => {
      const fallback: FallbackTagFunction = vi
        .fn()
        .mockImplementation(({ params }) => `Fallback: ${params.join(", ")}`);

      const one: TagToRegister = {
        name: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const two: TagToRegister = {
        name: "two",
        func: vi.fn().mockReturnValue("2"),
      };

      const renderer = new TagRenderer({
        tags: [one, two],
        fallbackFunction: fallback,
      });

      const text = "Test: {@unknown {@one}|{@two}}";

      const expected = "Test: Fallback: 1, 2";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      const unknownContext: TagContext = {
        name: "unknown",
        params: ["1", "2"],
        normalisedParams: ["1", "2"],
        tagString: "{@unknown {@one}|{@two}}",
      };
      expect(fallback).toHaveBeenCalledExactlyOnceWith(unknownContext);
    });

    it("should normalise params as expected with strings", () => {
      const score: TagToRegister = {
        name: "score",
        func: vi
          .fn()
          .mockImplementation(
            ({ params, normalisedParams }) =>
              `${params[0]}/${normalisedParams[0]}-${params[1]}/${normalisedParams[1]}`,
          ),
      };
      const one: TagToRegister = {
        name: "one",
        func: vi.fn().mockReturnValue("1"),
      };

      const renderer = new TagRenderer({
        tags: [one, score],
      });

      const text = "{@score čöñşťíťùțǐòń|{@one}}";

      const expected = "čöñşťíťùțǐòń/constitution-1/1";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      const scoreContext: TagContext<string> = {
        name: "score",
        params: ["čöñşťíťùțǐòń", "1"],
        normalisedParams: ["constitution", "1"],
        tagString: "{@score čöñşťíťùțǐòń|{@one}}",
      };
      expect(score.func).toHaveBeenCalledExactlyOnceWith(scoreContext);

      const oneContext: TagContext<string> = {
        name: "one",
        params: [],
        normalisedParams: [],
        tagString: "{@one}",
      };
      expect(one.func).toHaveBeenCalledExactlyOnceWith(oneContext);
    });

    it("should normalise params as expected with React components", () => {
      const score: TagToRegister = {
        name: "score",
        func: vi
          .fn()
          .mockImplementation(({ normalisedParams }) => (
            <>{...normalisedParams}</>
          )),
      };
      const bold: TagToRegister = {
        name: "bold",
        func: ({ params: params }) => <b>{...params}</b>,
        aliases: ["b"],
      };
      const one: TagToRegister = {
        name: "one",
        func: vi.fn().mockReturnValue("1"),
      };

      const renderer = new TagRenderer({
        tags: [one, score, bold],
      });

      const text = "{@score čöñşťíťùțǐòń|{@b test}|{@one}}";

      renderer.render(text);

      expect(score.func).toHaveBeenCalledExactlyOnceWith({
        name: "score",
        params: [
          "čöñşťíťùțǐòń",
          expect.objectContaining({
            $$typeof: Symbol.for("react.transitional.element"),
          }),
          "1",
        ],
        normalisedParams: [
          "constitution",
          NORMALISED_REACT_ELEMENT_STRING,
          "1",
        ],
        tagString: "{@score čöñşťíťùțǐòń|{@b test}|{@one}}",
      });

      expect(one.func).toHaveBeenCalledExactlyOnceWith({
        name: "one",
        params: [],
        normalisedParams: [],
        tagString: "{@one}",
      });
    });

    it("should return tag string if tag function returns undefined", () => {
      const mockFunction: TagFunction = ({ normalisedParams }) => {
        if (normalisedParams[0] === "1") {
          return "1";
        }
        return;
      };
      const one: TagToRegister = {
        name: "one",
        func: vi.fn<TagFunction>().mockImplementation(mockFunction),
      };

      const renderer = new TagRenderer({
        tags: [one],
      });

      const text = "{@one 1} {@one 2}";

      const expected = "1 {@one 2}";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      expect(one.func).toHaveBeenCalledTimes(2);
      expect(one.func).toHaveBeenNthCalledWith(1, {
        name: "one",
        params: ["1"],
        normalisedParams: ["1"],
        tagString: "{@one 1}",
      });
      expect(one.func).toHaveBeenNthCalledWith(2, {
        name: "one",
        params: ["2"],
        normalisedParams: ["2"],
        tagString: "{@one 2}",
      });
    });

    it("should return tag string if fallback function returns undefined", () => {
      const renderer = new TagRenderer({
        fallbackFunction: () => {},
      });

      const text = "{@one 1} {@one 2}";

      const expected = "{@one 1} {@one 2}";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
    });

    it("should preserve rendered elements when re-rendering the same text", () => {
      const renderer = new TagRenderer({
        tags: [{ name: "input", func: () => <input /> }, boldReactTag],
      });
      const text = "Name: {@input} {@b test text}";

      const { getByRole, rerender } = render(renderer.render(text));
      const inputBefore = getByRole("textbox");

      rerender(renderer.render(text));

      expect(getByRole("textbox")).toBe(inputBefore);
    });

    it("should preserve elements keyed by their tag function when text changes", () => {
      const renderer = new TagRenderer({
        tags: [
          {
            name: "input",
            renderParams: false,
            func: ({ params: [label] }) => (
              <input key={`input-${label}`} aria-label={label} />
            ),
          },
        ],
      });

      const { getByLabelText, queryByLabelText, rerender } = render(
        renderer.render("{@input a} {@input b}"),
      );
      const inputBefore = getByLabelText("b");

      // Removing an earlier tag
      rerender(renderer.render("{@input b}"));
      expect(queryByLabelText("a")).not.toBeInTheDocument();
      expect(getByLabelText("b")).toBe(inputBefore);

      // Adding text before the tag
      rerender(renderer.render("Name: {@input b}"));
      expect(getByLabelText("b")).toBe(inputBefore);
    });

    it("should render tag as expected when string contains bare opening or closing braces", () => {
      const renderer = new TagRenderer({
        tags: [
          { name: "tag", func: ({ params }) => `tag: ${params.join(", ")}` },
        ],
      });

      const expected = "{ tag: one, two, three }";

      const actual = renderer.render("{ {@tag one|two|three} }");

      expect(actual).toBe(expected);
    });

    it.each([
      "{@b\nx test}",
      "{@ foo}",
      "{@}",
      "email {@example.com}",
      "{@a|b c}",
    ])(
      "should not call the fallback function for a tag with an invalid name (%s)",
      (text) => {
        const fallback = vi
          .fn<FallbackTagFunction>()
          .mockReturnValue("fallback");
        const renderer = new TagRenderer({ fallbackFunction: fallback });

        const actual = renderer.render(text);

        expect(actual).toBe(text);
        expect(fallback).not.toHaveBeenCalled();
      },
    );

    it("should call the fallback function for an unknown tag with a valid name", () => {
      const fallback = vi.fn<FallbackTagFunction>().mockReturnValue("fallback");
      const renderer = new TagRenderer({ fallbackFunction: fallback });

      const actual = renderer.render("{@unknown x}");

      expect(actual).toBe("fallback");
      expect(fallback).toHaveBeenCalledOnce();
    });

    it("should render a valid tag inside a tag with an invalid name", () => {
      const renderer = new TagRenderer({ tags: [boldTextTag] });

      const expected = "{@ B(x)B}";
      const actual = renderer.render("{@ {@bT x}}");

      expect(actual).toBe(expected);
    });

    it("should render a tag whose params span more than one line", () => {
      const renderer = new TagRenderer({ tags: [boldTextTag] });

      const expected = "B(first line\nsecond line)B";
      const actual = renderer.render("{@bT first line\nsecond line}");

      expect(actual).toBe(expected);
    });

    it("should pass the name as written when a tag is called by its alias", () => {
      const bold: TagToRegister = {
        name: "bold",
        aliases: ["b"],
        func: vi.fn<TagFunction>().mockReturnValue("B"),
      };
      const renderer = new TagRenderer({ tags: [bold] });

      renderer.render("{@b x}");

      expect(bold.func).toHaveBeenCalledWith(
        expect.objectContaining({ name: "b", tagString: "{@b x}" }),
      );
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
  });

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
      expect(() => new TagRenderer({ syntax: { escapeCharacter: "" } })).toThrow(
        "must be a single character that isn't whitespace",
      );
    });

    it("should throw if the escape character matches another character", () => {
      expect(
        () => new TagRenderer({ syntax: { escapeCharacter: "|" } }),
      ).toThrow(
        "TagRenderer: 'paramDelimiterCharacter' and 'escapeCharacter' must be different characters, both are '|'.",
      );
    });
  });
});
