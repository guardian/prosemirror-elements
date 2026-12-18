import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { palette, textSans12, textSans15 } from "@guardian/source/foundations";

export const errorStyles = css`
  ${textSans15}
  font-family: "Guardian Agate Sans";
  text-transform: none;
  display: block;
  color: ${palette.error[400]};
  user-select: none;
`;

export const Error = styled.div<{ useAlternateStyles?: boolean }>`
  ${errorStyles}
  ${({ useAlternateStyles }) =>
    useAlternateStyles
      ? `
    ${textSans12};
    font-family: "Guardian Agate Sans";
  `
      : undefined}
`;
