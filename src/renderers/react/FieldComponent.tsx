import { useEffect, useRef } from "react";
import { Editor } from "../../editorial-source-components/Editor";
import type { FieldView } from "../../plugin/fieldViews/FieldView";
import type { Field } from "../../plugin/types/Element";

type RenderableField = Pick<
  Field<FieldView<unknown>>,
  "view" | "name" | "errors"
>;

type Props<F extends RenderableField> = {
  field: F;
  hasValidationErrors: boolean;
  useAlternateStyles?: boolean;
};

export const getFieldViewTestId = (name: string) => `FieldView-${name}`;

export const FieldComponent = <F extends RenderableField>({
  field,
  hasValidationErrors,
  useAlternateStyles,
}: Props<F>) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!editorRef.current || !field.view.fieldViewElement) {
      return;
    }
    editorRef.current.appendChild(field.view.fieldViewElement);
  }, []);

  return (
    <Editor
      data-cy={getFieldViewTestId(field.name)}
      hasValidationErrors={hasValidationErrors}
      ref={editorRef}
      useAlternateStyles={useAlternateStyles}
    ></Editor>
  );
};
