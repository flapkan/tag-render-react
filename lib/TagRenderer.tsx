/*
  tag-renderer-react
  Copyright (C) 2026 Flapkan Productions

  This program is free software: you can redistribute it and/or modify
  it under the terms of the GNU General Public License as published by
  the Free Software Foundation, either version 3 of the License, or
  (at your option) any later version.

  This program is distributed in the hope that it will be useful,
  but WITHOUT ANY WARRANTY; without even the implied warranty of
  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
  GNU General Public License for more details.

  You should have received a copy of the GNU General Public License
  along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { createElement, Fragment } from "react";
import type {
  FallbackTagFunction,
  TagToRegister,
  RegisteredTag,
  RenderedElement,
  SplitStringWithBraceDepth,
  TagSyntax,
  TagContext,
} from "./types";
import {
  DEFAULT_TAG_SYNTAX,
  NORMALISED_REACT_ELEMENT_STRING,
  TAG_NAME_PATTERN,
} from "./constants";
import { formatMessage, tagNameValidCharactersMessage } from "./formatMessages";
import { escapeRegExp } from "./utils";

interface TagRendererConfig {
  tags?: TagToRegister[];
  fallbackFunction?: FallbackTagFunction;
  /** Characters used to write tags. Any left out keep their defaults. */
  syntax?: Partial<TagSyntax>;
}

const validateSyntax = (syntax: TagSyntax) => {
  const characters = Object.entries(syntax);
  characters.forEach(([name, character]) => {
    // Parsing compares one UTF-16 code unit at a time, so characters such as emoji (two code units) can't be used. A space ends a tag name.
    if (
      typeof character !== "string" ||
      character.length !== 1 ||
      character.trim() === ""
    ) {
      const message = formatMessage(
        `'${name}' must be a single character that isn't whitespace, received '${character}'.`,
      );
      throw new Error(message);
    }
  });
  characters.forEach(([name, character], index) => {
    const clash = characters.find(
      ([, otherCharacter], otherIndex) =>
        otherIndex !== index && otherCharacter === character,
    );
    if (clash) {
      const message = formatMessage(
        `'${name}' and '${clash[0]}' must be different characters, both are '${character}'.`,
      );
      throw new Error(message);
    }
  });
};

export class TagRenderer {
  private readonly openingTagCharacter: string;
  private readonly tagStartCharacter: string;
  private readonly tagStart: string;
  private readonly closingTagCharacter: string;
  private readonly paramDelimiterCharacter: string;
  private readonly escapeCharacter: string;
  private readonly tagNameRegexp: RegExp;
  private readonly tagStartRegexp: RegExp;
  private readonly escapeSequenceRegexp: RegExp;

  private tags: Map<string, RegisteredTag> = new Map();
  private fallbackFunction?: FallbackTagFunction;

  get availableTags() {
    return Array.from(this.tags.keys());
  }

