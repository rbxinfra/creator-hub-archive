import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';

interface QuestionnaireRequiredTextProps {
  translationKey: string;
}

const QuestionnaireRequiredText: FunctionComponent<
  React.PropsWithChildren<QuestionnaireRequiredTextProps>
> = ({ translationKey }) => {
  const { translate } = useTranslation();

  return (
    <span className='block text-body-small content-system-alert'>{translate(translationKey)}</span>
  );
};

export default QuestionnaireRequiredText;
