import { isEqual } from "lodash";
import { closeHistory } from "prosemirror-history";
import type {
  AttributeSpec,
  Mark,
  Node,
  NodeSpec,
  NodeType,
} from "prosemirror-model";
import { DOMParser, DOMSerializer } from "prosemirror-model";
import type { Selection } from "prosemirror-state";
import type { DecorationSource, EditorView } from "prosemirror-view";
import { useTyperighterAttrs } from "../../elements/helpers/typerighter";
import type { Field } from "../types/Element";
import type { CheckboxFieldDescription } from "./CheckboxFieldView";
import { CheckboxFieldView, createCheckBoxField } from "./CheckboxFieldView";
import type { BaseFieldDescription } from "./FieldView";
import { FieldContentType, FieldView } from "./FieldView";
import type { RichTextFieldDescription } from "./RichTextFieldView";
import {
  createFlatRichTextField,
  RichTextFieldView,
} from "./RichTextFieldView";
import type { TextFieldDescription } from "./TextFieldView";
import { createTextField, TextFieldView } from "./TextFieldView";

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

type DynamicFieldType = "text" | "richText" | "boolean";

type DynamicFieldValue = string | boolean;

type DynamicFieldDescriptionType =
  | TextFieldDescription
  | RichTextFieldDescription
  | CheckboxFieldDescription;

type DynamicFieldViewType =
  | TextFieldView
  | RichTextFieldView
  | CheckboxFieldView;

export type DynamicChildField = Field<DynamicFieldViewType> & {
  definition: DynamicFieldDefinition;
};

export const isUnsupportedDynamicFieldDataType = (
  dataType: unknown
): boolean => {
  if (!dataType || typeof dataType !== "object" || Array.isArray(dataType)) {
    return false;
  }
  const keys = Object.keys(dataType);
  return keys.length === 1 && keys[0] !== "text" && keys[0] !== "richText";
};

const isSupportedDynamicFieldDataType = (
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
  return (
    optionKeys.every((key) => key === "defaultValue") &&
    (defaultValue === undefined || typeof defaultValue === "string")
  );
};

const isDynamicFieldDefinition = (
  definition: DynamicFieldSchemaDefinition
): definition is DynamicFieldDefinition =>
  isSupportedDynamicFieldDataType(definition.dataType);

