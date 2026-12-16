import { css } from "@emotion/react";
import styled from "@emotion/styled";
import {
  focusHalo,
  palette,
  textEgyptian15,
} from "@guardian/source/foundations";
import { inputBorder } from "./inputBorder";

export const editorInputBorderStyles = css`
  ${inputBorder}
  &:active {
    border: 1px solid ${palette.focus[400]};
  }
  &:focus {
    ${focusHalo}
  }
`;

export const editorInputFocusWithinStyles = css`
  &:focus-within {
    ${focusHalo};
    outline: 1px solid ${palette.focus[400]};
    outline-offset: -1px;
  }
`;

export const Editor = styled.div<{
  hasValidationErrors: boolean;
  useAlternateStyles?: boolean;
}>`
  flex-grow: 1;
  ${({ useAlternateStyles }) => (useAlternateStyles ? null : textEgyptian15)}
  ${({ useAlternateStyles }) =>
    useAlternateStyles
      ? null
      : ".ProseMirrorElements__NestedElementField { margin-top: -1px; }"}
  .ProseMirrorElements__RichTextField,
  .ProseMirrorElements__TextField {
    background-color: ${palette.neutral[100]};
  }
  .ProseMirrorElements__RichTextField,
  .ProseMirrorElements__TextField,
  .ProseMirrorElements__NestedElementField {
    ${editorInputBorderStyles}
    ${({ hasValidationErrors }) =>
      !!hasValidationErrors &&
      `
        outline: 1px solid ${palette.error[400]};
        outline-offset: -1px;
      `}
  }
  .ProseMirrorElements__NestedElementField .ProseMirror-focused {
    outline: none;
  }
  .ProseMirrorElements__RichTextField,
  .ProseMirrorElements__TextField,
  .ProseMirrorElements__NestedElementField {
    ${editorInputFocusWithinStyles}
  }
  .ProseMirrorElements__NestedElementField {
    padding: 8px 8px;
  }
`;
