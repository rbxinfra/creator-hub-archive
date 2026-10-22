/* oxlint-disable typescript/no-unnecessary-type-conversion -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import { TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import { TextBoxValidationType } from '../clients/experienceQuestionnaire';
import type {
  QuestionnaireResponseErrors,
  ValidatedAnswer,
  ValidatedTextBoxQuestion,
} from '../interfaces/types';
import QuestionLabel from './QuestionLabel';
import QuestionnaireRequiredText from './QuestionnaireRequiredText';

export interface QuestionnaireTextboxProps {
  validatedAnswers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  question: ValidatedTextBoxQuestion;
  updateAnswer: (
    questionId: string,
    jsonValue: string,
    unusedChildrenQuestionIds: string[],
  ) => void;
}

const QuestionnaireTextbox: FunctionComponent<
  React.PropsWithChildren<QuestionnaireTextboxProps>
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- updateAnswer will be used in the future
> = ({ validatedAnswers, question, updateAnswer, errors }) => {
  const { translate } = useTranslation();
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (question.maxInputLength === null || event.target.value.length <= question.maxInputLength) {
      throw new Error(`TextBox Questions are not currently supported`);
      // updateAnswer(question.id, JSON.stringify(event.target.value));
    }
  };

  const answer = validatedAnswers.find((ans) => ans.questionId === question.id)?.value ?? '';
  const error = !!errors[question.id];

  return (
    <section>
      <Grid container direction='column'>
        <QuestionLabel questionText={question.text} helpInfo={question.helpInfo}>
          {error && answer.length === 0 && (
            <QuestionnaireRequiredText translationKey='Message.TextBoxNotEmpty' />
          )}
          {error && question.validationType === TextBoxValidationType.Email && (
            <QuestionnaireRequiredText translationKey='Message.TextBoxNotValidEmail' />
          )}
        </QuestionLabel>
        <Grid item>
          <TextInput
            id={question.id}
            value={answer}
            onChange={handleChange}
            hasError={error}
            helperText={
              question.maxInputLength && answer.length >= question.maxInputLength
                ? translate('Message.MaxLengthTextInput', {
                    length: question.maxInputLength.toString(),
                  })
                : undefined
            }
          />
        </Grid>
      </Grid>
    </section>
  );
};

export default QuestionnaireTextbox;
