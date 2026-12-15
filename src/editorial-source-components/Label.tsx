import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { textSans } from "@guardian/src-foundations/typography";

export const labelStyles = css`
  ${textSans.small({ fontWeight: "bold", lineHeight: "loose" })}
  font-family: "Guardian Agate Sans";
  display: block;
  user-select: none;
  cursor: pointer;
`;

// Because the `for` label element cannot be used with contenteditable,
// we must use `aria-labelledby` for the correct accessibility – but we
// lose the label onclick behaviour that we'd usually get with `for`. This
// link backfills that behaviour. See https://stackoverflow.com/a/54792667.
export const LabelLink = styled.a`
  color: inherit;
  text-decoration: none;
  cursor: pointer;
`;

export const Label = styled.label<{ useAlternateStyles?: boolean }>`
  ${labelStyles}
  ${({ useAlternateStyles }) =>
    useAlternateStyles
      ? `
    ${textSans.xxsmall({ fontWeight: "bold", lineHeight: "loose" })};
    font-family: "Guardian Agate Sans";
  `
      : undefined}
`;

export const NonBoldLabel = styled(Label)`
  font-weight: normal;
`;
