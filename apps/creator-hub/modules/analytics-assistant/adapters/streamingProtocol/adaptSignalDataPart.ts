import { createElement, type ReactNode } from 'react';
import { WatermarkSurface } from '@rbx/ownership-watermark';
import logAnalyticsError from '@modules/charts-generic/utils/logAnalyticsError';
import { WatermarkConversationProvider } from '@modules/experience-analytics-shared/context/WatermarkConversationContext';
import { WatermarkSurfaceProvider } from '@modules/experience-analytics-shared/context/WatermarkSurfaceContext';
import { renderSignalChartElement } from '../../hooks/useGetSignalCharts';
import type { SignalDataPart } from '../../types/AnalyticsChatTypes';
import { toValidatedSignal } from '../../validation/makeValidatedInsightsV2API';
import adaptSignalToChartElement from '../adaptSignalToChartElement';
import { adaptValidatedSignal } from '../adaptSummaryReportInsight';
import { formatUnknownError } from './formatUnknownValue';

type AdaptSignalDataPartOptions = {
  universeId: number;
  conversationId: string | undefined;
  signalDedupKeys: Set<string>;
};

export function adaptSignalDataPart(
  part: SignalDataPart,
  { universeId, conversationId, signalDedupKeys }: AdaptSignalDataPartOptions,
): ReactNode[] {
  try {
    const validatedSignal = toValidatedSignal(part.data);
    const signal = adaptValidatedSignal(validatedSignal);
    if (!signal) {
      return [];
    }

    const chartElements = adaptSignalToChartElement(signal, universeId);
    const conversation = { universeId, conversationId };
    return chartElements.flatMap((element) => {
      if (signalDedupKeys.has(element.dedupKey)) {
        return [];
      }
      signalDedupKeys.add(element.dedupKey);
      return [
        createElement(
          WatermarkSurfaceProvider,
          { key: element.dedupKey, value: WatermarkSurface.AssistantSignal },
          createElement(
            WatermarkConversationProvider,
            { value: conversation },
            renderSignalChartElement(element),
          ),
        ),
      ];
    });
  } catch (err) {
    logAnalyticsError(`Error validating signal: ${formatUnknownError(err)}`);
    return [];
  }
}
