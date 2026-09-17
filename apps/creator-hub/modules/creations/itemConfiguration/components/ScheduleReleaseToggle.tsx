/* oxlint-disable react/react-compiler -- pre-existing setState-in-effect (reset original dates); preserved during the Foundation visual migration */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RobloxItemConfigurationApiCollectiblesMetadataResponse } from '@rbx/client-itemconfiguration/v1';
import {
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Toggle,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import { formatShortDateTimeWithoutYear } from '@modules/charts-generic/charts/formatters/timeFormatters';
import type { AgreementWindow } from '../../unifiedFeeSystem/helper/UnifiedFeeSystemHelper';
import ScheduleReleaseDialog from './ScheduleReleaseDialog';

interface ScheduleReleaseToggleProps {
  collectiblesMetadata: RobloxItemConfigurationApiCollectiblesMetadataResponse | undefined;
  setStartDate: (startDate: Date | null) => void;
  setEndDate: (endDate: Date | null) => void;
  startDate: Date | null;
  endDate: Date | null;
  setIsOnSale: (isOnSale: boolean) => void;
  isOnSale: boolean;
  isCollectible: boolean;
  scheduledSaleChanged: boolean;
  setScheduledSaleChanged: (scheduledSaleChanged: boolean) => void;
  /** The linked/selected license agreement's sale window, if any. */
  agreementWindow?: AgreementWindow;
  /** Disables the off-to-on transition and starting a new schedule — the agreement can no longer
   * carry a sale. Turning off (delisting) always stays allowed, even once blocked. */
  isLicensedSaleBlocked?: boolean;
  /** Whether the instant (non-scheduled) on-sale toggle is allowed; delisting is always allowed. */
  canImmediateOnSale?: boolean;
}

function ScheduleReleaseToggle(props: ScheduleReleaseToggleProps) {
  const {
    collectiblesMetadata,
    setStartDate,
    setEndDate,
    startDate,
    endDate,
    setIsOnSale,
    isOnSale,
    isCollectible,
    scheduledSaleChanged,
    setScheduledSaleChanged,
    agreementWindow,
    isLicensedSaleBlocked = false,
    canImmediateOnSale = true,
  } = props;

  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const { enqueue } = useSnackbar();

  // Scheduled publishing
  const [scheduleMenuOpen, setScheduleMenuOpen] = useState(false);
  const [showScheduleReleaseDialog, setShowScheduleReleaseDialog] = useState(false);

  // Used for displaying the timestamp if the sale is canceled
  const [originalStartDate, setOriginalStartDate] = useState<Date | null>(null);
  const [originalEndDate, setOriginalEndDate] = useState<Date | null>(null);

  const isScheduled = useMemo(() => {
    return startDate !== null || endDate !== null;
  }, [endDate, startDate]);

  // Narrower than isScheduled: only a future scheduled *start* blocks the instant off-to-on
  // toggle, since bypassing a still-pending scheduled start would silently supersede it. A
  // lingering end-only value (e.g. left over after using this same toggle to delist a
  // previously on-sale, agreement-bound item) must not block turning back on -
  // handleSetIsOnSale simply reapplies it unchanged, so instant on/off would otherwise be a
  // dead end: an on-sale item with a required end date could be switched off here, but never
  // switched back on except via Cancel Scheduled Sale.
  const isStartDateScheduled = startDate !== null;

  const isCancelled = useMemo(() => {
    return (originalStartDate !== null || originalEndDate !== null) && !isScheduled;
  }, [originalStartDate, originalEndDate, isScheduled]);

  useEffect(() => {
    // Reset original dates if user is setting a new scheduled sale
    if (scheduledSaleChanged && isScheduled) {
      setOriginalStartDate(null);
      setOriginalEndDate(null);
    }
  }, [scheduledSaleChanged, isScheduled]);

  const showCancelScheduledSaleSuccessToast = useCallback(() => {
    enqueue(
      {
        message: (
          <span data-testid='success-message'>{translate('Message.ScheduledSaleCleared')}</span>
        ),
        autoHide: true,
      },
      (reason) => reason === 'timeout',
    );
  }, [enqueue, translate]);

  const cancelScheduledSale = useCallback(() => {
    setOriginalStartDate(startDate);
    setOriginalEndDate(endDate);
    setStartDate(null);
    setEndDate(null);
    setScheduledSaleChanged(true);
    showCancelScheduledSaleSuccessToast();
  }, [
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    setScheduledSaleChanged,
    showCancelScheduledSaleSuccessToast,
  ]);

  const scheduledTimeStamp = useCallback(() => {
    const formatDate = (date: Date | null) => {
      return date ? formatShortDateTimeWithoutYear(date, locale ?? Locale.English) : '';
    };

    const startDateDisplay =
      isCancelled && scheduledSaleChanged ? formatDate(originalStartDate) : formatDate(startDate);
    const endDateDisplay =
      isCancelled && scheduledSaleChanged ? formatDate(originalEndDate) : formatDate(endDate);
    let dateDisplay = '';
    if (startDateDisplay && endDateDisplay) {
      dateDisplay = `${startDateDisplay} - ${endDateDisplay}`;
    } else if (startDateDisplay) {
      dateDisplay = translate('Message.ScheduledStartDate', { date: startDateDisplay });
    } else if (endDateDisplay) {
      dateDisplay = translate('Message.ScheduledEndDate', { date: endDateDisplay });
    }

    const tooltipTitle = isCancelled
      ? translate('Message.ScheduledSaleCanceled')
      : scheduledSaleChanged
        ? translate('Message.ScheduledSaleChanged')
        : '';

    const timestampContent = (
      <div className='flex items-center'>
        <div
          className={`text-body-large text-no-wrap [overflow:visible] ${
            scheduledSaleChanged ? 'content-system-warning' : 'content-muted'
          } ${isCancelled ? '[text-decoration:line-through]' : ''}`}>
          {dateDisplay}
        </div>
        {scheduledSaleChanged && (
          <Icon
            name='icon-filled-stackable-exclamation'
            size='XLarge'
            data-testid='scheduled-sale-changed-icon'
            className='content-system-alert padding-left-[3px]'
          />
        )}
      </div>
    );

    return tooltipTitle ? (
      <Tooltip position='top-center' title={tooltipTitle}>
        <TooltipTrigger asChild>{timestampContent}</TooltipTrigger>
      </Tooltip>
    ) : (
      timestampContent
    );
  }, [
    originalStartDate,
    startDate,
    originalEndDate,
    endDate,
    scheduledSaleChanged,
    isCancelled,
    locale,
    translate,
  ]);

  return (
    <div>
      <div className='flex flex-col items-start gap-small min-[900px]:items-end'>
        <div className='flex items-center text-no-wrap'>
          <Toggle
            label={isScheduled ? translate('Label.ScheduledSale') : translate('Label.OnSale')}
            placement='Start'
            size='Medium'
            aria-label={isScheduled ? translate('Label.ScheduledSale') : translate('Label.OnSale')}
            isChecked={isOnSale}
            onCheckedChange={() => setIsOnSale(!isOnSale)}
            // isStartDateScheduled only gates the off-to-on direction (starting a fresh instant
            // sale while a future start is already scheduled must go through Schedule Sale) -
            // turning off (delisting) must always stay reachable from here, since Cancel
            // Scheduled Sale can immediately refill a required end time right back in.
            isDisabled={
              !isOnSale && (isStartDateScheduled || isLicensedSaleBlocked || !canImmediateOnSale)
            }
          />
          <Popover open={scheduleMenuOpen} onOpenChange={setScheduleMenuOpen}>
            <PopoverTrigger asChild>
              <IconButton
                icon='icon-regular-chevron-small-down'
                ariaLabel={translate('Label.ScheduleSale')}
                variant='Utility'
                size='Medium'
              />
            </PopoverTrigger>
            <PopoverContent side='bottom' align='end' ariaLabel={translate('Label.ScheduleSale')}>
              <Menu size='Medium'>
                <MenuSection>
                  <MenuItem
                    value='schedule-sale'
                    title={translate(
                      isScheduled ? 'Label.CancelScheduledSale' : 'Label.ScheduleSale',
                    )}
                    className={isScheduled ? 'content-system-alert' : undefined}
                    // Canceling an existing schedule (delisting) always stays allowed even once
                    // the agreement can no longer carry a sale — only creating a new one is blocked.
                    disabled={!isScheduled && isLicensedSaleBlocked}
                    leading={
                      isScheduled ? undefined : (
                        <Icon
                          name='icon-regular-clock'
                          size='Small'
                          data-testid='schedule-sale-time-icon'
                        />
                      )
                    }
                    onSelect={() => {
                      if (isScheduled) {
                        cancelScheduledSale();
                      } else {
                        setShowScheduleReleaseDialog(true);
                      }
                      setScheduleMenuOpen(false);
                    }}
                  />
                </MenuSection>
              </Menu>
            </PopoverContent>
          </Popover>
        </div>
        {scheduledTimeStamp()}
      </div>
      <ScheduleReleaseDialog
        collectiblesMetadata={collectiblesMetadata}
        showScheduleReleaseDialog={showScheduleReleaseDialog}
        setShowScheduleReleaseDialog={setShowScheduleReleaseDialog}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
        startDate={startDate}
        endDate={endDate}
        setIsOnSale={setIsOnSale}
        isOnSale={isOnSale}
        isCollectible={isCollectible}
        agreementWindow={agreementWindow}
      />
    </div>
  );
}

export default ScheduleReleaseToggle;
