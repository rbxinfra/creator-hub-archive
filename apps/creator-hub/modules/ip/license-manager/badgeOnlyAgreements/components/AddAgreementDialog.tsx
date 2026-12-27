import type { FunctionComponent } from 'react';
import { useState } from 'react';
import { Badge } from '@rbx/client-content-licensing-api/v1';
import { IPFamilyStatusEnum } from '@rbx/client-rights/v1';
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Dropdown,
  Menu,
  MenuItem,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { getResponseFromError } from '@modules/clients/utils';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useIpSnackbar from '../../../hooks/useIpSnackbar';
import { useIpFamiliesQuery } from '../../../ipFamilies/hooks/ipFamily';
import { useContentBadgeCopy } from '../../contentBadges/hooks/useContentBadgeCopy';
import { useBadgeOnlyLicenseLabel } from '../hooks/useBadgeOnlyLicenseLabel';
import { useCreateInternalLicenseAgreementMutation } from '../hooks/useCreateInternalLicenseAgreementMutation';
import type { Creation } from '../utils/creationUrl';
import BadgeOnlyAgreementSentDialog from './BadgeOnlyAgreementSentDialog';
import CreationUrlInput from './CreationUrlInput';

const NO_BADGE_OPTION = 'NoBadge';

type BadgeOption = Badge | typeof NO_BADGE_OPTION;

const BADGE_OPTIONS: readonly BadgeOption[] = [Badge.Official, Badge.Licensed, NO_BADGE_OPTION];

const isBadgeOption = (value: string): value is BadgeOption =>
  BADGE_OPTIONS.some((option) => option === value);

const toBadges = (option: BadgeOption): Badge[] => (option === NO_BADGE_OPTION ? [] : [option]);

/** The service rejects the request, for example when the creation already has an agreement. */
const REJECTED_HTTP_STATUS = 400;

interface SentAgreement {
  creatorDisplayName: string;
  hasBadge: boolean;
}

interface AddAgreementDialogProps {
  onClose: () => void;
}

/**
 * Lets the IP holder add a badge-only agreement with a creator. The creator gets an offer they can
 * dispute, and the chosen badge shows once the agreement is active.
 */
