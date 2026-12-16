import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Grid, Typography, Switch, Divider, Select, MenuItem, Button, Link } from '@rbx/ui';
import { imageLocalizationSettingsEnabled } from '@generated/flags/localization';
import localizationTableClient from '@modules/clients/localizationTables';
import { getErrorStatus } from '@modules/clients/utils/errorHelpers';
import {
  clearAutoCapturedTableEventModel,
  localizationSettingsToggledEventModel,
} from '@modules/eventStream/constants/eventConstants';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import CreatorDashboardUserResponse from '@modules/eventStream/enum/CreatorDashboardUserResponse';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { useMetricsMonitoring } from '@modules/miscellaneous/metricsMonitoring';
import Panel from '../../common/components/Panel';
import useFetchAutoLocalizationTable from '../../common/hooks/useFetchAutoLocalizationTable';
import useImageTranslationAllowlist from '../../common/hooks/useImageTranslationAllowlist';
import useTranslationToast from '../../common/hooks/useTranslationToast';
import {
  defaultSelectedTime,
  clearUntranslatedStringTimes,
  clearUntranslatedStringTimesTranslation,
} from '../constants/LocalizationConstants';
import useLocalizationSettingsContainerStyles from './LocalizationSettingsContainer.styles';

export interface LocalizationSettingsProps {
  universeId: number;
}

const LocalizationSettingsContainer: FunctionComponent<
  React.PropsWithChildren<LocalizationSettingsProps>
