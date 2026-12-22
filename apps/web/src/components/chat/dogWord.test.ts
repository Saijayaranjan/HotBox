import { expect, it } from "vite-plus/test";

import { findDogWord, namesOwner } from "./dogWord";

it("answers to its name as a whole word in any case", () => {
  expect(findDogWord("anubhuv")).toEqual({ start: 0, end: 7 });
  expect(findDogWord("hey Anubhuv, sit")).toEqual({ start: 4, end: 11 });
  expect(findDogWord("anubhav")).toEqual({ start: 0, end: 7 });
  expect(findDogWord("anubhu")).toBeNull();
  expect(findDogWord("anubhuva")).toBeNull();
  expect(findDogWord("my_anubhuv.ts")).toBeNull();
});

it("knows the owner by name", () => {
  expect(namesOwner("built by Srikanth")).toBe(true);
  expect(namesOwner("srikanth's")).toBe(true);
  expect(namesOwner("srikanthv")).toBe(false);
});
