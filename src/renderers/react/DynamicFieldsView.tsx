import { useEffect, useState } from "react";
import { Description } from "../../editorial-source-components/Description";
import { Error } from "../../editorial-source-components/Error";
import { Label } from "../../editorial-source-components/Label";
import type {
  DynamicFieldDefinition,
  DynamicFieldView,
} from "../../plugin/fieldViews/DynamicFieldView";
import type { Field } from "../../plugin/types/Element";
import { FieldComponent } from "./FieldComponent";

type Props = {
  field: Field<DynamicFieldView>;
  schema: readonly DynamicFieldDefinition[] | undefined;
};

const emptySchema: readonly DynamicFieldDefinition[] = [];

export const DynamicFieldsView = ({ field, schema }: Props) => {
  const [children, setChildren] = useState(field.view.fields);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setChildren(field.view.fields);
    return field.view.subscribe(() => setChildren(field.view.fields));
  }, [field.view]);

  useEffect(() => {
    // Schema installation dispatches a transaction, so run outside the NodeView render.
    const timer = setTimeout(() => {
      try {
        field.view.setSchema(schema ?? emptySchema);
        setError(undefined);
      } catch (error) {
        setError(
          error instanceof globalThis.Error ? error.message : String(error)
        );
      }
    });
    return () => clearTimeout(timer);
  }, [field.view, schema]);

  if (error) {
    return <Error>{error}</Error>;
  }
  return (
    <>
      {children.map((child) => (
        <div key={child.view.getId()}>
          <Label
            id={`label-${child.view.getId()}`}
            htmlFor={child.view.getId()}
            onClick={() => document.getElementById(child.view.getId())?.focus()}
          >
            {child.definition.name ?? child.name}
          </Label>
          {child.errors.length > 0 ? (
            <Error>{child.errors.map(({ error }) => error).join(", ")}</Error>
          ) : (
            child.definition.description && (
              <Description>{child.definition.description}</Description>
            )
          )}
          <FieldComponent
            field={child}
            hasValidationErrors={child.errors.length > 0}
          />
        </div>
      ))}
    </>
  );
};
