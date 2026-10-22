import type { FC } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StatusCodes } from '@rbx/core';
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Link,
  TextArea,
} from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import { ROBLOX_COMMUNITY_STANDARDS } from '@modules/miscellaneous/common/constants/linkConstants';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useCreateViolationAppealMutation from '../hooks/useCreateViolationAppealMutation';

const MAX_MESSAGE_LENGTH = 1000;

type ViolationAppealDialogProps = {
  universeId: number;
  violationId: string;
  onClose: () => void;
};

const ViolationAppealDialog: FC<ViolationAppealDialogProps> = ({
  universeId,
  violationId,
  onClose,
}) => {
  const { translateWithNamespace, translateWithNamespaceHTML } = useTranslation();
  const { locale } = useLocalization();
  const { control, handleSubmit } = useForm({ defaultValues: { message: '' } });
  const mutation = useCreateViolationAppealMutation(universeId, violationId);
  const errorStatus = mutation.isError ? getResponseFromError(mutation.error)?.status : undefined;
  const isSent = mutation.isSuccess;
  const isUnavailable = errorStatus === StatusCodes.CONFLICT;
  const showForm = !isSent && !isUnavailable;
  const numberFormat = new Intl.NumberFormat(locale ?? 'en-US');

  const onSubmit = handleSubmit(({ message }) => {
    mutation.mutate(message);
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) {
          onClose();
        }
      }}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translateWithNamespace(TranslationNamespace.Controls, 'Action.Close')}>
      <DialogContent className='!min-width-[320px] width-full'>
        <form
          onSubmit={(event) => {
            void onSubmit(event);
          }}>
          <DialogBody className='flex flex-col gap-large'>
            <DialogTitle className='text-heading-small margin-y-none'>
              {isSent
                ? translateWithNamespace(
                    TranslationNamespace.AppealsPortal,
                    'Label.AppealSubmitted',
                  )
                : translateWithNamespace(TranslationNamespace.SafetyControls, 'Label.SendAnAppeal')}
            </DialogTitle>
            {isSent && (
              <p className='text-body-medium margin-none'>
                {translateWithNamespace(
                  TranslationNamespace.SafetyControls,
                  'Description.AppealReceived',
                )}
              </p>
            )}
            {isUnavailable && (
              <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
                {translateWithNamespace(
                  TranslationNamespace.AppealsPortal,
                  'Heading.AppealUnavailable',
                )}
              </Alert>
            )}
            {mutation.isError && !isUnavailable && (
              <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
                {translateWithNamespace(TranslationNamespace.Error, 'Heading.GenericError')}
              </Alert>
            )}
            {showForm && (
              <>
                <p className='text-body-medium margin-none'>
                  {translateWithNamespaceHTML(
                    TranslationNamespace.AppealsPortal,
                    'Description.RequestAppealReview2',
                    [
                      {
                        opening: 'link',
                        closing: 'linkEnd',
                        content: (chunks) => (
                          <Link
                            href={ROBLOX_COMMUNITY_STANDARDS}
                            variant='Inline'
                            underline='always'
                            target='_blank'
                            rel='noopener noreferrer'>
                            {chunks}
                          </Link>
                        ),
                      },
                    ],
                  )}
                </p>
                <Controller
                  control={control}
                  name='message'
                  render={({ field }) => (
                    <TextArea
                      {...field}
                      size='Large'
                      rows={5}
                      maxLength={MAX_MESSAGE_LENGTH}
                      isDisabled={mutation.isPending}
                      aria-label={translateWithNamespace(
                        TranslationNamespace.AppealsPortal,
                        'Label.RequestAppealPlaceholder',
                      )}
                      placeholder={translateWithNamespace(
                        TranslationNamespace.AppealsPortal,
                        'Label.RequestAppealPlaceholder',
                      )}
                      helperText={translateWithNamespace(
                        TranslationNamespace.AppealsPortal,
                        'Label.AppealMessageCharacterCount',
                        {
                          current: numberFormat.format(field.value.length),
                          max: numberFormat.format(MAX_MESSAGE_LENGTH),
                        },
                      )}
                    />
                  )}
                />
              </>
            )}
          </DialogBody>
          <DialogFooter className='flex flex-col gap-small'>
            {showForm ? (
              <>
                <div className='flex flex-col gap-small small:flex-row'>
                  <Button
                    type='submit'
                    variant='Emphasis'
                    size='Medium'
                    className='fill small:basis-0'
                    isDisabled={mutation.isPending}
                    isLoading={mutation.isPending}>
                    {translateWithNamespace(TranslationNamespace.Controls, 'Action.Send')}
                  </Button>
                  <Button
                    type='button'
                    variant='Standard'
                    size='Medium'
                    className='fill small:basis-0'
                    onClick={onClose}
                    isDisabled={mutation.isPending}>
                    {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
                  </Button>
                </div>
                <p className='content-muted text-caption-medium margin-none'>
                  {translateWithNamespace(
                    TranslationNamespace.SafetyControls,
                    'Description.OneAppealNotice',
                  )}
                </p>
              </>
            ) : (
              <Button type='button' variant='Standard' size='Medium' onClick={onClose}>
                {translateWithNamespace(TranslationNamespace.Controls, 'Action.Close')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ViolationAppealDialog;
