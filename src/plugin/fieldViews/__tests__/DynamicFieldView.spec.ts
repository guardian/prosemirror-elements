import { collab, receiveTransaction, sendableSteps } from "prosemirror-collab";
import { undo } from "prosemirror-history";
import { DOMParser, DOMSerializer, Schema } from "prosemirror-model";
import type { AttributeSpec } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import { DecorationSet, EditorView } from "prosemirror-view";
import { createElementSpec } from "../../elementSpec";
import { createEditorWithElements } from "../../helpers/test";
import { CheckboxFieldView } from "../CheckboxFieldView";
import {
  createDynamicField,
  DynamicFieldView,
  getDynamicFieldNodeSpec,
} from "../DynamicFieldView";
import type { DynamicFieldDefinition } from "../DynamicFieldView";
import { RichTextFieldView } from "../RichTextFieldView";
import { createTextField, TextFieldView } from "../TextFieldView";

const definitions: DynamicFieldDefinition[] = [
  {
    id: "title",
    dataType: { text: {} },
    name: "Title",
    audience: "editorial",
  },
  {
    id: "body",
    dataType: { richText: {} },
    name: "Body",
    description: "Details",
    audience: "editorial",
  },
];

const editors: EditorView[] = [];

const setup = (
  customData = "",
  prefix = "Prefix",
  attrs?: Record<string, AttributeSpec>
) => {
  let dynamicView: DynamicFieldView | undefined;
  const element = createElementSpec(
    {
      before: createTextField(),
      customData: createDynamicField({ absentOnEmpty: true, attrs }),
      following: createTextField(),
    },
    (_, __, fields) => {
      dynamicView = fields.customData.view;
    },
    undefined,
    () => undefined
  );
  const editor = createEditorWithElements({ atom: element });
  editors.push(editor.view);
  editor.insertElement({
    elementName: "atom",
    values: { before: prefix, customData, following: "Following" },
  })(editor.view.state, editor.view.dispatch);
  if (!dynamicView) {
    throw new Error("Dynamic field was not created");
  }
  const getData = () => {
    const node = editor.view.state.doc.firstChild;
    if (!node) {
      throw new Error("Element was not created");
    }
    return editor.getElementDataFromNode(node, editor.serializer)?.values;
  };
  return { ...editor, dynamicView, getData };
};

afterEach(() => {
  editors.splice(0).forEach((view) => view.destroy());
});

describe("getDynamicFieldNodeSpec", () => {
  const schema = new Schema({
    nodes: {
      doc: { content: "custom" },
      text: {},
      paragraph: { content: "text*" },
      ...getDynamicFieldNodeSpec("custom", "field", {
        customAttr: { default: "default" },
      }),
    },
  });

  const roundTrip = (fields: boolean) => {
    const doc = schema.nodes.doc.create(
      undefined,
      schema.nodes.custom.create(
        undefined,
        schema.nodes.custom__boolean.create({ id: "isLive", fields })
      )
    );
    const dom = document.createElement("div");
    dom.appendChild(
      DOMSerializer.fromSchema(schema).serializeFragment(doc.content)
    );
    return { doc, parsed: DOMParser.fromSchema(schema).parse(dom) };
  };

  it("should create an unchecked boolean child when no value is given", () => {
    const child = schema.nodes.custom__boolean.create({ id: "isLive" });
    expect(child.isLeaf).toBe(true);
    expect(child.attrs).toEqual({
      customAttr: "default",
      id: "isLive",
      dataType: "boolean",
      fields: false,
    });
  });

  it("should allow boolean children alongside text and rich text children", () => {
    const node = schema.nodes.custom.create(undefined, [
      schema.nodes.custom__text.create({ id: "title" }),
      schema.nodes.custom__boolean.create({ id: "isLive" }),
      schema.nodes.custom__richText.create(
        { id: "body" },
        schema.nodes.paragraph.create()
      ),
    ]);
    expect(() => node.check()).not.toThrow();
  });

  it("should round-trip a boolean child through the DOM when it is checked", () => {
    const { doc, parsed } = roundTrip(true);
    expect(parsed.toJSON()).toEqual(doc.toJSON());
  });

  it("should round-trip a boolean child through the DOM when it is unchecked", () => {
    const { doc, parsed } = roundTrip(false);
    expect(parsed.toJSON()).toEqual(doc.toJSON());
  });
});

