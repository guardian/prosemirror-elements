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
import type { DynamicFieldType } from "../helpers/dynamicField";
import {
  buildDescriptionFromDataType,
  buildViewFromDescription,
  doesNodeAlreadyExist,
  getDynamicChildValue,
  getDynamicFieldType,
  isDynamicFieldAudience,
  isDynamicFieldDefinition,
  isUnsupportedDynamicFieldDataType,
  parseDynamicFieldValue,
} from "../helpers/dynamicField";
import type {
  DynamicChildField,
  DynamicFieldDefinition,
  DynamicFieldDescription,
  DynamicFieldSchemaDefinition,
  SupportedDynamicFieldDescription,
  SupportedDynamicFieldView,
} from "./DynamicFieldView.types";
import { FieldContentType, FieldView } from "./FieldView";

export type {
  DynamicChildField,
  DynamicFieldDataType,
  DynamicFieldDefinition,
  DynamicFieldDescription,
  DynamicFieldSchemaDefinition,
} from "./DynamicFieldView.types";

export const createDynamicField = (
  options: Omit<DynamicFieldDescription, "type"> = {}
): DynamicFieldDescription => ({ ...options, type: "dynamic" });

export const getDynamicFieldValue = (
  node: Node,
  serializer: DOMSerializer
): string => {
  const initialValue = node.attrs.initialValue as string;
  if (node.childCount === 0) {
    return initialValue;
  }
  const initialValues = parseDynamicFieldValue(initialValue);
  const values = { ...initialValues };
  node.forEach((child) => {
    const id = child.attrs.id as string;
    if (
      doesNodeAlreadyExist(
        child,
        initialValues,
        child.attrs.dataType as string,
        id
      )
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
  console.log("value", values);
  const toReturn = isEqual(values, initialValues)
    ? initialValue
    : JSON.stringify(values);
  console.log("get dynamicFieldView return", toReturn);
  return toReturn;
};

const createChildNode = (
  nodeType: NodeType,
  id: string,
  dataType: DynamicFieldType,
  value: string
) => {
  console.log("in createChildNode");
  const node = nodeType.createAndFill({ id });
  console.log("node in createChildNode", node);
  if (!node) {
    throw new Error(
      "[prosemirror-elements]: Could not create a dynamic field."
    );
  }
  if (dataType === "text") {
    return nodeType.create(
      { id },
      value ? nodeType.schema.text(value) : undefined
    );
  }
  if (dataType === "boolean") {
    console.log("excuse me", value);
    return nodeType.create({ id, fields: value === "true" ? true : false });
  }
  const dom = document.createElement("div");
  dom.innerHTML = value;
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
  const childSpec = (dataType: "text" | "richText"): NodeSpec => ({
    group,
    content: dataType === "text" ? "text*" : "paragraph+",
    marks: dataType === "text" ? "" : undefined,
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
  });
  // Boolean children are leaf nodes: their value is stored in the `fields`
  // attribute, as CheckboxFieldView expects, rather than in their content.
  const booleanSpec: NodeSpec = {
    group,
    atom: true,
    attrs: {
      ...attrs,
      id: { default: "" },
      dataType: { default: "boolean" },
      fields: { default: false },
    },
    toDOM: (node) => [
      "div",
      {
        "data-pme-dynamic-child": booleanName,
        "data-id": node.attrs.id as string,
        fields: JSON.stringify(node.attrs.fields),
      },
    ],
    parseDOM: [
      {
        tag: `div[data-pme-dynamic-child="${booleanName}"]`,
        getAttrs: (dom) => ({
          id: dom.getAttribute("data-id"),
          fields: dom.getAttribute("fields") === "true",
        }),
      },
    ],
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
    [booleanName]: booleanSpec,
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
        Object.hasOwn(initialValues, definition.id) &&
        typeof initialValues[definition.id] !== "string"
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
          Object.hasOwn(initialValues, definition.id)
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
        const description: SupportedDynamicFieldDescription = buildDescriptionFromDataType(
          getDynamicFieldType(definition.dataType),
          this.description
        );
        const view: SupportedDynamicFieldView = buildViewFromDescription(
          description,
          child,
          this.outerView,
          this.getPos,
          childOffset,
          decorations
        );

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
              String(value)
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
    console.log("Updating dynamic field with value:", value);
    const values = parseDynamicFieldValue(value);
    const serializer = DOMSerializer.fromSchema(this.node.type.schema);
    const children: Node[] = [];
    this.node.forEach((child) => {
      const id = child.attrs.id as string;
      const childValue = Object.hasOwn(values, id) ? values[id] : "";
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
