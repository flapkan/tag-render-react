import type { RenderedElement } from "./types";
import { NORMALISED_REACT_ELEMENT_STRING } from "./constants";

export const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

export const startNewElement = (array: string[], character: string) => [
  ...array,
  character,
];

/** Appends str to the last element, or starts the first element if the array is empty */
export const appendToLastElement = (array: string[], str: string): string[] => {
  const lastElement = array.at(-1);

  if (lastElement !== undefined) {
    return [...array.slice(0, -1), lastElement + str];
  }
  return [str];
};

/** Joins neighbouring strings into one and drops empty strings */
export const combineAdjacentStrings = <T>(
  elements: (string | T)[],
): (string | T)[] =>
  elements.reduce<(string | T)[]>((accumulator, currentElement) => {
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

export const normaliseParam = (param: string) =>
  param
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export const normaliseParams = (params: RenderedElement[]): string[] =>
  params.map((element) =>
    typeof element === "string"
      ? normaliseParam(element)
      : NORMALISED_REACT_ELEMENT_STRING,
  );
