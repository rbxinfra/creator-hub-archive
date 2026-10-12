import type { Dispatch, FunctionComponent, SetStateAction } from 'react';
import { useState, useCallback, useRef, useContext } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { LicenseDurationResponse } from '@rbx/client-content-licensing-api/v1';
import {
  LicenseDurationType,
  LicenseType,
  ModerationStatus,
} from '@rbx/client-content-licensing-api/v1';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, Grid, Link, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  TextFieldWithEnhancedHelperText,
  getMinMaxLengthValidationRule,
} from '@modules/ip/components/TextFieldWithEnhancedHelperText';
import {
  LicenseManagerImpressionEvent,
  useLicenseManagerLoggerLogOnce,
} from '@modules/ip/license-manager/utils/logger';
import { PageLoading } from '@modules/miscellaneous/components';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import SelectedExperienceContext from '../context/SelectedExperienceContext';
import useContentModerationMutation from '../hooks/useContentModerationMutation';
import { useLogCreatorLicenseRequestFailure } from '../hooks/useLogCreatorLicenseRequestFailure';
import { CREATOR_PITCH_HREF } from '../urls';
import { MIN_CREATOR_PITCH_LENGTH, MAX_CREATOR_PITCH_LENGTH } from '../utils/constants';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import {
  type CreatorPitchAttachment,
  isCreatorPitchAttachmentsRequired,
} from '../utils/creatorPitchAttachmentTypes';
import { getApplyFlowRevShareOnActivation } from '../utils/getApplyFlowRevShareOnActivation';
import {
  getRevShareTimingPreference,
  isRevShareNowTimingPreferred as getIsRevShareNowTimingPreferred,
  type RevShareTiming,
} from '../utils/licenseApplicationRequirementsFieldsUtils';
import getKeyFromModerationReason from '../utils/moderationReason';
import { getIsNonZeroRevShareFromValue } from '../utils/revShare';
import CreatorPitchAttachmentsField, {
  type CreatorPitchAttachmentsFieldHandle,
} from './CreatorPitchAttachmentsField';
import type { LicenseApplicationRequirementsFormValues } from './LicenseApplicationRequirementsFields';
import LicenseApplicationRequirementsFields from './LicenseApplicationRequirementsFields';

export type SelectCreationReadinessContentMode = 'full' | 'pitchOnly';

interface SelectCreationReadinessStepProps {
  setRevShareNowTimingPreference: (isRevShareNowTimingPreferredSelected: boolean) => void;
  onNext: () => void;
  onPrev: () => void;
  onCancel: () => void;
  isRevShareNowTimingPreferred?: boolean;
  revShareValue?: number;
  licenseRevShareTiming?: boolean;
  creatorPitch: string | undefined;
  setCreatorPitch: (newPitch: string) => void;
  creatorPitchAttachments: CreatorPitchAttachment[];
  setCreatorPitchAttachments: Dispatch<SetStateAction<CreatorPitchAttachment[]>>;
  licenseDuration: LicenseDurationResponse | undefined;
  dateRange?: { startDate: Date | null; endDate: Date | null } | undefined;
  setDateRange: (range: { startDate: Date | null; endDate: Date | null } | undefined) => void;
  licenseType?: LicenseType;
  enableCollaborationLicensing?: boolean;
  enableMarketplaceSalesLicensing?: boolean;
  contentMode?: SelectCreationReadinessContentMode;
  showBackButton?: boolean;
  licenseId?: string;
}

/** A component that displays a step in the request license flow where the user selects how ready
 * their creation is to using the IP they're requesting.
 *
 * For non-zero rev-share licenses, we want to have Creators understand the relationship of a
 * creation's readiness to use the IP with the monetization timing of that IP's rev-share.
 *
 * For zero rev-share licenses, we hide mention of rev-share timing entirely.
 */
