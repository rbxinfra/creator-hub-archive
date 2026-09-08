/* oxlint-disable react/react-compiler -- pre-existing setState-in-effect (reset original dates); preserved during the Foundation visual migration */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RobloxItemConfigurationApiCollectiblesMetadataResponse } from '@rbx/client-itemconfiguration/v1';
import {
  Icon,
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
            isDisabled={isScheduled}
          />
          <Popover open={scheduleMenuOpen} onOpenChange={setScheduleMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type='button'
                aria-label={translate('Label.ScheduleSale')}
                className='bg-none [border:none] padding-[0] cursor-pointer flex items-center'>
                <Icon name='icon-regular-chevron-small-down' size='Medium' />
              </button>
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
      />
    </div>
  );
}

export default ScheduleReleaseToggle;