const AddAgreementDialog: FunctionComponent<AddAgreementDialogProps> = ({ onClose }) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const {
    columnHeader: badgeLabel,
    labels,
    shortDescriptions,
    noBadgeLabel,
    noneLabel,
  } = useContentBadgeCopy();
  const badgeOnlyLicenseLabel = useBadgeOnlyLicenseLabel();
  const { enqueueErrorSnackbar } = useIpSnackbar();
  const { data: ipFamiliesData, isPending: isIpFamiliesPending } = useIpFamiliesQuery();
  const createAgreementMutation = useCreateInternalLicenseAgreementMutation();
  const [creation, setCreation] = useState<Creation | null>(null);
  const [ipFamilyId, setIpFamilyId] = useState('');
  const [badgeOption, setBadgeOption] = useState<BadgeOption>(NO_BADGE_OPTION);
  const [isRejected, setIsRejected] = useState(false);
  const [sentAgreement, setSentAgreement] = useState<SentAgreement | null>(null);

  const ipFamilies = (ipFamiliesData?.ipFamilies ?? []).filter(
    (family): family is typeof family & { id: string } =>
      !!family.id && !family.archived && family.status === IPFamilyStatusEnum.Approved,
  );
  const selectedIpFamilyName = ipFamilies.find((family) => family.id === ipFamilyId)?.name;
  const licenseName = selectedIpFamilyName
    ? tPendingTranslation(
        'Badge only license for {ipFamilyName}',
        'Name of the license behind a badge-only agreement, matching the agreements table. ipFamilyName is the IP family, such as Space Cats',
        translationKey('Label.BadgeOnlyLicenseForIpFamily', TranslationNamespace.Licenses),
        { ipFamilyName: selectedIpFamilyName },
      )
    : badgeOnlyLicenseLabel;
  const isSaving = createAgreementMutation.isPending;
  const canSubmit = creation !== null && !!ipFamilyId;

  const handleCreationChange = (next: Creation | null) => {
    setCreation(next);
    setIsRejected(false);
  };

  const submit = () => {
    if (!creation || !ipFamilyId) {
      return;
    }
    setIsRejected(false);
    createAgreementMutation.mutate(
      {
        ipFamilyId,
        contentType: creation.contentType,
        contentId: creation.contentId,
        badges: toBadges(badgeOption),
      },
      {
        onSuccess: () => {
          setSentAgreement({
            creatorDisplayName: creation.creatorDisplayName,
            hasBadge: badgeOption !== NO_BADGE_OPTION,
          });
        },
        onError: (error) => {
          if (getResponseFromError(error)?.status === REJECTED_HTTP_STATUS) {
            setIsRejected(true);
            return;
          }
          enqueueErrorSnackbar();
        },
      },
    );
  };

  if (sentAgreement) {
    return (
      <BadgeOnlyAgreementSentDialog
        creatorDisplayName={sentAgreement.creatorDisplayName}
        hasBadge={sentAgreement.hasBadge}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translate('Action.Close')}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-medium'>
          <div className='flex flex-col gap-xsmall'>
            <DialogTitle className='text-heading-small margin-y-none'>
              {tPendingTranslation(
                'Add agreement',
                'Button and dialog title for adding a badge-only agreement with a creator',
                translationKey('Action.AddBadgeOnlyAgreement', TranslationNamespace.Licenses),
              )}
            </DialogTitle>
            <span className='text-body-medium content-default'>
              {tPendingTranslation(
                "Add an agreement you already have with a creator. Their game or item can then show an Official or Licensed badge. You won't see earnings analytics for badge-only agreements.",
                'Explains the dialog for adding a badge-only agreement with a creator',
                translationKey('Description.AddBadgeOnlyAgreement', TranslationNamespace.Licenses),
              )}
            </span>
          </div>
          {isRejected ? (
            <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
              {tPendingTranslation(
                "This creation can't be added. It may already have an agreement with you.",
                'Error when the service rejects a badge-only agreement',
                translationKey('Label.BadgeOnlyAgreementRejected', TranslationNamespace.Licenses),
              )}
            </Alert>
          ) : null}
          <CreationUrlInput
            id='add-agreement-creation-url'
            creation={creation}
            onCreationChange={handleCreationChange}
            isDisabled={isSaving}
          />
          <div data-testid='add-agreement-ip-family' className='width-full'>
            <Dropdown
              className='width-full'
              size='Medium'
              label={translate('Label.IPFamily')}
              value={ipFamilyId}
              placeholder={
                ipFamilies.length > 0 || isIpFamiliesPending
                  ? tPendingTranslation(
                      'Select an IP Family',
                      'Placeholder for the IP family dropdown in the dialog for adding a badge-only agreement',
                      translationKey('Label.SelectIpFamily', TranslationNamespace.Licenses),
                    )
                  : translate('Heading.NoIpFamily')
              }
              isDisabled={isSaving || ipFamilies.length === 0}
              onValueChange={(value) => {
                setIpFamilyId(value);
                setIsRejected(false);
              }}>
              <Menu>
                {ipFamilies.map((family) => (
                  <MenuItem key={family.id} value={family.id} title={family.name ?? ''} />
                ))}
              </Menu>
            </Dropdown>
          </div>
          <div className='flex flex-col gap-small'>
            <span className='text-title-medium content-emphasis'>{translate('Label.License')}</span>
            <span className='text-body-medium content-emphasis'>{licenseName}</span>
          </div>
          <div data-testid='add-agreement-badge' className='width-full'>
            <Dropdown
              className='width-full'
              size='Medium'
              label={badgeLabel}
              value={badgeOption}
              placeholder={noneLabel}
              isDisabled={isSaving}
              onValueChange={(value) => {
                if (isBadgeOption(value)) {
                  setBadgeOption(value);
                }
              }}>
              <Menu>
                {BADGE_OPTIONS.map((option) => (
                  <MenuItem
                    key={option}
                    value={option}
                    title={option === NO_BADGE_OPTION ? noneLabel : labels[option]}
                    description={
                      option === NO_BADGE_OPTION ? noBadgeLabel : shortDescriptions[option]
                    }
                  />
                ))}
              </Menu>
            </Dropdown>
          </div>
        </DialogBody>
        <DialogFooter className='flex flex-row gap-small width-full'>
          <Button
            variant='Emphasis'
            size='Medium'
            className='basis-0 grow-1'
            isDisabled={!canSubmit}
            isLoading={isSaving}
            onClick={submit}>
            {translate('Action.Confirm')}
          </Button>
          <Button
            variant='Standard'
            size='Medium'
            className='basis-0 grow-1'
            isDisabled={isSaving}
            onClick={onClose}>
            {translate('Action.Cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AddAgreementDialog;
