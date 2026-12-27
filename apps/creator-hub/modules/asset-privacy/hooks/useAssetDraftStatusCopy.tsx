import type { ReactNode } from 'react';
import React, { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Link } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ASSET_DRAFT_STATUS } from '@modules/miscellaneous/common/constants/linkConstants';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { AssetDraftStatusOptOutReasonId } from '../types/assetDraftStatusOptOutSurvey';

export type AssetDraftStatusCopy = {
  heading: string;
  betaLabel: string;
  description: string;
  toggleLabel: string;
  requiresAssetPrivacyMessage: string;
  turnOffAssetPrivacyTurnsOffDraftStatusMessage: string;
  turnOffDialogHeading: string;
  turnOffDialogDescription: ReactNode;
  enabledSuccessMessage: string;
  disabledSuccessMessage: string;
  saveUnsuccessfulMessage: string;
  loadUnsuccessfulMessage: string;
  optOutSurveyHeading: string;
  optOutSurveySubtitle: string;
  optOutSurveyReasonLabels: Record<AssetDraftStatusOptOutReasonId, string>;
};

/**
 * User-facing copy for the Asset Draft Status (Beta) setting, shared by the user Advanced settings page and the
 * group profile page. The keys are not registered in Translations Hub yet, so they use the pending translation
 * helpers, which render the English below until the keys are published.
 */
