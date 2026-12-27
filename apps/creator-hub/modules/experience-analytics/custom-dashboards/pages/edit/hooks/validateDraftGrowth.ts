import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import { CONSERVATIVE_DASHBOARD_LIMITS } from '../../../capabilities/dashboardLimits';
import { CustomDashboardValidationError } from '../../../errors';
import type { CustomDashboardTile, DashboardLayoutNode } from '../../../types';
import {
  type DashboardValidationLimits,
  validateCustomDashboardConfig,
  validateDashboardName,
} from '../../../utils/validators';
import type { DashboardDraft } from './dashboardDraftState';

function collectTiles(
  nodes: ReadonlyArray<DashboardLayoutNode>,
  into: Map<string, CustomDashboardTile> = new Map(),
): Map<string, CustomDashboardTile> {
  nodes.forEach((node) => {
    if (node.type === 'Component') {
      const tile =
        node.component.type === 'Chart' ? node.component.chart : node.component.summaryCard;
      into.set(tile.tileId, tile);
      return;
    }
    collectTiles(node.children, into);
  });
  return into;
}

function countTiles(
  tiles: ReadonlyMap<string, CustomDashboardTile>,
  type: CustomDashboardTile['type'],
): number {
  let count = 0;
  tiles.forEach((tile) => {
    if (tile.type === type) {
      count += 1;
    }
  });
  return count;
}

function getTableMetricCount(tile: CustomDashboardTile | undefined): number {
  return tile?.type === 'Chart' && tile.chartSpec.chartType === ChartType.Table
    ? tile.dataSpec.metrics.length
    : 0;
}

/**
 * Validate an editor commit against the resolved caps, blocking only growth.
 *
 * Structural validation always runs. Caps apply relative to `previous`: a
 * count cap rejects the commit only if it raises an over-cap count, and a
 * length cap rejects only a field the commit changed. A dashboard that is
 * already over a cap (saved under a higher one, or the cap was lowered) stays
 * editable: the user can rename it, move tiles, or delete down to the cap.
 * With no `previous` (first commit) every cap applies; `limits: null` skips
 * caps entirely. Omitted limits fall back to `CONSERVATIVE_DASHBOARD_LIMITS`,
 * matching the validators.
 */
export function validateDraftGrowth(
  next: DashboardDraft,
  previous: DashboardDraft | null,
  limits: DashboardValidationLimits = CONSERVATIVE_DASHBOARD_LIMITS,
): DashboardDraft {
  const validated: DashboardDraft = {
    name: validateDashboardName(next.name, null),
    config: validateCustomDashboardConfig(next.config, { limits: null }),
  };
  if (!limits) {
    return validated;
  }
  if (!previous) {
    return {
      name: validateDashboardName(next.name, limits),
      config: validateCustomDashboardConfig(next.config, { limits }),
    };
  }

  if (validated.name !== previous.name) {
    validateDashboardName(validated.name, limits);
  }

  const nextTiles = collectTiles(validated.config.page.surface.bodyNodes);
  const previousTiles = collectTiles(previous.config.page.surface.bodyNodes);

  const nextSummaryCount = countTiles(nextTiles, 'SummaryCard');
  if (
    nextSummaryCount > limits.maxSummaryCardsPerDashboard &&
    nextSummaryCount > countTiles(previousTiles, 'SummaryCard')
  ) {
    throw new CustomDashboardValidationError(
      'config.page.surface.bodyNodes',
      `A dashboard may have at most ${limits.maxSummaryCardsPerDashboard} summary cards.`,
    );
  }
  const nextChartCount = countTiles(nextTiles, 'Chart');
  if (
    nextChartCount > limits.maxChartTilesPerDashboard &&
    nextChartCount > countTiles(previousTiles, 'Chart')
  ) {
    throw new CustomDashboardValidationError(
      'config.page.surface.bodyNodes',
      `A dashboard may have at most ${limits.maxChartTilesPerDashboard} chart tiles.`,
    );
  }

  nextTiles.forEach((tile, tileId) => {
    const previousTile = previousTiles.get(tileId);
    const title = tile.title ?? '';
    if (
      title.length > limits.maxTileTitleLength &&
      (previousTile === undefined || previousTile.title !== tile.title)
    ) {
      throw new CustomDashboardValidationError(
        `tiles.${tileId}.title`,
        `Tile title cannot exceed ${limits.maxTileTitleLength} characters.`,
      );
    }
    const metricCount = getTableMetricCount(tile);
    if (
      metricCount > limits.maxTableMetricColumns &&
      metricCount > getTableMetricCount(previousTile)
    ) {
      throw new CustomDashboardValidationError(
        `tiles.${tileId}.dataSpec.metrics`,
        `Table charts may have at most ${limits.maxTableMetricColumns} metrics.`,
      );
    }
  });

  return validated;
}
