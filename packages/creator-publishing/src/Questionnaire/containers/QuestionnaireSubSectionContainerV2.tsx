import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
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

const QuestionnaireSubSectionContainerV2: FunctionComponent<
  React.PropsWithChildren<QuestionnaireSubSectionContainerProps>
> = ({
  validatedAnswers,
  errors,
  section,
  updateAnswer,
  depth = 0,
  questionComponent: QuestionComponent,
}) => {
  const { useStudioV2Layout } = useQuestionnaireHost();
  const validatedQuestions = useMemo(
    () => validateQuestions(section.questions),
    [section.questions],
  );

  return (
    // Studio V2: Figma's 28px from the previous question and a 14px heading.
    <div className={useStudioV2Layout ? 'margin-top-[var(--size-700)]' : 'margin-top-medium'}>
      <h2
        className={`${useStudioV2Layout ? 'text-title-medium' : 'text-title-large'} content-emphasis margin-none`}>
        {section.name}
      </h2>
      {validatedQuestions.map((question) => (
        <QuestionComponent
          key={question.id}
          question={question}
          updateAnswer={updateAnswer}
          validatedAnswers={validatedAnswers}
          errors={errors}
          depth={depth}
        />
      ))}
    </div>
  );
};

export default QuestionnaireSubSectionContainerV2;