  constructor({
    tags: tagsToRegister,
    fallbackFunction,
    syntax: customSyntax,
  }: TagRendererConfig = {}) {
    const syntax: TagSyntax = {
      openingTagCharacter:
        customSyntax?.openingTagCharacter ??
        DEFAULT_TAG_SYNTAX.openingTagCharacter,
      tagStartCharacter:
        customSyntax?.tagStartCharacter ?? DEFAULT_TAG_SYNTAX.tagStartCharacter,
      closingTagCharacter:
        customSyntax?.closingTagCharacter ??
        DEFAULT_TAG_SYNTAX.closingTagCharacter,
      paramDelimiterCharacter:
        customSyntax?.paramDelimiterCharacter ??
        DEFAULT_TAG_SYNTAX.paramDelimiterCharacter,
      escapeCharacter:
        customSyntax?.escapeCharacter ?? DEFAULT_TAG_SYNTAX.escapeCharacter,
    };
    validateSyntax(syntax);
    this.openingTagCharacter = syntax.openingTagCharacter;
    this.tagStartCharacter = syntax.tagStartCharacter;
    this.closingTagCharacter = syntax.closingTagCharacter;
    this.paramDelimiterCharacter = syntax.paramDelimiterCharacter;
    this.escapeCharacter = syntax.escapeCharacter;

    this.tagStart = `${this.openingTagCharacter}${this.tagStartCharacter}`;

    this.tagStartRegexp = new RegExp(
      `${escapeRegExp(this.openingTagCharacter)}${escapeRegExp(this.tagStartCharacter)}${TAG_NAME_PATTERN}(?: |${escapeRegExp(this.closingTagCharacter)}|$)`,
      "y",
    );

    this.tagNameRegexp = new RegExp(`^${TAG_NAME_PATTERN}$`);

    const escapableCharacters = [
      this.openingTagCharacter,
      this.closingTagCharacter,
      this.paramDelimiterCharacter,
      this.escapeCharacter,
    ];
    this.escapeSequenceRegexp = new RegExp(
      `${escapeRegExp(this.escapeCharacter)}(${escapableCharacters.map(escapeRegExp).join("|")})`,
      "g",
    );

    tagsToRegister?.forEach((tagToRegister) => {
      const { name: tagName, aliases = [] } = tagToRegister;
      if (typeof tagName !== "string") {
        const hint =
          "tagName" in tagToRegister
            ? " 'tagName' was renamed to 'name' in 2.0."
            : "";
        console.error(
          formatMessage(
            `Tag is missing a 'name'.${hint} Not registering tag or its aliases.`,
          ),
        );
        return;
      }
      if (!this.tagNameRegexp.test(tagName)) {
        const message = formatMessage(
          `Tag with name '${tagName}' contains invalid characters. ${tagNameValidCharactersMessage}. Not registering tag or its aliases.`,
        );
        console.error(message);
        return;
      }
      if (this.tags.has(tagName)) {
        const message = formatMessage(
          `Tag with name '${tagName}' already registered. Not registering tag or its aliases.`,
        );
        console.error(message);
        return;
      }
      this.tags.set(tagName, tagToRegister);
      aliases.forEach((alias) => {
        if (!this.tagNameRegexp.test(alias)) {
          const message = formatMessage(
            `Tag with name '${tagName}' is trying to register alias '${alias}', however the alias contains invalid characters. ${tagNameValidCharactersMessage}. Not registering this alias. The original tag has still been registered.`,
          );
          console.warn(message);
          return;
        }
        if (this.tags.has(alias)) {
          const message = formatMessage(
            `Tag with name '${tagName}' is trying to register alias '${alias}'. This clashes with an existing tag definition and is not being registered. The original tag has still been registered.`,
          );
          console.warn(message);
          return;
        }
        const aliasedTag: TagToRegister = {
          ...tagToRegister,
          aliases: [...aliases, tagName],
        };
        this.tags.set(alias, aliasedTag);
      });
    });
    this.fallbackFunction = fallbackFunction;
  }

  private startNewElement = (array: string[], character: string) => {
    return [...array, character];
  };

  /** Appends str to the last element, or starts the first element if the array is empty */
  private appendToLastElement = (array: string[], str: string): string[] => {
    const lastElement = array.at(-1);

    if (lastElement !== undefined) {
      return [...array.slice(0, -1), lastElement + str];
    }
    return [str];
  };

  private countEscapesBefore = (text: string, index: number): number =>
    index > 0 && text[index - 1] === this.escapeCharacter
      ? 1 + this.countEscapesBefore(text, index - 1)
      : 0;

  /** Whether the character at index is written literally. Pairs of escape characters are literal escape characters, so it's escaped when an odd number come directly before it. */
  private isEscapedAt = (text: string, index: number) =>
    this.countEscapesBefore(text, index) % 2 === 1;

  /** Removes the escape character from each escape sequence. Other escape characters are kept as written. */
  private removeEscapes = (text: string) =>
    text.replace(this.escapeSequenceRegexp, "$1");

  private isTagString = (text: string) => {
    this.tagStartRegexp.lastIndex = 0;
    return (
      this.tagStartRegexp.test(text) &&
      text.endsWith(this.closingTagCharacter) &&
      !this.isEscapedAt(text, text.length - 1)
    );
  };

