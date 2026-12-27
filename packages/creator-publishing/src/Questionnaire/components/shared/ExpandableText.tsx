import type { FunctionComponent } from 'react';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { clsx, Link } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '../../constants/translationNamespaces';

const MAX_LINES = 3;

// `-webkit-line-clamp` needs the `-webkit-box` display and orientation, also in Studio's WebViews.
const CLAMPED_TEXT_CLASS_NAME =
  'clip [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3]';

interface ExpandableTextProps {
  text: string;
  className?: string;
}

/**
 * Text clamped to three lines, with Show more / Show less only when it doesn't fit them. The full
 * text stays in the DOM while clamped, so screen readers read all of it.
 */
const ExpandableText: FunctionComponent<ExpandableTextProps> = ({ text, className }) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.DeveloperQuestionnaire);
  const textId = useId();
  const textRef = useRef<HTMLSpanElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) {
      return undefined;
    }

    // A non-numeric line height (`normal`) keeps Show less, so expanded text can always collapse.
    const update = () => {
      const fitsInClamp = isExpanded
        ? el.scrollHeight <= parseFloat(getComputedStyle(el).lineHeight) * MAX_LINES + 1
        : el.scrollHeight <= el.clientHeight + 1;
      setIsOverflowing(!fitsInClamp);
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isExpanded, text]);

  return (
    <span className='flex flex-col items-start gap-xsmall'>
      <span
        ref={textRef}
        id={textId}
        className={clsx(className, isExpanded ? 'block' : CLAMPED_TEXT_CLASS_NAME)}>
        {text}
      </span>
      {isOverflowing && (
        <Link
          as='button'
          type='button'
          variant='Inline'
          size='Small'
          underline='always'
          aria-expanded={isExpanded}
          aria-controls={textId}
          onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}>
          {isExpanded ? translate('Action.ShowLess') : translate('Action.ShowMore')}
        </Link>
      )}
    </span>
  );
};

export default ExpandableText;
