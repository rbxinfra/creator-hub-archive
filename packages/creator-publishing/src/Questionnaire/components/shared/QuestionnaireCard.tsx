import type { FunctionComponent, ReactNode } from 'react';
import React, { useId } from 'react';
import { clsx, Divider } from '@rbx/foundation-ui';
import { BREAK_LONG_WORDS_CLASS_NAME } from './QuestionnaireTable';

export interface QuestionnaireCardSection {
  label: string;
  content: ReactNode;
}

interface QuestionnaireCardProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Shown beside both the title and the subtitle, such as a rating icon. */
  leading?: ReactNode;
  sections?: readonly QuestionnaireCardSection[];
  /** Unlabeled copy for content that already reads as a full sentence. */
  body?: ReactNode;
}

const NO_SECTIONS: readonly QuestionnaireCardSection[] = [];

/** A table row laid out as a card, for phone widths where the questionnaire tables don't fit. */
export const QuestionnaireCard: FunctionComponent<QuestionnaireCardProps> = ({
  title,
  subtitle,
  leading,
  sections = NO_SECTIONS,
  body,
}) => {
  const titleId = useId();
  return (
    <article
      aria-labelledby={titleId}
      className={clsx(
        'flex flex-col stroke-standard stroke-default radius-medium content-emphasis',
        BREAK_LONG_WORDS_CLASS_NAME,
      )}>
      <div className='flex items-center gap-small padding-medium'>
        {leading && <div className='flex shrink-0'>{leading}</div>}
        <div className='flex flex-col min-width-0'>
          <span id={titleId} className='text-title-medium'>
            {title}
          </span>
          {subtitle && <span className='text-body-small content-default'>{subtitle}</span>}
        </div>
      </div>
      {(sections.length > 0 || body) && <Divider />}
      {sections.length > 0 && (
        <dl className='flex flex-col gap-medium padding-medium margin-none'>
          {sections.map(({ label, content }, index) => (
            // Labels are empty until translations load, so they can't be keys. Sections are a fixed
            // list per card and never reorder.
            // oxlint-disable-next-line react/no-array-index-key
            <div key={index} className='flex flex-col'>
              <dt className='text-label-small content-default'>{label}</dt>
              <dd className='text-body-medium margin-none'>{content}</dd>
            </div>
          ))}
        </dl>
      )}
      {body && <p className='text-body-medium padding-medium margin-none'>{body}</p>}
    </article>
  );
};

/** Stacks cards with the same spacing the questionnaire uses between table sections. */
export const QuestionnaireCardList: FunctionComponent<{ children: ReactNode }> = ({ children }) => (
  <div className='flex flex-col gap-medium'>{children}</div>
);
