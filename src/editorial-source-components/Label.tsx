import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { textSansBold12, textSansBold15 } from "@guardian/source/foundations";

export const labelStyles = css`
  ${textSansBold15}
  font-family: "Guardian Agate Sans";
  display: block;
  user-select: none;
  cursor: pointer;
`;

export const Label = styled.label<{ useAlternateStyles?: boolean }>`
  ${labelStyles}
  ${({ useAlternateStyles }) =>
    useAlternateStyles
      ? `
    ${textSansBold12};
    font-family: "Guardian Agate Sans";
  `
      : undefined}
`;

export const NonBoldLabel = styled(Label)`
  font-weight: normal;
`;
