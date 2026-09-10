import { memo, useCallback, type ChangeEvent } from 'react';
import { Button, SearchInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSelectionStats } from '@modules/monetization-shared/table-selection/hooks';
import type { ShopItem } from '../../types';

type Props = {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isSearchDisabled: boolean;
  onMarkAsFixed: () => void;
  isMarkAsFixedDisabled: boolean;
};

function ExternalEligibilityReportActionBar({
  searchQuery,
  onSearchChange,
  isSearchDisabled,
  onMarkAsFixed,
  isMarkAsFixedDisabled,
}: Props) {
  const { translate } = useTranslation();
  const { numSelected } = useSelectionStats<string, ShopItem>();

  const handleSearchChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onSearchChange(event.target.value),
    [onSearchChange],
  );

  return (
    <div className='margin-bottom-medium flex flex-col items-stretch gap-medium medium:flex-row medium:items-center'>
      <div className='width-full medium:width-[305px]'>
        <SearchInput
          className='width-full'
          aria-label={translate('Label.Search')}
          placeholder={translate('Label.Search')}
          size='Medium'
          value={searchQuery}
          isDisabled={isSearchDisabled}
          onChange={handleSearchChange}
        />
      </div>
      <Button
        className='self-start'
        variant='Emphasis'
        size='Medium'
        isDisabled={isMarkAsFixedDisabled || numSelected === 0}
        onClick={onMarkAsFixed}>
        {translate('Action.MarkAsFixed')}
      </Button>
    </div>
  );
}

export default memo(ExternalEligibilityReportActionBar);
