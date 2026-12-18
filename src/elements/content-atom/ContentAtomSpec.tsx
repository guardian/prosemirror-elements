import {
  createCustomDropdownField,
  createCustomField,
} from "../../plugin/fieldViews/CustomFieldView";
import { createDynamicField } from "../../plugin/fieldViews/DynamicFieldView";
import type { DynamicFieldSchemaDefinition } from "../../plugin/fieldViews/DynamicFieldView";
import type { RichTextFieldDescription } from "../../plugin/fieldViews/RichTextFieldView";
import { createTextField } from "../../plugin/fieldViews/TextFieldView";
import { undefinedDropdownValue } from "../../plugin/helpers/constants";
import { jsonValidator } from "../../plugin/helpers/validation";
import { useTyperighterAttrs } from "../helpers/typerighter";

export type ContentAtomData = {
  defaultHtml: string;
  hasUnpublishedChanges: boolean;
  isPublished: boolean;
  title: string;
  embedLink: string;
  editorLink: string;
  data?: {
    interactive?: {
      customDataDefinitions: DynamicFieldSchemaDefinition[];
    };
  };
};

export type FetchContentAtomData = (
  atomType: string,
  id: string
) => Promise<ContentAtomData>;

export const createContentAtomFields = (
  createRichTextPlugins?: RichTextFieldDescription["createPlugins"]
) => ({
  id: createTextField(),
  atomType: createTextField(),
  role: createCustomDropdownField(undefinedDropdownValue, [
    { text: "inline (default)", value: undefinedDropdownValue },
    { text: "Immersive", value: "immersive" },
  ]),
  isMandatory: createCustomField(true, true),
  customData: createDynamicField({
    absentOnEmpty: true,
    attrs: useTyperighterAttrs,
    createRichTextPlugins,
    validators: [jsonValidator],
  }),
});

export const contentAtomFields = createContentAtomFields();
