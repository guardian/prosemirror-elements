import {
  createCustomDropdownField,
  createCustomField,
} from "../../plugin/fieldViews/CustomFieldView";
import { createDynamicField } from "../../plugin/fieldViews/DynamicFieldView";
import type { DynamicFieldDefinition } from "../../plugin/fieldViews/DynamicFieldView";
import { createTextField } from "../../plugin/fieldViews/TextFieldView";
import { undefinedDropdownValue } from "../../plugin/helpers/constants";
import { useTyperighterAttrs } from "../helpers/typerighter";

export type ContentAtomData = {
  defaultHtml: string;
  hasUnpublishedChanges: boolean;
  isPublished: boolean;
  title: string;
  embedLink: string;
  editorLink: string;
};

export type FetchContentAtomData = (
  atomType: string,
  id: string
) => Promise<ContentAtomData>;

export type FetchContentAtomSchema = (
  atomType: string,
  id: string
) => Promise<readonly DynamicFieldDefinition[] | undefined>;

export const contentAtomFields = {
  id: createTextField(),
  atomType: createTextField(),
  role: createCustomDropdownField(undefinedDropdownValue, [
    { text: "inline (default)", value: undefinedDropdownValue },
    { text: "Immersive", value: "immersive" },
  ]),
  isMandatory: createCustomField(true, true),
  customData: createDynamicField({
    absentOnEmpty: false,
    attrs: useTyperighterAttrs,
  }),
};
