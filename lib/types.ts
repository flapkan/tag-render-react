import type React from "react";

export type RenderedElement = React.ReactElement | string;

export interface TagContext<
  P extends RenderedElement | string = RenderedElement,
> {
  /** The name as called in the text. May be a tag's alias */
  name: string;
  params: P[];
  /** Lowercase, trimmed and without accents. React elements are replaced with a placeholder */
  normalisedParams: string[];
  /** The tag as written, including its braces and any escapes. It isn't rendered */
  rawTag: string;
}
export type TagFunction<P extends RenderedElement | string = RenderedElement> =
  (context: TagContext<P>) => RenderedElement | undefined;

interface RegisteredTagCommonProperties {
  name: string;
  aliases?: string[];
}

interface RegisteredTagWithRenderedParams extends RegisteredTagCommonProperties {
  func: TagFunction<RenderedElement>;
  renderParams?: true;
}

interface RegisteredTagUnrenderedParams extends RegisteredTagCommonProperties {
  func: TagFunction<string>;
  renderParams: false;
}

export type RegisteredTag =
  | RegisteredTagWithRenderedParams
  | RegisteredTagUnrenderedParams;

export type FallbackTagFunction = TagFunction;

export type TagToRegister = RegisteredTag;

export interface TagSyntax {
  /** Opens a tag. Default `{` */
  openingTagCharacter: string;
  /** Follows the opening character to mark a tag. Default `@` */
  tagStartCharacter: string;
  /** Closes a tag. Default `}` */
  closingTagCharacter: string;
  /** Separates params. Default `|` */
  paramDelimiterCharacter: string;
  /** Placed before the opening, closing, param delimiter or escape character to write it literally. Default `\` */
  escapeCharacter: string;
}

export interface TagRendererConfig {
  tags?: TagToRegister[];
  fallbackFunction?: FallbackTagFunction;
  /** Characters used to write tags. Any left out keep their defaults. */
  syntax?: Partial<TagSyntax>;
}
