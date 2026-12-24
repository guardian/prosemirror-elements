import type { AttributeSpec } from "prosemirror-model";
import type { Field } from "../types/Element";
import type {
  CheckboxFieldDescription,
  CheckboxFieldView,
} from "./CheckboxFieldView";
import type { BaseFieldDescription } from "./FieldView";
import type {
  RichTextFieldDescription,
  RichTextFieldView,
} from "./RichTextFieldView";
import type { TextFieldDescription, TextFieldView } from "./TextFieldView";

export type DynamicFieldDataType =
  | { text: { defaultValue?: string } }
  | { richText: { defaultValue?: string } }
  | { number: { defaultValue?: number; min?: number; max?: number } }
  | {
      enumeration: {
        options: Array<{ value: string; label: string }>;
        defaultValue?: string;
      };
    }
  | { boolean: { defaultValue?: boolean } };

export type DynamicFieldDefinition = {
  id: string;
  dataType: DynamicFieldDataType;
  name?: string;
  description?: string;
  audience: "editorial" | "atom-developer";
};

export type DynamicFieldSchemaDefinition = Omit<
  DynamicFieldDefinition,
  "dataType"
> & { dataType: unknown };

export interface DynamicFieldDescription extends BaseFieldDescription<string> {
  type: "dynamic";
  absentOnEmpty?: boolean;
  createRichTextPlugins?: RichTextFieldDescription["createPlugins"];
  // Add additional attributes to the field and its child nodes.
  attrs?: Record<string, AttributeSpec>;
}

export type SupportedDynamicFieldDataTypes = "text" | "richText" | "boolean";

export type SupportedDynamicFieldDescription =
  | TextFieldDescription
  | RichTextFieldDescription
  | CheckboxFieldDescription;

export type SupportedDynamicFieldView =
  | TextFieldView
  | RichTextFieldView
  | CheckboxFieldView;

export type DynamicChildField = Field<SupportedDynamicFieldView> & {
  definition: DynamicFieldDefinition;
};
