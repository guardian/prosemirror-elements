import styled from "@emotion/styled";
import {
  focusHalo,
  palette,
  textEgyptian15,
} from "@guardian/source/foundations";
import { inputBorder } from "./inputBorder";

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
  .ProseMirrorElements__RichTextField, .ProseMirrorElements__TextField {
    background-color: ${palette.neutral[100]};
  }
  .ProseMirrorElements__RichTextField,
  .ProseMirrorElements__TextField,
  .ProseMirrorElements__NestedElementField {
    ${inputBorder}
    &:active {
      border: 1px solid ${palette.focus[400]};
    }
    &:focus {
      ${focusHalo}
    }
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
    &:focus-within {
      ${focusHalo};
      outline: 1px solid ${palette.focus[400]};
      outline-offset: -1px;
    }
  }
  .ProseMirrorElements__NestedElementField {
    padding: 8px 8px;
  }
`;
