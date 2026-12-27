import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { Button, clsx, ProgressCircle } from '@rbx/foundation-ui';
import { Translate, useTranslation } from '@rbx/intl';
import PublishingErrorAlert from '../PublishingErrorAlert';
import AgeVerificationQrCode from './AgeVerificationQrCode';
import AgeVerificationQrLink from './AgeVerificationQrLink';
import type { TAgeVerificationMethod } from './getAgeVerificationUrl';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';

export type TFacialAgeEstimationProps = {
  onBack: VoidFunction;
  onContinue: VoidFunction;
  /** Shown as Try again beside Continue when the verification session fails to start. */
  onRetry?: VoidFunction;
  variant?: 'Dialog' | 'Standalone';
  verificationMethod?: TAgeVerificationMethod;
  isLoading?: boolean;
  isAgeVerificationBlocked?: boolean;
  isInvitingEarlyTesters?: boolean;
  verificationQrUrl?: string;
  verificationSessionFailed?: boolean;
  isWwwFallback?: boolean;
  publishErrorKey?: string;
  useStudioV2Layout?: boolean;
};

const IllustrationCard: FunctionComponent<{ viewBox: string; children: ReactNode }> = ({
  viewBox,
  children,
}) => (
  <div className='flex size-[99.375px] items-center justify-center radius-small bg-surface-100 stroke-thick stroke-emphasis [.studio-webview_&]:bg-[var(--studio-background-color)]'>
    <svg className='size-[71.55px] content-emphasis' viewBox={viewBox} fill='currentColor'>
      {children}
    </svg>
  </div>
);