  splitByTags = (stringToSplit: string): (string | TagContext<string>)[] => {
    const handleClosingTagCharacter = (
      array: string[],
      braceDepth: number,
      nextCharacter: string,
    ) => {
      if (braceDepth === 0) {
        if (nextCharacter === undefined) {
          return this.appendToLastElement(array, this.closingTagCharacter);
        }
        return this.startNewElement(
          this.appendToLastElement(array, this.closingTagCharacter),
          "",
        );
      }
      // If we're not at the lowest tag, don't start a new element
      return this.appendToLastElement(array, this.closingTagCharacter);
    };

    const { accumulatedArray, braceDepth } = stringToSplit
      .split("")
      .reduce<SplitStringWithBraceDepth>(
        (
          { accumulatedArray, braceDepth },
          character,
          index,
          array,
        ): SplitStringWithBraceDepth => {
          const nextCharacter = array[index + 1];
          const isEscaped = this.isEscapedAt(stringToSplit, index);

          if (character === this.openingTagCharacter && !isEscaped) {
            this.tagStartRegexp.lastIndex = index;
            const isTagStart = this.tagStartRegexp.test(stringToSplit);
            return {
              accumulatedArray:
                braceDepth === 0 && isTagStart
                  ? this.startNewElement(accumulatedArray, character)
                  : this.appendToLastElement(accumulatedArray, character),
              braceDepth:
                isTagStart || braceDepth > 0 ? braceDepth + 1 : braceDepth,
            };
          }

          if (
            character === this.closingTagCharacter &&
            !isEscaped &&
            braceDepth > 0
          ) {
            const newBraceDepth = braceDepth - 1;
            return {
              accumulatedArray: handleClosingTagCharacter(
                accumulatedArray,
                newBraceDepth,
                nextCharacter,
              ),
              braceDepth: newBraceDepth,
            };
          }

          return {
            accumulatedArray: this.appendToLastElement(
              accumulatedArray,
              character,
            ),
            braceDepth,
          };
        },
        { accumulatedArray: [], braceDepth: 0 },
      );
    const splitElements = (elements: string[]) =>
      elements.map((element) =>
        this.isTagString(element) ? this.splitTag(element) : element,
      );

    if (braceDepth === 0) {
      return this.combineAdjacentStrings(splitElements(accumulatedArray));
    }

    // The unclosed tag is always the last element: the depth never returned to 0, so nothing after it started a new element.
    // Show its opening character as text and parse the rest again.
    const unclosed = accumulatedArray[accumulatedArray.length - 1];
    console.warn(
      formatMessage(
        `Unclosed tag. Tag characters can be escaped with '${this.escapeCharacter}' (e.g. '${this.escapeCharacter}${this.openingTagCharacter}'). Tag showing as text: '${unclosed.slice(0, 30)}'`,
      ),
    );
    return this.combineAdjacentStrings([
      ...splitElements(accumulatedArray.slice(0, -1)),
      unclosed[0],
      ...this.splitByTags(unclosed.slice(1)),
    ]);
  };

  splitTag = (tagString: string): TagContext<string> => {
    if (!this.isTagString(tagString)) {
      throw new Error(
        formatMessage(`'${tagString}' is not a tag, so it can't be split.`),
      );
    }
    const withoutBraces = tagString.slice(1, -1);
    const firstSpace = withoutBraces.indexOf(" ");
    if (firstSpace === -1) {
      return {
        name: withoutBraces.slice(1),
        params: [],
        normalisedParams: [],
        tagString: tagString,
      };
    }
    const paramsString = withoutBraces.slice(firstSpace + 1);
    const tagParams = this.splitTagParams(paramsString);

    return {
      name: withoutBraces.slice(1, firstSpace),
      params: tagParams,
      normalisedParams: this.normaliseParams(tagParams),
      tagString: tagString,
    };
  };

  private normaliseParam = (param: string) => {
    return param
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  };

