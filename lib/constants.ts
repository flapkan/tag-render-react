import type { TagSyntax } from "./types";

export const DEFAULT_TAG_SYNTAX: Readonly<TagSyntax> = Object.freeze({
  openingTagCharacter: "{",
  tagStartCharacter: "@",
  closingTagCharacter: "}",
  paramDelimiterCharacter: "|",
});

export const NORMALISED_REACT_ELEMENT_STRING =
  "# NORMALISED REACT ELEMENT, see rendered params for actual value #";
