import { describe, expect, test } from "vite-plus/test";
import { checkValue, LOCK, valueEditability, type Setting } from "./model";

const setting = (overrides: Partial<Setting> = {}): Setting => ({
  key: "workspace.name",
  value: "Acme",
  source: "workspace",
  kind: "text",
  ...overrides,
});

describe("valueEditability", () => {
  test("a workspace setting's value is editable", () => {
    expect(valueEditability(setting())).toBe(true);
  });

  test("an environment setting's value is locked", () => {
    expect(valueEditability(setting({ source: "environment" }))).toEqual({
      locked: LOCK.environment,
    });
    expect(LOCK.environment).toBe("Set by environment");
  });
});

describe("checkValue", () => {
  test("trims text", () => {
    expect(checkValue(setting(), "  Acme Ltd ")).toBe("Acme Ltd");
  });

  test.each(["", "   "])("rejects empty text %j", (raw) => {
    expect(() => checkValue(setting(), raw)).toThrow("A value is required.");
  });

  test.each([
    ["30", "30"],
    [" 7 ", "7"],
  ])("accepts the count %j", (raw, expected) => {
    expect(checkValue(setting({ kind: "count" }), raw)).toBe(expected);
  });

  test.each(["0", "-5", "1.5", "07", "ten"])("rejects the count %j", (raw) => {
    expect(() => checkValue(setting({ kind: "count" }), raw)).toThrow(
      "Enter a whole number of 1 or more.",
    );
  });
});
