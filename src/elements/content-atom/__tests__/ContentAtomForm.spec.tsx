import {
  fireEvent,
  getByLabelText,
  getByText,
  queryByText,
  waitFor,
} from "@testing-library/dom";
import { act } from "@testing-library/react";
import type { DynamicFieldDefinition } from "../../../plugin/fieldViews/DynamicFieldView";
import { createEditorWithElements } from "../../../plugin/helpers/test";
import { createContentAtomElement } from "../ContentAtomForm";
import type { FetchContentAtomSchema } from "../ContentAtomSpec";

const fetchData = () =>
  Promise.resolve({
    defaultHtml: "",
    hasUnpublishedChanges: false,
    isPublished: true,
    title: "Test atom",
    embedLink: "",
    editorLink: "",
  });

const definitions: DynamicFieldDefinition[] = [
  {
    id: "title",
    dataType: { text: {} },
    name: "Custom title",
    description: "A title",
  },
  { id: "body", dataType: { richText: {} } },
];

const views: Array<ReturnType<typeof createEditorWithElements>["view"]> = [];

const setup = (fetchSchema?: FetchContentAtomSchema, customData?: string) => {
  const editor = createEditorWithElements({
    atom: createContentAtomElement(fetchData, fetchSchema),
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
  it("adds fields after fetching the schema and populates matching ids", async () => {
    let resolveSchema: ((schema: DynamicFieldDefinition[]) => void) | undefined;
    const fetchSchema = jest.fn(
      () =>
        new Promise<DynamicFieldDefinition[]>((resolve) => {
          resolveSchema = resolve;
        })
    );
    const editor = setup(
      fetchSchema,
      '{"title":"Saved title","body":"<p><strong>Saved body</strong></p>"}'
    );
    expect(fetchSchema).toHaveBeenCalledWith("interactive", "atom-id");
    expect(queryByText(editor.view.dom, "Custom title")).toBeNull();
    await act(async () => {
      resolveSchema?.(definitions);
      await Promise.resolve();
    });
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

  it("continues working without a schema callback or returned definitions", async () => {
    const first = setup();
    const second = setup(
      () => Promise.resolve(undefined),
      '{"untouched":"value"}'
    );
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
    let resolveSchema: ((schema: DynamicFieldDefinition[]) => void) | undefined;
    const editor = setup(
      () =>
        new Promise((resolve) => {
          resolveSchema = resolve;
        }),
      '{"title":"Original"}'
    );
    const input = getByLabelText<HTMLTextAreaElement>(
      editor.view.dom,
      "Custom data"
    );
    act(() => {
      fireEvent.change(input, { target: { value: '{"title":' } });
    });
    await act(async () => {
      resolveSchema?.(definitions);
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(
        getByLabelText<HTMLTextAreaElement>(editor.view.dom, "Custom data")
          .value
      ).toBe('{"title":');
      expect(queryByText(editor.view.dom, "Custom title")).toBeNull();
      expect(getByText(editor.view.dom, /Unexpected end/)).toBeTruthy();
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
  });
  it("shows schema fetch failures without removing the normal atom fields", async () => {
    const editor = setup(() =>
      Promise.reject(new Error("Service unavailable"))
    );
    await waitFor(() => {
      expect(
        getByText(editor.view.dom, "Unable to load custom field definitions.")
      ).toBeTruthy();
      expect(getByLabelText(editor.view.dom, "Weighting")).toBeTruthy();
      expect(getByLabelText(editor.view.dom, "Custom data")).toBeTruthy();
    });
  });

  it("treats an empty schema as a defined schema", async () => {
    const editor = setup(() => Promise.resolve([]), '{"title":"Original"}');
    await waitFor(() => {
      expect(editor.view.dom.querySelector('textarea[id$="-json"]')).toBeNull();
    });
  });

  it("shows invalid definitions as an error instead of mounting incorrect fields", async () => {
    const editor = setup(() =>
      Promise.resolve([definitions[0], definitions[0]])
    );
    await waitFor(() => {
      expect(
        getByText(editor.view.dom, /Invalid or duplicate dynamic field/)
      ).toBeTruthy();
    });
    expect(queryByText(editor.view.dom, "Custom title")).toBeNull();
  });

  it("ignores a stale schema response when the atom identity changes", async () => {
    let resolveOld: ((schema: DynamicFieldDefinition[]) => void) | undefined;
    const fetchSchema = jest.fn((_: string, id: string) =>
      id === "atom-id"
        ? new Promise<DynamicFieldDefinition[]>((resolve) => {
            resolveOld = resolve;
          })
        : Promise.resolve([
            { id: "new", dataType: { text: {} }, name: "New field" },
          ])
    );
    const editor = setup(fetchSchema);
    act(() => {
      let idPos: number | undefined;
      editor.view.state.doc.descendants((node, pos) => {
        if (node.type.name === "atom__id") {
          idPos = pos + 1;
        }
      });
      if (idPos === undefined) {
        throw new Error("Missing id field");
      }
      editor.view.dispatch(
        editor.view.state.tr.insertText(
          "new-id",
          idPos,
          idPos + "atom-id".length
        )
      );
    });
    await waitFor(() =>
      expect(getByLabelText(editor.view.dom, "New field")).toBeTruthy()
    );
    await act(async () => {
      resolveOld?.(definitions);
      await Promise.resolve();
    });
    expect(queryByText(editor.view.dom, "Custom title")).toBeNull();
    expect(getByLabelText(editor.view.dom, "New field")).toBeTruthy();
  });
});
