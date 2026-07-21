import type React from "react";

export type RenderedElement = React.ReactElement | string;

type TagFunctionParamsObject = {
  params: RenderedElement[];
  normalisedParams: string[];
};
export type TagFunction = (
  paramsObject: TagFunctionParamsObject,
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
  params: string[];
  normalisedParams: string[];
  tagString: string;
}
