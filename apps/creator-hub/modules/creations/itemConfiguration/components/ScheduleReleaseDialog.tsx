import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { RobloxItemConfigurationApiCollectiblesMetadataResponse } from '@rbx/client-itemconfiguration/v1';
import { Icon } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import {
  TextField,
  Typography,
  Grid,
  Divider,
  useTheme,
  Button,
  DateTimePicker,
  useSnackbar,
  InfoOutlinedIcon,
  Tooltip,
  Dialog,
  DialogContent,
  DialogActions,
  PickersUtilsProvider,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatShortDateTimeWithYear } from '@modules/charts-generic/charts/formatters/timeFormatters';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { AgreementWindow } from '../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';

interface ScheduleReleaseDialogProps {
  collectiblesMetadata: RobloxItemConfigurationApiCollectiblesMetadataResponse | undefined;
  showScheduleReleaseDialog: boolean;
  setShowScheduleReleaseDialog: (show: boolean) => void;
  setStartDate: (startDate: Date | null) => void;
  setEndDate: (endDate: Date | null) => void;
  startDate: Date | null;
  endDate: Date | null;
  setIsOnSale: (isOnSale: boolean) => void;
  isOnSale: boolean;
  isCollectible: boolean;
  /** The linked/selected license agreement's sale window, if any. Fully replaces the
   * metadata-derived bounds below when set. */
  agreementWindow?: AgreementWindow;
}

const SCHEDULE_RELEASE_CACHE_KEY = 'creatorHub.scheduleRelease.lastDates';

interface CachedScheduleDates {
  startDate: string | null;
  endDate: string | null;
}

const parseTimeSpan = (timeSpan: string): number => {
  const [seconds, minutes, hours, days] = timeSpan.split(/[:.]/).toReversed().map(Number);
  return ((((days || 0) * 24 + (hours || 0)) * 60 + (minutes || 0)) * 60 + (seconds || 0)) * 1000;
};

function isCachedScheduleDates(value: unknown): value is CachedScheduleDates {
  return (
    typeof value === 'object' &&
    value !== null &&
    'startDate' in value &&
    'endDate' in value &&
    (typeof value.startDate === 'string' || value.startDate === null) &&
    (typeof value.endDate === 'string' || value.endDate === null)
  );
}

