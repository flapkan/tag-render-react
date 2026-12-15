import type React from "react";

export type RenderedElement = React.ReactElement | string;

export interface TagContext<
  P extends RenderedElement | string = RenderedElement,
> {
  /** The name as called in the text. May be a tag's alias */
  tagName: string;
  params: P[];
  /** Lowercase, trimmed and without accents. React elements are replaced with a placeholder */
  normalisedParams: string[];
  /** The tag's original unrendered text, including its braces */
  tagString: string;
}
export type TagFunction<P extends RenderedElement | string = RenderedElement> =
  (context: TagContext<P>) => RenderedElement | undefined;

interface RegisteredTagCommonProperties {
  tagName: string;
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
}

export interface SplitStringWithBraceDepth {
  accumulatedArray: string[];
  braceDepth: number;
}

export interface SplitTag {
  name: string;
  params: string[];
  normalisedParams: string[];
  tagString: string;
}
