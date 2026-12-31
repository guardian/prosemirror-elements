import { css } from "@emotion/react";
import { palette } from "@guardian/source/foundations";

export const inputBorder = css`
  border: 1px solid ${palette.neutral[86]};
  :active {
    border-width: 1px;
  }
`;
