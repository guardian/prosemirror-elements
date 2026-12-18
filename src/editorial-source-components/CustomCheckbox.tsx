import { css } from "@emotion/react";
import { Checkbox, CheckboxGroup } from "@guardian/source/react-components";
import { labelStyles } from "./Label";

const scaleFactor = 0.85;

const checkboxGroupStyles = css`
  div {
    align-items: center;
  }
  label {
    div {
      ${labelStyles}
    }
  }
`;
const checkboxStyles = css`
  transform: scale(${scaleFactor});
`;

type CustomCheckboxProps = {
  checked: boolean;
  text: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  dataCy: string;
  error: string;
};

export const CustomCheckbox = (props: CustomCheckboxProps) => {
  return (
    <div data-cy={props.dataCy}>
      <CheckboxGroup
        name="checkbox"
        error={props.error ? props.error : undefined}
        cssOverrides={checkboxGroupStyles}
      >
        <Checkbox
          cssOverrides={checkboxStyles}
          value={props.text}
          label={props.text}
          checked={props.checked}
          onChange={props.onChange}
        />
      </CheckboxGroup>
    </div>
  );
};
