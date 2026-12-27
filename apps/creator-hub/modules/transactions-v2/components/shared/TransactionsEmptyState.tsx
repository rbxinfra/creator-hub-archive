import type { FC } from 'react';
import { Alert, Button, ProgressCircle } from '@rbx/foundation-ui';
import CashIllustrationDark from '@modules/finance/images/cash_dark.svg';
import CashIllustrationLight from '@modules/finance/images/cash_light.svg';
import ThemedImage from '@modules/miscellaneous/components/ThemedImage';

export interface TransactionsEmptyStateProps {
  message: string;
  showIllustration?: boolean;
}

export interface TransactionsLoadingStateProps {
  label: string;
}

export interface TransactionsErrorStateProps {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

const svgHref = (value: unknown): string => (typeof value === 'string' ? value : '');

export const TransactionsLoadingState: FC<TransactionsLoadingStateProps> = ({ label }) => (
  <div className='flex justify-center'>
    <ProgressCircle variant='Indeterminate' ariaLabel={label} />
  </div>
);

export const TransactionsErrorState: FC<TransactionsErrorStateProps> = ({
  message,
  retryLabel,
  onRetry,
}) => {
  const alert = (
    <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
      {message}
    </Alert>
  );
  if (!retryLabel || !onRetry) {
    return alert;
  }
  return (
    <div className='flex flex-col gap-medium'>
      {alert}
      <Button variant='Standard' size='Medium' onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
};

const TransactionsEmptyState: FC<TransactionsEmptyStateProps> = ({
  message,
  showIllustration = true,
}) => (
  <output className='flex height-[400px] width-full flex-col items-center justify-center stroke-standard stroke-default radius-medium padding-large'>
    {showIllustration && (
      <ThemedImage
        lightSrc={svgHref(CashIllustrationLight)}
        darkSrc={svgHref(CashIllustrationDark)}
        alt=''
        className='height-[180px] width-[320px] max-width-full'
      />
    )}
    <p className='text-body-medium content-default text-align-x-center margin-none'>{message}</p>
  </output>
);

export default TransactionsEmptyState;
