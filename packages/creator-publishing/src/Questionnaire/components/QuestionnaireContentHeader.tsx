import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';

export const QuestionnaireContentHeaderTitleSize = {
  TitleLarge: 'TitleLarge',
  HeadingSmall: 'HeadingSmall',
} as const;

type QuestionnaireContentHeaderTitleSize =
  (typeof QuestionnaireContentHeaderTitleSize)[keyof typeof QuestionnaireContentHeaderTitleSize];

const headerTitleClassNames: Record<QuestionnaireContentHeaderTitleSize, string> = {
  [QuestionnaireContentHeaderTitleSize.TitleLarge]: 'text-title-large',
  [QuestionnaireContentHeaderTitleSize.HeadingSmall]: 'text-heading-small',
};

interface QuestionnaireContentHeaderProps {
  titleSize?: QuestionnaireContentHeaderTitleSize;
}

const QuestionnaireContentHeader: FunctionComponent<QuestionnaireContentHeaderProps> = ({
  titleSize = QuestionnaireContentHeaderTitleSize.TitleLarge,
}) => {
  const { translate } = useTranslation();

  return (
    <div className='flex flex-col gap-xsmall'>
      <span className={`${headerTitleClassNames[titleSize]} content-emphasis`}>
        {translate('Heading.ContentQuestionnaire')}
      </span>
      <span className='text-body-medium content-default'>
        {translate('Description.ContentQuestionnaire')}
      </span>
    </div>
  );
};

export default QuestionnaireContentHeader;
