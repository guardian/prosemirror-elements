import type {
  DynamicFieldDataType,
  DynamicFieldDefinition,
  DynamicFieldSchemaDefinition,
} from "../fieldViews/DynamicFieldView";

export type DynamicFieldType = "text" | "richText" | "boolean";

export type DynamicFieldValue = string | boolean;

export const isUnsupportedDynamicFieldDataType = (
  dataType: unknown
): boolean => {
  if (!dataType || typeof dataType !== "object" || Array.isArray(dataType)) {
    return false;
  }
  const keys = Object.keys(dataType);
  return (
    keys.length === 1 &&
    keys[0] !== "text" &&
    keys[0] !== "richText" &&
    keys[0] !== "boolean"
  );
};

export const isSupportedDynamicFieldDataType = (
  dataType: unknown
): dataType is DynamicFieldDataType => {
  if (
    !dataType ||
    typeof dataType !== "object" ||
    Array.isArray(dataType) ||
    Object.keys(dataType).length !== 1
  ) {
    return false;
  }
  const [type] = Object.keys(dataType);
  if (type !== "text" && type !== "richText" && type !== "boolean") {
    return false;
  }

  const options = (dataType as Record<string, unknown>)[type];
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    return false;
  }
  const optionKeys = Object.keys(options);
  const defaultValue = (options as { defaultValue?: unknown }).defaultValue;

  const expectedDefaultValueType = type === "boolean" ? "boolean" : "string";
  return (
    optionKeys.every((key) => key === "defaultValue") &&
    (defaultValue === undefined ||
      typeof defaultValue === expectedDefaultValueType)
  );
};

export const isDynamicFieldDefinition = (
  definition: DynamicFieldSchemaDefinition
): definition is DynamicFieldDefinition =>
  isSupportedDynamicFieldDataType(definition.dataType);

export const getDynamicFieldType = (
  dataType: DynamicFieldDataType
): DynamicFieldType => {
  if ("richText" in dataType) {
    return "richText";
  }
  if ("boolean" in dataType) {
    return "boolean";
  }
  return "text";
};

export const isDynamicFieldAudience = (audience: unknown): boolean =>
  audience === "editorial" || audience === "atom-developer";

export const parseDynamicFieldValue = (
  value: string
): Record<string, unknown> => {
  if (value === "") {
    return {};
  }
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(
      "[prosemirror-elements]: A dynamic field value must be a JSON object."
    );
  }
  return parsed as Record<string, unknown>;
};
