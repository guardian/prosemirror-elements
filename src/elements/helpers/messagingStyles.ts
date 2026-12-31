import { css } from "@emotion/react";
import { palette, space, textSansBold15 } from "@guardian/source/foundations";

export const conversionMessage = css`
  background-color: #f7ebd4;
  border: 1px solid #f0d8a8;
  padding: ${space[1]}px;
`;

export const message = css`
  ${textSansBold15}
  font-family: "Guardian Agate Sans";
  display: block;
  font-weight: 300;
  margin-bottom: 0px !important;
  margin-top: 0px;
  svg {
    height: 1.2rem;
    width: 1.2rem;
    margin-bottom: -${space[1]}px;
  }
`;

export const niceColours = css`
  color: ${palette.success[400]};
  svg {
    fill: ${palette.success[400]};
  }
`;

export const warningColours = css`
  color: #ca870c;
  svg {
    fill: #ca870c;
  }
`;

export const naughtyColours = css`
  color: ${palette.error[400]};
  svg {
    fill: ${palette.error[400]};
  }
`;
