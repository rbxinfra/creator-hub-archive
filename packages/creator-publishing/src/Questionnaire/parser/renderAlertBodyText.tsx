import type { ReactNode } from 'react';
import React from 'react';
import type { MarkdownTextKind } from './useMarkdownParser';

/**
 * `parseText` `renderBody` for messages inside a Foundation `Alert`: the design's small body text
 * instead of the parser's legacy typography, with a service-provided heading kept at the same size.
 */
const renderAlertBodyText = (content: ReactNode, key: number, kind: MarkdownTextKind) => (
  <span
    key={key}
    className={
      kind === 'title' ? 'text-caption-medium content-emphasis' : 'text-body-small content-default'
    }>
    {content}
  </span>
);

export default renderAlertBodyText;
