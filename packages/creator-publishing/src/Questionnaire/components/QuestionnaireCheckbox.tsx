/* oxlint-disable oxc/no-accumulating-spread, typescript/no-unnecessary-type-conversion, typescript/no-unsafe-assignment, typescript/no-unsafe-return, unicorn/consistent-function-scoping -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import { Checkbox as FoundationCheckbox } from '@rbx/foundation-ui';
import type { Question, Section } from '../clients/experienceQuestionnaire';
import QuestionnaireSubSectionContainer from '../containers/QuestionnaireSubSectionContainer';
import QuestionnaireSubSectionContainerV2 from '../containers/QuestionnaireSubSectionContainerV2';
import type { QuestionnaireQuestionComponent } from '../containers/types';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import type {
  QuestionnaireResponseErrors,
  ValidatedAnswer,
  ValidatedCheckBoxQuestion,
} from '../interfaces/types';
import useQuestionnaireTraverser from '../utils/useQuestionnaireTraverser';
import { validateQuestions, validateSections } from '../utils/validationHelpers';
import AnswerHelpButton from './AnswerHelpButton';
import QuestionLabel from './QuestionLabel';
import QuestionnaireRequiredText from './QuestionnaireRequiredText';

export interface QuestionnaireCheckboxProps {
  validatedAnswers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  question: ValidatedCheckBoxQuestion;
  updateAnswer: (questionId: string, values: string, unusedChildrenQuestionIds: string[]) => void;
  depth?: number;
  questionComponent: QuestionnaireQuestionComponent;
}

const QuestionnaireCheckbox: FunctionComponent<
  React.PropsWithChildren<QuestionnaireCheckboxProps>
> = ({
  validatedAnswers,
  errors,
  question,
  updateAnswer,
  depth = 0,
  questionComponent: QuestionComponent,
}) => {
  const {
    questionnaireVersion: { shouldUseV2 },
    useStudioV2Layout,
  } = useQuestionnaireHost();
  const { traverseQuestionsForQuestionIds, traverseSectionsForQuestionIds } =
    useQuestionnaireTraverser();

  const parseAnswerArray = (answerValue: string | undefined): string[] => {
    if (answerValue) {
      const parsedAnswers = JSON.parse(answerValue);
      if (parsedAnswers && Array.isArray(parsedAnswers)) {
        return parsedAnswers;
      }
    }
    return [];
  };

  const answer = validatedAnswers.find((ans) => ans.questionId === question.id);
  const answers = parseAnswerArray(answer?.value);
  const error = !!errors[question.id];
  const selectedOptions = question.options.filter((opt) => answers.includes(opt.id ?? ''));
  const childQuestions = validateQuestions(
    selectedOptions.reduce((acc, option) => {
      const newQuestions = option.childQuestions ?? [];
      return [...acc, ...newQuestions];
    }, new Array<Question>()),
  );
  const childSections = validateSections(
    selectedOptions.reduce((acc, option) => {
      const newQuestions = option.childSections ?? [];
      return [...acc, ...newQuestions];
    }, new Array<Section>()),
  );

  const onUpdateAnswerCheckBox = (questionId: string, values: string[]) => {
    const deselectedOptionIds = answers.filter((id) => !values.includes(id));

    const deselectedOptions = question.options.filter((opt) =>
      deselectedOptionIds.includes(opt.id ?? ''),
    );

    const deselectedChildQuestions = validateQuestions(
      deselectedOptions.reduce((acc, option) => {
        const newQuestions = option.childQuestions ?? [];
        return [...acc, ...newQuestions];
      }, new Array<Question>()),
    );

    const deselectedChildSections = validateSections(
      deselectedOptions.reduce((acc, option) => {
        const newSections = option.childSections ?? [];
        return [...acc, ...newSections];
      }, new Array<Section>()),
    );

    const subQuestionsIds = traverseQuestionsForQuestionIds(deselectedChildQuestions);
    const subSectionsQuestionIds = traverseSectionsForQuestionIds(deselectedChildSections);

    updateAnswer(questionId, JSON.stringify(values), [
      ...subQuestionsIds,
      ...subSectionsQuestionIds,
    ]);
  };

  const SubSectionContainer = shouldUseV2
    ? QuestionnaireSubSectionContainerV2
    : QuestionnaireSubSectionContainer;

  // V1 and V2 share the Foundation controls. V1 keeps its own sub-section container and, as
  // before, doesn't show per-option help buttons.
  return (
    <section>
      <div className='flex flex-col width-full'>
        <QuestionLabel questionText={question.text} helpInfo={question.helpInfo}>
          {error && <QuestionnaireRequiredText translationKey='Message.MustChooseOption' />}
        </QuestionLabel>
        {/* Studio V2: 12px to and between the options, as radios. */}
        <div
          className={
            useStudioV2Layout
              ? 'flex flex-col gap-medium margin-top-[var(--gap-medium)]'
              : 'flex flex-col gap-small margin-top-small'
          }>
          {question.options.map((option) => (
            <div key={option.id}>
              <FoundationCheckbox
                label={option.text ?? ''}
                size={useStudioV2Layout ? 'Small' : 'Medium'}
                placement='Start'
                isChecked={answers && option.id ? answers.includes(option.id) : false}
                onCheckedChange={(checked) => {
                  if (checked) {
                    onUpdateAnswerCheckBox(question.id, [...answers, option.id ?? '']);
                  } else {
                    onUpdateAnswerCheckBox(
                      question.id,
                      answers.filter((singleAnswer) => singleAnswer !== option.id),
                    );
                  }
                }}
              />
              {shouldUseV2 && option.helpInfo && <AnswerHelpButton helpInfo={option.helpInfo} />}
            </div>
          ))}
        </div>
      </div>
      {childQuestions.map((childQuestion) => (
        <QuestionComponent
          key={childQuestion.id}
          validatedAnswers={validatedAnswers}
          errors={errors}
          question={childQuestion}
          updateAnswer={updateAnswer}
          depth={depth + 1}
          isSubQuestion
        />
      ))}
      {childSections.map((childSection) => (
        <SubSectionContainer
          validatedAnswers={validatedAnswers}
          errors={errors}
          updateAnswer={updateAnswer}
          section={childSection}
          depth={depth + 1}
          key={childSection.id}
          questionComponent={QuestionComponent}
        />
      ))}
    </section>
  );
};

export default QuestionnaireCheckbox;
