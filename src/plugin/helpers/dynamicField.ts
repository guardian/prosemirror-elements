import type { DOMSerializer, Node } from "prosemirror-model";
import type { DecorationSource, EditorView } from "prosemirror-view";
import { useTyperighterAttrs } from "../../elements/helpers/typerighter";
import {
  CheckboxFieldView,
  createCheckBoxField,
} from "../fieldViews/CheckboxFieldView";
import type {
  DynamicFieldDataType,
  DynamicFieldDefinition,
  DynamicFieldDescription,
  DynamicFieldSchemaDefinition,
  SupportedDynamicFieldDescription,
  SupportedDynamicFieldView,
} from "../fieldViews/DynamicFieldView.types";
import {
  createFlatRichTextField,
  RichTextFieldView,
} from "../fieldViews/RichTextFieldView";
import { createTextField, TextFieldView } from "../fieldViews/TextFieldView";

export type DynamicFieldType = "text" | "richText" | "boolean";

export type DynamicFieldValue = string | boolean;

export const isUnsupportedDynamicFieldDataType = (
  dataType: unknown
): boolean => {
  if (!dataType || typeof dataType !== "object" || Array.isArray(dataType)) {
    return false;
  }
  const keys = Object.keys(dataType);
  const toReturn =
    keys.length === 1 &&
    keys[0] !== "text" &&
    keys[0] !== "richText" &&
    keys[0] !== "boolean";
  return toReturn;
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

export const buildDescriptionFromDataType = (
  dataType: DynamicFieldType,
  description?: DynamicFieldDescription
): SupportedDynamicFieldDescription => {
  switch (dataType) {
    case "text":
      return createTextField();
    case "richText":
      return createFlatRichTextField({
        createPlugins: description?.createRichTextPlugins,
        marks: "em strong link strike",
        placeholder: "Enter text…",
        attrs: useTyperighterAttrs,
      });
    case "boolean":
      return createCheckBoxField(false);
  }
};

export const buildViewFromDescription = (
  description: SupportedDynamicFieldDescription,
  child: Node,
  outerView: EditorView,
  getPos: () => number,
  childOffset: number,
  decorations: DecorationSource
): SupportedDynamicFieldView => {
  switch (description.type) {
    case "text":
      return new TextFieldView(
        child,
        outerView,
        getPos,
        childOffset,
        decorations,
        description
      );
    case "richText":
      return new RichTextFieldView(
        child,
        outerView,
        getPos,
        childOffset,
        decorations,
        description
      );
    case "checkbox":
      return new CheckboxFieldView(
        child,
        outerView,
        getPos,
        childOffset,
        false
      );
  }
};

export const getDynamicChildValue = (
  node: Node,
  serializer: DOMSerializer
): string => {
  if (node.attrs.dataType === "text") {
    return node.textContent;
  }
  if (node.attrs.dataType === "boolean") {
    return node.attrs.fields === true ? "true" : "false";
  }

  // for dataType === "rich-text"
  const dom = document.createElement("div");
  dom.appendChild(serializer.serializeFragment(node.content));
  return dom.innerHTML;
};

export const doesNodeAlreadyExist = (
  child: Node,
  initialValues: Record<string, unknown>,
  dataType: string,
  id: string // nodeId
): boolean => {
  if (Object.hasOwn(initialValues, id)) {
    return false;
  }
  if (dataType === "boolean") {
    // An undefined `fields` falls back to its default, giving us an unchanged child to compare with.
    const toReturn = child.type
      .create({ ...child.attrs, fields: undefined })
      .eq(child);
    console.log("does node already exist boolean", toReturn);
    return toReturn;
  }
  return (
    child.type.createAndFill(child.attrs)?.content.eq(child.content) ?? false
  );
};
