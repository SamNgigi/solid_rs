import { expect, test } from "vite-plus/test";
import { checkFields, FieldErrors } from "./types";

const check = (field: string, value: unknown) => {
  if (value === "") throw new Error(`A ${field} is required.`);
  return { [field]: typeof value === "string" ? value.trim() : value };
};

test("checkFields merges each field's checked change", () => {
  expect(checkFields({ name: " Ada ", qty: 2 }, check)).toEqual({ name: "Ada", qty: 2 });
});

test("checkFields reports every field that fails, by key", () => {
  let error: unknown;
  try {
    checkFields({ name: "", kind: "", qty: 2 }, check);
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(FieldErrors);
  expect((error as FieldErrors).fields).toEqual({
    name: "A name is required.",
    kind: "A kind is required.",
  });
  expect((error as FieldErrors).message).toBe("A name is required.");
});
