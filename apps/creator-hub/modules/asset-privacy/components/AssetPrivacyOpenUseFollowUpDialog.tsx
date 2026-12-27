import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import {
  ASSET_PRIVACY_OPT_OUT_SURVEY_REASON_IDS_GROUP,
  ASSET_PRIVACY_OPT_OUT_SURVEY_REASON_IDS_USER,
  ASSET_PRIVACY_OPT_OUT_REASON_TRANSLATION_KEYS,
  type AssetPrivacyOptOutSurveyPayload,
} from '../types/assetPrivacyOptOutSurvey';
import OptOutSurveyDialog from './OptOutSurveyDialog';

export type AssetPrivacyOpenUseFollowUpDialogProps = {
  open: boolean;
  /** User account (Creator Settings) vs group account (group profile) — controls which friction reasons are shown. */
  surveyContext: 'user' | 'group';
  /** Close (X) / dismiss survey and continue */
  onClose: () => void;
  /** Submit survey responses and complete opt-out */
  onSubmit: (payload: AssetPrivacyOptOutSurveyPayload) => void;
};

const AssetPrivacyOpenUseFollowUpDialog: FunctionComponent<
  React.PropsWithChildren<AssetPrivacyOpenUseFollowUpDialogProps>
> = ({ open, surveyContext, onClose, onSubmit }) => {
  const { translate } = useTranslation();

  const reasons = useMemo(
    () =>
      (surveyContext === 'user'
        ? ASSET_PRIVACY_OPT_OUT_SURVEY_REASON_IDS_USER
        : ASSET_PRIVACY_OPT_OUT_SURVEY_REASON_IDS_GROUP
      ).map((id) => ({ id, label: translate(ASSET_PRIVACY_OPT_OUT_REASON_TRANSLATION_KEYS[id]) })),
    [surveyContext, translate],
  );

  return (
    <OptOutSurveyDialog
      open={open}
      idPrefix='asset-privacy-opt-out'
      heading={translate('Heading.TellUsWhyOptOut' /* TranslationNamespace.AssetPrivacy */)}
      subtitle={translate(
        'Description.OptionalSurveySubtitle' /* TranslationNamespace.AssetPrivacy */,
      )}
      reasons={reasons}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
};

export default withTranslation(AssetPrivacyOpenUseFollowUpDialog, [
  TranslationNamespace.AssetPrivacy,
  TranslationNamespace.CommonUIControls,
]);
