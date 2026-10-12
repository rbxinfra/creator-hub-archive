import { memo } from 'react';
import { Button, clsx } from '@rbx/foundation-ui';
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import DebouncedTextInput from '@modules/monetization-shared/DebouncedTextInput';
import {
  useBulkToggleAction,
  type BulkActionHandler,
} from '@modules/monetization-shared/table-selection/hooks';
import type { FreeTrialPass } from '../types';

type Props = {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onBulkAction: BulkActionHandler;
  className?: string;
};

const ToggleFreeTrialButton = memo(({ onBulkAction }: Pick<Props, 'onBulkAction'>) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);

  const action = useBulkToggleAction((pass: FreeTrialPass) => !!pass.isTrialEnabled);

  return (
    <Button
      className={clsx(
        'min-width-full medium:min-width-fit',
        action === 'none' && 'medium:invisible',
      )}
      variant={action === 'enabling' ? 'Emphasis' : 'Standard'}
      size='Medium'
      isDisabled={action === 'none'}
      onClick={() => action !== 'none' && onBulkAction(action)}>
      {action === 'disabling'
        ? translate('Action.DisableFreeTrial')
        : translate('Action.EnableFreeTrial')}
    </Button>
  );
});
ToggleFreeTrialButton.displayName = 'ToggleFreeTrialButton';

function FreeTrialsActionBar({ searchQuery, onSearchChange, onBulkAction, className }: Props) {
  const { translate } = useTranslation();

  return (
    <div
      className={clsx(
        'flex flex-col gap-medium medium:flex-row medium:justify-between medium:items-center',
        className,
      )}>
      <DebouncedTextInput
        className='medium:min-width-[180px] medium:grow-1 medium:max-width-[350px]'
        value={searchQuery}
        type='search'
        onDebouncedChange={onSearchChange}
        placeholder={translate('Label.Search')}
        leadingIconName='icon-regular-magnifying-glass'
        aria-label={translate('Label.AriaLabel.SearchItems')}
        size='Medium'
      />
      <ToggleFreeTrialButton onBulkAction={onBulkAction} />
    </div>
  );
}

export default memo(FreeTrialsActionBar);
