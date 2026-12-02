import type { FunctionComponent } from 'react';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const REMARK_PLUGINS = [remarkGfm];

type GfmMarkdownProps = {
  children: string;
};

/**
 * Keeps react-markdown and its remark plugin chain in a module of their own so callers
 * can pull them in with next/dynamic instead of adding them to a page's first load.
 */
const GfmMarkdown: FunctionComponent<GfmMarkdownProps> = ({ children }) => (
  <ReactMarkdown remarkPlugins={REMARK_PLUGINS}>{children}</ReactMarkdown>
);

export default GfmMarkdown;
