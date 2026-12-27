import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../constants/translationNamespaces';
import type { ValidatedAnswer, ValidatedSection } from '../interfaces/types';
import { validateQuestions } from '../utils/validationHelpers';
import type { QuestionnaireQuestionComponent } from './types';

export interface QuestionnaireSubSectionContainerProps {
  validatedAnswers: ValidatedAnswer[];
  errors: { [key: string]: boolean };
  section: ValidatedSection;
  updateAnswer: (
    questionId: string,
    jsonValue: string,
    unusedChildrenQuestionIds: string[],
  ) => void;
  depth?: number;
  questionComponent: QuestionnaireQuestionComponent;
}

const SubSectionLoading: FunctionComponent = () => {
  const { translate } = useTranslation();

  return (
    <ProgressCircle ariaLabel={translate('Label.Loading')} size='Large' variant='Indeterminate' />
  );
};

// Scope the loading namespace to the spinner: wrapping the section would replace the
// questionnaire translations inherited by its questions and validation messages.
const TranslatedSubSectionLoading = withTranslation(SubSectionLoading, [
  TranslationNamespace.CommonUIControls,
]);

const QuestionnaireSubSectionContainer: FunctionComponent<
  React.PropsWithChildren<QuestionnaireSubSectionContainerProps>
> = ({
  validatedAnswers,
  errors,
  section,
  updateAnswer,
  depth = 0,
  questionComponent: QuestionComponent,
}) => {
  const validatedQuestions = useMemo(
    () => validateQuestions(section.questions),
    [section.questions],
  );

  return (
    <div>
      <h2 className='text-heading-large content-emphasis margin-none'>{section.name}</h2>
      {validatedQuestions.length === 0 ? (
        <TranslatedSubSectionLoading />
      ) : (
        validatedQuestions.map((question) => (
          <QuestionComponent
            key={question.id}
            question={question}
            updateAnswer={updateAnswer}
            validatedAnswers={validatedAnswers}
            errors={errors}
            depth={depth}
          />
        ))
      )}
    </div>
  );
};

export default QuestionnaireSubSectionContainer;
