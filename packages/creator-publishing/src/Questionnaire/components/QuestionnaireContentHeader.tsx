import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';

const QuestionnaireContentHeaderTitleSize = {
  TitleLarge: 'TitleLarge',
  HeadingSmall: 'HeadingSmall',
} as const;

export const QuestionnaireContentHeaderDescriptionGap = {
  XSmall: 'XSmall',
  Large: 'Large',
} as const;

type QuestionnaireContentHeaderTitleSize =
  (typeof QuestionnaireContentHeaderTitleSize)[keyof typeof QuestionnaireContentHeaderTitleSize];

type QuestionnaireContentHeaderDescriptionGap =
  (typeof QuestionnaireContentHeaderDescriptionGap)[keyof typeof QuestionnaireContentHeaderDescriptionGap];

const headerTitleClassNames: Record<QuestionnaireContentHeaderTitleSize, string> = {
  [QuestionnaireContentHeaderTitleSize.TitleLarge]: 'text-title-large',
  [QuestionnaireContentHeaderTitleSize.HeadingSmall]: 'text-heading-small',
};

const headerDescriptionGapClassNames: Record<QuestionnaireContentHeaderDescriptionGap, string> = {
  [QuestionnaireContentHeaderDescriptionGap.XSmall]: 'gap-xsmall',
  [QuestionnaireContentHeaderDescriptionGap.Large]: 'gap-large',
};

interface QuestionnaireContentHeaderProps {
  titleSize?: QuestionnaireContentHeaderTitleSize;
  descriptionGap?: QuestionnaireContentHeaderDescriptionGap;
  description?: ReactNode;
  isTitleOnly?: boolean;
}

const QuestionnaireContentHeader: FunctionComponent<QuestionnaireContentHeaderProps> = ({
  titleSize = QuestionnaireContentHeaderTitleSize.TitleLarge,
  descriptionGap = QuestionnaireContentHeaderDescriptionGap.XSmall,
  description,
  isTitleOnly = false,
}) => {
  const { translate } = useTranslation();

  return (
    <div className={`flex flex-col ${headerDescriptionGapClassNames[descriptionGap]}`}>
      <span className={`${headerTitleClassNames[titleSize]} content-emphasis`}>
        {translate('Heading.ContentQuestionnaire')}
      </span>
      {!isTitleOnly && (
        <span className='text-body-medium content-default'>
          {description ?? translate('Description.ContentQuestionnaire')}
        </span>
      )}
    </div>
  );
};

export default QuestionnaireContentHeader;
