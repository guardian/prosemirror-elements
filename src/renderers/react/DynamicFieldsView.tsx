import type { SerializedStyles } from "@emotion/react";
import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { background, space } from "@guardian/src-foundations";
import { body, textSans } from "@guardian/src-foundations/typography";
import type { ComponentType } from "react";
import { useEffect, useState } from "react";
import { isUnsupportedDynamicFieldDataType } from "../..";
import { Description } from "../../editorial-source-components/Description";
import {
  editorInputBorderStyles,
  editorInputFocusWithinStyles,
} from "../../editorial-source-components/Editor";
import { Error } from "../../editorial-source-components/Error";
import { Heading } from "../../editorial-source-components/Heading";
import { Label } from "../../editorial-source-components/Label";
import { Tooltip } from "../../editorial-source-components/Tooltip";
import type { DynamicFieldView } from "../../plugin/fieldViews/DynamicFieldView";
import type { DynamicFieldSchemaDefinition } from "../../plugin/fieldViews/DynamicFieldView.types";
import type { Field } from "../../plugin/types/Element";
import { FieldComponent } from "./FieldComponent";

type Props = {
  field: Field<DynamicFieldView>;
  schema: readonly DynamicFieldSchemaDefinition[] | undefined;
  headingComponent?: ComponentType<DynamicFieldHeadingProps>;
  headingStyle?: SerializedStyles;
};

const emptySchema: readonly DynamicFieldSchemaDefinition[] = [];

export const defaultHeadingStyle = css`
  ${textSans.small({ fontWeight: "bold", lineHeight: "loose" })}
  font-family: "Guardian Agate Sans";
  cursor: pointer;
`;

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

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${space[3]}px;
  border-left: 2px solid #cccccc;
  padding-left: ${space[3]}px;
`;

const Details = styled.details`
  > :not(:last-child) {
    margin-bottom: 8px;
  }
`;

const Summary = styled.summary`
  ${defaultHeadingStyle}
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
  headingStyle,
}: Props) => {
  const [children, setChildren] = useState(field.view.fields);
  const [error, setError] = useState<string>();
  const validationErrors =
    field.errors.length > 0 ? (
      <Error>{field.errors.map(({ error }) => error).join(", ")}</Error>
    ) : null;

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

  if (schema === undefined || schema.length === 0 || error) {
    return (
      <>
        {validationErrors}
        {error && schema !== undefined && <Error>{error}</Error>}
        <RawInput
          id={field.view.getId()}
          value={field.value}
          onChange={(event) => field.view.updateRaw(event.target.value)}
        />
      </>
    );
  }

  const entries = schema.map((definition, index) => ({ definition, index }));
  const editorialFields = entries.filter(
    ({ definition }) => definition.audience === "editorial"
  );
  const developerFields = entries.filter(
    ({ definition }) => definition.audience === "atom-developer"
  );
  const renderFields = (fields: typeof entries) =>
    fields.map(({ definition, index }) => {
      if (isUnsupportedDynamicFieldDataType(definition.dataType)) {
        const id = `${field.view.getId()}-unsupported-${index}`;
        return (
          <div key={id}>
            <FieldHeading
              id={id}
              name={definition.name ?? definition.id}
              description={definition.description}
            />
            <Description id={id}>
              this field type is not yet supported
            </Description>
          </div>
        );
      }
      const child = children.find(({ name }) => name === definition.id);
      if (!child) {
        return null;
      }

      const { errors, view } = child;
      const id = view.getId();
      return (
        <div key={id}>
          <FieldHeading
            id={id}
            name={child.definition.name ?? child.name}
            errors={errors}
            description={child.definition.description}
          />
          <FieldComponent
            field={child}
            hasValidationErrors={errors.length > 0}
          />
        </div>
      );
    });

  return (
    <Container>
      {validationErrors}
      {renderFields(editorialFields)}
      {developerFields.length > 0 && (
        <Details>
          <Summary css={headingStyle}>Developer settings</Summary>
          {renderFields(developerFields)}
        </Details>
      )}
    </Container>
  );
};
