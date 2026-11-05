import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import QuestionnaireContentHeader from '../../../components/QuestionnaireContentHeader';
import Link from '../../../components/shared/Link';
import { CONTENT_RATINGS_DOCS_URL } from '../../../constants/questionnaireConstants';

/** The embedded layout's fixed title, with a link to the content-ratings docs. */
const EmbeddedQuestionnaireHeader: FunctionComponent = () => {
  const { translateHTML } = useTranslation();

  return (
    <QuestionnaireContentHeader
      description={translateHTML('Description.IARCQuestionnaireOverviewMarch', [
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
      ])}
    />
  );
};

export default EmbeddedQuestionnaireHeader;
