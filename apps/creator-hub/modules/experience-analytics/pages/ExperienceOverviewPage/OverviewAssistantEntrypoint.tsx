import type { FC } from 'react';
import { useController, useForm } from 'react-hook-form';
import { Badge } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import AIChatInput from '@modules/ai-chat/components/chat/AIChatInput';
import useStartAssistantQuestion from '@modules/analytics-assistant/hooks/useStartAssistantQuestion';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const OverviewAssistantEntrypoint: FC<{ universeId: number }> = ({ universeId }) => {
  const startQuestion = useStartAssistantQuestion(universeId);
  const { translate } = useTranslationWrapper(useTranslation());
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting, errors },
  } = useForm({
    defaultValues: { question: '' },
  });
  const { field } = useController({ control, name: 'question' });
  const submitQuestion = handleSubmit(async ({ question }) => {
    const text = question.trim();
    if (!text || isSubmitting) {
      return;
    }

    if (!(await startQuestion(text, AnalyticsQueryParams.OverviewQuestionId))) {
      setError('question', { type: 'navigation' });
    }
  });
  const heading = translate(
    translationKey('Heading.AskAssistant', TranslationNamespace.AnalyticsAssistant),
  );
  const description = translate(
    translationKey('Description.OverviewQuestion', TranslationNamespace.AnalyticsAssistant),
  );
  const placeholder = translate(
    translationKey('Placeholder.OverviewQuestion', TranslationNamespace.AnalyticsAssistant),
    {
      question: translate(
        translationKey(
          'Question.AskAssistant.Card.Understand',
          TranslationNamespace.AnalyticsAssistant,
        ),
      ),
    },
  );

  return (
    <section aria-label={heading} className='flex flex-col gap-large width-full'>
      <div className='flex flex-col gap-xsmall'>
        <div className='flex items-center gap-small'>
          <h2 className='margin-none text-heading-small content-emphasis'>{heading}</h2>
          <Badge label={translate(translationKey('Label.Beta', TranslationNamespace.Analytics))} />
        </div>
        <p className='margin-none text-body-medium content-default'>{description}</p>
      </div>
      <AIChatInput
        embedded
        inputValue={field.value}
        onInputChange={field.onChange}
        onSend={submitQuestion}
        isLoading={false}
        isDisabled={isSubmitting}
        placeholder={placeholder}
      />
      {errors.question && (
        <p role='alert'>
          {translate(
            translationKey('Message.AIChat.GenericError', TranslationNamespace.AnalyticsAssistant),
          )}
        </p>
      )}
    </section>
  );
};

export default withTranslation(OverviewAssistantEntrypoint, [
  TranslationNamespace.AnalyticsAssistant,
  TranslationNamespace.Analytics,
]);
