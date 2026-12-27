import type { FunctionComponent } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

interface BadgeOnlyAgreementSentDialogProps {
  creatorDisplayName: string;
  hasBadge: boolean;
  onClose: () => void;
}

/** Confirms that the creator got the offer for a badge-only agreement. */
const BadgeOnlyAgreementSentDialog: FunctionComponent<BadgeOnlyAgreementSentDialogProps> = ({
  creatorDisplayName,
  hasBadge,
  onClose,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      size='Small'
      isModal
      hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-xsmall'>
          <DialogTitle className='text-heading-small margin-y-none'>
            {tPendingTranslation(
              'Agreement sent',
              'Title of the confirmation after the IP holder adds a badge-only agreement',
              translationKey('Heading.BadgeOnlyAgreementSent', TranslationNamespace.Licenses),
            )}
          </DialogTitle>
          <p className='text-body-medium content-default margin-none'>
            <span>
              {tPendingTranslation(
                'Agreement was sent to {creatorName}. They have 14 days to dispute before it is automatically approved.',
                'Confirmation after the IP holder adds a badge-only agreement. creatorName is the creator, such as @username or a group name',
                translationKey('Description.BadgeOnlyAgreementSent', TranslationNamespace.Licenses),
                { creatorName: creatorDisplayName },
              )}
            </span>
            {hasBadge ? (
              <span>
                {` ${tPendingTranslation(
                  'Once approved, badge will appear on player facing pages.',
                  'Follows the confirmation for a badge-only agreement when the IP holder picked a badge',
                  translationKey(
                    'Description.BadgeOnlyAgreementSentBadge',
                    TranslationNamespace.Licenses,
                  ),
                )}`}
              </span>
            ) : null}
          </p>
        </DialogBody>
        <DialogFooter className='flex flex-row width-full'>
          <Button variant='Emphasis' size='Medium' className='width-full' onClick={onClose}>
            {translate('Action.OK')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BadgeOnlyAgreementSentDialog;
