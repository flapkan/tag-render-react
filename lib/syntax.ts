import type { TagSyntax } from "./types";
import { DEFAULT_TAG_SYNTAX, TAG_NAME_PATTERN } from "./constants";
import { formatMessage } from "./formatMessages";
import { escapeRegExp } from "./utils";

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

/**
 * Fills in the default for each character left out, then checks the result and throws if it's invalid.
 * Each field is filled separately, because spreading would let a field set to undefined replace its default.
 */
export const resolveSyntax = (
  customSyntax: Partial<TagSyntax> = {},
): TagSyntax => {
  const syntax: TagSyntax = {
    openingTagCharacter:
      customSyntax.openingTagCharacter ??
      DEFAULT_TAG_SYNTAX.openingTagCharacter,
    tagStartCharacter:
      customSyntax.tagStartCharacter ?? DEFAULT_TAG_SYNTAX.tagStartCharacter,
    closingTagCharacter:
      customSyntax.closingTagCharacter ??
      DEFAULT_TAG_SYNTAX.closingTagCharacter,
    paramDelimiterCharacter:
      customSyntax.paramDelimiterCharacter ??
      DEFAULT_TAG_SYNTAX.paramDelimiterCharacter,
    escapeCharacter:
      customSyntax.escapeCharacter ?? DEFAULT_TAG_SYNTAX.escapeCharacter,
  };
  validateSyntax(syntax);
  return syntax;
};

/** Matches a tag start: the opening and tag start characters, a valid name, then a space, the closing character or the end of the text. It's sticky, so set lastIndex to the position to test. */
export const createTagStartRegexp = ({
  openingTagCharacter,
  tagStartCharacter,
  closingTagCharacter,
}: TagSyntax) =>
  new RegExp(
    `${escapeRegExp(openingTagCharacter)}${escapeRegExp(tagStartCharacter)}${TAG_NAME_PATTERN}(?: |${escapeRegExp(closingTagCharacter)}|$)`,
    "y",
  );

/** Matches the escape character followed by a character it can escape, capturing that character. */
export const createEscapeSequenceRegexp = ({
  openingTagCharacter,
  closingTagCharacter,
  paramDelimiterCharacter,
  escapeCharacter,
}: TagSyntax) => {
  const escapableCharacters = [
    openingTagCharacter,
    closingTagCharacter,
    paramDelimiterCharacter,
    escapeCharacter,
  ];
  return new RegExp(
    `${escapeRegExp(escapeCharacter)}(${escapableCharacters.map(escapeRegExp).join("|")})`,
    "g",
  );
};
