import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Fragment, isValidElement, type ReactElement } from "react";
import { render } from "@testing-library/react";
import { TagRenderer } from "../lib/TagRenderer";
import type { TagFunction, TagToRegister } from "../lib/types";
import { NORMALISED_REACT_ELEMENT_STRING } from "../lib/constants";
import { boldReactTag } from "./fixtures";

const upTag: TagToRegister = {
  name: "up",
  func: ({ params }) => params.join("").toUpperCase(),
};

const linkTag: TagToRegister = {
  name: "link",
  func: ({ params: [text, url] }) => (
    <a href={typeof url === "string" ? url : undefined}>{text}</a>
  ),
};

/** A tag that records what it receives and renders nothing */
const createSpyTag = () => {
  const func = vi.fn<TagFunction>(() => "");
  const tag: TagToRegister = { name: "t", func };
  const receivedContext = () => func.mock.calls[0][0];
  return { tag, receivedContext };
};

describe("tag params", () => {
  // React only logs each key warning once, so check every test: a warning from an earlier test would otherwise hide it from later ones
  beforeEach(() => {
    vi.spyOn(console, "error");
  });

  afterEach(() => {
    const calls = vi.mocked(console.error).mock.calls.slice();
    expect(calls).toEqual([]);
  });

  describe("one value per param", () => {
    it.each([
      ["{@t a|b}", 2],
      ["{@t a {@b x}|b}", 2],
      ["{@t {@b x} a {@b y}|b|c}", 3],
      ["{@t {@b x}{@b y}}", 1],
      ["{@t a {@up x} b}", 1],
      ["{@t |{@b x} y|}", 3],
    ])(
      "should pass as many params as the tag has (%s)",
      (text, expectedCount) => {
        const { tag, receivedContext } = createSpyTag();
        const renderer = new TagRenderer({
          tags: [tag, boldReactTag, upTag],
        });

        renderer.render(text);

        const { params, normalisedParams } = receivedContext();
        expect(params).toHaveLength(expectedCount);
        expect(normalisedParams).toHaveLength(expectedCount);
      },
    );

    it("should keep a param's position when an earlier param mixes text and elements", () => {
      const renderer = new TagRenderer({ tags: [linkTag, boldReactTag] });

      const { container } = render(
        renderer.render("{@link Go {@b now}|/url}"),
      );

      const link = container.querySelector("a");
      expect(link).toHaveAttribute("href", "/url");
      expect(link).toHaveTextContent("Go now");
      expect(link?.querySelector("b")).toHaveTextContent("now");
    });

    it("should pass a param that mixes text and elements as one Fragment", () => {
      const { tag, receivedContext } = createSpyTag();
      const renderer = new TagRenderer({ tags: [tag, boldReactTag] });

      renderer.render("{@t Go {@b now}|/url}");

      const { params, normalisedParams } = receivedContext();
      const [mixed, url] = params;
      expect(isValidElement(mixed)).toBe(true);
      expect((mixed as ReactElement).type).toBe(Fragment);
      expect(url).toBe("/url");
      expect(normalisedParams).toEqual([
        NORMALISED_REACT_ELEMENT_STRING,
        "/url",
      ]);

      const { container } = render(mixed);
      expect(container.innerHTML).toBe("Go <b>now</b>");
    });

    it("should pass a param that is only one element as that element", () => {
      const { tag, receivedContext } = createSpyTag();
      const renderer = new TagRenderer({ tags: [tag, boldReactTag] });

      renderer.render("{@t {@b x}|y}");

      const [element] = receivedContext().params;
      expect(isValidElement(element)).toBe(true);
      expect((element as ReactElement).type).toBe("b");
    });

    it("should pass a param that renders only to text as one string", () => {
      const { tag, receivedContext } = createSpyTag();
      const renderer = new TagRenderer({ tags: [tag, upTag] });

      renderer.render("{@t a {@up x} b|c}");

      const { params, normalisedParams } = receivedContext();
      expect(params).toEqual(["a X b", "c"]);
      expect(normalisedParams).toEqual(["a x b", "c"]);
    });
  });

  describe("keys", () => {
    it("should render nested elements without a key warning", () => {
      const renderer = new TagRenderer({ tags: [boldReactTag] });

      render(renderer.render("{@b a {@b x} b {@b y}|{@b z}}"));
    });

    // React only warns once per location, so checking for warnings can't cover several cases: check the keys directly instead
    it.each([
      ["{@t a {@b x}}"],
      ["{@t {@b x}|{@b y}}"],
      ["{@t a {@b x} b|c}"],
      ["{@t {@b {@b x} y}}"],
    ])("should give every element param a key (%s)", (text) => {
      const { tag, receivedContext } = createSpyTag();
      const renderer = new TagRenderer({ tags: [tag, boldReactTag] });

      renderer.render(text);

      const elements = receivedContext().params.filter(isValidElement);
      expect(elements.length).toBeGreaterThan(0);
      elements.forEach((element) => expect(element.key).not.toBeNull());
    });

    it("should give element params different keys", () => {
      const { tag, receivedContext } = createSpyTag();
      const renderer = new TagRenderer({ tags: [tag, boldReactTag] });

      renderer.render("{@t {@b x}|{@b y}|{@b z}}");

      const keys = receivedContext()
        .params.filter(isValidElement)
        .map((element) => element.key);
      expect(new Set(keys).size).toBe(3);
    });

    it("should keep a key set by the tag function", () => {
      const { tag, receivedContext } = createSpyTag();
      const keyedTag: TagToRegister = {
        name: "k",
        func: ({ params }) => <i key="custom">{...params}</i>,
      };
      const renderer = new TagRenderer({ tags: [tag, keyedTag] });

      renderer.render("{@t {@k x}}");

      const [element] = receivedContext().params;
      expect((element as ReactElement).key).toBe("custom");
    });
  });
});
