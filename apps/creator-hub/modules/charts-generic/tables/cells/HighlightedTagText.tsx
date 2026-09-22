import type { FC } from 'react';

/** Elasticsearch highlighter tags from universe-performance-raqi `ErrorLoggingQueryService`. */
export const HIGHLIGHT_PRE_TAG = '<|highlight|>';
export const HIGHLIGHT_POST_TAG = '</|highlight|>';

export const containsHighlightTags = (input: string): boolean => input.includes(HIGHLIGHT_PRE_TAG);

/** Recovers the original, untagged string — use wherever the value feeds logic rather than display. */
export const stripHighlightTags = (input: string): string =>
  input.replaceAll(HIGHLIGHT_PRE_TAG, '').replaceAll(HIGHLIGHT_POST_TAG, '');

export type HighlightedTagTextProps = {
  text: string;
  preTag?: string;
  postTag?: string;
};

/**
 * Renders strings that may contain Elasticsearch `PreTags`/`PostTags`
 * as visually highlighted spans (see error log keyword search).
 *
 * Emits no wrapper element so a highlighted cell keeps the same typography as
 * the plain string a `Text` cell would otherwise render. Foundation has no
 * font-weight utility, so the bold match relies on `strong`'s user-agent weight.
 */
const HighlightedTagText: FC<HighlightedTagTextProps> = ({
  text,
  preTag = HIGHLIGHT_PRE_TAG,
  postTag = HIGHLIGHT_POST_TAG,
}) => (
  <>
    {text.split(postTag).map((part, i) => {
      const [start, highlight] = part.split(preTag);
      return (
        // eslint-disable-next-line react/no-array-index-key
        <span key={i}>
          {start}
          {highlight ? (
            <strong className='bg-shift-200' data-testid='highlight-tag'>
              {highlight}
            </strong>
          ) : null}
        </span>
      );
    })}
  </>
);

export default HighlightedTagText;
