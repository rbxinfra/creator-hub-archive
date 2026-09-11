import { useCallback, type FC } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useEnrollAllowlistSelfEnrollment } from '../../v1/hooks/useAllowlistSelfEnrollment';

interface AllowlistSelfEnrollmentBannerProps {
  universeId: number;
  openSuccessSnackbar?: (message: string) => void;
}

const AllowlistSelfEnrollmentBanner: FC<AllowlistSelfEnrollmentBannerProps> = ({
  universeId,
  openSuccessSnackbar,
}) => {
  const { translateWithNamespace } = useTranslation();
  const {
    mutateAsync: enrollSelfEnrollment,
    isPending: isEnrolling,
    isError: isEnrollError,
  } = useEnrollAllowlistSelfEnrollment(universeId);

  const onSubmitSelfEnrollment = useCallback(() => {
    if (isEnrolling) {
      return;
    }
    enrollSelfEnrollment()
      .then(() => {
        openSuccessSnackbar?.(
          translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Message.SelfEnrollmentSuccess',
          ),
        );
      })
      .catch(() => {
        // Error UI is rendered from isEnrollError below.
      });
  }, [enrollSelfEnrollment, isEnrolling, openSuccessSnackbar, translateWithNamespace]);

  return (
    <Alert
      variant='Feedback'
      severity={isEnrollError ? 'Error' : 'Info'}
      hasCloseAffordance={false}
      primaryActionLabel={translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Action.Submit',
      )}
      onPrimaryAction={onSubmitSelfEnrollment}>
      <div className='flex min-width-0 flex-col gap-xsmall'>
        <div className='flex min-width-0 items-center gap-xsmall'>
          <span className='text-label-medium'>
            {translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Heading.EnrollForExpeditedOptional',
            )}
          </span>
          <span>
            {translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.EnrollForExpeditedReview',
            )}
          </span>
        </div>
        {isEnrollError ? (
          <span>
            {translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Message.SelfEnrollmentFailed',
            )}
          </span>
        ) : null}
      </div>
    </Alert>
  );
};

export default AllowlistSelfEnrollmentBanner;
