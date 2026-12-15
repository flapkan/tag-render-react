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

import { cloneElement, createElement, Fragment } from "react";
import type {
  FallbackTagFunction,
  TagToRegister,
  RegisteredTag,
  RenderedElement,
  SplitStringWithBraceDepth,
  TagSyntax,
  TagContext,
} from "./types";
import { TAG_NAME_PATTERN } from "./constants";
import { formatMessage, tagNameValidCharactersMessage } from "./formatMessages";
import {
  appendToLastElement,
  combineAdjacentStrings,
  normaliseParams,
  startNewElement,
} from "./utils";
import {
  createEscapeSequenceRegexp,
  createTagStartRegexp,
  resolveSyntax,
} from "./syntax";

interface TagRendererConfig {
  tags?: TagToRegister[];
  fallbackFunction?: FallbackTagFunction;
  /** Characters used to write tags. Any left out keep their defaults. */
  syntax?: Partial<TagSyntax>;
}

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
    const syntax = resolveSyntax(customSyntax);
    this.openingTagCharacter = syntax.openingTagCharacter;
    this.tagStartCharacter = syntax.tagStartCharacter;
    this.closingTagCharacter = syntax.closingTagCharacter;
    this.paramDelimiterCharacter = syntax.paramDelimiterCharacter;
    this.escapeCharacter = syntax.escapeCharacter;

    this.tagStart = `${this.openingTagCharacter}${this.tagStartCharacter}`;
    this.tagNameRegexp = new RegExp(`^${TAG_NAME_PATTERN}$`);
    this.tagStartRegexp = createTagStartRegexp(syntax);
    this.escapeSequenceRegexp = createEscapeSequenceRegexp(syntax);

    tagsToRegister?.forEach(this.registerTag);
    this.fallbackFunction = fallbackFunction;
  }

  /** Registers a tag and its aliases, logging and skipping any with an invalid or duplicate name */
  private registerTag = (tagToRegister: TagToRegister) => {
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
    aliases.forEach((alias) => this.registerAlias(tagToRegister, alias));
  };

  /** Registers an alias of a registered tag, logging and skipping it if its name is invalid or taken */
  private registerAlias = (tagToRegister: TagToRegister, alias: string) => {
    const { name: tagName, aliases = [] } = tagToRegister;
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
          return appendToLastElement(array, this.closingTagCharacter);
        }
        return startNewElement(
          appendToLastElement(array, this.closingTagCharacter),
          "",
        );
      }
      // If we're not at the lowest tag, don't start a new element
      return appendToLastElement(array, this.closingTagCharacter);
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
                  ? startNewElement(accumulatedArray, character)
                  : appendToLastElement(accumulatedArray, character),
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
            accumulatedArray: appendToLastElement(accumulatedArray, character),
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
      return combineAdjacentStrings(splitElements(accumulatedArray));
    }

    // The unclosed tag is always the last element: the depth never returned to 0, so nothing after it started a new element.
    // Show its opening character as text and parse the rest again.
    const unclosed = accumulatedArray[accumulatedArray.length - 1];
    console.warn(
      formatMessage(
        `Unclosed tag. Tag characters can be escaped with '${this.escapeCharacter}' (e.g. '${this.escapeCharacter}${this.openingTagCharacter}'). Tag showing as text: '${unclosed.slice(0, 30)}'`,
      ),
    );
    return combineAdjacentStrings([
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
      normalisedParams: normaliseParams(tagParams),
      tagString: tagString,
    };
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
              accumulatedArray: appendToLastElement(
                accumulatedArray,
                character,
              ),
              braceDepth: braceDepth + 1,
            };
          }
          if (character === this.closingTagCharacter && !isEscaped) {
            return {
              accumulatedArray: appendToLastElement(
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
              accumulatedArray: startNewElement(accumulatedArray, ""),
              braceDepth,
            };
          }

          return {
            accumulatedArray: appendToLastElement(accumulatedArray, character),
            braceDepth,
          };
        },
        { accumulatedArray: [""], braceDepth: 0 },
      );
    return accumulatedArray;
  };

  /**
   * Renders each param to exactly one value, so a param's position never depends on what it contains.
   * A param that mixes text and elements becomes one Fragment.
   * Elements get their position as a key, unless the tag function set one, because tag functions often spread params as children.
   */
  private renderTagParams = (params: string[]): RenderedElement[] =>
    params.map((param, index) => {
      if (!param.includes(this.tagStart)) {
        return this.removeEscapes(param);
      }
      const parts = this.renderToArray(param);
      const rendered =
        // Not JSX: some compilers treat spread JSX children as a list needing keys
        parts.length === 1 ? parts[0] : createElement(Fragment, null, ...parts);
      if (typeof rendered === "string" || rendered.key !== null) {
        return rendered;
      }
      return cloneElement(rendered, { key: index });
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
      const normalisedParams = normaliseParams(params);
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
      const normalisedParams = normaliseParams(params);
      const value = registeredTag.func({
        name,
        params,
        normalisedParams,
        tagString,
      });
      return this.returnTagStringIfUndefined(value, tagString);
    }

    const params = this.renderTagParams(unrenderedParams);
    const normalisedParams = normaliseParams(params);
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

  private renderToArray = (text: string) => {
    const textSplitByTags = this.splitByTags(text);
    const substitutedArray = this.substituteTags(textSplitByTags);
    return combineAdjacentStrings(substitutedArray);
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
