'use memo';

import { type FC, useCallback, useEffect, useMemo, useState } from 'react';
import type { ChartCardHeaderAction } from '@rbx/analytics-ui';
import { useTranslation } from '@rbx/intl';
import { MenuItem } from '@rbx/ui';
import type { TranslationKey } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { customDashboardConfigFromUntabbed } from '@modules/experience-analytics/custom-dashboards/adapters/customDashboardFromUntabbed';
import { CONSERVATIVE_DASHBOARD_LIMITS } from '@modules/experience-analytics/custom-dashboards/capabilities/dashboardLimits';
import AddToDashboardPickerCta from '@modules/experience-analytics/custom-dashboards/components/AddToDashboardPickerCta';
import { getChartRows } from '@modules/experience-analytics/custom-dashboards/layout/dashboardLayout';
import {
  type DashboardActionState,
  useOptionalCustomDashboardActionState,
} from '@modules/experience-analytics/custom-dashboards/service/CustomDashboardServiceProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isMultiMetricChartConfig, type ChartConfig } from '../../types/RAQIV2ChartConfig';
import type RAQIV2ChartSpec from '../../types/RAQIV2ChartSpec';
import {
  CreatorAnalyticsPageMode,
  type CreatorAnalyticsUntabbedPageConfig,
} from '../../types/RAQIV2PageConfig';

/**
 * The title to save on a chart's dashboard tile. Undefined unless the chart opts in with
 * `keepTitleOnDashboardTile`, so the tile keeps following its metric, or when the title wouldn't
 * fit on a tile.
 */
export function getCapturedChartTileTitle(
  config: ChartConfig,
  translate: (key: TranslationKey) => string,
): string | undefined {
  if (isMultiMetricChartConfig(config) || !config.keepTitleOnDashboardTile) {
    return undefined;
  }
  const title = translate(config.titleKey).trim();
  return title && title.length <= CONSERVATIVE_DASHBOARD_LIMITS.maxTileTitleLength
    ? title
    : undefined;
}

/** Converts a chart into the dashboard tile it would be saved as. */
export function captureChartTile(
  config: ChartConfig,
  spec: Pick<RAQIV2ChartSpec, 'resource' | 'granularity' | 'breakdown' | 'filter'>,
  title?: string,
) {
  if (isMultiMetricChartConfig(config)) {
    return null;
  }
  const source = {
    mode: CreatorAnalyticsPageMode.Untabbed,
    title: config.titleKey,
    description: { standard: config.titleKey },
    docLinks: [],
    resourceTypes: [spec.resource.type],
    timeRangeOptions: { type: 'None' },
    surfaceAnnotationOptions: {
      supportedAnnotationTypes: [],
      defaultAnnotationTypes: [],
      showAnnotationsControl: false,
    },
    filterDimensions: [],
    breakdownDimensions: [],
    body: [
      {
        ...config,
        overrides: {
          ...config.overrides,
          granularity: { override: spec.granularity },
          ...(spec.breakdown ? { breakdown: { override: spec.breakdown } } : {}),
          ...(spec.filter ? { filter: { override: spec.filter } } : {}),
        },
      },
    ],
  } satisfies CreatorAnalyticsUntabbedPageConfig;
  const tile = getChartRows(customDashboardConfigFromUntabbed(source).config)[0]?.tiles[0];
  return tile ? { ...tile, ...(title ? { title } : {}) } : null;
}

export function isAddingToDashboardsDenied({ actions, isResolved }: DashboardActionState): boolean {
  return isResolved && !actions.canCreate && !actions.canEdit;
}

export function shouldShowAddChartToDashboardAction({
  isDenied,
  isInUse,
  hasCapturedTile,
  resourceType,
}: {
  readonly isDenied: boolean;
  /** The menu item or the picker is open. */
  readonly isInUse: boolean;
  readonly hasCapturedTile: boolean;
  readonly resourceType: string;
}): boolean {
  // A denial that arrives mid-use disables the item and the picker's submit
  // instead of unmounting them from under the creator.
  return (!isDenied || isInUse) && hasCapturedTile && resourceType === 'Universe';
}

/**
 * Mounted only while the chart's overflow menu is open, so opening the menu is
 * what asks for capabilities. A cached answer is reused without a request.
 */
const AddToDashboardMenuItem: FC<{
  readonly label: string;
  readonly onClick: () => void;
  readonly onMountedChange: (isMounted: boolean) => void;
}> = ({ label, onClick, onMountedChange }) => {
  const actionState = useOptionalCustomDashboardActionState({ isRequested: true });
  useEffect(() => {
    onMountedChange(true);
    return () => onMountedChange(false);
  }, [onMountedChange]);
  return (
    <MenuItem disabled={isAddingToDashboardsDenied(actionState)} onClick={onClick}>
      {label}
    </MenuItem>
  );
};

export function useAddChartToDashboardAction({
  config,
  spec,
}: {
  readonly config: ChartConfig | null;
  readonly spec: RAQIV2ChartSpec;
}): ChartCardHeaderAction | null {
  const [isOpen, setIsOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState<(() => void) | null>(null);
  const handleRequestOpenChange = useCallback((nextRequestOpen: (() => void) | null) => {
    setRequestOpen(() => nextRequestOpen);
  }, []);
  const [isMenuItemMounted, setIsMenuItemMounted] = useState(false);
  const universeId = spec.resource.type.toString() === 'Universe' ? spec.resource.id : 0;
  // Every analytics chart renders this, so it never fetches capabilities here:
  // the action shows until a cached answer denies it, and the menu item asks.
  const isDenied = isAddingToDashboardsDenied(
    useOptionalCustomDashboardActionState({ isRequested: false }),
  );
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const label = tPendingTranslation(
    'Add to dashboard',
    'Button label that opens the custom dashboards picker from Explore Mode.',
    translationKey('Action.AddToDashboard', TranslationNamespace.Analytics),
  );
  const capturedTile = useMemo(
    () =>
      config ? captureChartTile(config, spec, getCapturedChartTileTitle(config, translate)) : null,
    [config, spec, translate],
  );

  return useMemo(
    () =>
      shouldShowAddChartToDashboardAction({
        isDenied,
        isInUse: isMenuItemMounted || isOpen,
        hasCapturedTile: capturedTile !== null,
        resourceType: spec.resource.type.toString(),
      })
        ? ({
            id: 'add-to-dashboard',
            kind: 'custom',
            label,
            render: ({ closeMenu }: { closeMenu?: () => void } = {}) => (
              <AddToDashboardMenuItem
                label={label}
                onMountedChange={setIsMenuItemMounted}
                onClick={() => {
                  requestOpen?.();
                  closeMenu?.();
                }}
              />
            ),
            renderOverlay: () => (
              <AddToDashboardPickerCta
                universeId={universeId}
                capturedTile={capturedTile}
                open={isOpen}
                onOpenChange={setIsOpen}
                onRequestOpenChange={handleRequestOpenChange}
                renderTrigger={() => null}
              />
            ),
          } satisfies ChartCardHeaderAction)
        : null,
    [
      capturedTile,
      handleRequestOpenChange,
      isDenied,
      isMenuItemMounted,
      isOpen,
      label,
      requestOpen,
      spec.resource.type,
      universeId,
    ],
  );
}
