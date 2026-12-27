import type { ReactNode } from 'react';
import React from 'react';
import type { MarkdownTextKind } from '../../../parser/useMarkdownParser';

/** `parseText` `renderBody` for the guidance panel's small text. */
const renderGuidanceText = (content: ReactNode, key: number, kind: MarkdownTextKind) => (
  <span
    key={key}
    className={
      kind === 'title' ? 'text-title-small content-emphasis' : 'text-body-small content-default'
    }>
    {content}
  </span>
);

export default renderGuidanceText;