> = ({ universeId }) => {
  const { trackerClient } = useEventTrackerProvider();
  const { translate, translateHTML } = useTranslation();
  const { showSuccessToast, showFailureToast } = useTranslationToast();
  const { error } = useMetricsMonitoring();
  const {
    classes: {
      atcContainer,
      descriptionText,
      divider,
      selectPadding,
      selectWidth,
      panelStyle,
      automaticEntriesSettingToggle,
      toggleButton,
      container,
    },
  } = useLocalizationSettingsContainerStyles();

  const [isAutomaticDeletionsEnabled, setIsAutomaticDeletionsEnabled] = useState<boolean>(false);
  const [shouldUseLocalizationTable, setShouldUseLocalizationTable] = useState<boolean>(false);
  const [isAutomaticEntriesSettingEnabled, setIsAutomaticEntriesSettingEnabled] =
    useState<boolean>(false);
  const [selectedTime, setSelectedTime] = useState<string>(defaultSelectedTime);
  const [autoEntriesToggleLoading, setAutoEntriesToggleLoading] = useState<boolean>(false);
  const [autoEntriesDeletionsToggleLoading, setAutoEntriesDeletionsToggleLoading] =
    useState<boolean>(false);
  const [TranslatedContentToggleLoading, setTranslatedContentToggleLoading] =
    useState<boolean>(false);
  const [ButtonLoading, setButtonLoading] = useState<boolean>(false);
  const [isAutoLocalizationForImageEnabled, setIsAutoLocalizationForImageEnabled] =
    useState<boolean>(false);
  const [shouldUseImageLocalizationTable, setShouldUseImageLocalizationTable] =
    useState<boolean>(false);
  const [assetCaptureToggleLoading, setAssetCaptureToggleLoading] = useState<boolean>(false);
  const [imageTranslationToggleLoading, setImageTranslationToggleLoading] =
    useState<boolean>(false);

  const { value: imageLocalizationSettingsFlag } = useFlag(imageLocalizationSettingsEnabled);
  const { inAllowlist: inImageTranslationAllowlist } = useImageTranslationAllowlist();
  const enableImageLocalizationSettings =
    (imageLocalizationSettingsFlag ?? false) || inImageTranslationAllowlist;

  const fetchAutoLocalizationTable = useFetchAutoLocalizationTable();
  const getAutoTranslationStatus = useCallback(
    async (id: number) => {
      try {
        setTranslatedContentToggleLoading(true);
        setAutoEntriesToggleLoading(true);
        setAutoEntriesDeletionsToggleLoading(true);
        setAssetCaptureToggleLoading(true);
        setImageTranslationToggleLoading(true);
        const res = await fetchAutoLocalizationTable(id);
        setShouldUseLocalizationTable(res.shouldUseLocalizationTable ?? false);
        setIsAutomaticEntriesSettingEnabled(res.isAutomaticEntriesSettingEnabled ?? false);
        setIsAutomaticDeletionsEnabled(res.isAutomaticEntriesDeletionEnabled ?? false);
        setIsAutoLocalizationForImageEnabled(res.isAutoLocalizationForImageEnabled ?? false);
        setShouldUseImageLocalizationTable(res.shouldUseImageLocalizationTable ?? false);
      } catch {
        // do nothing - the toggles keep their defaults
      } finally {
        setTranslatedContentToggleLoading(false);
        setAutoEntriesToggleLoading(false);
        setAutoEntriesDeletionsToggleLoading(false);
        setAssetCaptureToggleLoading(false);
        setImageTranslationToggleLoading(false);
      }
    },
    [fetchAutoLocalizationTable],
  );

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- pre-existing: data fetch on mount
    void getAutoTranslationStatus(universeId);
  }, [universeId, getAutoTranslationStatus]);

  const runToggleUpdate = useCallback(
    async ({
      checked,
      eventType,
      request,
      setValue,
      setLoading,
      metricName,
    }: {
      checked: boolean;
      eventType: CreatorDashboardEventType;
      request: Parameters<
        typeof localizationTableClient.patchAutolocalizationSettings
      >[0]['request'];
      setValue: (value: boolean) => void;
      setLoading: (loading: boolean) => void;
      metricName: string;
    }) => {
      const userResponse = checked
        ? CreatorDashboardUserResponse.TurnOn
        : CreatorDashboardUserResponse.TurnOff;
      try {
        setLoading(true);
        await localizationTableClient.patchAutolocalizationSettings({
          gameId: universeId,
          request,
        });
        trackerClient.sendEvent(
          localizationSettingsToggledEventModel(eventType, universeId, userResponse, 200),
        );
        setValue(checked);
        showSuccessToast(translate('Toast.ToggleSuccess'));
      } catch (ex) {
        trackerClient.sendEvent(
          localizationSettingsToggledEventModel(
            eventType,
            universeId,
            userResponse,
            getErrorStatus(ex, 500),
          ),
        );
        error(metricName);
        showFailureToast(translate('Toast.GenericError'));
      } finally {
        setLoading(false);
      }
    },
    [universeId, showSuccessToast, showFailureToast, translate, error, trackerClient],
  );

  const onTranslatedContentToggleChange = useCallback(
    (checked: boolean) =>
      runToggleUpdate({
        checked,
        eventType: CreatorDashboardEventType.UseTranslatedContentToggled,
        request: { shouldUseLocalizationTable: checked },
        setValue: setShouldUseLocalizationTable,
        setLoading: setTranslatedContentToggleLoading,
        metricName: 'Localization - Settings - patchAutolocalizationSettings failed',
      }),
    [runToggleUpdate],
  );

  const onAssetCaptureToggleChange = useCallback(
    (checked: boolean) =>
      runToggleUpdate({
        checked,
        eventType: CreatorDashboardEventType.AutomaticAssetCaptureToggled,
        request: { isAutoLocalizationForImageEnabled: checked },
        setValue: setIsAutoLocalizationForImageEnabled,
        setLoading: setAssetCaptureToggleLoading,
        metricName: 'Localization - Settings - patch automatic asset capture failed',
      }),
    [runToggleUpdate],
  );

  const onUseImageTranslationToggleChange = useCallback(
    (checked: boolean) =>
      runToggleUpdate({
        checked,
        eventType: CreatorDashboardEventType.UseTranslatedImagesToggled,
        request: { shouldUseImageLocalizationTable: checked },
        setValue: setShouldUseImageLocalizationTable,
        setLoading: setImageTranslationToggleLoading,
        metricName: 'Localization - Settings - patch use image translation failed',
      }),
    [runToggleUpdate],
  );

  const onAutomaticEntriesSettingsChange = useCallback(
    async (checked: boolean) => {
      try {
        setAutoEntriesToggleLoading(true);
        setAutoEntriesDeletionsToggleLoading(true);
        await localizationTableClient.patchAutolocalizationSettings({
          gameId: universeId,
          request: {
            isAutomaticEntriesSettingEnabled: checked,
            isAutomaticEntriesDeletionsEnabled: checked,
          },
        });
        setIsAutomaticEntriesSettingEnabled(checked);
        setIsAutomaticDeletionsEnabled(checked);
        showSuccessToast(translate('Toast.ToggleSuccess'));
      } catch {
        error('Localization - Settings - patch automatic entries settings failed');
        showFailureToast(translate('Toast.GenericError'));
      } finally {
        setAutoEntriesToggleLoading(false);
        setAutoEntriesDeletionsToggleLoading(false);
      }
    },
    [universeId, showSuccessToast, translate, error, showFailureToast],
  );

  const onAutomaticEntriesDeletionsChange = useCallback(
    async (checked: boolean) => {
      try {
        setAutoEntriesDeletionsToggleLoading(true);
        await localizationTableClient.patchAutolocalizationSettings({
          gameId: universeId,
          request: {
            isAutomaticEntriesDeletionsEnabled: checked,
          },
        });
        setIsAutomaticDeletionsEnabled(checked);
        showSuccessToast(translate('Toast.ToggleSuccess'));
      } catch {
        error('Localization - Settings - patch automatic entries deletions setting failed');
        showFailureToast(translate('Toast.GenericError'));
      } finally {
        setAutoEntriesDeletionsToggleLoading(false);
      }
    },
    [universeId, showSuccessToast, showFailureToast, translate, error],
  );

  const handleChange = useCallback((event: React.ChangeEvent<{ value: unknown }>) => {
    const selectedAgeForFlush = String(event.target.value);
    setSelectedTime(selectedAgeForFlush);
  }, []);

  const handleButtonClick = useCallback(async () => {
    try {
      setButtonLoading(true);
      await localizationTableClient.getAutoScrapeCleanup({
        gameId: universeId,
        request: { maxAgeForFlush: clearUntranslatedStringTimes[selectedTime] ?? undefined },
      });
      trackerClient.sendEvent(
        clearAutoCapturedTableEventModel(
          clearUntranslatedStringTimes[selectedTime],
          universeId,
          200,
        ),
      );
      showSuccessToast(translate('Toast.ButtonSuccess'));
    } catch (e) {
      const errorStatus = getErrorStatus(e, 500);
      trackerClient.sendEvent(
        clearAutoCapturedTableEventModel(
          clearUntranslatedStringTimes[selectedTime],
          universeId,
          errorStatus,
        ),
      );
      error('Localization - Settings - getAutoScrapeCleanup failed');
      showFailureToast(translate('Toast.GenericError'));
    } finally {
      setButtonLoading(false);
    }
  }, [
    selectedTime,
    universeId,
    showSuccessToast,
    showFailureToast,
    translate,
    error,
    trackerClient,
  ]);

  const atcDescription = translateHTML('Description.TextCaptureAddition', [
    {
      opening: 'startLink',
      closing: 'endLink',
      content(chunks) {
        return (
          <Link
            href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/localization/manual-translations#automatic-text-capture`}
            target='_blank'
            underline='always'>
            {chunks}
          </Link>
        );
      },
    },
  ]);

  const automaticImageCaptureTitle = translate('Title.AutomaticImageCapture');
  const automaticImageCaptureDescription = translateHTML('Description.AutomaticImageCapture', [
    {
      opening: 'startLink',
      closing: 'endLink',
      content(chunks) {
        return (
          <Link
            href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/localization/automatic-translation`}
            target='_blank'
            underline='always'>
            {chunks}
          </Link>
        );
      },
    },
  ]);
  const enableTranslatedTextLabel = translate('Description.EnableTranslatedText');
  const enableTranslatedImageLabel = translate('Description.EnableTranslatedImage');

  return (
    <Grid>
      <Grid item container direction='row'>
        <Grid item container direction='column' XSmall={3}>
          <Typography variant='subtitle2'>{translate('Title.AutomaticTextCapture')}</Typography>
        </Grid>
        <Grid item container direction='column' XSmall={8} className={atcContainer}>
          <Grid className={descriptionText}>
            <Typography variant='captionBody'>{atcDescription}</Typography>
          </Grid>
          <Grid>
            <Typography variant='captionBody'>
              {translate('Description.TextCaptureDeletions')}
            </Typography>
          </Grid>
        </Grid>
        <Grid
          item
          container
          direction='column'
          XSmall={1}
          display='flex'
          justifyContent='flex-start'
          alignItems='end'>
          <Grid item>
            <Switch
              className={automaticEntriesSettingToggle}
              aria-label='allow automatic entries management'
              size='medium'
              checked={isAutomaticEntriesSettingEnabled}
              onChange={() => onAutomaticEntriesSettingsChange(!isAutomaticEntriesSettingEnabled)}
              loading={autoEntriesToggleLoading}
            />
          </Grid>
          <Grid item>
            <Switch
              disabled={!isAutomaticEntriesSettingEnabled}
              className={automaticEntriesSettingToggle}
              aria-label='allow automatic entries deletions'
              size='medium'
              checked={isAutomaticDeletionsEnabled}
              onChange={() => onAutomaticEntriesDeletionsChange(!isAutomaticDeletionsEnabled)}
              loading={autoEntriesDeletionsToggleLoading}
            />
          </Grid>
        </Grid>
      </Grid>
      {enableImageLocalizationSettings && (
        <>
          <Divider className={divider} />
          <Grid item container direction='row'>
            <Grid item container direction='column' XSmall={3}>
              <Typography variant='subtitle2'>{automaticImageCaptureTitle}</Typography>
            </Grid>
            <Grid item container direction='column' XSmall={8}>
              <Grid>
                <Typography variant='captionBody'>{automaticImageCaptureDescription}</Typography>
              </Grid>
            </Grid>
            <Grid
              item
              container
              direction='column'
              XSmall={1}
              display='flex'
              justifyContent='space-between'
              alignItems='end'>
              <Grid item>
                <Switch
                  className={toggleButton}
                  aria-label={automaticImageCaptureTitle}
                  size='medium'
                  checked={isAutoLocalizationForImageEnabled}
                  onChange={() => onAssetCaptureToggleChange(!isAutoLocalizationForImageEnabled)}
                  loading={assetCaptureToggleLoading}
                />
              </Grid>
            </Grid>
          </Grid>
        </>
      )}
      <Divider className={divider} />
      <Grid item container direction='row'>
        <Grid item container direction='column' XSmall={3}>
          <Typography variant='subtitle2'>{translate('Title.UseTranslatedContent')}</Typography>
        </Grid>
        {enableImageLocalizationSettings ? (
          // Each setting is its own label+toggle row so the two line up and sit close together
          // (a parallel label-column/toggle-column layout left a large gap between the rows).
          <Grid item container direction='column' XSmall={9}>
            <Grid item container direction='row' alignItems='center' justifyContent='space-between'>
              <Typography variant='captionBody'>{enableTranslatedTextLabel}</Typography>
              <Switch
                aria-label={enableTranslatedTextLabel}
                size='medium'
                checked={shouldUseLocalizationTable}
                onChange={() => onTranslatedContentToggleChange(!shouldUseLocalizationTable)}
                loading={TranslatedContentToggleLoading}
              />
            </Grid>
            <Grid item container direction='row' alignItems='center' justifyContent='space-between'>
              <Typography variant='captionBody'>{enableTranslatedImageLabel}</Typography>
              <Switch
                aria-label={enableTranslatedImageLabel}
                size='medium'
                checked={shouldUseImageLocalizationTable}
                onChange={() => onUseImageTranslationToggleChange(!shouldUseImageLocalizationTable)}
                loading={imageTranslationToggleLoading}
              />
            </Grid>
          </Grid>
        ) : (
          <>
            <Grid item container direction='column' XSmall={8}>
              <Grid className={descriptionText}>
                <Typography variant='captionBody'>
                  {translate('Description.UseTranslatedContent')}
                </Typography>
              </Grid>
            </Grid>
            <Grid
              item
              container
              direction='column'
              XSmall={1}
              display='flex'
              justifyContent='flex-start'
              alignItems='end'>
              <Grid item>
                <Switch
                  className={toggleButton}
                  aria-label={enableTranslatedTextLabel}
                  size='medium'
                  checked={shouldUseLocalizationTable}
                  onChange={() => onTranslatedContentToggleChange(!shouldUseLocalizationTable)}
                  loading={TranslatedContentToggleLoading}
                />
              </Grid>
            </Grid>
          </>
        )}
      </Grid>
      <Divider className={divider} />
      <Panel title={translate('Title.ClearUntranslatedAutoCapture')} className={panelStyle}>
        <Grid container wrap='nowrap' className={container}>
          <Grid item container alignItems='center' className={selectPadding}>
            <Select
              size='small'
              className={selectWidth}
              value={selectedTime}
              onChange={handleChange}
              helperText={translate('Description.ClearUntranslatedAutoCapture')}>
              {Object.keys(clearUntranslatedStringTimes).map((selectTime) => {
                return (
                  <MenuItem key={selectTime} value={selectTime}>
                    {translate(clearUntranslatedStringTimesTranslation[selectTime])}
                  </MenuItem>
                );
              })}
            </Select>
          </Grid>
          <Grid item>
            <Button variant='contained' loading={ButtonLoading} onClick={handleButtonClick}>
              {translate('Button.Clear')}
            </Button>
          </Grid>
        </Grid>
      </Panel>
    </Grid>
  );
};

export default LocalizationSettingsContainer;
