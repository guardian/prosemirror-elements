import styled from "@emotion/styled";
import { background } from "@guardian/src-foundations";
import { body } from "@guardian/src-foundations/typography";
import type { ComponentType } from "react";
import { useEffect, useState } from "react";
import {
  editorInputBorderStyles,
  editorInputFocusWithinStyles,
} from "../../editorial-source-components/Editor";
import { Error } from "../../editorial-source-components/Error";
import { Heading } from "../../editorial-source-components/Heading";
import { Label } from "../../editorial-source-components/Label";
import { Tooltip } from "../../editorial-source-components/Tooltip";
import type {
  DynamicFieldDefinition,
  DynamicFieldView,
} from "../../plugin/fieldViews/DynamicFieldView";
import type { Field } from "../../plugin/types/Element";
import { FieldComponent } from "./FieldComponent";

type Props = {
  field: Field<DynamicFieldView>;
  schema: readonly DynamicFieldDefinition[] | undefined;
  headingComponent?: ComponentType<DynamicFieldHeadingProps>;
};

const emptySchema: readonly DynamicFieldDefinition[] = [];

const RawInput = styled.textarea`
  ${editorInputBorderStyles}
  ${editorInputFocusWithinStyles}
  ${body.small()}
  background-color: ${background.primary};
  box-sizing: border-box;
  width: 100%;
  padding: 8px;
  resize: vertical;
`;

export type DynamicFieldHeadingProps = {
  id: string;
  name?: string;
  errors?: Array<{ error: string }>;
  description?: string;
};

export const DynamicFieldHeading = ({
  id,
  name,
  errors,
  description,
}: DynamicFieldHeadingProps) => {
  return (
    <>
      <Heading headingDirection={"row"}>
        <Label
          id={`label-${id}`}
          htmlFor={id}
          onClick={() => document.getElementById(id)?.focus()}
        >
          {name}
        </Label>
        {description && (
          <Tooltip>
            <p>{description}</p>
          </Tooltip>
        )}
      </Heading>
      {errors && errors.length > 0 && (
        <Error>{errors.map(({ error }) => error).join(", ")}</Error>
      )}
    </>
  );
};

export const DynamicFieldsView = ({
  field,
  schema,
  headingComponent: FieldHeading = DynamicFieldHeading,
}: Props) => {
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
  }, [field.view, schema, error ? field.value : undefined]);

  if (schema === undefined || error) {
    return (
      <>
        {error && schema !== undefined && <Error>{error}</Error>}
        <RawInput
          id={field.view.getId()}
          value={field.value}
          onChange={(event) => field.view.updateRaw(event.target.value)}
        />
      </>
    );
  }

  return (
    <>
      {children.map((child) => {
        const {
          definition: { name: defName, description },
          errors,
          view,
        } = child;
        const id = view.getId();
        const name = defName ?? child.name;
        return (
          <div key={id}>
            <FieldHeading
              id={id}
              name={name}
              errors={errors}
              description={description}
            />
            <FieldComponent
              field={child}
              hasValidationErrors={errors.length > 0}
            />
          </div>
        );
      })}
    </>
  );
};
