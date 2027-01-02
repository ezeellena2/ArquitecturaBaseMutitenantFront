import { expect, it } from "vitest";
import { takeLinkedConversation } from "./conversationLink";

const id = "3d1f0f64-1f0e-4c52-9d5d-0a3f6a1c7e11";

it.each([
  ["", null, ""],
  ["?vista=1", null, "?vista=1"],
  [`?conversation=${id}`, id, ""],
  [`?tenant=t&conversation=${id}`, id, "?tenant=t"],
  ["?conversation=../otra", null, ""],
  [`?conversation=${id}&conversation=${id}`, null, ""],
])("de %s toma %s y deja %s", (search, conversationId, rest) => {
  expect(takeLinkedConversation(search)).toEqual({ conversationId, rest });
});
