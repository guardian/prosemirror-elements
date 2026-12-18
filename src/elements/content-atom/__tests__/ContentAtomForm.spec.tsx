import {
  fireEvent,
  getByLabelText,
  getByText,
  queryByText,
  waitFor,
} from "@testing-library/dom";
import { act } from "@testing-library/react";
import { Plugin } from "prosemirror-state";
import type {
  DynamicFieldDefinition,
  DynamicFieldSchemaDefinition,
} from "../../../plugin/fieldViews/DynamicFieldView";
import type { RichTextFieldDescription } from "../../../plugin/fieldViews/RichTextFieldView";
import { createEditorWithElements } from "../../../plugin/helpers/test";
import { createContentAtomElement } from "../ContentAtomForm";

const fetchData = (
  customDataDefinitions?: DynamicFieldSchemaDefinition[]
) => () =>
  Promise.resolve({
    defaultHtml: "",
    hasUnpublishedChanges: false,
    isPublished: true,
    title: "Test atom",
    embedLink: "",
    editorLink: "",
    ...(customDataDefinitions && {
      data: {
        interactive: {
          customDataDefinitions,
        },
      },
    }),
  });

const definitions: DynamicFieldDefinition[] = [
  {
    id: "title",
    dataType: { text: {} },
    name: "Custom title",
    description: "A title",
    audience: "editorial",
  },
  { id: "body", dataType: { richText: {} }, audience: "editorial" },
];

const views: Array<ReturnType<typeof createEditorWithElements>["view"]> = [];

const setup = (
  customDataDefinitions?: DynamicFieldSchemaDefinition[],
  customData?: string,
  createCaptionPlugins?: RichTextFieldDescription["createPlugins"]
) => {
  const editor = createEditorWithElements({
    atom: createContentAtomElement(
      fetchData(customDataDefinitions),
      createCaptionPlugins
    ),
  });
  views.push(editor.view);
  act(() => {
    editor.insertElement({
      elementName: "atom",
      values: { atomType: "interactive", id: "atom-id", customData },
    })(editor.view.state, editor.view.dispatch);
  });
  return editor;
};

afterEach(() => {
  act(() => views.splice(0).forEach((view) => view.destroy()));
});

