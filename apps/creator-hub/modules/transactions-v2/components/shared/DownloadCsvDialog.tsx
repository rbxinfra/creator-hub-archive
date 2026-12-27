import { type FC, useCallback, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Alert,
  Button,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Icon,
  Radio,
  RadioGroup,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { closeDialog, openDialog } from '@modules/monetization-shared/dialog/actions';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import styles from './DownloadCsvDialog.module.css';

export type DownloadRange = 'current' | 'all';
export type DownloadConfirmationVariant = 'robux' | 'wallet';

interface DownloadForm {
  range: DownloadRange;
}

interface IdempotencyScope {
  range: DownloadRange;
  key: string;
}

interface DownloadCsvDialogContentProps {
  currentDateRangeLabel: string;
  confirmationVariant: DownloadConfirmationVariant;
  onDownload: (range: DownloadRange, idempotencyKey: string) => Promise<unknown>;
}

const DownloadCsvDialogContent: FC<DownloadCsvDialogContentProps> = ({
  currentDateRangeLabel,
  confirmationVariant,
  onDownload,
}) => {
  const [idempotencyScope, setIdempotencyScope] = useState<IdempotencyScope>(() => ({
    range: 'current',
    key: crypto.randomUUID(),
  }));
  const {
    clearErrors,
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    setError,
  } = useForm<DownloadForm>({ defaultValues: { range: 'current' } });
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const connectDescription = useCallback((description: HTMLParagraphElement | null) => {
    const descriptionId = description?.closest('[role="dialog"]')?.getAttribute('aria-describedby');
    if (description && descriptionId) {
      description.id = descriptionId;
    }
  }, []);

  const submit = useCallback(
    async ({ range }: DownloadForm) => {
      clearErrors('root');
      const idempotencyKey =
        idempotencyScope.range === range ? idempotencyScope.key : crypto.randomUUID();
      if (idempotencyScope.range !== range) {
        setIdempotencyScope({ range, key: idempotencyKey });
      }
      try {
        await onDownload(range, idempotencyKey);
      } catch {
        setError('root.server', { type: 'server' });
        return;
      }
      closeDialog();
      if (confirmationVariant === 'wallet') {
        toast({
          title: '',
          actions: (
            <div className='flex width-full items-start gap-xlarge'>
              <Icon
                name='icon-regular-page'
                size='Large'
                className='shrink-0 content-emphasis'
                aria-hidden='true'
              />
              <div className='flex min-width-0 flex-col gap-small'>
                <span className='text-label-medium [font-weight:700] content-emphasis'>
                  {tPendingTranslation(
                    'Request sent',
                    'Title shown after requesting a transaction CSV export',
                    translationKey('Heading.CsvRequested', TranslationNamespace.Wallet),
                  )}
                </span>
                <span className='text-body-medium content-default'>
                  {tPendingTranslation(
                    "We'll email you when your file is ready.",
                    'Description shown after requesting a transaction CSV export',
                    translationKey('Description.CsvRequested', TranslationNamespace.Wallet),
                  )}
                </span>
              </div>
            </div>
          ),
          shouldAutoDismiss: true,
          autoDismissDurationMs: 4000,
          className: `${styles.slideFromRight} fixed ![left:auto] right-[var(--padding-xlarge)] top-[var(--padding-xlarge)] ![bottom:auto] ![transform:none] [z-index:var(--foundation-portal-zindex,9999)] !width-[22.0625rem] !min-width-0 !max-width-[calc(100vw-var(--padding-xlarge)*2)] !min-height-2400 !padding-xlarge !bg-surface-100 !stroke-none [&>div:first-child]:hidden [&>div:last-child]:width-full [&>div:last-child]:justify-start [&>div:last-child>button:last-child]:hidden`,
        });
        return;
      }
      toast({
        title: tPendingTranslation(
          "Request sent. We'll email you when your file is ready.",
          'Confirmation after requesting a transaction CSV export',
          translationKey('Message.CsvRequested', TranslationNamespace.Wallet),
        ),
        shouldAutoDismiss: true,
        className:
          '!width-[17rem] !min-width-0 !max-width-[calc(100vw-var(--padding-medium)*2)] height-1600 !padding-y-small [&>div:last-child]:hidden',
      });
    },
    [clearErrors, confirmationVariant, idempotencyScope, onDownload, setError, tPendingTranslation],
  );
  const requestDownload = useMemo(() => handleSubmit(submit), [handleSubmit, submit]);

  return (
    <DialogContent>
      <DialogBody className='flex flex-col gap-large'>
        <DialogTitle className='text-heading-small margin-none padding-right-xxlarge'>
          {tPendingTranslation(
            'Download CSV',
            'Title for the transaction CSV download dialog',
            translationKey('Heading.DownloadCsv', TranslationNamespace.Wallet),
          )}
        </DialogTitle>
        <p ref={connectDescription} className='text-body-medium content-default margin-none'>
          {tPendingTranslation(
            "Large exports may take a few minutes. We'll email you when the file is ready.",
            'Description for the transaction CSV download dialog',
            translationKey('Description.DownloadCsv', TranslationNamespace.Wallet),
          )}
        </p>
        {errors.root?.server && (
          <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
            {tPendingTranslation(
              'The export could not be requested. Please try again later.',
              'Error shown when a transaction CSV export request fails',
              translationKey('Error.CsvRequestFailed', TranslationNamespace.Wallet),
            )}
          </Alert>
        )}
        <Controller
          control={control}
          name='range'
          render={({ field }) => (
            <RadioGroup
              size='Medium'
              value={field.value}
              onValueChange={field.onChange}
              aria-label={tPendingTranslation(
                'Download date range',
                'Accessible label for transaction CSV date range options',
                translationKey('Aria.DownloadDateRange', TranslationNamespace.Wallet),
              )}>
              <Radio
                value='current'
                label={tPendingTranslation(
                  'Current date range',
                  'Option to download the selected transaction date range',
                  translationKey('Label.CurrentDateRange', TranslationNamespace.Wallet),
                )}
                hint={currentDateRangeLabel}
              />
              <Radio
                value='all'
                label={tPendingTranslation(
                  'All time',
                  'Option to download all transactions',
                  translationKey('Label.AllTime', TranslationNamespace.Wallet),
                )}
              />
            </RadioGroup>
          )}
        />
      </DialogBody>
      <DialogFooter className='flex gap-small padding-top-large'>
        <Button
          variant='Emphasis'
          size='Medium'
          className='grow-1 basis-0'
          isDisabled={isSubmitting}
          onClick={requestDownload}>
          {tPendingTranslation(
            'Download',
            'Action to request a transaction CSV download',
            translationKey('Action.Download', TranslationNamespace.Wallet),
          )}
        </Button>
        <Button variant='Standard' size='Medium' className='grow-1 basis-0' onClick={closeDialog}>
          {tPendingTranslation(
            'Cancel',
            'Action to close the transaction CSV dialog',
            translationKey('Action.CancelCsv', TranslationNamespace.Wallet),
          )}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
};

// The dialog host renders outside the transactions page, so the dialog loads its own namespace.
const TranslatedDownloadCsvDialogContent = withTranslation(DownloadCsvDialogContent, [
  TranslationNamespace.Wallet,
]);

export const openDownloadCsvDialog = (
  currentDateRangeLabel: string,
  closeLabel: string,
  onDownload: (range: DownloadRange, idempotencyKey: string) => Promise<unknown>,
  confirmationVariant: DownloadConfirmationVariant = 'robux',
): void => {
  openDialog({
    content: (
      <TranslatedDownloadCsvDialogContent
        currentDateRangeLabel={currentDateRangeLabel}
        confirmationVariant={confirmationVariant}
        onDownload={onDownload}
      />
    ),
    options: {
      size: 'Medium',
      isModal: true,
      closeLabel,
      hasDescription: true,
      hasMarginBottom: false,
    },
  });
};