const getDynamicFieldType = (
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

const isDynamicFieldAudience = (audience: unknown): boolean =>
  audience === "editorial" || audience === "atom-developer";

export interface DynamicFieldDescription extends BaseFieldDescription<string> {
  type: "dynamic";
  absentOnEmpty?: boolean;
  createRichTextPlugins?: RichTextFieldDescription["createPlugins"];
  // Add additional attributes to the field and its child nodes.
  attrs?: Record<string, AttributeSpec>;
}

export const createDynamicField = (
  options: Omit<DynamicFieldDescription, "type"> = {}
): DynamicFieldDescription => ({ ...options, type: "dynamic" });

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

export const getDynamicChildValue = (
  node: Node,
  serializer: DOMSerializer
): string => {
  if (node.attrs.dataType === "text") {
    return node.textContent;
  }
  const dom = document.createElement("div");
  dom.appendChild(serializer.serializeFragment(node.content));
  return dom.innerHTML;
};

export const getDynamicFieldValue = (
  node: Node,
  serializer: DOMSerializer
): DynamicFieldValue => {
  const initialValue = node.attrs.initialValue as string;
  if (node.childCount === 0) {
    return initialValue;
  }
  const initialValues = parseDynamicFieldValue(initialValue);
  const values = { ...initialValues };
  node.forEach((child) => {
    const id = child.attrs.id as string;
    if (
      !Object.prototype.hasOwnProperty.call(initialValues, id) &&
      child.type.createAndFill(child.attrs)?.content.eq(child.content)
    ) {
      return;
    }
    Object.defineProperty(values, id, {
      value: getDynamicChildValue(child, serializer),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  });
  return isEqual(values, initialValues) ? initialValue : JSON.stringify(values);
};

const createChildNode = (
  nodeType: NodeType,
  id: string,
  dataType: DynamicFieldType,
  value: DynamicFieldValue | undefined
) => {
  const node = nodeType.createAndFill({ id });
  if (!node) {
    throw new Error(
      "[prosemirror-elements]: Could not create a dynamic field."
    );
  }
  if (dataType === "text") {
    return nodeType.create(
      { id },
      value !== undefined && typeof value === "string"
        ? nodeType.schema.text(value)
        : undefined
    );
  }

  if (dataType === "boolean") {
    return nodeType.create({ id, fields: value === true });
  }

  const dom = document.createElement("div");
  dom.innerHTML = typeof value === "string" ? value : "";
  return DOMParser.fromSchema(nodeType.schema).parse(dom, {
    topNode: node,
    preserveWhitespace: "full",
  });
};

export const getDynamicFieldNodeSpec = (
  nodeName: string,
  group: string,
  attrs?: Record<string, AttributeSpec>
): Record<string, NodeSpec> => {
  const textName = `${nodeName}__text`;
  const richTextName = `${nodeName}__richText`;
  const booleanName = `${nodeName}__boolean`;
  // let content = undefined;
  // content = dataType === "text" ? "text*" : "paragraph+";

  const childSpec = (dataType: DynamicFieldType): NodeSpec => {
    let content;
    let marks = "";
    switch (dataType) {
      case "text":
        content = "text*";
        marks = "";
        break;
      case "richText":
        content = "paragraph+";
        break;
      case "boolean":
        content = undefined;
        break;
    }
    return {
      group,
      content,
      marks,
      attrs: {
        ...attrs,
        id: { default: "" },
        dataType: { default: dataType },
      },
      toDOM: (node) => [
        "div",
        {
          "data-pme-dynamic-child": `${nodeName}__${dataType}`,
          "data-id": node.attrs.id as string,
        },
        0,
      ],
      parseDOM: [
        {
          tag: `div[data-pme-dynamic-child="${nodeName}__${dataType}"]`,
          getAttrs: (dom) => ({
            id: dom.getAttribute("data-id"),
          }),
          preserveWhitespace: dataType === "text" ? "full" : false,
        },
      ],
    };
  };

  return {
    [nodeName]: {
      group,
      content: `(${textName}|${richTextName}|${booleanName})*`,
      attrs: { ...attrs, initialValue: { default: "" } },
      toDOM: (node) => [
        "div",
        {
          "data-pme-dynamic": nodeName,
          "data-initial-value": node.attrs.initialValue as string,
        },
        0,
      ],
      parseDOM: [
        {
          tag: `div[data-pme-dynamic="${nodeName}"]`,
          getAttrs: (dom) => ({
            initialValue: dom.getAttribute("data-initial-value") ?? "",
          }),
        },
      ],
    },
    [textName]: childSpec("text"),
    [richTextName]: childSpec("richText"),
  };
};

/**
 * A fixed-schema container whose named text/rich-text children are added at runtime.
 */
export class DynamicFieldView extends FieldView<string> {
  public static fieldType = "dynamic" as const;
  public static fieldContentType = FieldContentType.DYNAMIC;
  public static defaultValue = "";
  public fieldViewElement?: undefined;
  public fields: DynamicChildField[] = [];

  private definitions: readonly DynamicFieldDefinition[] = [];
  private children = new Map<string, DynamicChildField>();
  private subscribers = new Set<() => void>();

  constructor(
    public node: Node,
    private outerView: EditorView,
    private getPos: () => number,
    public offset: number,
    private decorations: DecorationSource,
    private description?: DynamicFieldDescription
  ) {
    super();
  }

  public subscribe = (subscriber: () => void) => {
    this.subscribers.add(subscriber);
    return () => {
      this.subscribers.delete(subscriber);
    };
  };

  public setSchema(schema: readonly DynamicFieldSchemaDefinition[]) {
    const supported = schema.filter(
      ({ dataType }) => !isUnsupportedDynamicFieldDataType(dataType)
    );
    if (supported.length === 0) {
      this.definitions = [];
      this.onUpdate(this.node, this.offset, this.decorations);
      return;
    }
    const definitions: DynamicFieldDefinition[] = [];
    const ids = new Set<string>();
    const initialValues = parseDynamicFieldValue(
      this.node.attrs.initialValue as string
    );
    supported.forEach((definition) => {
      if (
        !definition.id ||
        ids.has(definition.id) ||
        !isDynamicFieldAudience(definition.audience) ||
        !isDynamicFieldDefinition(definition)
      ) {
        throw new Error(
          "[prosemirror-elements]: Invalid or duplicate dynamic field definition."
        );
      }
      ids.add(definition.id);
      if (
        Object.prototype.hasOwnProperty.call(initialValues, definition.id) &&
        typeof initialValues[definition.id] !== "string" &&
        typeof initialValues[definition.id] !== "boolean"
      ) {
        throw new Error(
          `[prosemirror-elements]: Dynamic field "${definition.id}" must contain a string.`
        );
      }
      definitions.push(definition);
    });
    const existing = new Map<string, Node>();
    this.node.forEach((child) => {
      existing.set(child.attrs.id as string, child);
    });
    definitions.forEach((definition) => {
      const child = existing.get(definition.id);
      if (
        child &&
        child.attrs.dataType !== getDynamicFieldType(definition.dataType)
      ) {
        throw new Error(
          `[prosemirror-elements]: Cannot change the type of dynamic field "${definition.id}".`
        );
      }
    });
    this.definitions = definitions;
    const missing = definitions.filter(({ id }) => !existing.has(id));
    if (missing.length > 0) {
      const nodes = missing.map((definition) =>
        createChildNode(
          this.node.type.schema.nodes[
            `${this.node.type.name}__${getDynamicFieldType(
              definition.dataType
            )}`
          ],
          definition.id,
          getDynamicFieldType(definition.dataType),
          Object.prototype.hasOwnProperty.call(initialValues, definition.id)
            ? (initialValues[definition.id] as string)
            : ""
        )
      );
      const pos = this.getPos() + this.offset + this.node.nodeSize;
      this.outerView.dispatch(
        closeHistory(this.outerView.state.tr.insert(pos, nodes)).setMeta(
          "addToHistory",
          false
        )
      );
    }
    this.onUpdate(this.node, this.offset, this.decorations);
  }

  public onUpdate(
    node: Node,
    offset: number,
    decorations: DecorationSource,
    selection?: Selection,
    storedMarks?: readonly Mark[] | null
  ) {
    if (node.type !== this.node.type) {
      return false;
    }
    this.node = node;
    this.offset = offset;
    this.decorations = decorations;
    const next = new Map<string, DynamicChildField>();
    const serializer = DOMSerializer.fromSchema(node.type.schema);
    node.forEach((child, localOffset) => {
      const id = child.attrs.id as string;
      const definition = this.definitions.find(
        (definition) => definition.id === id
      );
      if (!definition) {
        return;
      }
      const childOffset = offset + localOffset + 1;
      let field = this.children.get(id);
      if (!field || field.view.node.type !== child.type) {
        field?.view.destroy();

        let description: DynamicFieldDescriptionType = createTextField();
        let view: DynamicFieldViewType = new TextFieldView(
          child,
          this.outerView,
          this.getPos,
          childOffset,
          decorations,
          description
        );
        const dataType = getDynamicFieldType(definition.dataType);

        if (dataType === "richText") {
          description = createFlatRichTextField({
            createPlugins: this.description?.createRichTextPlugins,
            marks: "em strong link strike",
            placeholder: "Enter text…",
            attrs: useTyperighterAttrs,
          });
          view = new RichTextFieldView(
            child,
            this.outerView,
            this.getPos,
            childOffset,
            decorations,
            description
          );
        } else if (dataType === "boolean") {
          description = createCheckBoxField(false);
          view = new CheckboxFieldView(
            child,
            this.outerView,
            this.getPos,
            childOffset,
            false
          );
        }

        field = {
          name: id,
          definition,
          description,
          view,
          value: getDynamicChildValue(child, serializer),
          errors: [],
          update: (value) => {
            const replacement = createChildNode(
              child.type,
              id,
              child.attrs.dataType as DynamicFieldType,
              value
            );
            const pos = this.getPos() + view.offset + 2;
            this.outerView.dispatch(
              this.outerView.state.tr.replaceWith(
                pos,
                pos + view.node.content.size,
                replacement.content
              )
            );
          },
        };
      }
      field.view.onUpdate(
        child,
        childOffset,
        decorations,
        selection,
        storedMarks
      );
      next.set(id, {
        ...field,
        definition,
        value: getDynamicChildValue(child, serializer),
      });
    });
    this.children.forEach((field, id) => {
      if (!next.has(id)) {
        field.view.destroy();
      }
    });
    this.children = next;
    this.fields = this.definitions.flatMap(({ id }) => {
      const field = next.get(id);
      return field ? [field] : [];
    });
    this.subscribers.forEach((subscriber) => subscriber());
    return true;
  }

  public update(value: string) {
    const values = parseDynamicFieldValue(value);
    const serializer = DOMSerializer.fromSchema(this.node.type.schema);
    const children: Node[] = [];
    this.node.forEach((child) => {
      const id = child.attrs.id as string;
      const childValue = Object.prototype.hasOwnProperty.call(values, id)
        ? values[id]
        : "";
      if (typeof childValue !== "string") {
        throw new Error(
          `[prosemirror-elements]: Dynamic field "${id}" must contain a string.`
        );
      }
      children.push(
        getDynamicChildValue(child, serializer) === childValue
          ? child
          : createChildNode(
              child.type,
              id,
              child.attrs.dataType as DynamicFieldType,
              childValue
            )
      );
    });
    const pos = this.getPos() + this.offset + 1;
    this.outerView.dispatch(
      this.outerView.state.tr.replaceWith(
        pos,
        pos + this.node.nodeSize,
        this.node.type.create(
          { ...this.node.attrs, initialValue: value },
          children
        )
      )
    );
  }

  public updateRaw(value: string) {
    const pos = this.getPos() + this.offset + 1;
    this.outerView.dispatch(
      this.outerView.state.tr.replaceWith(
        pos,
        pos + this.node.nodeSize,
        this.node.type.create({ ...this.node.attrs, initialValue: value })
      )
    );
  }

  public destroy() {
    this.children.forEach((field) => field.view.destroy());
    this.children.clear();
    this.subscribers.clear();
  }
}