const useAssetDraftStatusCopy = (): AssetDraftStatusCopy => {
  const translation = useTranslation();
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(translation);

  return useMemo(
    () => ({
      heading: tPendingTranslation(
        'Asset Draft Status',
        'Heading of the Asset Draft Status setting in user and group settings',
        translationKey('Heading.AssetDraftStatus', TranslationNamespace.AssetDraftStatus),
      ),
      betaLabel: tPendingTranslation(
        'Beta',
        'Chip next to the Asset Draft Status heading marking the setting as a beta',
        translationKey('Label.AssetDraftStatusBeta', TranslationNamespace.AssetDraftStatus),
      ),
      description: tPendingTranslation(
        'When enabled, newly uploaded Image, Mesh, Decal, Model/Package, Audio and Video assets are set to “draft” status. This setting does not impact previously uploaded assets and versions, and does not change your ability to distribute assets on the Creator Store or Marketplace, use your assets in published games, or share your assets with collaborators.',
        'Description of the Asset Draft Status setting in user and group settings',
        translationKey('Description.AssetDraftStatus', TranslationNamespace.AssetDraftStatus),
      ),
      toggleLabel: tPendingTranslation(
        'Set newly created assets to “draft” status',
        'Label of the toggle that turns Asset Draft Status on or off',
        translationKey('Label.SetNewAssetsToDraftStatus', TranslationNamespace.AssetDraftStatus),
      ),
      requiresAssetPrivacyMessage: tPendingTranslation(
        'Turn on Asset Privacy to use asset draft status.',
        'Shown under the disabled Asset Draft Status toggle when Asset Privacy is off, since draft status requires it',
        translationKey(
          'Description.AssetDraftStatusRequiresAssetPrivacy',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      turnOffAssetPrivacyTurnsOffDraftStatusMessage: tPendingTranslation(
        'Because asset draft status depends on Asset Privacy, it will also be turned off.',
        'Added to the dialog confirming that the creator wants to turn off Asset Privacy, when Asset Draft Status is on. Asset Draft Status depends on Asset Privacy, so turning Asset Privacy off turns it off too',
        translationKey(
          'Description.TurnOffAssetPrivacyTurnsOffAssetDraftStatus',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      turnOffDialogHeading: tPendingTranslation(
        'Newly created assets will automatically get published',
        'Heading of the dialog confirming that the creator wants to turn off Asset Draft Status',
        translationKey(
          'Heading.NewAssetsAutomaticallyPublished',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      turnOffDialogDescription: tPendingHtmlTranslation(
        'If you turn off asset draft status, newly created assets will automatically be published. Any assets already uploaded in draft status are not impacted. {aStart}Learn more{aEnd} about asset draft status.',
        'Body of the dialog confirming that the creator wants to turn off Asset Draft Status; aStart/aEnd wrap a link to the docs',
        translationKey(
          'Description.TurnOffAssetDraftStatus',
          TranslationNamespace.AssetDraftStatus,
        ),
        [
          {
            opening: 'aStart',
            closing: 'aEnd',
            content(chunks: ReactNode) {
              return (
                <Link
                  href={ASSET_DRAFT_STATUS}
                  target='_blank'
                  rel='noopener noreferrer'
                  style={{ textDecoration: 'none' }}>
                  {chunks}
                </Link>
              );
            },
          },
        ],
      ),
      enabledSuccessMessage: tPendingTranslation(
        'Newly created assets will be set to draft status.',
        'Snackbar shown after the creator turns on Asset Draft Status',
        translationKey(
          'Message.AssetDraftStatusEnabledSuccess',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      disabledSuccessMessage: tPendingTranslation(
        'Newly created assets will be published automatically.',
        'Snackbar shown after the creator turns off Asset Draft Status',
        translationKey(
          'Message.AssetDraftStatusDisabledSuccess',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      saveUnsuccessfulMessage: tPendingTranslation(
        'Unable to save your asset draft status setting. Please try again.',
        'Snackbar shown when saving the Asset Draft Status setting fails',
        translationKey(
          'Message.AssetDraftStatusSaveUnsuccessful',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      loadUnsuccessfulMessage: tPendingTranslation(
        'Unable to load your asset draft status setting. Please refresh the page.',
        'Shown in place of the Asset Draft Status toggle when the setting fails to load',
        translationKey(
          'Message.AssetDraftStatusLoadUnsuccessful',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      optOutSurveyHeading: tPendingTranslation(
        'Help us improve Asset Draft Status',
        'Heading of the optional survey shown after the creator turns off Asset Draft Status',
        translationKey('Heading.ImproveAssetDraftStatus', TranslationNamespace.AssetDraftStatus),
      ),
      optOutSurveySubtitle: tPendingTranslation(
        'Why did you disable Asset Draft Status? Take this optional survey to share your feedback',
        'Subtitle of the optional survey shown after the creator turns off Asset Draft Status',
        translationKey(
          'Description.AssetDraftStatusOptOutSurveySubtitle',
          TranslationNamespace.AssetDraftStatus,
        ),
      ),
      optOutSurveyReasonLabels: {
        publishingGamesTooMuchFriction: tPendingTranslation(
          'Too much friction when I’m publishing my games',
          'Reason checkbox in the Asset Draft Status opt-out survey',
          translationKey(
            'Action.ReasonPublishingGamesTooMuchFriction',
            TranslationNamespace.AssetDraftStatus,
          ),
        ),
        publishTimeTooLong: tPendingTranslation(
          'The time to publish my game is too long',
          'Reason checkbox in the Asset Draft Status opt-out survey',
          translationKey('Action.ReasonPublishTimeTooLong', TranslationNamespace.AssetDraftStatus),
        ),
        sharingAssetsTooMuchFriction: tPendingTranslation(
          'Too much friction when I’m sharing my assets with friends or groups',
          'Reason checkbox in the Asset Draft Status opt-out survey',
          translationKey(
            'Action.ReasonSharingAssetsTooMuchFriction',
            TranslationNamespace.AssetDraftStatus,
          ),
        ),
        creatorStoreDistributionTooMuchFriction: tPendingTranslation(
          'Too much friction when I am distributing my assets on the Creator Store',
          'Reason checkbox in the Asset Draft Status opt-out survey',
          translationKey(
            'Action.ReasonCreatorStoreDistributionTooMuchFriction',
            TranslationNamespace.AssetDraftStatus,
          ),
        ),
        multipleGamesUsageTooMuchFriction: tPendingTranslation(
          'Too much friction when I try to use my assets across multiple games',
          'Reason checkbox in the Asset Draft Status opt-out survey',
          translationKey(
            'Action.ReasonMultipleGamesUsageTooMuchFriction',
            TranslationNamespace.AssetDraftStatus,
          ),
        ),
      },
    }),
    [tPendingHtmlTranslation, tPendingTranslation],
  );
};

export default useAssetDraftStatusCopy;