describe("content atom custom data", () => {
  it("installs caption plugins on dynamic rich-text editors only", async () => {
    const mounted = jest.fn();
    const createRichTextPlugins: NonNullable<
      RichTextFieldDescription["createPlugins"]
    > = jest.fn(() => [
      new Plugin({
        view: (view) => {
          mounted(view.state.doc.type.name);
          return {};
        },
      }),
    ]);
    const editor = setup(
      definitions,
      '{"title":"Saved","body":"<p>Body</p>"}',
      createRichTextPlugins
    );
    await waitFor(() => {
      expect(getByLabelText(editor.view.dom, "body").textContent).toBe("Body");
      expect(mounted).toHaveBeenCalledTimes(1);
    });
    expect(createRichTextPlugins).toHaveBeenCalledTimes(1);
    expect(createRichTextPlugins).toHaveBeenCalledWith(editor.schema);
    expect(mounted).toHaveBeenCalledWith("atom__customData__richText");
  });

  it("adds fields after fetching the schema and populates matching ids", async () => {
    const editor = setup(
      definitions,
      '{"title":"Saved title","body":"<p><strong>Saved body</strong></p>"}'
    );
    await waitFor(() => {
      expect(getByLabelText(editor.view.dom, "Custom title").textContent).toBe(
        "Saved title"
      );
      expect(getByLabelText(editor.view.dom, "body").textContent).toBe(
        "Saved body"
      );
      expect(getByText(editor.view.dom, "A title")).toBeTruthy();
    });
    expect(editor.view.dom.querySelector("strong")?.textContent).toBe(
      "Saved body"
    );
    const typerighterNodes: string[] = [];
    editor.view.state.doc.descendants((node) => {
      if (node.type.name.startsWith("atom__customData")) {
        typerighterNodes.push(node.type.name);
        expect(node.attrs.useTyperighter).toBe(true);
      }
    });
    expect(typerighterNodes).toEqual([
      "atom__customData",
      "atom__customData__text",
      "atom__customData__richText",
    ]);
  });

  it("continues working without a schema", async () => {
    const first = setup();
    const second = setup(undefined, '{"untouched":"value"}');
    await waitFor(() => {
      expect(
        getByText(first.view.dom, /Interactive\s+- Test atom/)
      ).toBeTruthy();
      expect(
        getByText(second.view.dom, /Interactive\s+- Test atom/)
      ).toBeTruthy();
      expect(
        getByLabelText<HTMLTextAreaElement>(second.view.dom, "Custom data")
          .value
      ).toBe('{"untouched":"value"}');
    });
    const node = second.view.state.doc.firstChild;
    if (!node) {
      throw new Error("Missing element");
    }
    expect(
      second.getElementDataFromNode(node, second.serializer)?.values.customData
    ).toBe('{"untouched":"value"}');
  });

  it("saves arbitrary raw strings when no schema is available", async () => {
    const editor = setup(undefined, '{"title":"Original"}');
    const input = getByLabelText<HTMLTextAreaElement>(
      editor.view.dom,
      "Custom data"
    );
    expect(input.value).toBe('{"title":"Original"}');

    act(() => {
      fireEvent.change(input, { target: { value: '{"title":' } });
    });
    expect(input.value).toBe('{"title":');
    expect(getByText(editor.view.dom, /^Invalid JSON:/)).toBeTruthy();
    const getCustomData = () => {
      const node = editor.view.state.doc.firstChild;
      if (!node) {
        throw new Error("Missing element");
      }
      return editor.getElementDataFromNode(node, editor.serializer)?.values
        .customData;
    };
    expect(getCustomData()).toBe('{"title":');

    for (const value of ["not JSON", "null", "[]", "123"]) {
      act(() => {
        fireEvent.change(input, { target: { value } });
      });
      expect(input.value).toBe(value);
      expect(getCustomData()).toBe(value);
    }
    expect(queryByText(editor.view.dom, /^Invalid JSON:/)).toBeNull();
    await waitFor(() =>
      expect(
        getByText(editor.view.dom, /Interactive\s+- Test atom/)
      ).toBeTruthy()
    );
  });

  it("reflects external updates to the raw value", async () => {
    const editor = setup(undefined, '{"title":"Original"}');
    const input = getByLabelText<HTMLTextAreaElement>(
      editor.view.dom,
      "Custom data"
    );
    act(() => {
      let pos = -1;
      editor.view.state.doc.descendants((node, offset) => {
        if (node.type.name === "atom__customData") {
          pos = offset;
        }
      });
      if (pos < 0) {
        throw new Error("Missing custom data");
      }
      const node = editor.view.state.doc.nodeAt(pos);
      if (!node) {
        throw new Error("Missing custom data node");
      }
      editor.view.dispatch(
        editor.view.state.tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          initialValue: '{"title":"Remote"}',
        })
      );
    });
    expect(input.value).toBe('{"title":"Remote"}');
    await waitFor(() =>
      expect(
        getByText(editor.view.dom, /Interactive\s+- Test atom/)
      ).toBeTruthy()
    );
  });

  it("keeps raw text editable if a schema arrives and cannot parse it", async () => {
    const editor = setup(definitions, '{"title":"Original"}');
    const input = getByLabelText<HTMLTextAreaElement>(
      editor.view.dom,
      "Custom data"
    );
    act(() => {
      fireEvent.change(input, { target: { value: '{"title":' } });
    });
    await waitFor(() => {
      expect(
        getByLabelText<HTMLTextAreaElement>(editor.view.dom, "Custom data")
          .value
      ).toBe('{"title":');
      expect(queryByText(editor.view.dom, "Custom title")).toBeNull();
      expect(getByText(editor.view.dom, /^Invalid JSON:/)).toBeTruthy();
      expect(getByText(editor.view.dom, /^Unexpected end/)).toBeTruthy();
    });
    act(() => {
      fireEvent.change(getByLabelText(editor.view.dom, "Custom data"), {
        target: { value: '{"title":"Changed"}' },
      });
    });
    await waitFor(() =>
      expect(getByLabelText(editor.view.dom, "Custom title").textContent).toBe(
        "Changed"
      )
    );
    expect(queryByText(editor.view.dom, /^Invalid JSON:/)).toBeNull();
  });

  it("treats an empty schema as a defined schema", async () => {
    const editor = setup([], '{"title":"Original"}');
    await waitFor(() => {
      expect(editor.view.dom.querySelector('textarea[id$="-json"]')).toBeNull();
    });
  });

  it("renders supported fields when the fetched schema includes unsupported types", async () => {
    const editor = setup(
      [
        {
          id: "count",
          dataType: { number: {} },
          name: "Count",
          audience: "editorial",
        },
        ...definitions,
      ],
      '{"count":42,"title":"Saved","body":"<p>Body</p>"}'
    );
    await waitFor(() => {
      expect(getByLabelText(editor.view.dom, "Custom title").textContent).toBe(
        "Saved"
      );
      expect(getByLabelText(editor.view.dom, "body").textContent).toBe("Body");
    });
    expect(getByText(editor.view.dom, "Count")).toBeTruthy();
    expect(
      getByText(editor.view.dom, "this field type is not yet supported")
    ).toBeTruthy();
    expect(
      queryByText(editor.view.dom, /Invalid or duplicate dynamic field/)
    ).toBeNull();
    const node = editor.view.state.doc.firstChild;
    if (!node) {
      throw new Error("Element was not created");
    }
    expect(
      JSON.parse(
        editor.getElementDataFromNode(node, editor.serializer)?.values
          .customData ?? ""
      )
    ).toMatchObject({ count: 42 });
  });

  it("shows a notice for an unsupported-only schema without changing raw data", async () => {
    const value = '{"count":';
    const editor = setup(
      [{ id: "count", dataType: { number: {} }, audience: "editorial" }],
      value
    );
    await waitFor(() => {
      expect(getByText(editor.view.dom, "count")).toBeTruthy();
      expect(
        getByText(editor.view.dom, "this field type is not yet supported")
      ).toBeTruthy();
    });
    const node = editor.view.state.doc.firstChild;
    if (!node) {
      throw new Error("Element was not created");
    }
    expect(
      editor.getElementDataFromNode(node, editor.serializer)?.values.customData
    ).toBe(value);
  });

  it("shows invalid definitions as an error instead of mounting incorrect fields", async () => {
    const editor = setup([definitions[0], definitions[0]]);
    await waitFor(() => {
      expect(
        getByText(editor.view.dom, /Invalid or duplicate dynamic field/)
      ).toBeTruthy();
    });
    expect(queryByText(editor.view.dom, "Custom title")).toBeNull();
  });
});
