import type { TAnnotation } from '@rbx/analytics-ui';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { TimeSeriesAnnotation } from '@modules/charts-generic/charts/types/Annotations';
import {
  AnnotationBenchmarkType,
  AnnotationType,
} from '@modules/clients/analytics/annotations/annotations';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import AdsActivityAnnotationTooltipContent, {
  type ScopedCampaignPreview,
} from '../components/TimeSeriesAnnotationLabels/AdsActivityAnnotationTooltipContent';
import ConfigVersionAnnotationTooltipContent from '../components/TimeSeriesAnnotationLabels/ConfigVersionAnnotationTooltipContent';
import LiveEventAnnotationTooltipContent from '../components/TimeSeriesAnnotationLabels/LiveEventAnnotationTooltipContent';
import MiniImageCarousel from '../components/TimeSeriesAnnotationLabels/MiniImageCarousel';
import PlaceIconAnnotationTooltipContent from '../components/TimeSeriesAnnotationLabels/PlaceIconAnnotationTooltipContent';
import TextBasedAnnotationTooltipContent from '../components/TimeSeriesAnnotationLabels/TextBasedAnnotationTooltipContent';

// These events come from the universe annotations API, independent of the metric catalog.
export const universeEventTypes = [
  AnnotationType.AdsActivity,
  AnnotationType.PlaceIcon,
  AnnotationType.PlaceThumbnail,
  AnnotationType.PlaceVideo,
  AnnotationType.PlaceVersion,
  AnnotationType.ConfigVersion,
  AnnotationType.LiveEvent,
  AnnotationType.Benchmark,
] as const;

type UniverseEvent = Extract<TimeSeriesAnnotation, { type: (typeof universeEventTypes)[number] }>;

export function universeEventMarker(
  annotation: UniverseEvent,
  translate: TranslationKeyToFormattedText,
  campaignPreview?: ScopedCampaignPreview,
): Pick<TAnnotation, 'icon' | 'tooltip'> {
  switch (annotation.type) {
    case AnnotationType.AdsActivity:
      return {
        icon: 'icon-regular-megaphone',
        tooltip: (
          <AdsActivityAnnotationTooltipContent
            annotation={annotation}
            campaignPreview={campaignPreview}
          />
        ),
      };
    case AnnotationType.PlaceIcon:
      return {
        icon: 'icon-regular-image',
        tooltip: <PlaceIconAnnotationTooltipContent annotation={annotation} />,
      };
    case AnnotationType.PlaceThumbnail:
      return {
        icon: annotation.imageUrls.length > 1 ? 'icon-regular-image-stacked' : 'icon-regular-image',
        tooltip: (
          <MiniImageCarousel imageUrls={annotation.imageUrls} imageWidth={115} imageHeight={64} />
        ),
      };
    case AnnotationType.LiveEvent:
      return {
        icon: 'icon-regular-calendar',
        tooltip: <LiveEventAnnotationTooltipContent annotation={annotation} />,
      };
    case AnnotationType.PlaceVideo:
      return {
        icon: 'icon-regular-video-camera',
        tooltip: (
          <TextBasedAnnotationTooltipContent
            text={translate(
              translationKey('Description.GamePreviewVideo.Live', TranslationNamespace.Analytics),
            )}
          />
        ),
      };
    case AnnotationType.PlaceVersion:
      return {
        icon: 'icon-regular-pencil',
        tooltip: <TextBasedAnnotationTooltipContent text={annotation.text} />,
      };
    case AnnotationType.ConfigVersion:
      return {
        icon: 'icon-regular-smartphone-portrait',
        tooltip: <ConfigVersionAnnotationTooltipContent annotation={annotation} />,
      };
    case AnnotationType.Benchmark: {
      const key =
        annotation.to === AnnotationBenchmarkType.Similarity
          ? translationKey('Description.BenchmarkUpdate.Similarity', TranslationNamespace.Analytics)
          : translationKey('Description.BenchmarkUpdate.Genre', TranslationNamespace.Analytics);
      return {
        icon: 'icon-regular-circle-i',
        tooltip: <TextBasedAnnotationTooltipContent text={translate(key)} />,
      };
    }
    default: {
      const unhandled: never = annotation;
      throw new Error(`Unhandled universe event: ${String(unhandled)}`);
    }
  }
}
