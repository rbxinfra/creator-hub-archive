import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import QuestionnaireContentHeader from '../../../components/QuestionnaireContentHeader';
import Link from '../../../components/shared/Link';
import { CONTENT_RATINGS_DOCS_URL } from '../../../constants/questionnaireConstants';

interface EmbeddedQuestionnaireHeaderProps {
  /** Paragraphs in place of the linked description, a small gap (4px) apart. */
  paragraphs?: readonly string[];
  isTitleOnly?: boolean;
}

/** The embedded layout's title, with a link to the content-ratings docs unless given paragraphs. */
const EmbeddedQuestionnaireHeader: FunctionComponent<EmbeddedQuestionnaireHeaderProps> = ({
  paragraphs,
  isTitleOnly = false,
}) => {
  const { translateHTML } = useTranslation();

  const description = translateHTML('Description.IARCQuestionnaireOverviewMarch', [
    {
      opening: 'maturityRatingLinkStart',
      closing: 'maturityRatingLinkEnd',
      content(chunks: ReactNode) {
        return (
          <Link
            href={CONTENT_RATINGS_DOCS_URL}
            target='_blank'
            rel='noopener noreferrer'
            underline='always'>
            {chunks}
          </Link>
        );
      },
    },
  ]);

  return (
    <QuestionnaireContentHeader
      isTitleOnly={isTitleOnly}
      description={
        paragraphs === undefined ? (
          description
        ) : (
          <span className='flex flex-col gap-xsmall'>
            {paragraphs.map((paragraph) => (
              <span key={paragraph}>{paragraph}</span>
            ))}
          </span>
        )
      }
    />
  );
};

export default EmbeddedQuestionnaireHeader;