  private splitTagParams = (paramString: string) => {
    if (paramString.trim().length === 0) {
      return [];
    }
    const { accumulatedArray } = paramString
      .split("")
      .reduce<SplitStringWithBraceDepth>(
        (
          { accumulatedArray, braceDepth },
          character,
          index,
        ): SplitStringWithBraceDepth => {
          const isEscaped = this.isEscapedAt(paramString, index);

          if (character === this.openingTagCharacter && !isEscaped) {
            return {
              accumulatedArray: this.appendToLastElement(
                accumulatedArray,
                character,
              ),
              braceDepth: braceDepth + 1,
            };
          }
          if (character === this.closingTagCharacter && !isEscaped) {
            return {
              accumulatedArray: this.appendToLastElement(
                accumulatedArray,
                character,
              ),
              braceDepth: braceDepth - 1,
            };
          }
          if (
            character === this.paramDelimiterCharacter &&
            !isEscaped &&
            braceDepth === 0
          ) {
            return {
              accumulatedArray: this.startNewElement(accumulatedArray, ""),
              braceDepth,
            };
          }

          return {
            accumulatedArray: this.appendToLastElement(
              accumulatedArray,
              character,
            ),
            braceDepth,
          };
        },
        { accumulatedArray: [""], braceDepth: 0 },
      );
    return accumulatedArray;
  };

  private renderTagParams = (params: string[]) =>
    params.flatMap((element) => {
      if (element.includes(this.tagStart)) {
        return this.renderToArray(element);
      }
      return this.removeEscapes(element);
    });

  private normaliseParams = (params: RenderedElement[]): string[] =>
    params.map((element) => {
      if (typeof element === "string") {
        return this.normaliseParam(element);
      }
      return NORMALISED_REACT_ELEMENT_STRING;
    });

  private returnTagStringIfUndefined = (
    value: RenderedElement | undefined,
    tagString: string,
  ) => {
    if (value === undefined) {
      return this.removeEscapes(tagString);
    }
    return value;
  };

  private processTag = ({
    name,
    params: unrenderedParams,
    tagString,
  }: TagContext<string>) => {
    const registeredTag = this.tags.get(name);

    if (!registeredTag) {
      if (!this.fallbackFunction) {
        return this.removeEscapes(tagString);
      }
      const params = this.renderTagParams(unrenderedParams);
      const normalisedParams = this.normaliseParams(params);
      const value = this.fallbackFunction({
        name,
        params,
        normalisedParams,
        tagString,
      });
      return this.returnTagStringIfUndefined(value, tagString);
    }

    if (registeredTag.renderParams === false) {
      const params = unrenderedParams.map(this.removeEscapes);
      const normalisedParams = this.normaliseParams(params);
      const value = registeredTag.func({
        name,
        params,
        normalisedParams,
        tagString,
      });
      return this.returnTagStringIfUndefined(value, tagString);
    }

    const params = this.renderTagParams(unrenderedParams);
    const normalisedParams = this.normaliseParams(params);
    const value = registeredTag.func({
      name,
      params,
      normalisedParams,
      tagString,
    });
    return this.returnTagStringIfUndefined(value, tagString);
  };

  private substituteTags = (
    splitArray: (string | TagContext<string>)[],
  ): RenderedElement[] => {
    return splitArray.map((element) => {
      if (typeof element !== "string") {
        return this.processTag(element);
      }
      return this.removeEscapes(element);
    });
  };

  /** Joins neighbouring strings into one and drops empty strings */
  private combineAdjacentStrings = <T,>(
    elements: (string | T)[],
  ): (string | T)[] => {
    return elements.reduce<(string | T)[]>((accumulator, currentElement) => {
      if (typeof currentElement === "string") {
        if (currentElement === "") {
          return accumulator;
        }
        const lastElement = accumulator.at(-1);
        if (typeof lastElement === "string") {
          return [...accumulator.slice(0, -1), lastElement + currentElement];
        }
      }
      return [...accumulator, currentElement];
    }, []);
  };

  private renderToArray = (text: string) => {
    const textSplitByTags = this.splitByTags(text);
    const substitutedArray = this.substituteTags(textSplitByTags);
    return this.combineAdjacentStrings(substitutedArray);
  };

  render = (text: string) => {
    const rendered = this.renderToArray(text);

    if (rendered.length === 1 && typeof rendered[0] === "string") {
      return rendered[0];
    }
    // Not JSX: some compilers treat spread JSX children as a list needing keys
    return createElement(Fragment, null, ...rendered);
  };
}
