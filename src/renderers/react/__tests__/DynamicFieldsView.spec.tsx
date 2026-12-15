import { getByLabelText, getByText, waitFor } from "@testing-library/dom";
import { act } from "@testing-library/react";
import { createDynamicField } from "../../../plugin/fieldViews/DynamicFieldView";
import type { DynamicFieldDefinition } from "../../../plugin/fieldViews/DynamicFieldView";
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
  },
  { id: "body", dataType: { richText: {} } },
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
      } finally {
        act(() => editor.view.destroy());
      }
    }
  );
});