const SelectCreationReadinessStep: FunctionComponent<SelectCreationReadinessStepProps> = ({
  revShareValue,
  licenseRevShareTiming,
  isRevShareNowTimingPreferred,
  setRevShareNowTimingPreference,
  creatorPitch,
  setCreatorPitch,
  creatorPitchAttachments,
  setCreatorPitchAttachments,
  licenseDuration,
  dateRange,
  setDateRange,
  licenseType,
  enableCollaborationLicensing = false,
  enableMarketplaceSalesLicensing = false,
  contentMode = 'full',
  showBackButton = true,
  licenseId,
  onNext,
  onPrev,
  onCancel,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingHtmlTranslation, tPendingTranslation } = useTranslationWrapper(translation);
  const { isFetched } = useSettings();
  const { selectedCreator } = useContext(SelectedCreatorContext);
  const { selectedExperienceId } = useContext(SelectedExperienceContext);
  const logFailure = useLogCreatorLicenseRequestFailure();
  const isPitchOnly = contentMode === 'pitchOnly';
  const creatorPitchAttachmentsFieldRef = useRef<CreatorPitchAttachmentsFieldHandle>(null);

  const revShareOnActivation = getApplyFlowRevShareOnActivation({
    durationType: licenseDuration?.durationType,
    licenseType,
    enableCollaborationLicensing,
    enableMarketplaceSalesLicensing,
  });

  const { logOnce } = useLicenseManagerLoggerLogOnce();
  logOnce(LicenseManagerImpressionEvent.SelectCreationReadinessStepImpressionEvent, {
    hasNonZeroRevShare: getIsNonZeroRevShareFromValue(revShareValue),
  });

  const [isRevShareNowTimingPreferredInternal, setisRevShareNowTimingPreferredInternal] = useState<
    RevShareTiming | undefined
  >(
    getRevShareTimingPreference(revShareValue, licenseRevShareTiming, isRevShareNowTimingPreferred),
  );

  const { clearErrors, control, getValues, trigger } =
    useForm<LicenseApplicationRequirementsFormValues>({
      defaultValues: {
        creatorPitch: creatorPitch ?? '',
        dateRange,
      },
    });

  const [moderationError, setModerationError] = useState<string | undefined>(undefined);
  const contentModerationMutation = useContentModerationMutation();
  const couldNotCheckPitchMessage = tPendingTranslation(
    "Couldn't review your pitch. Try again.",
    'Error shown when the creator license request flow cannot send the pitch for review.',
    translationKey('Error.CouldNotCheckPitch', TranslationNamespace.Licenses),
  );

  const persistRevShareNowTimingPreference = useCallback(() => {
    setRevShareNowTimingPreference(
      getIsRevShareNowTimingPreferred(revShareOnActivation, isRevShareNowTimingPreferredInternal),
    );
  }, [isRevShareNowTimingPreferredInternal, revShareOnActivation, setRevShareNowTimingPreference]);

  const onClickNext = useCallback(async () => {
    const formValidation = isPitchOnly ? trigger('creatorPitch') : trigger();
    const attachmentsValidation =
      creatorPitchAttachmentsFieldRef.current?.validateForNext() ?? Promise.resolve(true);
    const [formValid, attachmentsValid] = await Promise.all([
      formValidation,
      attachmentsValidation,
    ]);
    if (!formValid || !attachmentsValid) {
      return;
    }

    if (!isPitchOnly) {
      persistRevShareNowTimingPreference();
    }

    const formValues = getValues();
    try {
      const { response } = await contentModerationMutation.mutateAsync(formValues.creatorPitch);
      if (response.status === ModerationStatus.Accepted) {
        setCreatorPitch(formValues.creatorPitch);
        if (!isPitchOnly && licenseDuration?.durationType === LicenseDurationType.TimeLimited) {
          setDateRange(formValues.dateRange ?? undefined);
        }
        setModerationError(undefined);
        onNext();
        return;
      }

      const reason = response.reason ?? undefined;
      setModerationError(translate(getKeyFromModerationReason(reason)));
    } catch (error) {
      logFailure(error, {
        step: CreatorLicenseRequestFailureStep.SelectCreationReadiness,
        operation: CreatorLicenseRequestFailureOperation.ModeratePitch,
        licenseId,
        creatorId: selectedCreator?.creatorId,
        creatorType: selectedCreator?.creatorType,
        experienceId: selectedExperienceId ?? undefined,
      });
      setModerationError(couldNotCheckPitchMessage);
    }
  }, [
    isPitchOnly,
    persistRevShareNowTimingPreference,
    getValues,
    contentModerationMutation,
    couldNotCheckPitchMessage,
    licenseId,
    logFailure,
    selectedCreator?.creatorId,
    selectedCreator?.creatorType,
    selectedExperienceId,
    setCreatorPitch,
    licenseDuration,
    onNext,
    setDateRange,
    translate,
    trigger,
  ]);

  const onClickPrev = useCallback(() => {
    if (!isPitchOnly) {
      persistRevShareNowTimingPreference();
    }

    const formValues = getValues();
    setCreatorPitch(formValues.creatorPitch);
    if (!isPitchOnly && licenseDuration?.durationType === LicenseDurationType.TimeLimited) {
      setDateRange(formValues.dateRange ?? undefined);
    }
    setModerationError(undefined);

    onPrev();
  }, [
    isPitchOnly,
    persistRevShareNowTimingPreference,
    getValues,
    setCreatorPitch,
    licenseDuration?.durationType,
    onPrev,
    setDateRange,
  ]);

  const handleRevShareTimingChange = useCallback((timingEnum: RevShareTiming) => {
    setisRevShareNowTimingPreferredInternal(timingEnum);
  }, []);

  const handleClickNext = useCallback(() => {
    void onClickNext();
  }, [onClickNext]);

  if (!isFetched) {
    return <PageLoading />;
  }

  return (
    <Grid container flexDirection='column' padding={1.5} spacing={2} width='50%'>
      <Grid item container flexDirection='column' alignItems='left' paddingBottom={1} spacing={2}>
        <Grid item>
          <Typography variant='h6'>
            {tPendingTranslation(
              'Pitch',
              'Header text shown on the step where the Creator explains their experience and intended use of IP',
              translationKey('Heading.TellUsMore', TranslationNamespace.Licenses),
            )}
          </Typography>
        </Grid>
        <Grid item>
          <Typography variant='body1'>
            {tPendingHtmlTranslation(
              'Rights holders are more likely to approve your license request if they understand how you will use their IP. {linkStart}Tips on what to include.{linkEnd}',
              'Description text shown to Creators to describe the function of a textbox on the form where they are requesting use of an IP (intellectual property) license. Links out to Creator help docs with examples of "successful" pitches',
              translationKey('Description.CreatorPitchWithLink', TranslationNamespace.Licenses),
              [
                {
                  opening: 'linkStart',
                  closing: 'linkEnd',
                  content(chunks) {
                    return (
                      <Link
                        href={CREATOR_PITCH_HREF}
                        target='_blank'
                        style={{ textDecoration: 'underline' }}
                        color='inherit'>
                        {chunks}
                      </Link>
                    );
                  },
                },
              ],
            )}
          </Typography>
        </Grid>
        <Grid
          item
          container
          flexDirection='column'
          spacing={1}
          data-testid={moderationError ? 'apply-to-license-creator-pitch-error' : undefined}>
          {licenseType === LicenseType.MarketplaceSale && enableMarketplaceSalesLicensing && (
            <Grid item paddingBottom={1}>
              <Alert
                className='width-full'
                variant='Feedback'
                severity='Info'
                hasCloseAffordance={false}>
                {tPendingTranslation(
                  'You can create and publish up to 100 avatar items with an approved license.',
                  'Informational alert shown to Creators explaining the number of avatar items they can publish with an approved marketplace sales license.',
                  translationKey(
                    'Description.AvatarItemPublishingLimit',
                    TranslationNamespace.Licenses,
                  ),
                )}
              </Alert>
            </Grid>
          )}
          <Grid item>
            <Typography id='creator-pitch-label' variant='h6'>
              {translate('Label.Description')}
            </Typography>
          </Grid>
          <Grid item>
            <Controller
              name='creatorPitch'
              control={control}
              render={({ field, fieldState: { error } }) => (
                <TextFieldWithEnhancedHelperText
                  {...field}
                  id='creator-pitch'
                  label=''
                  placeholder={tPendingTranslation(
                    'Include a write up to help rights holders understand your vision and approach',
                    'Placeholder prompting a Creator to describe their vision and approach in a license request.',
                    translationKey('Label.CreatorPitchPlaceholder', TranslationNamespace.Licenses),
                  )}
                  fullWidth
                  multiline
                  minRows={3}
                  maxRows={15}
                  error={!!error || !!moderationError}
                  helperText={error?.message ?? moderationError}
                  maxLength={MAX_CREATOR_PITCH_LENGTH}
                  showCharacterCount
                  inputProps={{
                    'aria-labelledby': 'creator-pitch-label',
                    'data-testid': 'apply-to-license-creator-pitch',
                  }}
                  onChange={(e) => {
                    field.onChange(e);
                    clearErrors('creatorPitch');
                    if (moderationError) {
                      setModerationError(undefined);
                    }
                  }}
                />
              )}
              rules={{
                required: translate('Label.FieldIsRequired'),
                validate: getMinMaxLengthValidationRule(
                  MIN_CREATOR_PITCH_LENGTH,
                  MAX_CREATOR_PITCH_LENGTH,
                  translate,
                ),
              }}
            />
          </Grid>
        </Grid>
        <CreatorPitchAttachmentsField
          ref={creatorPitchAttachmentsFieldRef}
          attachments={creatorPitchAttachments}
          onAttachmentsChange={setCreatorPitchAttachments}
          isRequired={isCreatorPitchAttachmentsRequired(licenseType)}
          licenseId={licenseId}
        />
      </Grid>

      {!isPitchOnly && (
        <LicenseApplicationRequirementsFields
          revShareValue={revShareValue}
          licenseRevShareTiming={licenseRevShareTiming}
          isRevShareNowTimingPreferredInternal={isRevShareNowTimingPreferredInternal}
          onRevShareTimingChange={handleRevShareTimingChange}
          licenseDuration={licenseDuration}
          licenseType={licenseType}
          enableCollaborationLicensing={enableCollaborationLicensing}
          enableMarketplaceSalesLicensing={enableMarketplaceSalesLicensing}
          control={control}
          trigger={trigger}
        />
      )}

      {/* TODO - aquach - remove marginTop once StickyFooter is implemented */}
      <Grid item marginTop={6}>
        <Flex flexDirection='row' gap={10}>
          <Button
            variant='contained'
            onClick={handleClickNext}
            loading={contentModerationMutation.isPending}
            data-testid='apply-to-license-step-next'>
            {translate('Action.Next')}
          </Button>
          {showBackButton && (
            <Button
              variant='contained'
              color='secondary'
              onClick={onClickPrev}
              data-testid='apply-to-license-step-back'>
              {translate('Action.Back')}
            </Button>
          )}
          <Button
            variant='text'
            color='secondary'
            onClick={onCancel}
            data-testid='apply-to-license-step-cancel'>
            {translate('Action.Cancel')}
          </Button>
        </Flex>
      </Grid>
    </Grid>
  );
};

export default SelectCreationReadinessStep;
