import {
  isSupportedDynamicFieldDataType,
  isUnsupportedDynamicFieldDataType,
} from "../dynamicField";

describe("isUnsupportedDynamicFieldDataType", () => {
  it("returns true for a number data type", () => {
    expect(isUnsupportedDynamicFieldDataType({ number: {} })).toBe(true);
  });

  it("returns true for an enumeration data type", () => {
    expect(
      isUnsupportedDynamicFieldDataType({ enumeration: { options: [] } })
    ).toBe(true);
  });

  it("returns true for an unknown data type", () => {
    expect(isUnsupportedDynamicFieldDataType({ markdown: {} })).toBe(true);
  });

  it("returns false for a text data type", () => {
    expect(isUnsupportedDynamicFieldDataType({ text: {} })).toBe(false);
  });

  it("returns false for a rich text data type", () => {
    expect(isUnsupportedDynamicFieldDataType({ richText: {} })).toBe(false);
  });

  it("returns false for a boolean data type", () => {
    expect(isUnsupportedDynamicFieldDataType({ boolean: {} })).toBe(false);
  });

  // Malformed data types must not be ignored as unsupported, so that setSchema rejects them.
  it("returns false for an undefined data type", () => {
    expect(isUnsupportedDynamicFieldDataType(undefined)).toBe(false);
  });

  it("returns false for a null data type", () => {
    expect(isUnsupportedDynamicFieldDataType(null)).toBe(false);
  });

  it("returns false for a string data type", () => {
    expect(isUnsupportedDynamicFieldDataType("text")).toBe(false);
  });

  it("returns false for an array data type", () => {
    expect(isUnsupportedDynamicFieldDataType([])).toBe(false);
  });

  it("returns false for an empty data type", () => {
    expect(isUnsupportedDynamicFieldDataType({})).toBe(false);
  });

  it("should return false for a data type with multiple supported types", () => {
    expect(isUnsupportedDynamicFieldDataType({ text: {}, richText: {} })).toBe(
      false
    );
  });

  it("returns false for a data type with multiple unsupported types", () => {
    expect(
      isUnsupportedDynamicFieldDataType({ number: {}, markdown: {} })
    ).toBe(false);
  });
});

describe("isSupportedDynamicFieldDataType", () => {
  it.each<[string, unknown]>([
    ["a text data type without options", { text: {} }],
    [
      "a text data type with a string default value",
      { text: { defaultValue: "Title" } },
    ],
    ["a rich text data type without options", { richText: {} }],
    [
      "a rich text data type with a string default value",
      { richText: { defaultValue: "<p>Body</p>" } },
    ],
    ["a boolean data type without options", { boolean: {} }],
    [
      "a boolean data type with a true default value",
      { boolean: { defaultValue: true } },
    ],
    [
      "a boolean data type with a false default value",
      { boolean: { defaultValue: false } },
    ],
  ])("should return true for %s", (_, dataType) => {
    expect(isSupportedDynamicFieldDataType(dataType)).toBe(true);
  });

  it.each<[string, string, unknown]>([
    ["number", "text", { text: { defaultValue: 1 } }],
    ["boolean", "text", { text: { defaultValue: true } }],
    ["boolean", "rich text", { richText: { defaultValue: false } }],
    ["string", "boolean", { boolean: { defaultValue: "true" } }],
  ])(
    "should return false for a %s default value on a %s data type",
    (_, __, dataType) => {
      expect(isSupportedDynamicFieldDataType(dataType)).toBe(false);
    }
  );

  it.each<[string, unknown]>([
    ["a number data type", { number: {} }],
    ["an enumeration data type", { enumeration: { options: [] } }],
    ["an unknown data type", { markdown: {} }],
    ["a data type with an unknown option", { text: { placeholder: "Title" } }],
    ["a data type with null options", { text: null }],
    ["a data type with array options", { richText: [] }],
    ["a data type with non-object options", { boolean: true }],
    ["an undefined data type", undefined],
    ["a null data type", null],
    ["a string data type", "text"],
    ["an array data type", []],
    ["an empty data type", {}],
    ["a data type with multiple types", { text: {}, richText: {} }],
  ])("should return false for %s", (_, dataType) => {
    expect(isSupportedDynamicFieldDataType(dataType)).toBe(false);
  });
});