const FacialAgeEstimationIllustration: FunctionComponent = () => (
  <div className='relative height-[178.875px] width-[318px]' aria-hidden>
    <div className='absolute left-[143.92px] top-[13.91px] flex size-[121.709px] items-center justify-center'>
      <div className='[transform:rotate(15deg)]'>
        <IllustrationCard viewBox='13.9125 13.9125 71.55 71.55'>
          <path d='M48.2677 18.8615C49.1913 18.5537 50.1898 18.5537 51.1134 18.8615L73.4464 26.3049C75.2837 26.9174 76.5242 28.6446 76.5216 30.5812L76.5148 33.0012C76.4037 57.6008 74.7925 69.9752 51.4289 80.2502L51.2209 80.3351C50.2415 80.7048 49.1425 80.705 48.1632 80.3351L47.9552 80.2502C24.5907 69.9752 22.9794 57.6007 22.8683 33.0012L22.8625 30.5812C22.86 28.7656 23.9497 27.1344 25.5998 26.4328L25.9377 26.3049L48.2677 18.8615ZM50.1652 21.7072C49.8573 21.6046 49.5239 21.6046 49.216 21.7072L26.8859 29.1506C26.2774 29.3535 25.8616 29.9307 25.8625 30.5773C25.8809 43.8343 26.1665 52.9587 29.1476 60.1174C32.0039 66.9759 37.5252 72.3861 49.1632 77.5041C49.4921 77.6487 49.893 77.6487 50.2218 77.5041C61.8592 72.3861 67.3803 66.976 70.2365 60.1174C73.2175 52.9587 73.5032 43.8343 73.5216 30.5773C73.5225 29.9307 73.1058 29.3544 72.4972 29.1515L50.1652 21.7072Z' />
          <path d='M49.6984 31.5536C53.6877 31.5537 56.9217 34.788 56.922 38.7772V41.1854H59.3078C61.3149 41.1855 62.9424 42.813 62.9425 44.8202V58.951L62.9367 59.1219C62.8763 59.971 62.3661 60.7222 61.5558 61.0116C59.5628 61.7232 55.4803 62.8573 49.6984 62.8573L48.6349 62.8436C43.7624 62.725 40.2104 61.8128 38.2394 61.1493L37.8419 61.0116C36.9776 60.703 36.4552 59.8688 36.4552 58.951V44.8202C36.4554 42.8758 37.9823 41.2878 39.9025 41.1903L40.09 41.1854H42.4748V38.7772C42.4751 34.7881 45.7093 31.5539 49.6984 31.5536ZM40.09 44.1854C39.7396 44.1854 39.4554 44.4698 39.4552 44.8202V58.3885C41.3708 59.007 44.8736 59.8572 49.6984 59.8573C54.5234 59.8573 58.0269 59.007 59.9425 58.3885V44.8202C59.9424 44.4699 59.6581 44.1855 59.3078 44.1854H40.09ZM49.6984 48.1132C50.5267 48.1132 51.1982 48.7849 51.1984 49.6132V54.4286C51.1984 55.257 50.5268 55.9286 49.6984 55.9286C48.8701 55.9284 48.1984 55.2569 48.1984 54.4286V49.6132C48.1986 48.785 48.8702 48.1133 49.6984 48.1132ZM49.6984 34.5536C47.3661 34.5539 45.4751 36.4449 45.4748 38.7772V41.1639H53.922V38.7772C53.9217 36.4448 52.0308 34.5537 49.6984 34.5536Z' />
        </IllustrationCard>
      </div>
    </div>
    <div className='absolute left-[55.41px] top-[43.36px] flex size-[121.709px] items-center justify-center'>
      <div className='[transform:rotate(-15deg)]'>
        <IllustrationCard viewBox='0 0 71.55 71.55'>
          <path d='M41.9316 11.916C43.1916 11.9161 44.414 12.496 45.1631 13.5332L48.8398 18.624H57.7617C61.1502 18.6242 64.1055 21.1869 64.1055 24.5957V52.2324C64.1053 55.1685 61.866 57.5819 58.8926 57.9854C53.9903 58.6505 47.0663 59.6348 35.7744 59.6348C24.4823 59.6347 17.5584 58.6505 12.6562 57.9854C9.68305 57.5817 7.44356 55.1683 7.44336 52.2324V24.5957C7.44336 21.1869 10.3996 18.6242 13.7881 18.624H22.709L26.3867 13.5332C27.1358 12.4962 28.3583 11.9161 29.6182 11.916H41.9316ZM29.6182 14.916C29.2587 14.9161 28.9676 15.0833 28.8184 15.29L24.6934 21.002L24.2441 21.624H13.7881C11.8259 21.6242 10.4434 23.0653 10.4434 24.5957V52.2324C10.4436 53.5592 11.4641 54.795 13.0596 55.0117C17.9195 55.6711 24.6857 56.6347 35.7744 56.6348C46.8631 56.6348 53.6292 55.6712 58.4893 55.0117C60.085 54.7952 61.1053 53.5594 61.1055 52.2324V24.5957C61.1055 23.0653 59.724 21.6242 57.7617 21.624H47.3057L46.8564 21.002L42.7305 15.29C42.5812 15.0834 42.2911 14.9161 41.9316 14.916H29.6182Z' />
          <path d='M27.6895 42.2598C27.3754 40.681 28.8785 39.6505 30.1475 39.9902L39.9131 42.6064C41.182 42.9467 41.9679 44.5905 40.9062 45.8008C39.0549 47.9112 36.0987 48.9179 33.1973 48.1406C30.2958 47.3632 28.2377 45.0131 27.6895 42.2598ZM46.3467 31.9922C48.038 31.9922 49.4091 33.3634 49.4092 35.0547C49.4092 36.7461 48.0381 38.1172 46.3467 38.1172C44.6553 38.1172 43.2842 36.7461 43.2842 35.0547C43.2843 33.3634 44.6554 31.9922 46.3467 31.9922ZM27.9717 27.9092C29.6631 27.9092 31.0342 29.2803 31.0342 30.9717C31.0341 32.663 29.663 34.0342 27.9717 34.0342C26.2803 34.0342 24.9092 32.663 24.9092 30.9717C24.9092 29.2803 26.2803 27.9092 27.9717 27.9092Z' />
        </IllustrationCard>
      </div>
    </div>
  </div>
);

