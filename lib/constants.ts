import type { TagSyntax } from "./types";

/**
 * Regex source for a valid tag name. It has no `^` or `$` anchors, so add them to check a whole string: ``new RegExp(`^${TAG_NAME_PATTERN}$`).test(name)``
 */
export const TAG_NAME_PATTERN = "[A-Za-z0-9_-]+";

export const DEFAULT_TAG_SYNTAX: Readonly<TagSyntax> = Object.freeze({
  openingTagCharacter: "{",
  tagStartCharacter: "@",
  closingTagCharacter: "}",
  paramDelimiterCharacter: "|",
  escapeCharacter: "\\",
});

/** Stands in for a React element in normalisedParams. Uppercase, so it can never equal normalised text, which is always lowercase. See rendered params for the actual value */
export const NORMALISED_REACT_ELEMENT_STRING = "[ NORMALISED REACT ELEMENT ]";