function getCachedScheduleDates(): CachedScheduleDates | null {
  try {
    const raw =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(SCHEDULE_RELEASE_CACHE_KEY)
        : null;
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isCachedScheduleDates(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function setCachedScheduleDates(startDate: Date | null, endDate: Date | null): void {
  try {
    const value: CachedScheduleDates = {
      startDate: startDate ? startDate.toISOString() : null,
      endDate: endDate ? endDate.toISOString() : null,
    };
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SCHEDULE_RELEASE_CACHE_KEY, JSON.stringify(value));
    }
  } catch {
    // ignore
  }
}

// If the cached date is now invalid, null initial dates
function areCachedDatesValid(
  cachedStart: Date | null,
  cachedEnd: Date | null,
  minStartDate: Date,
  maxEndDate: Date,
  minEventDuration: Date,
  maxEventDuration: Date,
): { startDate: Date | null; endDate: Date | null } | null {
  const minDurationMs = minEventDuration.getTime();
  const maxDurationMs = maxEventDuration.getTime();
  const maxEndTime = maxEndDate.getTime();

  const startValid =
    cachedStart === null ||
    (cachedStart.getTime() >= minStartDate.getTime() && cachedStart.getTime() <= maxEndTime);
  if (!startValid && cachedStart !== null) {
    return null;
  }

  const effectiveMinEnd = cachedStart
    ? cachedStart.getTime() + minDurationMs
    : minStartDate.getTime();
  const endValid =
    cachedEnd === null ||
    (cachedEnd.getTime() >= effectiveMinEnd &&
      cachedEnd.getTime() <= maxEndTime &&
      (cachedStart === null || cachedEnd.getTime() - cachedStart.getTime() <= maxDurationMs));
  if (cachedEnd !== null && !endValid) {
    return null;
  }

  if (cachedStart !== null && cachedEnd !== null) {
    const duration = cachedEnd.getTime() - cachedStart.getTime();
    if (duration < minDurationMs) {
      return null;
    }
  }

  return { startDate: cachedStart, endDate: cachedEnd };
}

function ScheduleReleaseDialog({
  collectiblesMetadata,
  showScheduleReleaseDialog,
  setShowScheduleReleaseDialog,
  setStartDate,
  setEndDate,
  startDate,
  endDate,
  setIsOnSale,
  isOnSale,
  isCollectible,
  agreementWindow,
}: ScheduleReleaseDialogProps) {
  const intl = useTranslation();
  const { translate } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const { locale } = useLocalization();
  const theme = useTheme();

  const agreementScheduleWindowText = useMemo(() => {
    if (!agreementWindow?.startTime || !agreementWindow.endTime) {
      return undefined;
    }
    return tPendingTranslation(
      'This license agreement allows sale between {start} and {end}.',
      'Caption showing the sale window set by a time-bound license agreement with both a start and end time',
      translationKey('Message.LicenseAgreementScheduleBetween', TranslationNamespace.ConfigureItem),
      {
        start: formatShortDateTimeWithYear(agreementWindow.startTime, locale ?? Locale.English),
        end: formatShortDateTimeWithYear(agreementWindow.endTime, locale ?? Locale.English),
      },
    );
  }, [agreementWindow, locale, tPendingTranslation]);

  // Floored at the agreement's own start time when it hasn't been reached yet, so an Accepted
  // (not-yet-started) agreement can still be scheduled from its start onward.
  const minStartDate = useMemo(() => {
    // oxlint-disable-next-line react/purity -- pre-existing: this memo has always read the current time to floor the start bound; not restructuring per UCP-1811 scope
    const now = new Date(Date.now());
    return agreementWindow?.startTime != null && agreementWindow.startTime.getTime() > now.getTime()
      ? agreementWindow.startTime
      : now;
  }, [agreementWindow]);

  const maxEventDuration = useMemo(() => {
    return new Date(
      parseTimeSpan(
        collectiblesMetadata?.scheduledPublishingSettings
          ?.scheduledPublishMaxTimeInAdvanceTimeSpan ?? '30.00:00:00',
      ),
    );
  }, [collectiblesMetadata?.scheduledPublishingSettings?.scheduledPublishMaxTimeInAdvanceTimeSpan]);
  // An agreement window fully replaces the metadata-derived bounds (no intersection) — undefined
  // (unbounded) when the agreement has no end time.
  const maxEndDate = useMemo(() => {
    if (agreementWindow) {
      return agreementWindow.endTime ?? undefined;
    }
    return new Date(minStartDate.getTime() + maxEventDuration.getTime());
  }, [agreementWindow, minStartDate, maxEventDuration]);
  const minEventDuration = useMemo(() => {
    return new Date(
      parseTimeSpan(
        collectiblesMetadata?.scheduledPublishingSettings?.scheduledPublishMinDurationTimeSpan ??
          '0.00:01:00',
      ),
    );
  }, [collectiblesMetadata?.scheduledPublishingSettings?.scheduledPublishMinDurationTimeSpan]);

  // Used to display the user's input before actually storing it in startDate and endDate
  const [displayStartDate, setDisplayStartDate] = useState<Date | null>(startDate);
  const [displayEndDate, setDisplayEndDate] = useState<Date | null>(endDate);

  const { enqueue } = useSnackbar();

  useEffect(() => {
    // Used to ensure the most up-to-date values are displayed in the date/time pickers when the dialog is opened
    if (!showScheduleReleaseDialog) {
      // oxlint-disable-next-line react/set-state-in-effect -- pre-existing EffectSetState pattern: reset display dates when the dialog closes
      setDisplayStartDate(null);
      setDisplayEndDate(null);
      return;
    }

    setDisplayStartDate(startDate);
    setDisplayEndDate(endDate);
    if (startDate !== null || endDate !== null) {
      return;
    }

    if (agreementWindow) {
      // Prepopulate from the agreement's own window so the creator sees (and can further narrow)
      // the full range they're entitled to, rather than opening blank. Already on sale (Active)
      // needs no start value - the sale has already started.
      if (!isOnSale) {
        setDisplayStartDate(minStartDate);
      }
      setDisplayEndDate(agreementWindow.endTime);
      return;
    }

    // maxEndDate is only ever undefined when agreementWindow is set, and that case already
    // returned above - so this branch is unreachable at runtime. It's kept only to narrow
    // maxEndDate from Date | undefined to Date for areCachedDatesValid below, since TypeScript
    // can't infer that unreachability across the two separate useMemos.
    if (maxEndDate == null) {
      return;
    }

    const cached = getCachedScheduleDates();
    if (!cached || (cached.startDate === null && cached.endDate === null)) {
      return;
    }
    const cachedStart = cached.startDate ? new Date(cached.startDate) : null;
    const cachedEnd = cached.endDate ? new Date(cached.endDate) : null;
    if (cachedStart?.toString() === 'Invalid Date' || cachedEnd?.toString() === 'Invalid Date') {
      return;
    }

    const valid = areCachedDatesValid(
      isOnSale ? null : cachedStart,
      cachedStart || isOnSale ? cachedEnd : null,
      minStartDate,
      maxEndDate,
      minEventDuration,
      maxEventDuration,
    );
    if (valid?.startDate != null) {
      setDisplayStartDate(valid.startDate);
    }
    if (valid?.endDate != null) {
      setDisplayEndDate(valid.endDate);
    }
  }, [
    showScheduleReleaseDialog,
    startDate,
    endDate,
    isOnSale,
    minStartDate,
    maxEndDate,
    minEventDuration,
    maxEventDuration,
    agreementWindow,
  ]);

  const showSuccessToast = useCallback(() => {
    enqueue(
      {
        message: (
          // oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing, out of scope for this PR; switching to tPendingTranslation would render blank in production until the key is registered in Translations Hub
          <span data-testid='success-message'>Scheduled Sale Set</span>
        ),
        autoHide: true,
      },
      (reason) => reason === 'timeout',
    );
  }, [enqueue]);

  const onClickReset = useCallback(async () => {
    setDisplayStartDate(null);
    setDisplayEndDate(null);
  }, [setDisplayStartDate, setDisplayEndDate]);

  // No minEventDuration padding under an agreement window — the agreement has no metadata
  // duration to violate, only the window bounds checked below.
  const minEndTime = useMemo(() => {
    if (displayStartDate == null) {
      return minStartDate;
    }
    return agreementWindow
      ? displayStartDate
      : new Date(displayStartDate.getTime() + minEventDuration.getTime());
  }, [displayStartDate, minEventDuration, minStartDate, agreementWindow]);

  const startTimeHelperText = useMemo(() => {
    if (!displayStartDate) {
      if (!isOnSale) {
        return translate('Tooltip.InvalidEventStartTime');
      }
    }
    if (
      displayStartDate &&
      (displayStartDate < minStartDate || (maxEndDate != null && displayStartDate > maxEndDate))
    ) {
      return translate('Tooltip.InvalidEventStartTime');
    }
    return undefined;
  }, [displayStartDate, isOnSale, minStartDate, maxEndDate, translate]);

  const endTimeHelperText = useMemo(() => {
    if (!displayEndDate) {
      // Whenever the agreement has an end time, an off-sale time is required regardless of the
      // item's current on-sale status - mirrors AvatarItemLicensingValidator's
      // OffSaleTimeRequiredForAgreement check. The `required` attribute on the field below is
      // cosmetic only; this is what actually blocks the Set Date button.
      return agreementWindow?.endTime != null
        ? translate('Tooltip.InvalidEventEndTime')
        : undefined;
    }

    // No metadata duration to violate under an agreement window.
    if (displayStartDate && !agreementWindow) {
      if (displayEndDate.getTime() - displayStartDate.getTime() < minEventDuration.getTime()) {
        return translate('Error.EEDurationTooShort', {
          duration: `${minEventDuration.getMinutes()}`,
        });
      }
      if (displayEndDate.getTime() - displayStartDate.getTime() > maxEventDuration.getTime()) {
        return translate('Error.EEDurationTooLong', {
          duration: `${maxEventDuration.getMinutes()}`,
        });
      }
    }

    if (displayEndDate < minEndTime || (maxEndDate != null && displayEndDate > maxEndDate)) {
      return translate('Tooltip.InvalidEventEndTime');
    }
    return undefined;
  }, [
    displayEndDate,
    displayStartDate,
    minEventDuration,
    maxEventDuration,
    maxEndDate,
    minEndTime,
    agreementWindow,
    translate,
  ]);

  const handleSaveChanges = useCallback(async () => {
    // If scheduled successfully with no errors
    if (
      (displayStartDate !== null || displayEndDate !== null) &&
      startTimeHelperText === undefined &&
      endTimeHelperText === undefined
    ) {
      setStartDate(displayStartDate);
      setEndDate(displayEndDate);
      // Don't pollute the generic "last-used" cache with an agreement-scoped range — it would
      // otherwise get silently offered to a later, unrelated item's dialog.
      if (!agreementWindow) {
        setCachedScheduleDates(displayStartDate, displayEndDate);
      }
      setShowScheduleReleaseDialog(false);
      // Ensure the toggle is in the correct state
      if (displayStartDate !== null) {
        setIsOnSale(false);
      } else if (displayEndDate !== null) {
        setIsOnSale(true);
      }
      showSuccessToast();
    }
  }, [
    displayEndDate,
    displayStartDate,
    endTimeHelperText,
    startTimeHelperText,
    setIsOnSale,
    setShowScheduleReleaseDialog,
    showSuccessToast,
    setStartDate,
    setEndDate,
    agreementWindow,
  ]);

  return (
    <Dialog onClose={() => setShowScheduleReleaseDialog(false)} open={showScheduleReleaseDialog}>
      <DialogContent style={{ width: '100%' }}>
        <PickersUtilsProvider>
          <div
            style={{
              padding: '0 10px 10px 10px',
              color: theme.palette.mode === 'light' ? 'black' : 'white',
            }}>
            <div style={{ textAlign: 'left' }}>
              <Grid container alignItems='left'>
                <Typography style={{ fontSize: '20px', fontWeight: '450' }}>
                  {translate('Label.ScheduleSale')}
                </Typography>
                <Typography style={{ fontSize: '16px', marginTop: '10px', color: 'GrayText' }}>
                  {translate('Message.ScheduleSaleDialogInfo')}
                </Typography>
                {agreementScheduleWindowText && (
                  <div className='flex items-center gap-xsmall radius-medium bg-shift-200 padding-[12px] margin-top-small'>
                    <Icon
                      name='icon-regular-clock'
                      size='Small'
                      className='content-muted shrink-0'
                    />
                    <span className='text-body-medium content-default'>
                      {agreementScheduleWindowText}
                    </span>
                  </div>
                )}
              </Grid>
            </div>
            <Divider style={{ margin: '24px 0' }} />
            <Grid container>
              <Grid container direction='column'>
                <Grid item style={{ display: 'flex', alignItems: 'center' }}>
                  <Typography>
                    {isOnSale && isCollectible
                      ? translate('Label.SaleStartAlreadyOnSale')
                      : translate('Label.SaleStart')}
                  </Typography>
                  {isOnSale && (
                    <Tooltip
                      title={translate(
                        isCollectible ? 'Message.AlreadyOnSale' : 'Message.PublishImmediately',
                      )}
                      placement='right'
                      style={{ marginLeft: '5px' }}>
                      <InfoOutlinedIcon />
                    </Tooltip>
                  )}
                </Grid>
                <Grid item marginTop='12px'>
                  <DateTimePicker
                    key={`start-time-picker-${startTimeHelperText}`} // Force re-render when startTimeHelperText changes
                    minDate={minStartDate}
                    maxDate={maxEndDate}
                    onChange={setDisplayStartDate}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        required={!isOnSale}
                        variant='outlined'
                        fullWidth
                        id='startTime'
                        label={translate('Label.StartTime')}
                        aria-label={translate('Label.StartTime')}
                        error={!!startTimeHelperText}
                        helperText={startTimeHelperText}
                      />
                    )}
                    value={displayStartDate}
                    disabled={isOnSale && isCollectible}
                  />
                </Grid>
              </Grid>
              <Grid container direction='column' marginTop='24px'>
                <Grid item>
                  <Typography>
                    {(isOnSale && isCollectible) || agreementWindow?.endTime != null
                      ? translate('Label.SaleEnd')
                      : translate('Label.SaleEndOptional')}
                  </Typography>
                </Grid>
                <Grid item marginTop='12px'>
                  <DateTimePicker
                    key={`end-time-picker-${endTimeHelperText}`} // Force re-render when endTimeHelperText changes
                    minDate={minEndTime}
                    maxDate={maxEndDate}
                    onChange={setDisplayEndDate}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        required={isOnSale || agreementWindow?.endTime != null}
                        fullWidth
                        variant='outlined'
                        label={translate('Label.EndTime')}
                        id='endTime'
                        aria-label={translate('Label.EndTime')}
                        error={!!endTimeHelperText}
                        helperText={endTimeHelperText}
                      />
                    )}
                    disabled={!isOnSale && displayStartDate === null}
                    value={displayEndDate}
                  />
                </Grid>
              </Grid>
            </Grid>
          </div>
        </PickersUtilsProvider>
      </DialogContent>
      <DialogActions>
        <div style={{ flexGrow: 1 }}>
          <Button size='large' onClick={onClickReset} style={{ color: 'inherit' }}>
            {translate('Action.Reset')}
          </Button>
        </div>
        <Button
          variant='contained'
          size='large'
          color='secondary'
          onClick={() => {
            setShowScheduleReleaseDialog(false);
            void onClickReset();
          }}>
          {translate('Action.Cancel')}
        </Button>
        <Button
          variant='contained'
          size='large'
          color='primaryBrand'
          onClick={handleSaveChanges}
          disabled={!!startTimeHelperText || !!endTimeHelperText}>
          {translate('Action.SetDate')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ScheduleReleaseDialog;
