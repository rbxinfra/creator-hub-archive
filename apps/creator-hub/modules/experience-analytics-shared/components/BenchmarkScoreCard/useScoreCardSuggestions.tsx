'use memo';

import React, { useMemo } from 'react';
import { RAQIV2Metric } from '@rbx/creator-analytics/configured';
import { Typography } from '@rbx/ui';
import type { UnifiedLogger } from '@rbx/unified-logger';
import { Link } from '@modules/miscellaneous/components';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import type { TRAQIV2NumericUIMetric } from '../../constants/AnalyticsMetricDisplayConfig';
import getAnalyticsMetricDisplayConfig from '../../constants/AnalyticsMetricDisplayConfig';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import computeRAQIV2LoggingMetricOverride from '../../utils/computeRAQIV2LoggingMetricOverride';
import recommendationTypeToTranslationInfo, {
  LowestBenchmarkRecommendationType,
} from '../../utils/recommendationTypeToTranslationInfo';

const ClickSuggestionLinkFromBenchmarkScoreCard =
  'analytics/overview/clickSuggestionLinkFromBenchmarkScoreCard';
const logClickSuggestionLinkFromBenchmarkScoreCardTooltip = (
  client: UnifiedLogger,
  {
    universeId,
    metric,
    linkURL,
  }: { universeId: number; metric: TRAQIV2NumericUIMetric; linkURL: string },
) => {
  const { loggingMetricOverride } = getAnalyticsMetricDisplayConfig(metric);
  client.logClickEvent({
    eventName: ClickSuggestionLinkFromBenchmarkScoreCard,
    parameters: {
      universe_id: `${universeId}`,
      metric: computeRAQIV2LoggingMetricOverride(metric, loggingMetricOverride),
      link_url: linkURL,
    },
  });
};

const useScoreCardSuggestions = ({
  metric,
  universeId,
  placeId,
}: {
  metric: TRAQIV2NumericUIMetric;
  universeId: number;
  placeId: number;
}) => {
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { translateHTML } = useRAQIV2TranslationDependencies();

  const recommendation = useMemo(() => {
    // oxlint-disable-next-line typescript/switch-exhaustiveness-check -- intentional default throw for unsupported scorecard metrics
    switch (metric) {
      case RAQIV2Metric.D1Retention:
      case RAQIV2Metric.ForwardD1Retention:
        return LowestBenchmarkRecommendationType.LowestBenchmarkD1Retention;
      case RAQIV2Metric.AverageSessionLengthMinutes:
        return LowestBenchmarkRecommendationType.LowestBenchmarkSessionTime;
      case RAQIV2Metric.AveragePlayTimeMinutesPerDAU:
        return LowestBenchmarkRecommendationType.LowestBenchmarkSessionTime;
      case RAQIV2Metric.D7Retention:
      case RAQIV2Metric.ForwardD7Retention:
        return LowestBenchmarkRecommendationType.LowestBenchmarkD7Retention;
      case RAQIV2Metric.PayingUsersCVR:
        return LowestBenchmarkRecommendationType.LowestBenchmarkPayerConversion;
      case RAQIV2Metric.AverageRevenuePerPayingUser:
        return LowestBenchmarkRecommendationType.LowestBenchmarkArppu;
      case RAQIV2Metric.RFYQualifiedPTR:
        return LowestBenchmarkRecommendationType.LowestBenchmarkRFYQualifiedPTR;
      case RAQIV2Metric.RFYPlayThroughRate:
        return LowestBenchmarkRecommendationType.LowestBenchmarkRFYPTR;
      case RAQIV2Metric.EndToEndCVR:
      case RAQIV2Metric.QualifiedEndToEndCVR:
        return LowestBenchmarkRecommendationType.LowestBenchmarkPtr;
      default: {
        throw new Error(`No suggestion available for scorecard with metric ${metric}`);
      }
    }
  }, [metric]);

  return useMemo(() => {
    return recommendationTypeToTranslationInfo(recommendation, universeId, placeId).map(
      ({ key, links }) => {
        return {
          recommendationType: recommendation,
          suggestion: translateHTML(
            key,
            links.length
              ? links.map(({ url, type }, index) => ({
                  opening: `linkStart${index}`,
                  closing: `linkEnd${index}`,
                  content(linkText) {
                    const logEmbedLinkClick = (e: React.MouseEvent) => {
                      logClickSuggestionLinkFromBenchmarkScoreCardTooltip(unifiedLogger, {
                        universeId,
                        linkURL: url,
                        metric,
                      });

                      // links live in a tooltip on top of the scorecard, to prevent link click causing click on card, we need to stop propagation
                      e.stopPropagation();
                    };
                    return (
                      <Link
                        href={url}
                        // open docsite link in new tab
                        target={type === 'docs' ? '_blank' : undefined}
                        underline='always'
                        onClick={logEmbedLinkClick}
                        color='inherit'>
                        <Typography variant='smallLabel2'>{linkText}</Typography>
                      </Link>
                    );
                  },
                }))
              : undefined,
          ),
        };
      },
    );
  }, [metric, placeId, recommendation, translateHTML, unifiedLogger, universeId]);
};

export default useScoreCardSuggestions;
