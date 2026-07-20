import { describe, expect, it, vi, type Mock } from "vitest";
import { TagRenderer } from "./TagRenderer";
import type {
  FallbackTagFunction,
  TagToRegister,
  RenderedElement,
  SplitTag,
} from "./types";
import { render, within } from "@testing-library/react";

const boldTextTag: TagToRegister = {
  tagName: "boldText",
  func: ({ rendered }) => `B(${rendered.join()})B`,
  aliases: ["bT"],
};

const boldReactTag: TagToRegister = {
  tagName: "bold",
  func: ({ rendered }) => <b>{...rendered}</b>,
  aliases: ["b"],
};

describe("TagRenderer", () => {
  describe("splitByTag", () => {
    const renderer = new TagRenderer();
    it("should split as expected", () => {
      const warn = vi.spyOn(console, "warn");

      const string = "Hello {@b World}";
      const expected: (string | SplitTag)[] = [
        "Hello ",
        {
          name: "b",
          renderedParams: ["World"],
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
      const expected: (string | SplitTag)[] = [
        "Hello ",
        {
          name: "b",
          renderedParams: ["World"],
          normalisedParams: ["world"],
          tagString: "{@b World}",
        },
        ". My Proficiency Bonus is ",
        {
          name: "prof",
          renderedParams: [],
          normalisedParams: [],
          tagString: "{@prof}",
        },
        " and words are ",
        {
          name: "concat",
          renderedParams: ["one", "two"],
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
      const expected: (string | SplitTag)[] = [
        "Hello ",
        {
          name: "b",
          renderedParams: ["{@mod constitution}"],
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

      const expected: (string | SplitTag)[] = [
        "1 + max(1, ",
        {
          name: "mod",
          renderedParams: ["charisma"],
          normalisedParams: ["charisma"],
          tagString: "{@mod charisma}",
        },
        ") + ",
        {
          name: "classLevel",
          renderedParams: ["sorcerer"],
          normalisedParams: ["sorcerer"],
          tagString: "{@classLevel sorcerer}",
        },
      ];
      const actual = renderer.splitByTags(string);

      expect(actual).toEqual(expected);
    });
  });

  describe("splitTag", () => {
    const renderer = new TagRenderer();
    it("should return expected object with no params", () => {
      const tag = "{@prof}";
      const expected: SplitTag = {
        name: "prof",
        renderedParams: [],
        normalisedParams: [],
        tagString: tag,
      };
      const actual = renderer.splitTag(tag);

      expect(actual).toEqual(expected);
    });

    it("should return expected object with single param", () => {
      const tag = "{@score wisdom}";
      const expected: SplitTag = {
        name: "score",
        renderedParams: ["wisdom"],
        normalisedParams: ["wisdom"],
        tagString: tag,
      };
      const actual = renderer.splitTag(tag);

      expect(actual).toEqual(expected);
    });

    it("should return expected normalised params with single param with spaces around the param", () => {
      const tag = "{@score    wisdom   }";
      const expected: SplitTag = {
        name: "score",
        renderedParams: ["   wisdom   "],
        normalisedParams: ["wisdom"],
        tagString: tag,
      };
      const actual = renderer.splitTag(tag);

      expect(actual).toEqual(expected);
    });

    it("should return expected normalised params with single param with spaces around the param", () => {
      const tag = "{@score čöñşťíťùțǐòń}";
      const expected: SplitTag = {
        name: "score",
        renderedParams: ["čöñşťíťùțǐòń"],
        normalisedParams: ["constitution"],
        tagString: tag,
      };
      const actual = renderer.splitTag(tag);

      expect(actual).toEqual(expected);
    });

    it("should return expected object with multiple params", () => {
      const tag = "{@source PHB|123}";
      const expected: SplitTag = {
        name: "source",
        renderedParams: ["PHB", "123"],
        normalisedParams: ["phb", "123"],
        tagString: tag,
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

    it("should not register duplicate tagName tags", () => {
      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const oneDuplicate: TagToRegister = {
        tagName: "one",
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
        rendered: [],
        normalised: [],
      });
      expect(oneDuplicate.func).not.toHaveBeenCalled();
    });

    it("should not register duplicate tagName tags", () => {
      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const twoWithAlias: TagToRegister = {
        tagName: "two",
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
        rendered: [],
        normalised: [],
      });
      expect(twoWithAlias.func).toHaveBeenCalledExactlyOnceWith({
        rendered: [],
        normalised: [],
      });
    });
  });

  describe("render", () => {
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
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const two: TagToRegister = {
        tagName: "two",
        func: vi.fn().mockReturnValue("2"),
      };
      const three: TagToRegister = {
        tagName: "three",
        func: vi.fn().mockReturnValue("3"),
      };
      const join: TagToRegister = {
        tagName: "join",
        func: vi
          .fn()
          .mockImplementation(({ rendered }: { rendered: RenderedElement[] }) =>
            rendered.join(", "),
          ),
      };

      const renderer = new TagRenderer({ tags: [one, two, three, join] });

      const text = "Test: {@join {@one}|{@two}|{@three}}";

      const expected = "Test: 1, 2, 3";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      expect(one.func).toHaveBeenCalledExactlyOnceWith({
        rendered: [],
        normalised: [],
      });
      expect(two.func).toHaveBeenCalledExactlyOnceWith({
        rendered: [],
        normalised: [],
      });
      expect(three.func).toHaveBeenCalledExactlyOnceWith({
        rendered: [],
        normalised: [],
      });
      expect(join.func).toHaveBeenCalledExactlyOnceWith({
        rendered: ["1", "2", "3"],
        normalised: ["1", "2", "3"],
      });
    });

    it("should not call functions if tag has 'renderParams' as false", () => {
      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const two: TagToRegister = {
        tagName: "two",
        func: vi.fn().mockReturnValue("2"),
      };
      const three: TagToRegister = {
        tagName: "three",
        func: vi.fn().mockReturnValue("3"),
      };
      const join: TagToRegister = {
        tagName: "join",
        func: vi
          .fn()
          .mockImplementation(({ rendered }: { rendered: RenderedElement[] }) =>
            rendered.join(", "),
          ),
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
        rendered: ["{@one}", "{@two}", "{@three}"],
        normalised: ["{@one}", "{@two}", "{@three}"],
      });
    });

    it("should call fallback function if unknown tag render attempted", () => {
      const fallback: FallbackTagFunction = vi
        .fn()
        .mockImplementation(
          ({ rendered }) => `Fallback: ${rendered.join(", ")}`,
        );

      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };
      const two: TagToRegister = {
        tagName: "two",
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
      expect(fallback).toHaveBeenCalledExactlyOnceWith({
        rendered: ["1", "2"],
        normalised: ["1", "2"],
      });
    });

    it("should normalise params as expected with strings", () => {
      const score: TagToRegister = {
        tagName: "score",
        func: vi
          .fn()
          .mockImplementation(
            ({ rendered, normalised }) =>
              `${rendered[0]}/${normalised[0]}-${rendered[1]}/${normalised[1]}`,
          ),
      };
      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };

      const renderer = new TagRenderer({
        tags: [one, score],
      });

      const text = "{@score čöñşťíťùțǐòń|{@one}}";

      const expected = "čöñşťíťùțǐòń/constitution-1/1";
      const actual = renderer.render(text);

      expect(actual).toBe(expected);
      expect(score.func).toHaveBeenCalledExactlyOnceWith({
        rendered: ["čöñşťíťùțǐòń", "1"],
        normalised: ["constitution", "1"],
      });
      expect(one.func).toHaveBeenCalledExactlyOnceWith({
        rendered: [],
        normalised: [],
      });
    });

    it("should normalise params as expected with React components", () => {
      const scoreFuncMock: Mock<TagToRegister["func"]> = vi
        .fn()
        .mockImplementation(({ normalised }) => <>{...normalised}</>);
      const score: TagToRegister = {
        tagName: "score",
        func: scoreFuncMock,
      };
      const bold: TagToRegister = {
        tagName: "bold",
        func: ({ rendered }) => <b>{...rendered}</b>,
        aliases: ["b"],
      };
      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockReturnValue("1"),
      };

      const renderer = new TagRenderer({
        tags: [one, score, bold],
      });

      const text = "{@score čöñşťíťùțǐòń|{@b test}|{@one}}";

      renderer.render(text);

      expect(score.func).toHaveBeenCalledOnce();
      expect(scoreFuncMock.mock.calls[0][0].rendered[0]).toBe("čöñşťíťùțǐòń");
      expect(scoreFuncMock.mock.calls[0][0].normalised[0]).toBe("constitution");

      expect(typeof scoreFuncMock.mock.calls[0][0].rendered[1]).not.toBe(
        "string",
      );
      expect(typeof scoreFuncMock.mock.calls[0][0].normalised[1]).not.toBe(
        "string",
      );

      expect(one.func).toHaveBeenCalledExactlyOnceWith({
        rendered: [],
        normalised: [],
      });
    });

    it("should return tag string if tag function returns undefined", () => {
      const mockFunction: TagToRegister["func"] = ({ normalised }) => {
        if (normalised[0] === "1") {
          return "1";
        }
        return;
      };
      const one: TagToRegister = {
        tagName: "one",
        func: vi.fn().mockImplementation(mockFunction),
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
        rendered: ["1"],
        normalised: ["1"],
      });
      expect(one.func).toHaveBeenNthCalledWith(2, {
        rendered: ["2"],
        normalised: ["2"],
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
  });
});