const FacialAgeEstimation: FunctionComponent<TFacialAgeEstimationProps> = ({
  onBack,
  onContinue,
  onRetry,
  variant = 'Standalone',
  verificationMethod = 'facialAge',
  isLoading = false,
  isAgeVerificationBlocked = false,
  isInvitingEarlyTesters = false,
  verificationQrUrl,
  verificationSessionFailed = false,
  isWwwFallback = false,
  publishErrorKey,
  useStudioV2Layout = false,
}) => {
  const { translateWithNamespace } = useTranslation();
  const isDialog = variant === 'Dialog';
  const isIdVerification = verificationMethod === 'id';
  const headingKey = isIdVerification
    ? 'Heading.VerifyIdentityToReachMorePlayers'
    : isInvitingEarlyTesters
      ? 'Heading.VerifyAgeBeforeInvitingEarlyTesters'
      : 'Heading.VerifyHumanAndPublish';
  const showPreQrDescription = verificationSessionFailed || isWwwFallback;
  const descriptionKey = showPreQrDescription
    ? isIdVerification
      ? 'Description.IdVerification'
      : 'Description.FacialAgeEstimation'
    : 'Description.ScanQrWithPhoneUnderMinute';
  const isStartingSession =
    !isAgeVerificationBlocked &&
    verificationQrUrl === undefined &&
    !verificationSessionFailed &&
    !isWwwFallback &&
    publishErrorKey === undefined;
  const isContinueLoading = isLoading || isStartingSession;
  const canRetry = verificationSessionFailed && onRetry !== undefined;
  const startingVerificationLabel = translateWithNamespace(
    PublishingNamespace,
    'Label.StartingVerification',
  );
  const scanLine = translateWithNamespace(
    PublishingNamespace,
    'Description.ScanQrWithPhoneUnderMinute',
  );
  const description = translateWithNamespace(PublishingNamespace, descriptionKey);
  const refreshHint = translateWithNamespace(
    PublishingNamespace,
    'Description.PageRefreshesWhenVerificationDone',
  );
  const isShowingQrCode = !isAgeVerificationBlocked && verificationQrUrl !== undefined;
  // V2 matches Figma (no footer hint) except beside the QR code, which Figma doesn't show.
  const showRefreshHint = !isAgeVerificationBlocked && (!useStudioV2Layout || isShowingQrCode);
  let verificationContent = <FacialAgeEstimationIllustration />;
  if (isShowingQrCode) {
    verificationContent = (
      <div className='flex flex-col items-center gap-medium'>
        <AgeVerificationQrCode value={verificationQrUrl} label={scanLine} />
        <AgeVerificationQrLink value={verificationQrUrl} />
      </div>
    );
  } else if (isStartingSession) {
    verificationContent = (
      <ProgressCircle variant='Indeterminate' size='Large' ariaLabel={startingVerificationLabel} />
    );
  }

  return (
    <div className='flex height-[560px] max-width-[640px] flex-col'>
      <div data-publishing-transition-content className='min-height-0 grow scroll-y'>
        <div
          className={
            isDialog
              ? 'flex min-height-full flex-col gap-medium'
              : 'flex min-height-full flex-col gap-medium padding-x-xxlarge padding-top-small [.studio-webview_&]:padding-top-none'
          }>
          {publishErrorKey !== undefined && (
            <PublishingErrorAlert translationKey={publishErrorKey} />
          )}
          <div className={clsx('flex flex-col', useStudioV2Layout ? 'gap-xsmall' : 'gap-xxsmall')}>
            <h1 className='text-title-large content-emphasis margin-none'>
              <Translate namespace={PublishingNamespace} translationKey={headingKey} />
            </h1>
            <p className='text-body-medium content-muted margin-none'>{description}</p>
          </div>
          <div className='flex grow items-center justify-center'>{verificationContent}</div>
        </div>
      </div>
      <footer
        className={
          isDialog
            ? `flex shrink-0 items-center gap-small padding-top-medium padding-bottom-xlarge ${showRefreshHint ? 'justify-between' : 'justify-end'}`
            : `flex shrink-0 items-center gap-small padding-x-xxlarge padding-top-medium padding-bottom-xxlarge [.studio-webview_&]:padding-bottom-none ${showRefreshHint ? 'justify-between' : 'justify-end'}`
        }>
        {showRefreshHint && (
          <p className='text-body-small content-muted margin-none'>{refreshHint}</p>
        )}
        <div className='flex shrink-0 items-center justify-end gap-small'>
          <Button type='button' size='Small' variant='Standard' onClick={onBack}>
            <Translate
              namespace={ControlsNamespace}
              translationKey={useStudioV2Layout ? 'Action.Cancel' : 'Action.Back'}
            />
          </Button>
          {!isAgeVerificationBlocked && canRetry && (
            <Button
              type='button'
              size='Small'
              variant='Standard'
              isDisabled={isLoading}
              onClick={onRetry}>
              <Translate namespace={PublishingNamespace} translationKey='Action.TryAgain' />
            </Button>
          )}
          {!isAgeVerificationBlocked && (
            <Button
              type='button'
              size='Small'
              variant='Emphasis'
              isLoading={isContinueLoading}
              isDisabled={isContinueLoading}
              onClick={onContinue}>
              <Translate namespace={ControlsNamespace} translationKey='Action.Continue' />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
};

export default FacialAgeEstimation;
