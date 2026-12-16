import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { textSans15 } from "@guardian/source/foundations";

export const linkStyles = css`
  ${textSans15}
  font-family: "Guardian Agate Sans";
`;

export const Link = styled.a`
  ${linkStyles}
`;
