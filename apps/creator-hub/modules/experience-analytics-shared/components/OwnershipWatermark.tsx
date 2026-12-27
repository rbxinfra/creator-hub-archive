'use memo';

import { useState } from 'react';
import { hashKey } from '@tanstack/react-query';
import type { TRAQIV2UIMetric } from '@rbx/creator-analytics/configured';
import { useFlag } from '@rbx/flags';
import {
  WatermarkResourceType,
  WatermarkSurface,
  type Attribution,
  type QueryAttribution,
} from '@rbx/ownership-watermark';
import { teamOwnershipByMetric, WatermarkSubjectType } from '@rbx/ownership-watermark-legacy';
import { OwnershipWatermarkRoot as LegacyWatermarkRoot } from '@rbx/ownership-watermark-legacy/react';
import { OwnershipWatermarkRoot } from '@rbx/ownership-watermark/react';
import { ownershipWatermarkV4Enabled } from '@generated/flags/creatorAnalytics';
import { useWatermarkSurface } from '../context/WatermarkSurfaceContext';

/** The query a chart shows. The surface and render day come from where and when it is drawn. */
export type WatermarkQuery = Pick<
  QueryAttribution,
  'resourceType' | 'resourceId' | 'breakdownDimension' | 'filterDimension'
> & {
  /** UI metric the v3 writer stores. Undefined when the chart shows more than one UI metric. */
  metric?: string;
  /** Undefined when the chart queries more than one API metric. v4 then leaves the metric blank. */
  apiMetric?: string;
  /** Optional v4 filter hint. Null means no filter dimension was recorded. */
  v4FilterDimension?: QueryAttribution['filterDimension'];
  /** Identity of the plotted query, including fields not stored in the watermark. */
  renderQueryKey?: string;
};

export type WatermarkAssistantChart = {
  universeId: number;
  /** The conversation the chart was generated in. */
  conversationId: string;
};

/** Renders an ownership watermark for a query chart or an assistant chart. */
type OwnershipWatermarkProps =
  | { query: WatermarkQuery; assistant?: undefined; legacyQuery?: undefined }
  | { assistant?: WatermarkAssistantChart; query?: undefined; legacyQuery?: WatermarkQuery }
  | {
      legacyMetric: TRAQIV2UIMetric;
      query?: undefined;
      assistant?: undefined;
      legacyQuery?: undefined;
    };

const getLegacyTeamIdForMetric = (metric: string): number | undefined =>
  Object.entries(teamOwnershipByMetric).find(([key]) => key === metric)?.[1];

function renderLegacyWatermark(props: OwnershipWatermarkProps) {
  if ('legacyMetric' in props) {
    const teamId = getLegacyTeamIdForMetric(props.legacyMetric);
    return teamId === undefined ? null : <LegacyWatermarkRoot teamId={teamId} />;
  }
  const query = props.query ?? props.legacyQuery;
  // v3 has no way to mark a query chart without a metric, so those charts stay unmarked.
  if (query?.metric) {
    const { metric, resourceId, resourceType, breakdownDimension, filterDimension } = query;
    const teamId = getLegacyTeamIdForMetric(metric);
    return (
      <LegacyWatermarkRoot
        subject={{
          type: WatermarkSubjectType.Query,
          metric,
          resourceId: String(resourceId),
          resourceType,
          breakdownDimension,
          filterDimension,
          teamId,
          truncated: true,
        }}
      />
    );
  }
  const conversationId = props.assistant?.conversationId.trim();
  return conversationId ? (
    <LegacyWatermarkRoot subject={{ type: WatermarkSubjectType.Conversation, conversationId }} />
  ) : null;
}

const WatermarkForQuery: React.FC<OwnershipWatermarkProps> = ({ query, assistant }) => {
  const surface = useWatermarkSurface();
  // The day is when the chart was drawn, not when the screenshot is reported.
  const [renderedAt] = useState(() => new Date());

  let attribution: Attribution | null = null;
  if (query) {
    const { resourceId, resourceType, breakdownDimension, filterDimension, apiMetric } = query;
    attribution = {
      resourceId,
      resourceType,
      breakdownDimension,
      filterDimension:
        query.v4FilterDimension === undefined ? filterDimension : query.v4FilterDimension,
      // A chart without one API metric is still marked; the metric and owner are left blank.
      metric: apiMetric ?? null,
      surface,
      renderedAt,
    };
  } else if (assistant?.conversationId.trim()) {
    attribution = {
      surface: WatermarkSurface.Assistant,
      resourceType: WatermarkResourceType.Universe,
      resourceId: assistant.universeId,
      renderedAt,
      conversationId: assistant.conversationId.trim(),
    };
  }
  return <OwnershipWatermarkRoot attribution={attribution} />;
};

const OwnershipWatermark: React.FC<OwnershipWatermarkProps> = (props) => {
  const { ready, value } = useFlag(ownershipWatermarkV4Enabled);
  if (!ready) {
    return null;
  }
  if (!value) {
    return renderLegacyWatermark(props);
  }
  if ('legacyMetric' in props) {
    return null;
  }
  const { query, assistant } = props;
  // A chart that stays mounted while its query changes is drawn again, so it gets a new day.
  const queryKey = query
    ? hashKey([
        query.resourceType,
        String(query.resourceId),
        query.apiMetric,
        query.breakdownDimension,
        query.filterDimension,
        query.v4FilterDimension,
        query.renderQueryKey,
      ])
    : `assistant|${assistant?.universeId}|${assistant?.conversationId}`;
  return <WatermarkForQuery key={queryKey} {...props} />;
};

export default OwnershipWatermark;
