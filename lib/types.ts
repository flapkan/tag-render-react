import type React from "react";

export type RenderedElement = React.ReactElement | string;

type TagFunctionParams = {
  rendered: RenderedElement[];
  normalised: RenderedElement[];
};
export type TagFunction = (
  params: TagFunctionParams,
) => RenderedElement | undefined;

export interface RegisteredTag {
  tagName: string;
  func: TagFunction;
  renderParams?: boolean;
  aliases?: string[];
}

export type FallbackTagFunction = TagFunction;

export type TagToRegister = RegisteredTag;

export interface SplitStringWithBraceDepth {
  accumulatedArray: string[];
  braceDepth: number;
}

export interface SplitTag {
  name: string;
  renderedParams: string[];
  normalisedParams: string[];
  tagString: string;
}
