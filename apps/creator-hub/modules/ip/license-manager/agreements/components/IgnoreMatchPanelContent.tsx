import type { FunctionComponent, ReactNode } from 'react';
import React, { useCallback, useState } from 'react';
import type { AgreementCandidateType } from '@rbx/client-content-licensing-api/v1';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Typography, Radio, RadioGroup, FormControlLabel } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useIpSnackbar, { useNeutralIpSnackbar } from '../../../hooks/useIpSnackbar';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
} from '../../utils/logger';
import IgnoreReason, { isIgnoreReason } from '../enums/IgnoreReason';
import { useIgnoreAgreementCandidateMutation } from '../hooks/agreements';
import MatchPanelLayout from './MatchPanelLayout';

interface IgnoreMatchPanelContentProps {
  /** Agreement candidate id to ignore. */
  candidateId: string | null | undefined;
  candidateType: AgreementCandidateType;
  /** Tile identifying the creation that will be ignored. */
  creationTile: ReactNode;
  additionalAnalyticsContext?: Record<string, string | number | boolean | Date>;
  /** Return to the previous view (e.g. the match details) without ignoring. */
  onBack: () => void;
  /** Dismiss the whole side panel (the header close button). */
  onClose: () => void;
  /** Called after the candidate is successfully ignored (post-200), before the snackbar clears. */
  onIgnored: () => void;
}

/** Shared reason-selection view for dismissing a match (matches-table side panel + preview page). */
const IgnoreMatchPanelContent: FunctionComponent<IgnoreMatchPanelContentProps> = ({
  candidateId,
  candidateType,
  creationTile,
  additionalAnalyticsContext,
  onBack,
  onClose,
  onIgnored,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logEvent } = useLicenseManagerLogger();
  const { enqueueErrorSnackbar } = useIpSnackbar();
  const enqueueNeutralSnackbar = useNeutralIpSnackbar();
  const ignoreMatchMutation = useIgnoreAgreementCandidateMutation();
  const [selectedIgnoreReason, setSelectedIgnoreReason] = useState<IgnoreReason | null>(null);

  const handleReasonChange = useCallback(
    (_event: React.ChangeEvent<HTMLInputElement>, value: string) => {
      if (isIgnoreReason(value)) {
        setSelectedIgnoreReason(value);
        logEvent(LicenseManagerClickEvent.IgnoreMatchPanelSelectReasonClickEvent, {
          ...additionalAnalyticsContext,
          candidateType,
          ignoreReason: value,
        });
      }
    },
    [additionalAnalyticsContext, candidateType, logEvent],
  );

  const handleBack = useCallback(() => {
    logEvent(LicenseManagerClickEvent.IgnoreMatchPanelBackClickEvent, {
      ...additionalAnalyticsContext,
      candidateType,
    });
    onBack();
  }, [additionalAnalyticsContext, candidateType, logEvent, onBack]);

  const handleClose = useCallback(() => {
    logEvent(LicenseManagerClickEvent.IgnoreMatchPanelCloseClickEvent, {
      ...additionalAnalyticsContext,
      candidateType,
    });
    onClose();
  }, [additionalAnalyticsContext, candidateType, logEvent, onClose]);

  const notifyMatchIgnored = useCallback(() => {
    enqueueNeutralSnackbar(translate('Label.MatchSuccessfullyIgnored'));
  }, [enqueueNeutralSnackbar, translate]);

  const handleConfirmIgnore = useCallback(() => {
    if (candidateId == null || selectedIgnoreReason == null) {
      return;
    }
    logEvent(LicenseManagerClickEvent.IgnoreMatchPanelConfirmClickEvent, {
      ...additionalAnalyticsContext,
      candidateType,
      ignoreReason: selectedIgnoreReason,
    });
    ignoreMatchMutation.mutate(
      { agreementCandidateId: candidateId, reason: selectedIgnoreReason },
      {
        onSuccess: () => {
          logEvent(LicenseManagerImpressionEvent.IgnoreMatchPanelSuccessImpressionEvent, {
            ...additionalAnalyticsContext,
            candidateType,
            ignoreReason: selectedIgnoreReason,
          });
          notifyMatchIgnored();
          onIgnored();
        },
        onError: () => {
          logEvent(LicenseManagerImpressionEvent.IgnoreMatchPanelFailureImpressionEvent, {
            ...additionalAnalyticsContext,
            candidateType,
            ignoreReason: selectedIgnoreReason,
            failureReason: 'requestError',
          });
          enqueueErrorSnackbar();
        },
      },
    );
  }, [
    additionalAnalyticsContext,
    candidateId,
    candidateType,
    selectedIgnoreReason,
    ignoreMatchMutation,
    notifyMatchIgnored,
    enqueueErrorSnackbar,
    logEvent,
    onIgnored,
  ]);

  const ignoreButtonLabel = translate('Action.Ignore');

  const ignoreMatchDescription = translate('Label.IgnoreMatchInfo');

  // Each option maps 1:1 to an IgnoreReason enum value; the enum name is what gets sent to the API.
  const ignoreReasonOptions: Array<{ reason: IgnoreReason; label: string }> = [
    {
      reason: IgnoreReason.IgnoredNotInterested,
      label: tPendingTranslation(
        'I do not want to make an offer.',
        'Reason an IP holder selects to dismiss a match because they are not interested in it.',
        translationKey('Label.IgnoreReasonNotInterested', TranslationNamespace.AgreementsManager),
      ),
    },
    {
      reason: IgnoreReason.IgnoredDoesNotUseMyIp,
      label: translate('Label.IgnoreReasonDoesNotUseMyIp'),
    },
  ];

  const ignoreReasonFooter = (
    <>
      <Button
        variant='Emphasis'
        size='Large'
        className='fill [white-space:nowrap] text-align-x-center'
        isDisabled={selectedIgnoreReason == null || ignoreMatchMutation.isPending}
        isLoading={ignoreMatchMutation.isPending}
        onClick={handleConfirmIgnore}>
        {ignoreButtonLabel}
      </Button>
      <Button
        variant='Standard'
        size='Large'
        className='fill [white-space:nowrap] text-align-x-center'
        isDisabled={ignoreMatchMutation.isPending}
        onClick={handleBack}>
        {translate('Action.Back')}
      </Button>
    </>
  );

  return (
    <MatchPanelLayout
      title={translate('Heading.IgnoreMatch')}
      onClose={handleClose}
      buttons={ignoreReasonFooter}>
      <div className='flex flex-col gap-medium'>
        <Typography variant='body1'>{ignoreMatchDescription}</Typography>
        <div className='flex flex-col gap-small'>
          <Typography variant='h6'>{translate('Label.Creation')}</Typography>
          <div>{creationTile}</div>
        </div>
        <Typography variant='h6'>{translate('Label.IgnoreMatchReasonPrompt')}</Typography>
        <RadioGroup value={selectedIgnoreReason ?? ''} onChange={handleReasonChange}>
          {ignoreReasonOptions.map((option) => (
            <FormControlLabel
              key={option.reason}
              value={option.reason}
              control={<Radio color='secondary' aria-label={option.label} />}
              label={option.label}
            />
          ))}
        </RadioGroup>
      </div>
    </MatchPanelLayout>
  );
};

export default IgnoreMatchPanelContent;
