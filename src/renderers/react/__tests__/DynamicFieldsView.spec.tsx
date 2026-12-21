import {
  fireEvent,
  getAllByText,
  getByLabelText,
  getByRole,
  getByText,
  waitFor,
} from "@testing-library/dom";
import { act } from "@testing-library/react";
import { createDynamicField } from "../../../plugin/fieldViews/DynamicFieldView";
import type {
  DynamicFieldDefinition,
  DynamicFieldSchemaDefinition,
} from "../../../plugin/fieldViews/DynamicFieldView";
import { createEditorWithElements } from "../../../plugin/helpers/test";
import { createReactElementSpec } from "../createReactElementSpec";
import { DynamicFieldsView } from "../DynamicFieldsView";
import type { DynamicFieldHeadingProps } from "../DynamicFieldsView";

const schema: DynamicFieldDefinition[] = [
  {
    id: "title",
    dataType: { text: {} },
    name: "Title",
    description: "Help",
    audience: "editorial",
  },
  { id: "body", dataType: { richText: {} }, audience: "editorial" },
];

const CustomHeading = ({
  id,
  name,
  description,
  errors,
}: DynamicFieldHeadingProps) => (
  <div data-testid="custom-heading" data-description={description}>
    <label id={`label-${id}`} htmlFor={id}>
      Custom {name}
    </label>
    {errors?.map(({ error }) => error).join(", ")}
  </div>
);

