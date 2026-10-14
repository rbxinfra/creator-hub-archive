import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { Icon, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useSnackbar } from '@rbx/ui';
import type { FormattedText, TranslationKey } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  translationKeyWithoutNamespace,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import CreatorDashboardContext from '@modules/eventStream/enum/CreatorDashboardContext';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ChartTooltip } from './ChartHeader';
import type GenericCsvExporter from './exporters/GenericCsvExporter';
import GenericChartHeaderButton from './GenericChartHeaderButton';

const ExportButtonControlContainerForExploreModePage = ({
  tooltip,
  children,
}: {
  tooltip: FormattedText;
  children: React.ReactElement;
}) => {
  return (
    <div className='padding-right-small padding-bottom-large'>
      <ChartTooltip title={tooltip} position='top-center' delayDurationMs={100}>
        {children}
      </ChartTooltip>
    </div>
  );
};

export const useExportOnClick = ({
  kpiType,
  exporter,
}: {
  kpiType: string;
  exporter: GenericCsvExporter;
}) => {
  const { trackerClient } = useEventTrackerProvider();
  const { translate } = useTranslationWrapper(useTranslation());
  const chartExportErrorMessage = translate(
    translationKeyWithoutNamespace('Description.ChartExportError'),
  );
  const { enqueue, close: closeSnackbar } = useSnackbar();

  const logEvent = useCallback(
    (success: boolean) => {
      trackerClient.sendEvent({
        eventType: CreatorDashboardEventType.ExportKpiChart,
        context: CreatorDashboardContext.Click,
        additionalProperties: {
          KpiType: kpiType,
          ErrorMessage: success ? '' : chartExportErrorMessage,
        },
      });
    },
    [chartExportErrorMessage, kpiType, trackerClient],
  );

  const onError = useCallback(() => {
    enqueue({
      message: (
        <div className='flex flex-row wrap items-center gap-small'>
          <Icon name='icon-regular-circle-i' size='Medium' />
          <span className='text-body-large'>{chartExportErrorMessage}</span>
        </div>
      ),
      anchorOrigin: { vertical: 'top', horizontal: 'center' },
      autoHideDuration: 5000,
      autoHide: true,
      onClose: closeSnackbar,
    });
    logEvent(false);
  }, [chartExportErrorMessage, closeSnackbar, enqueue, logEvent]);

  const onSuccess = useCallback(() => {
    logEvent(true);
  }, [logEvent]);

  // Use a ref so the returned callback is stable when only the exporter
  // changes (e.g. title-only updates that recreate the exporter object).
  // The latest exporter is captured at call time, not at creation time.
  const exporterRef = useRef(exporter);
  useLayoutEffect(() => {
    exporterRef.current = exporter;
  }, [exporter]);

  return useCallback(async () => {
    exporterRef.current.download({ onError, onSuccess });
  }, [onError, onSuccess]);
};

export const useDownloadAction = ({
  kpiType,
  exporter,
}: {
  kpiType: string;
  exporter: GenericCsvExporter;
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const onClick = useExportOnClick({ kpiType, exporter });

  return useMemo(
    () => ({
      onClick,
      tooltip: translate(translationKeyWithoutNamespace('Description.ChartExportEnabled')),
    }),
    [onClick, translate],
  );
};

export type TGenericChartExportConfig = {
  link: string;
  definitionTooltipKey?: TranslationKey;
};

const GenericChartExportButton = ({
  kpiType,
  exporter,
  inExploreModePage = false,
  exportButtonConfig,
}: {
  kpiType: string;
  exporter: GenericCsvExporter;
  inExploreModePage?: boolean;
  exportButtonConfig?: TGenericChartExportConfig;
}) => {
  const handleExport = useExportOnClick({ kpiType, exporter });
  const { translate } = useTranslationWrapper(useTranslation());
  const chartExportEnabledTooltip = exportButtonConfig?.definitionTooltipKey
    ? translate(exportButtonConfig.definitionTooltipKey)
    : translate(translationKey('Description.ChartExportEnabled', TranslationNamespace.Analytics));

  const ButtonContainer = inExploreModePage
    ? ExportButtonControlContainerForExploreModePage
    : GenericChartHeaderButton;

  const buttonProps = useMemo(
    () => ({
      icon: 'icon-regular-arrow-down-to-line' as const,
      ariaLabel: chartExportEnabledTooltip,
      variant: 'Utility' as const,
      size: inExploreModePage ? ('Large' as const) : ('Medium' as const),
      className: inExploreModePage
        ? '[&>.icon]:!size-900'
        : '!width-600 !height-[34px] hover:bg-none [&>div]:hidden',
      'data-testid': 'chart-export-button',
    }),
    [chartExportEnabledTooltip, inExploreModePage],
  );

  return (
    <ButtonContainer tooltip={chartExportEnabledTooltip}>
      {exportButtonConfig?.link ? (
        <IconButton as='a' href={exportButtonConfig.link} {...buttonProps} />
      ) : (
        <IconButton onClick={handleExport} {...buttonProps} />
      )}
    </ButtonContainer>
  );
};
export default GenericChartExportButton;
