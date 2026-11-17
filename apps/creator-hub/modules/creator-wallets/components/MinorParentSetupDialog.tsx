import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeroMedia,
  DialogTitle,
  TextInput,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import styles from './OnboardingLandingPage.module.css';

type DialogStep = 'parentRequired' | 'parentConsent';

interface ParentEmailForm {
  parentEmail: string;
}

interface MinorParentSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerifyId?: () => void;
  overlayClassName?: string;
}

const MinorParentSetupDialog = ({
  open,
  onOpenChange,
  onVerifyId,
  overlayClassName,
}: MinorParentSetupDialogProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [step, setStep] = useState<DialogStep>('parentRequired');
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
    setError,
    watch,
  } = useForm<ParentEmailForm>({ defaultValues: { parentEmail: '' }, mode: 'onChange' });
  // oxlint-disable-next-line react/incompatible-library -- react-hook-form watch() returns values the compiler cannot safely memoize
  const parentEmail = watch('parentEmail');
  const closeLabel = tPendingTranslation(
    'Close',
    'Accessible label for closing the parent setup dialog.',
    translationKey('Action.CloseParentSetup', TranslationNamespace.Wallet),
  );
  const title = tPendingTranslation(
    'Parent set up required',
    'Heading shown when a minor needs parent help to set up a wallet.',
    translationKey('Heading.ParentSetupRequired', TranslationNamespace.Wallet),
  );
  const body = tPendingTranslation(
    'Based on your ID, you appear to be under 18. A parent or guardian must complete the account setup for you.',
    'Explains why a minor needs a parent or guardian to complete wallet setup.',
    translationKey('Description.ParentSetupRequired', TranslationNamespace.Wallet),
  );
  const correction = tPendingTranslation(
    'If you are 18+ and believe this is an error, please re-verify your ID.',
    'Guidance for a creator who believes the minor age verdict is incorrect.',
    translationKey('Description.ReverifyAge', TranslationNamespace.Wallet),
  );
  const askParentLabel = tPendingTranslation(
    'Ask parent',
    'Button that opens the parent email form.',
    translationKey('Action.AskParent', TranslationNamespace.Wallet),
  );
  const verifyIdLabel = tPendingTranslation(
    'Verify ID',
    'Button that continues to identity verification.',
    translationKey('Action.VerifyId', TranslationNamespace.Wallet),
  );
  const consentTitle = tPendingTranslation(
    'Parent consent',
    'Heading above the parent consent email form.',
    translationKey('Heading.ParentConsent', TranslationNamespace.Wallet),
  );
  const consentBody = tPendingTranslation(
    "Ask your parent or guardian to help you with this step. We'll send an email to them to verify their age and link them to your account.",
    'Instructions above the parent consent email form.',
    translationKey('Description.ParentConsent', TranslationNamespace.Wallet),
  );
  const emailLabel = tPendingTranslation(
    'Parent or guardian email *',
    'Label for the parent or guardian email input.',
    translationKey('Label.ParentGuardianEmail', TranslationNamespace.Wallet),
  );
  const emailPlaceholder = tPendingTranslation(
    'username@gmail.com',
    'Placeholder example for the parent or guardian email input.',
    translationKey('Placeholder.ParentEmail', TranslationNamespace.Wallet),
  );
  const invalidEmail = tPendingTranslation(
    'Enter a valid email address.',
    'Validation error for an invalid parent or guardian email.',
    translationKey('Error.InvalidParentEmailDialog', TranslationNamespace.Wallet),
  );
  const unsupportedError = tPendingTranslation(
    'Parent setup requests are not available yet.',
    'Error shown because the parent setup backend action is not supported yet.',
    translationKey('Error.ParentRequestUnavailable', TranslationNamespace.Wallet),
  );
  const sendEmailLabel = tPendingTranslation(
    'Send email',
    'Button that attempts to send a parent consent email.',
    translationKey('Action.SendParentEmail', TranslationNamespace.Wallet),
  );
  const privacyBody = tPendingTranslation(
    'This email address will be associated with your Roblox account with parent privileges. To learn more about our data practices, please see our Privacy Policy.',
    'Privacy guidance beneath the parent consent email form.',
    translationKey('Description.ParentEmailPrivacy', TranslationNamespace.Wallet),
  );

  const resetDialog = () => {
    setStep('parentRequired');
    reset();
  };
  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      onOpenChange(false);
      resetDialog();
    }
  };
  const handleVerifyId = () => {
    onOpenChange(false);
    resetDialog();
    onVerifyId?.();
  };
  const handleUnsupportedSubmit = () => {
    setError('parentEmail', { type: 'server', message: unsupportedError });
  };

  if (step === 'parentRequired') {
    return (
      <Dialog
        size='Medium'
        open={open}
        isModal
        hasCloseAffordance
        closeLabel={closeLabel}
        onOpenChange={handleClose}>
        <DialogContent overlayClassName={overlayClassName}>
          <DialogBody>
            <DialogTitle className='text-heading-small margin-top-none margin-bottom-none padding-bottom-none'>
              {title}
            </DialogTitle>
          </DialogBody>
          <DialogHeroMedia>
            <div className={styles.minorDialogHero} aria-hidden />
          </DialogHeroMedia>
          <DialogBody>
            <div className='text-body-medium content-default'>
              <p className='margin-none'>{body}</p>
              <p className='margin-top-small margin-bottom-none'>{correction}</p>
            </div>
          </DialogBody>
          <DialogFooter className='flex gap-x-small padding-top-large'>
            <Button
              variant='Emphasis'
              className='basis-0 fill'
              onClick={() => setStep('parentConsent')}>
              {askParentLabel}
            </Button>
            <Button variant='Standard' className='basis-0 fill' onClick={handleVerifyId}>
              {verifyIdLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={closeLabel}
      onOpenChange={handleClose}>
      <DialogContent overlayClassName={overlayClassName}>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none'>
            {consentTitle}
          </DialogTitle>
          <div className='text-body-medium content-default margin-bottom-large'>{consentBody}</div>
          <form onSubmit={handleSubmit(handleUnsupportedSubmit)}>
            <TextInput
              label={emailLabel}
              placeholder={emailPlaceholder}
              size='Large'
              error={errors.parentEmail?.message}
              {...register('parentEmail', {
                required: invalidEmail,
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: invalidEmail },
              })}
            />
            <Button
              type='submit'
              variant='Emphasis'
              className='margin-top-medium width-full'
              isDisabled={!parentEmail.trim()}>
              {sendEmailLabel}
            </Button>
            <p className='text-body-small content-muted margin-top-small margin-bottom-none'>
              {privacyBody}
            </p>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
};

export default MinorParentSetupDialog;
