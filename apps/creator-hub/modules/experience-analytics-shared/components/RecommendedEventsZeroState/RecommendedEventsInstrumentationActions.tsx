import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { EStudioTaskType } from '@rbx/studio';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useStudio from '@modules/miscellaneous/hooks/useStudio';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useExperienceAnalyticsGameDetails } from '../../context/ExperienceAnalyticsGameDetailsProvider';

const RecommendedEventsInstrumentationActions: FC = () => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { universeId, rootPlaceId, isLoadingGame } = useExperienceAnalyticsGameDetails();
  const { open: openStudio, dialog } = useStudio();
  const [isCopied, setIsCopied] = useState(false);

  const handleCopySkill = useCallback(async () => {
    try {
      await navigator.clipboard.writeText('/rbx-instrument-analytics');
      setIsCopied(true);
    } catch {
      setIsCopied(false);
    }
  }, []);

  const handleOpenStudio = useCallback(() => {
    openStudio({
      task: EStudioTaskType.EditPlace,
      universeId: String(universeId),
      placeId: String(rootPlaceId),
    });
  }, [openStudio, rootPlaceId, universeId]);

  return (
    <div className='flex flex-col gap-large'>
      <p className='margin-none text-body-medium content-muted'>
        {translate(
          translationKey('Description.Instrumentation.Skill', TranslationNamespace.Analytics),
        )}
      </p>
      <div className='flex wrap gap-medium'>
        <Button variant='Standard' size='Large' onClick={handleCopySkill}>
          {translate(
            translationKey('Action.Instrumentation.CopySkill', TranslationNamespace.Analytics),
          )}
        </Button>
        <Button
          variant='Emphasis'
          size='Large'
          isDisabled={isLoadingGame || !(universeId > 0 && rootPlaceId > 0)}
          onClick={handleOpenStudio}>
          {translate(
            translationKey('Action.Instrumentation.OpenStudio', TranslationNamespace.Analytics),
          )}
        </Button>
      </div>
      {isCopied && (
        <output className='text-body-small content-muted'>
          {translate(
            translationKey('Message.Instrumentation.SkillCopied', TranslationNamespace.Analytics),
          )}
        </output>
      )}
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- The Studio hook returns dialog elements, never bare text. */}
      {dialog}
    </div>
  );
};

export default RecommendedEventsInstrumentationActions;