describe("DynamicFieldsView", () => {
  it("shows the raw input when the schema is empty", () => {
    const element = createReactElementSpec({
      fieldDescriptions: { customData: createDynamicField() },
      component: ({ fields }) => (
        <DynamicFieldsView field={fields.customData} schema={[]} />
      ),
    });
    const editor = createEditorWithElements({ atom: element });
    try {
      act(() => {
        editor.insertElement({
          elementName: "atom",
          values: { customData: '{"title":"Saved"}' },
        })(editor.view.state, editor.view.dispatch);
      });

      const input = getByRole<HTMLTextAreaElement>(editor.view.dom, "textbox");
      expect(input.value).toBe('{"title":"Saved"}');
    } finally {
      act(() => editor.view.destroy());
    }
  });

  it("shows unsupported fields in schema order and their respective audience groups", async () => {
    const mixedSchema: DynamicFieldSchemaDefinition[] = [
      { id: "dev", dataType: { number: {} }, audience: "atom-developer" },
      {
        id: "unsupported",
        name: "Unsupported",
        description: "Help for unsupported",
        dataType: { image: {} },
        audience: "editorial",
      },
      {
        id: "title",
        name: "Title",
        dataType: { text: {} },
        audience: "editorial",
      },
      { id: "other", dataType: { boolean: {} }, audience: "editorial" },
    ];
    const element = createReactElementSpec({
      fieldDescriptions: { customData: createDynamicField() },
      component: ({ fields }) => (
        <DynamicFieldsView
          field={fields.customData}
          schema={mixedSchema}
          headingComponent={CustomHeading}
        />
      ),
    });
    const editor = createEditorWithElements({ atom: element });
    try {
      act(() => {
        editor.insertElement({
          elementName: "atom",
          values: {
            customData:
              '{"dev":42,"unsupported":{"key":true},"title":"Saved","other":false}',
          },
        })(editor.view.state, editor.view.dispatch);
      });
      await waitFor(() => {
        expect(
          getByLabelText(editor.view.dom, "Custom Title").textContent
        ).toBe("Saved");
      });
      const headings = Array.from(
        editor.view.dom.querySelectorAll("[data-testid=custom-heading]")
      );
      expect(headings.map((heading) => heading.textContent)).toEqual([
        "Custom Unsupported",
        "Custom Title",
        "Custom other",
        "Custom dev",
      ]);
      expect(headings[0].getAttribute("data-description")).toBe(
        "Help for unsupported"
      );
      const notices = getAllByText(
        editor.view.dom,
        "this field type is not yet supported"
      );
      expect(notices).toHaveLength(3);
      expect(headings[0].nextElementSibling).toBe(notices[0]);
      const details = getByText(editor.view.dom, "Developer settings").closest(
        "details"
      );
      expect(details?.open).toBe(false);
      expect(details?.contains(notices[2])).toBe(true);

      const node = editor.view.state.doc.firstChild;
      if (!node) {
        throw new Error("Missing element");
      }
      expect(
        JSON.parse(
          editor.getElementDataFromNode(node, editor.serializer)?.values
            .customData ?? ""
        )
      ).toEqual({
        dev: 42,
        unsupported: { key: true },
        title: "Saved",
        other: false,
      });
    } finally {
      act(() => editor.view.destroy());
    }
  });

  it("groups developer fields in a closed disclosure after editorial fields", async () => {
    const groupedSchema: DynamicFieldDefinition[] = [
      { id: "dev1", dataType: { text: {} }, audience: "atom-developer" },
      { id: "editor1", dataType: { text: {} }, audience: "editorial" },
      { id: "dev2", dataType: { richText: {} }, audience: "atom-developer" },
      { id: "editor2", dataType: { text: {} }, audience: "editorial" },
    ];
    const element = createReactElementSpec({
      fieldDescriptions: { customData: createDynamicField() },
      component: ({ fields }) => (
        <DynamicFieldsView
          field={fields.customData}
          schema={groupedSchema}
          headingComponent={CustomHeading}
        />
      ),
    });
    const editor = createEditorWithElements({ atom: element });
    try {
      act(() => {
        editor.insertElement({
          elementName: "atom",
          values: {
            customData:
              '{"dev1":"First","editor1":"Editorial","dev2":"<p>Second</p>","editor2":"Default"}',
          },
        })(editor.view.state, editor.view.dispatch);
      });
      await waitFor(() => {
        expect(
          editor.view.dom.querySelectorAll("[data-testid=custom-heading]")
        ).toHaveLength(4);
      });
      expect(
        Array.from(
          editor.view.dom.querySelectorAll("[data-testid=custom-heading]")
        ).map((node) => node.textContent)
      ).toEqual([
        "Custom editor1",
        "Custom editor2",
        "Custom dev1",
        "Custom dev2",
      ]);

      const summary = getByText(editor.view.dom, "Developer settings");
      const details = summary.closest("details");
      expect(details?.open).toBe(false);
      expect(
        details?.contains(getByLabelText(editor.view.dom, "Custom dev1"))
      ).toBe(true);
      act(() => {
        fireEvent.click(summary);
      });
      expect(details?.open).toBe(true);
      expect(getByLabelText(editor.view.dom, "Custom dev2").textContent).toBe(
        "Second"
      );
      act(() => {
        let textPos: number | undefined;
        editor.view.state.doc.descendants((node, pos) => {
          if (node.attrs.id === "dev1") {
            textPos = pos + 1;
          }
        });
        if (textPos === undefined) {
          throw new Error("Missing developer field");
        }
        editor.view.dispatch(editor.view.state.tr.insertText("!", textPos));
      });
      expect(details?.open).toBe(true);
      expect(getByLabelText(editor.view.dom, "Custom dev1").textContent).toBe(
        "!First"
      );
      const elementNode = editor.view.state.doc.firstChild;
      if (!elementNode) {
        throw new Error("Missing element");
      }
      expect(
        JSON.parse(
          editor.getElementDataFromNode(elementNode, editor.serializer)?.values
            .customData ?? ""
        )
      ).toMatchObject({ dev1: "!First", editor1: "Editorial" });
      act(() => {
        fireEvent.click(summary);
      });
      expect(details?.open).toBe(false);
      expect(
        getByLabelText(editor.view.dom, "Custom editor1").textContent
      ).toBe("Editorial");
    } finally {
      act(() => editor.view.destroy());
    }
  });

  it.each([false, true])(
    "renders the %s custom heading option for each child",
    async (custom) => {
      const element = createReactElementSpec({
        fieldDescriptions: { customData: createDynamicField() },
        component: ({ fields }) => (
          <DynamicFieldsView
            field={fields.customData}
            schema={schema}
            headingComponent={custom ? CustomHeading : undefined}
          />
        ),
      });
      const editor = createEditorWithElements({ atom: element });
      try {
        act(() => {
          editor.insertElement({
            elementName: "atom",
            values: { customData: '{"title":"Saved","body":"<p>Text</p>"}' },
          })(editor.view.state, editor.view.dispatch);
        });
        await waitFor(() => {
          expect(
            getByLabelText(editor.view.dom, custom ? "Custom Title" : "Title")
              .textContent
          ).toBe("Saved");
          expect(
            getByLabelText(editor.view.dom, custom ? "Custom body" : "body")
              .textContent
          ).toBe("Text");
        });
        if (custom) {
          expect(
            editor.view.dom.querySelectorAll("[data-testid=custom-heading]")
          ).toHaveLength(2);
          expect(
            getByText(
              editor.view.dom,
              "Custom Title"
            ).parentElement?.getAttribute("data-description")
          ).toBe("Help");
        } else {
          expect(getByText(editor.view.dom, "Help")).toBeTruthy();
        }
        expect(editor.view.dom.querySelector("details")).toBeNull();
      } finally {
        act(() => editor.view.destroy());
      }
    }
  );
});
