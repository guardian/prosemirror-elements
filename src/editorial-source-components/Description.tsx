import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { textSans15 } from "@guardian/source/foundations";

export const descriptionStyles = css`
  ${textSans15}
  font-family: "Guardian Agate Sans";
  display: block;
  user-select: none;
`;

export const Description = styled.div`
  ${descriptionStyles}
`;
