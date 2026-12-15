import type { TagToRegister } from "../lib/types";

export const boldTextTag: TagToRegister = {
  name: "boldText",
  func: ({ params }) => `B(${params.join()})B`,
  aliases: ["bT"],
};

export const boldReactTag: TagToRegister = {
  name: "bold",
  func: ({ params }) => <b>{...params}</b>,
  aliases: ["b"],
};
