/* oxlint-disable typescript/no-floating-promises, typescript/no-unsafe-type-assertion -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import type {
  V1Beta1ExperienceDescriptor as ExperienceDescriptor,
  V1Beta1CreatorOverrides as CreatorOverrides,
  V1Beta1GetDetailedGuidelinesResponse,
} from '@rbx/client-experience-guidelines-service/v1';
import { V1Beta1CreatorOverridesFromJSON } from '@rbx/client-experience-guidelines-service/v1';
import { useTranslation } from '@rbx/intl';
import experienceGuidelinesServiceApiClient from '../clients/experienceGuidelinesService';
import { IncreaseMaturityButton, IncreaseMaturityDialog } from '../components/IncreaseMaturity';
import InfoTooltip from '../components/InfoTooltip';
import useQuestionnaireToast from '../hooks/useQuestionnaireToast';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';

interface AgeRecommendationTableProps {
  universeId: number;
  contentDescriptors: Array<ExperienceDescriptor>;
  displayName: string | null;
  creatorOverrides: CreatorOverrides | null;
  isContentMaturityEnabled: boolean;
  isIncreaseMaturityEnabled: boolean;
  /** Replaces the built-in dialog, e.g. with a step of a host dialog that can't stack another. */
  onIncreaseMaturity?: VoidFunction;
}

const AgeRecommendationTable: FunctionComponent<
  React.PropsWithChildren<AgeRecommendationTableProps>
> = ({
  universeId,
  contentDescriptors,
  displayName,
  creatorOverrides,
  isContentMaturityEnabled,
  isIncreaseMaturityEnabled,
  onIncreaseMaturity,
}) => {
  const { translate } = useTranslation();
  const { showToastUserError } = useQuestionnaireToast();
  const router = useRouter();

  const [isIncreaseMaturityDialogOpen, setIsIncreaseMaturityDialogOpen] = useState<boolean>(false);
  const [increasedMaturity, setIncreasedMaturity] = useState<string>(
    (creatorOverrides?.creatorOverratedAgeRecommendation?.minimumAge ?? -1).toString(),
  );

  const openIncreaseMaturityDialog = useCallback(() => {
    setIncreasedMaturity(
      (creatorOverrides?.creatorOverratedAgeRecommendation?.minimumAge ?? -1).toString(),
    );
    setIsIncreaseMaturityDialogOpen(true);
  }, [creatorOverrides]);

  const onIncreaseMaturityDialogCancel = useCallback(() => {
    setIsIncreaseMaturityDialogOpen(false);
    setIncreasedMaturity(
      (creatorOverrides?.creatorOverratedAgeRecommendation?.minimumAge ?? -1).toString(),
    );
  }, [creatorOverrides]);

  const attemptSaveCreatorOverrides = useCallback(async () => {
    try {
      await networkRequestManager.attemptNetworkRequestWithRetry<V1Beta1GetDetailedGuidelinesResponse>(
        () =>
          experienceGuidelinesServiceApiClient.saveCreatorOverrides(
            universeId,
            V1Beta1CreatorOverridesFromJSON({
              creatorOverratedAgeRecommendation: { minimumAge: Number(increasedMaturity) },
            }),
          ),
      );
    } catch (e) {
      networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
    }
    // NOTE (jcountryman, 2/6/24): Turned off to check in @rbx/ui upgrade. Codeowners is
    // responsible for triaging issue.
  }, [universeId, showToastUserError, increasedMaturity]);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const onIncreaseMaturityDialogSubmit = useCallback(() => {
    // Should run once at beginning to call a series of network requests gathering preview data
    async function beginSaving() {
      setIsSubmitting(true);
      try {
        await attemptSaveCreatorOverrides();
      } finally {
        setIsSubmitting(false);
      }
    }

    beginSaving().then(() => {
      setIsIncreaseMaturityDialogOpen(false);
      router.reload();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- router.reload() is stable; adding router would cause unnecessary re-renders
  }, [attemptSaveCreatorOverrides]);

  const onIncreaseMaturityChange = (event: React.ChangeEvent<HTMLInputElement>, value: string) => {
    setIncreasedMaturity(value);
  };

  return (
    <section className='grid gap-medium padding-y-large [grid-template-columns:repeat(2,minmax(0,1fr))]'>
      <div className='flex flex-col gap-xxsmall min-width-0'>
        <div className='flex items-center min-width-0 text-body-medium content-default'>
          <span>
            {isContentMaturityEnabled
              ? translate('Title.ContentMaturityBracket')
              : translate('Title.AgeRecommendationBracket')}
          </span>
          <InfoTooltip
            tooltipText={translate(
              isContentMaturityEnabled
                ? 'Tooltip.ContentMaturityLabelRestrictionHeader'
                : 'Tooltip.AgeRecommendationRestrictionHeader',
            )}
          />
        </div>
        <div className='flex items-center justify-between gap-small min-width-0 text-title-medium content-emphasis'>
          <span>{displayName ?? translate('Guidelines.UnratedDisplayName')}</span>
          {isIncreaseMaturityEnabled && creatorOverrides && (
            <IncreaseMaturityButton
              disabled={
                creatorOverrides?.allowedCreatorOverratedAgeRecommendations == null ||
                creatorOverrides?.allowedCreatorOverratedAgeRecommendations.length <= 0
              }
              tooltipMsg={
                displayName
                  ? translate('Tooltip.CannotIncreaseMaturity')
                  : translate('Tooltip.RetakeQuestionnaireToIncreaseMaturity')
              }
              onClick={onIncreaseMaturity ?? openIncreaseMaturityDialog}
            />
          )}
        </div>
      </div>
      <div className='flex flex-col gap-xxsmall min-width-0'>
        <div className='flex items-center min-width-0 text-body-medium content-default'>
          <span>{translate('TableHead.Descriptors')}</span>
          <InfoTooltip tooltipText={translate('Tooltip.ContentDescriptorRestrictionHeader')} />
        </div>
        <div className='text-title-medium content-emphasis'>
          {contentDescriptors.length > 0 ? (
            <div>
              {contentDescriptors.map((contentDescriptor) => (
                <div key={contentDescriptor.name}>{contentDescriptor.displayName}</div>
              ))}
            </div>
          ) : (
            translate('Message.NoFeatures')
          )}
        </div>
      </div>
      {onIncreaseMaturity ? null : (
        <IncreaseMaturityDialog
          open={isIncreaseMaturityDialogOpen}
          creatorOverrides={creatorOverrides as CreatorOverrides}
          onCancel={onIncreaseMaturityDialogCancel}
          onSubmit={onIncreaseMaturityDialogSubmit}
          isSubmitting={isSubmitting}
          onSelectionChange={onIncreaseMaturityChange}
          selected={increasedMaturity}
        />
      )}
    </section>
  );
};
export default AgeRecommendationTable;
