import { type FC, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { IconButton } from '@rbx/foundation-ui';
import { Locale, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate, formatTime } from '@modules/miscellaneous/utils/dateUtils';

const CopyStatusDurationMs = 3000;
const CopyStatusAnnouncementDelayMs = 1;
type CopyStatus = 'idle' | 'copied' | 'error';

export const formatTransactionDateTime = (iso: string, locale: Locale = Locale.English): string =>
  `${formatDate(iso, locale)} ${formatTime(iso, locale)}`;

export const formatTransactionDate = (iso: string, locale: Locale = Locale.English): string =>
  formatDate(iso, locale);

export const TransactionDetailRow: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div className='flex min-height-900 items-center justify-between gap-medium stroke-default padding-y-small [&:not(:first-child)]:[border-top-style:solid] [&:not(:first-child)]:[border-top-width:1px]'>
    <span className='text-label-small content-emphasis'>{label}</span>
    <span className='flex min-width-0 items-center justify-end gap-small text-body-small content-default'>
      {children}
    </span>
  </div>
);

export const CopyableTransactionId: FC<{ label: string; value: string }> = ({ label, value }) => {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  const announcementTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const statusTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const announce = useCallback((status: Exclude<CopyStatus, 'idle'>) => {
    clearTimeout(announcementTimeout.current);
    clearTimeout(statusTimeout.current);
    setCopyStatus('idle');
    announcementTimeout.current = setTimeout(() => {
      setCopyStatus(status);
      statusTimeout.current = setTimeout(() => setCopyStatus('idle'), CopyStatusDurationMs);
    }, CopyStatusAnnouncementDelayMs);
  }, []);
  useEffect(
    () => () => {
      clearTimeout(announcementTimeout.current);
      clearTimeout(statusTimeout.current);
    },
    [],
  );
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      announce('copied');
    } catch {
      announce('error');
    }
  }, [announce, value]);

  return (
    <span className='flex min-width-0 items-center gap-xsmall'>
      <span className='text-truncate-end'>{value}</span>
      <IconButton
        variant='Utility'
        size='XSmall'
        icon='icon-regular-two-stacked-squares'
        ariaLabel={tPendingTranslation(
          'Copy {label}',
          'Accessible copy action; {label} identifies the transaction value',
          translationKey('Aria.CopyValue', TranslationNamespace.Wallet),
          { label },
        )}
        onClick={copy}
      />
      {copyStatus !== 'idle' && (
        <output className='absolute size-[1px] padding-none margin-[-1px] clip [clip:rect(0,0,0,0)] [white-space:nowrap] stroke-none'>
          {copyStatus === 'copied'
            ? tPendingTranslation(
                'Copied',
                'Confirmation after copying a transaction value',
                translationKey('Status.Copied', TranslationNamespace.Wallet),
              )
            : tPendingTranslation(
                'Copy failed',
                'Error after a transaction value could not be copied',
                translationKey('Error.CopyFailed', TranslationNamespace.Wallet),
              )}
        </output>
      )}
    </span>
  );
};
