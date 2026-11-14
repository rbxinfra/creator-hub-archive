import type { ComponentProps } from 'react';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { EmptyState, EmptyStateBorder } from '@modules/miscellaneous/components';

interface UnifiedMatchesSearchStateProps {
  title?: string;
  description?: string;
  illustration?: ComponentProps<typeof EmptyState>['illustration'];
  isLoading?: boolean;
  onRetry?: () => void;
}

const UnifiedMatchesSearchState = ({
  title,
  description,
  illustration = 'oof',
  isLoading = false,
  onRetry,
}: UnifiedMatchesSearchStateProps) => {
  const { translate } = useTranslation();

  if (!isLoading) {
    return (
      <EmptyStateBorder>
        <EmptyState
          title={title ?? ''}
          description={description}
          illustration={illustration}
          size='small'>
          {onRetry ? (
            <Button type='button' variant='Standard' size='Medium' onClick={onRetry}>
              {translate('Action.Retry')}
            </Button>
          ) : null}
        </EmptyState>
      </EmptyStateBorder>
    );
  }

  return (
    <div className='flex min-height-[240px] width-full flex-col items-center justify-center gap-small radius-medium stroke-standard stroke-default padding-xlarge text-align-x-center'>
      <ProgressCircle
        variant='Indeterminate'
        size='Medium'
        ariaLabel={translate('Label.Loading')}
      />
    </div>
  );
};

export default UnifiedMatchesSearchState;