describe("DynamicFieldView", () => {
  it("applies optional node attributes and preserves them on updates", () => {
    const withoutAttrs = setup();
    expect(withoutAttrs.dynamicView.node.attrs.customAttr).toBeUndefined();
    withoutAttrs.dynamicView.setSchema(definitions);
    withoutAttrs.dynamicView.fields.forEach(({ view }) => {
      expect(view.node.attrs.customAttr).toBeUndefined();
    });

    const editor = setup("", "Prefix", { customAttr: { default: "default" } });
    expect(editor.dynamicView.node.attrs.customAttr).toBe("default");
    const pos = editor.dynamicView.offset + 1;
    editor.view.dispatch(
      editor.view.state.tr.setNodeMarkup(pos, undefined, {
        ...editor.dynamicView.node.attrs,
        customAttr: "changed",
      })
    );
    editor.dynamicView.setSchema(definitions);
    expect(
      editor.dynamicView.fields.map(({ view }) => view.node.attrs)
    ).toEqual([
      { customAttr: "default", id: "title", dataType: "text" },
      { customAttr: "default", id: "body", dataType: "richText" },
    ]);
    editor.dynamicView.fields[0].update("Title");
    editor.dynamicView.update('{"title":"Updated","body":"<p>Body</p>"}');
    expect(editor.dynamicView.node.attrs.customAttr).toBe("changed");
    expect(editor.dynamicView.fields[0].value).toBe("Updated");
    editor.dynamicView.fields.forEach(({ view }) => {
      expect(view.node.attrs.customAttr).toBe("default");
    });
    editor.view.state.doc.check();
  });

  it("preserves optional and unresolved JSON values before a schema is supplied", () => {
    expect(setup().getData()).toEqual({
      before: "Prefix",
      following: "Following",
    });
    const value = '{ "title": "Original", "unknown": { "nested": true } }';
    const editor = setup(value);
    expect(editor.getData()?.customData).toBe(value);
    editor.dynamicView.setSchema([]);
    expect(editor.getData()?.customData).toBe(value);
  });

  it("creates typed children in schema order and populates values by id", () => {
    const editor = setup(
      JSON.stringify({
        body: "<p>Hello <strong>world</strong></p>",
        title: "Literal <strong>text</strong>",
      })
    );
    editor.dynamicView.setSchema(definitions);
    const [title, body] = editor.dynamicView.fields;
    expect(title.name).toBe("title");
    expect(title.value).toBe("Literal <strong>text</strong>");
    expect(title.description.type).toBe("text");
    expect(body.description.type).toBe("richText");
    expect(body.value).toBe("<p>Hello <strong>world</strong></p>");
    expect(body.view.node.firstChild?.firstChild?.marks).toEqual([]);
    expect(body.view.node.firstChild?.lastChild?.marks[0].type.name).toBe(
      "strong"
    );
    expect(editor.getData()?.before).toBe("Prefix");
    expect(editor.getData()?.following).toBe("Following");
    editor.view.state.doc.check();
  });

  it("should create a text view when the data type is text", () => {
    const editor = setup();
    editor.dynamicView.setSchema([
      { id: "title", dataType: { text: {} }, audience: "editorial" },
    ]);
    const [field] = editor.dynamicView.fields;
    expect(field.description.type).toBe("text");
    expect(field.view).toBeInstanceOf(TextFieldView);
  });

  it("should create a rich text view when the data type is richText", () => {
    const editor = setup();
    editor.dynamicView.setSchema([
      { id: "body", dataType: { richText: {} }, audience: "editorial" },
    ]);
    const [field] = editor.dynamicView.fields;
    expect(field.description.type).toBe("richText");
    expect(field.view).toBeInstanceOf(RichTextFieldView);
  });

  it("should create a checkbox view when the data type is boolean", () => {
    const editor = setup();
    editor.dynamicView.setSchema([
      { id: "isLive", dataType: { boolean: {} }, audience: "editorial" },
    ]);
    const [field] = editor.dynamicView.fields;
    expect(field.description.type).toBe("checkbox");
    expect(field.view).toBeInstanceOf(CheckboxFieldView);
  });

  it("creates empty fields without adding absent values to customData", () => {
    const editor = setup();
    editor.dynamicView.setSchema(definitions);
    expect(editor.dynamicView.fields).toHaveLength(2);
    expect(editor.dynamicView.fields[0].value).toBe("");
    expect(editor.dynamicView.fields[1].value).toBe("<p></p>");
    expect(editor.getData()?.customData).toBeUndefined();
  });

  const setupBoolean = (
    customData = "",
    attrs?: Record<string, AttributeSpec>
  ) => {
    const editor = setup(customData, "Prefix", attrs);
    editor.dynamicView.setSchema([
      { id: "isLive", dataType: { boolean: {} }, audience: "editorial" },
    ]);
    const setChecked = (checked: boolean) => {
      const checkbox = editor.dynamicView.fields[0].view.fieldViewElement.querySelector(
        "input"
      );
      if (!checkbox) {
        throw new Error("Checkbox was not created");
      }
      checkbox.checked = checked;
      checkbox.dispatchEvent(new Event("change"));
    };
    return { ...editor, setChecked };
  };

  it("should keep the field and its other attributes when a checkbox is checked", () => {
    const editor = setupBoolean("", { customAttr: { default: "default" } });
    editor.setChecked(true);
    expect(editor.dynamicView.fields.map(({ value }) => value)).toEqual([
      "true",
    ]);
    expect(editor.dynamicView.node.child(0).attrs).toEqual({
      customAttr: "default",
      id: "isLive",
      dataType: "boolean",
      fields: true,
    });
    editor.view.state.doc.check();
  });

  it("should not add a boolean to customData when it has not been checked", () => {
    const editor = setupBoolean();
    expect(editor.getData()?.customData).toBeUndefined();
  });

  it("should add a boolean to customData when it is checked", () => {
    const editor = setupBoolean();
    editor.setChecked(true);
    expect(editor.getData()?.customData).toBe('{"isLive":"true"}');
  });

  it("should keep a boolean in customData when a saved value is unchecked", () => {
    const editor = setupBoolean('{"isLive":"true"}');
    editor.setChecked(false);
    expect(editor.getData()?.customData).toBe('{"isLive":"false"}');
  });

  it("persists edits as JSON while preserving unknown keys and neighboring fields", () => {
    const editor = setup('{"title":"Original","unknown":{"keep":true}}');
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.fields[0].update("Updated");
    expect(editor.dynamicView.fields[1].view.offset).toBe(
      editor.dynamicView.offset + editor.dynamicView.node.child(0).nodeSize + 1
    );
    editor.view.state.doc.check();
    editor.dynamicView.fields[1].update("<p><em>Rich text</em></p>");
    expect(JSON.parse(editor.getData()?.customData ?? "")).toEqual({
      title: "Updated",
      body: "<p><em>Rich text</em></p>",
      unknown: { keep: true },
    });
    expect(editor.getData()?.following).toBe("Following");
    editor.view.state.doc.check();
  });

  it("updates child positions when the element or preceding fields move", () => {
    const editor = setup('{"title":"Original"}');
    editor.dynamicView.setSchema(definitions);
    const titleView = editor.dynamicView.fields[0].view;
    editor.view.dispatch(editor.view.state.tr.insertText("Longer ", 2));
    const paragraph = editor.schema.nodes.paragraph.create(
      undefined,
      editor.schema.text("Before the element")
    );
    editor.view.dispatch(editor.view.state.tr.insert(0, paragraph));
    expect(titleView.offset).toBe(editor.dynamicView.offset + 1);
    expect(titleView.node.textContent).toBe("Original");
    editor.dynamicView.fields[0].update("Still in the right field");
    const element = editor.view.state.doc.child(1);
    expect(
      editor.getElementDataFromNode(element, editor.serializer)?.values
    ).toEqual({
      before: "Longer Prefix",
      customData: '{"title":"Still in the right field"}',
      following: "Following",
    });
    editor.view.state.doc.check();
  });

  it("reuses views and values when definitions are reordered, hidden, and restored", () => {
    const editor = setup('{"title":"Original"}');
    editor.dynamicView.setSchema(definitions);
    const original = editor.dynamicView.fields[0].view;
    const count = editor.dynamicView.node.childCount;
    editor.dynamicView.setSchema([...definitions].reverse());
    expect(editor.dynamicView.fields[1].view).toBe(original);
    expect(editor.dynamicView.node.childCount).toBe(count);
    editor.dynamicView.setSchema([]);
    expect(editor.dynamicView.fields).toEqual([]);
    expect(editor.getData()?.customData).toBe('{"title":"Original"}');
    editor.dynamicView.setSchema(definitions);
    expect(editor.dynamicView.fields[0].value).toBe("Original");
  });

  it("ignores unsupported types while preserving their values and supported fields", () => {
    const editor = setup(
      '{"title":"Original","other":{"nested":true},"body":"<p>Body</p>"}'
    );
    const unsupported = [
      { id: "other", dataType: { number: {} }, audience: "editorial" as const },
      {
        id: "title",
        dataType: { markdown: {} },
        audience: "editorial" as const,
      },
    ];
    editor.dynamicView.setSchema([
      unsupported[0],
      definitions[0],
      unsupported[1],
      definitions[1],
    ]);
    expect(editor.dynamicView.fields.map(({ name }) => name)).toEqual([
      "title",
      "body",
    ]);
    editor.dynamicView.fields[0].update("Updated");
    expect(JSON.parse(editor.getData()?.customData ?? "")).toEqual({
      title: "Updated",
      other: { nested: true },
      body: "<p>Body</p>",
    });

    editor.dynamicView.setSchema(unsupported);
    expect(editor.dynamicView.fields).toEqual([]);
    editor.dynamicView.setSchema(definitions);
    expect(editor.dynamicView.fields.map(({ value }) => value)).toEqual([
      "Updated",
      "<p>Body</p>",
    ]);
    editor.view.state.doc.check();
  });

  it("treats a schema containing only unsupported types as empty", () => {
    const editor = setup('{"other":');
    editor.dynamicView.setSchema([
      { id: "other", dataType: { number: {} }, audience: "editorial" },
    ]);
    expect(editor.dynamicView.fields).toEqual([]);
    expect(editor.getData()?.customData).toBe('{"other":');
  });

  it("rejects malformed values when a schema is supplied, duplicate ids, incompatible types and non-string values", () => {
    ["null", "[]", "123", "invalid"].forEach((value) => {
      const editor = setup(value);
      expect(editor.getData()?.customData).toBe(value);
      editor.dynamicView.setSchema([]);
      const dom = document.createElement("div");
      dom.appendChild(
        DOMSerializer.fromSchema(editor.schema).serializeFragment(
          editor.view.state.doc.content
        )
      );
      const parsed = DOMParser.fromSchema(editor.schema).parse(dom);
      expect(parsed.toJSON()).toEqual(editor.view.state.doc.toJSON());
      expect(editor.schema.nodeFromJSON(parsed.toJSON()).eq(parsed)).toBe(true);
      expect(() => editor.dynamicView.setSchema(definitions)).toThrow();
    });
    const editor = setup('{"title":"Original","number":42}');
    expect(() =>
      editor.dynamicView.setSchema([definitions[0], definitions[0]])
    ).toThrow("duplicate");
    expect(() =>
      editor.dynamicView.setSchema([
        { id: "number", dataType: { text: {} }, audience: "editorial" },
      ])
    ).toThrow("must contain a string");
    editor.dynamicView.setSchema(definitions);
    expect(() =>
      editor.dynamicView.setSchema([
        {
          id: "title",
          dataType: { richText: {} },
          audience: "editorial",
        },
      ])
    ).toThrow("Cannot change the type");
    expect(editor.dynamicView.fields[0].value).toBe("Original");
  });

  it("rejects malformed dataType configurations", () => {
    const editor = setup();
    const invalidDefinitions = ([
      { id: "missing-type", dataType: {}, audience: "editorial" },
      {
        id: "multiple-types",
        dataType: { text: {}, richText: {} },
        audience: "editorial",
      },
      {
        id: "invalid-default",
        dataType: { text: { defaultValue: 1 } },
        audience: "editorial",
      },
    ] as unknown) as DynamicFieldDefinition[];
    expect(() => editor.dynamicView.setSchema(invalidDefinitions)).toThrow(
      "Invalid or duplicate dynamic field definition"
    );
  });

  it("rejects unrecognized audiences without replacing the existing schema", () => {
    const editor = setup();
    editor.dynamicView.setSchema(definitions);
    const invalid = [
      JSON.parse(
        '{"id":"other","dataType":{"text":{}},"audience":"unknown"}'
      ) as DynamicFieldDefinition,
      JSON.parse(
        '{"id":"missing","dataType":{"text":{}}}'
      ) as DynamicFieldDefinition,
    ];
    invalid.forEach((definition) => {
      expect(() => editor.dynamicView.setSchema([definition])).toThrow(
        "Invalid or duplicate dynamic field definition"
      );
    });
    expect(editor.dynamicView.fields.map(({ name }) => name)).toEqual([
      "title",
      "body",
    ]);
  });

  it("supports ids that overlap with Object.prototype", () => {
    const editor = setup('{"__proto__":"A","constructor":"B"}');
    editor.dynamicView.setSchema([
      { id: "__proto__", dataType: { text: {} }, audience: "editorial" },
      { id: "constructor", dataType: { text: {} }, audience: "editorial" },
      { id: "toString", dataType: { text: {} }, audience: "editorial" },
    ]);
    editor.dynamicView.fields[0].update("Changed");
    expect(JSON.parse(editor.getData()?.customData ?? "")).toEqual(
      JSON.parse('{"__proto__":"Changed","constructor":"B"}')
    );
  });

  it("preserves literal markup when programmatically updating a text child", () => {
    const editor = setup();
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.fields[0].update("<strong>Not rich text</strong>");
    expect(editor.dynamicView.fields[0].value).toBe(
      "<strong>Not rich text</strong>"
    );
    expect(JSON.parse(editor.getData()?.customData ?? "")).toEqual({
      title: "<strong>Not rich text</strong>",
    });
  });

  it("applies programmatic JSON updates to existing children", () => {
    const editor = setup('{"title":"Original"}');
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.update(
      '{"title":"New","body":"<p>New body</p>","other":true}'
    );
    expect(editor.dynamicView.fields.map(({ value }) => value)).toEqual([
      "New",
      "<p>New body</p>",
    ]);
    expect(JSON.parse(editor.getData()?.customData ?? "")).toEqual({
      title: "New",
      body: "<p>New body</p>",
      other: true,
    });
  });

  it("preserves arbitrary raw values when previously materialized children are incompatible", () => {
    const editor = setup('{"title":"Original","body":"<p>Text</p>"}');
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.setSchema([]);
    editor.dynamicView.updateRaw(
      '{"title":{"nested":true},"body":"<p>New</p>"}'
    );
    expect(editor.getData()?.customData).toBe(
      '{"title":{"nested":true},"body":"<p>New</p>"}'
    );
    expect(editor.dynamicView.node.childCount).toBe(0);
    expect(() => editor.dynamicView.setSchema(definitions)).toThrow(
      'Dynamic field "title" must contain a string'
    );
    editor.view.state.doc.check();
  });

  it("stores arbitrary raw strings after materialized children and rematerializes them", () => {
    const editor = setup('{"title":"Original"}');
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.fields[0].update("Changed");
    editor.dynamicView.setSchema([]);
    editor.dynamicView.updateRaw('{"title":');
    expect(editor.getData()?.customData).toBe('{"title":');
    expect(editor.dynamicView.node.childCount).toBe(0);
    editor.dynamicView.updateRaw('{"title":"Restored"}');
    editor.dynamicView.setSchema(definitions);
    expect(editor.dynamicView.fields[0].value).toBe("Restored");
    expect(editor.getData()?.customData).toBe('{"title":"Restored"}');
  });

  it("round-trips the internal nodes through DOM and ProseMirror JSON", () => {
    const editor = setup(
      '{"title":"Original","body":"<p><strong>Body</strong></p>"}'
    );
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.fields[0].update("Changed");
    const serializer = DOMSerializer.fromSchema(editor.schema);
    const dom = document.createElement("div");
    dom.appendChild(
      serializer.serializeFragment(editor.view.state.doc.content)
    );
    const parsed = DOMParser.fromSchema(editor.schema).parse(dom);
    expect(parsed.toJSON()).toEqual(editor.view.state.doc.toJSON());
    expect(editor.schema.nodeFromJSON(parsed.toJSON()).eq(parsed)).toBe(true);
  });

  it("undoes content edits without undoing schema installation", () => {
    const editor = setup('{"title":"Original"}');
    editor.dynamicView.setSchema(definitions);
    editor.dynamicView.fields[0].update("Changed");
    expect(undo(editor.view.state, editor.view.dispatch)).toBe(true);
    expect(editor.dynamicView.fields[0].value).toBe("Original");
    expect(editor.dynamicView.fields).toHaveLength(2);
  });

  it("rebases concurrent character edits in a materialized field", () => {
    const editor = setup('{"title":"AB"}');
    editor.dynamicView.setSchema(definitions);
    const node = editor.dynamicView.node;
    const clientA = new EditorView(document.createElement("div"), {
      state: EditorState.create({
        doc: editor.view.state.doc,
        plugins: [collab({ clientID: "A" })],
      }),
    });
    const clientB = new EditorView(document.createElement("div"), {
      state: EditorState.create({
        doc: editor.view.state.doc,
        plugins: [collab({ clientID: "B" })],
      }),
    });
    editors.push(clientA, clientB);
    const makeField = (view: EditorView) =>
      new DynamicFieldView(
        node,
        view,
        () => 0,
        editor.dynamicView.offset,
        DecorationSet.empty
      );
    const fieldA = makeField(clientA);
    const fieldB = makeField(clientB);
    fieldA.setSchema(definitions);
    fieldB.setSchema(definitions);
    const start = editor.dynamicView.offset + 3;
    clientA.dispatch(clientA.state.tr.insertText("a", start + 1));
    clientB.dispatch(clientB.state.tr.insertText("b", start + 2));
    const first = sendableSteps(clientA.state);
    if (!first) {
      throw new Error("No steps from A");
    }
    for (const view of [clientA, clientB]) {
      view.dispatch(
        receiveTransaction(
          view.state,
          first.steps,
          first.steps.map(() => "A")
        )
      );
    }
    const second = sendableSteps(clientB.state);
    if (!second) {
      throw new Error("No steps from B");
    }
    for (const view of [clientA, clientB]) {
      view.dispatch(
        receiveTransaction(
          view.state,
          second.steps,
          second.steps.map(() => "B")
        )
      );
    }
    expect(clientA.state.doc.eq(clientB.state.doc)).toBe(true);
    expect(clientA.state.doc.firstChild?.child(1).firstChild?.textContent).toBe(
      "AaBb"
    );
    fieldA.destroy();
    fieldB.destroy();
  });
});
