import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/** The Results tab before the experiment's first full reporting day. */
const NoDailyResultsCard = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div className='width-full'>
      <EmptyStateBorder>
        <EmptyState
          icon='icon-regular-chart-three-vertical-bars'
          title={tPendingTranslation(
            'No daily results yet',
            'Title on the experiment Results tab before the first full reporting day.',
            translationKey(
              'Title.NoDailyResults',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
          description={tPendingTranslation(
            'Daily results appear here after the first full reporting day. It can take up to 24 hours for results to show.',
            'Description on the experiment Results tab before the first full reporting day.',
            translationKey(
              'Description.NoDailyResults',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
        />
      </EmptyStateBorder>
    </div>
  );
};

export default NoDailyResultsCard;
