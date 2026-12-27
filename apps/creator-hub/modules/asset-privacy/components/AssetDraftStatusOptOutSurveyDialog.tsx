import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { withTranslation } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import useAssetDraftStatusCopy from '../hooks/useAssetDraftStatusCopy';
import {
  ASSET_DRAFT_STATUS_OPT_OUT_SURVEY_REASON_IDS,
  type AssetDraftStatusOptOutSurveyPayload,
} from '../types/assetDraftStatusOptOutSurvey';
import OptOutSurveyDialog from './OptOutSurveyDialog';

export type AssetDraftStatusOptOutSurveyDialogProps = {
  open: boolean;
  /** Close (X) / dismiss survey and continue */
  onClose: () => void;
  /** Submit survey responses and complete opt-out */
  onSubmit: (payload: AssetDraftStatusOptOutSurveyPayload) => void;
};

/** Optional survey shown after a creator turns off Asset Draft Status, in user or group settings. */
const AssetDraftStatusOptOutSurveyDialog: FunctionComponent<
  React.PropsWithChildren<AssetDraftStatusOptOutSurveyDialogProps>
> = ({ open, onClose, onSubmit }) => {
  const copy = useAssetDraftStatusCopy();

  const reasons = useMemo(
    () =>
      ASSET_DRAFT_STATUS_OPT_OUT_SURVEY_REASON_IDS.map((id) => ({
        id,
        label: copy.optOutSurveyReasonLabels[id],
      })),
    [copy.optOutSurveyReasonLabels],
  );

  return (
    <OptOutSurveyDialog
      open={open}
      idPrefix='asset-draft-status-opt-out'
      heading={copy.optOutSurveyHeading}
      subtitle={copy.optOutSurveySubtitle}
      reasons={reasons}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
};

export default withTranslation(AssetDraftStatusOptOutSurveyDialog, [
  TranslationNamespace.AssetDraftStatus,
  // Shared survey labels (e.g. Label.SelectAllThatApply) come from the Asset Privacy opt-out survey.
  TranslationNamespace.AssetPrivacy,
  TranslationNamespace.CommonUIControls,
]);
