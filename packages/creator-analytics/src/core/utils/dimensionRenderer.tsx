import React, { type ReactNode } from 'react';
import { dateTimeFormatter } from '@rbx/core';
import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  type AnalyticsHostDocUrls,
  type AnalyticsHostEntityMaps,
  type AnalyticsHostLinkProps,
  CustomDimensionRendererKind,
  type DimensionMetadata,
  type DimensionValueMetadata,
  type TranslationDescriptor,
} from '../types/metadata';
import { AnalyticsDimensionValueType, AnalyticsSpecialDimensionRenderer } from '../types/protocol';
import { normalizeIntlLocale } from './normalizeIntlLocale';

const FALLBACK_LOCALE = 'en-us';
const IN_GAME_CREATED_PLACE_ID = '-1';
const WEBSITE_UNIVERSE_ID = '0';
const MILLISECOND_EPOCH_THRESHOLD = 1e12;
const MS_PER_SECOND = 1000;
/**
 * Wire/sentinel value for the synthetic TopN remainder bucket.
 *
 * This is intentionally not localized here: chart/table adapters and dimension
 * renderers treat this sentinel as data and translate it at display time
 * (e.g. `Label.Other` in pie/series adapters, place-version-specific labels in
 * `getDimensionRenderer`). Localizing in the query-result layer would break
 * sentinel matching and filter exclusion of the synthetic bucket.
 */
export const TOP_N_OTHER_BREAKDOWN_VALUE = 'Other';

const WORKFLOW_TYPE_DESCRIPTORS: Readonly<Record<string, TranslationDescriptor>> = {
  LMaaS: {
    key: 'Label.WorkflowType.TextGeneration',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
  ModelGenWorkflow: {
    key: 'Label.WorkflowType.3DModelGeneration',
    namespace: ANALYTICS_TRANSLATION_NAMESPACE,
  },
};

const IN_GAME_CREATED_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.InGameCreated',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const EXPERIENCE_EMPTY_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Experience',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const FUNNEL_STEP_VALUE_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.DimensionValue.FunnelStep',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const UNIVERSE_WEBSITE_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Dimension.Universe.Website',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const COHORT_DAY_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Dimension.CohortDay',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const COHORT_WEEK_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Dimension.CohortWeek',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const PLACE_VERSION_PREVIOUS_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Dimension.PlaceVersion.Previous',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const PLACE_VERSION_VALUE_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Dimension.PlaceVersion.Value',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const NO_VERSION_AVAILABLE_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.NoVersionAvailable',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

const SELECT_VERSION_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.SelectVersion',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

export type CoreNonNullableBreakdownValue = {
  readonly value: string;
  readonly displayValue?: string;
};

export type CoreRichTextTag = {
  readonly opening: string;
  readonly closing: string;
  readonly content: (chunks: ReactNode) => ReactNode;
};

export type CoreRendererDependencies<
  TText extends string = string,
  TKey = TranslationDescriptor,
> = AnalyticsHostEntityMaps & {
  readonly translate: (key: TKey, args?: Record<string, string>) => TText;
  readonly translateHTML: (
    key: TKey,
    tags?: CoreRichTextTag[],
    args?: Record<string, string>,
  ) => ReactNode;
  readonly locale: string;
};

export type CoreDimensionRenderer<TText extends string = string, TKey = TranslationDescriptor> = {
  readonly name: TKey;
  readonly getBreakdownDescription?: (
    dependencies: CoreRendererDependencies<TText, TKey>,
  ) => ReactNode;
  readonly getBreakdownValueName: (
    breakdownValue: CoreNonNullableBreakdownValue,
    dependencies: CoreRendererDependencies<TText, TKey>,
  ) => TText;
  readonly getBreakdownValueTooltip: (
    breakdownValue: CoreNonNullableBreakdownValue,
    dependencies: CoreRendererDependencies<TText, TKey>,
  ) => TText | undefined;
  readonly getBreakdownValueTooltipWithLink?: (
    breakdownValue: CoreNonNullableBreakdownValue,
    translateHTML: CoreRendererDependencies<TText, TKey>['translateHTML'],
    link: string,
  ) => ReactNode;
  readonly getBreakdownValueImageUrl?: (
    breakdownValue: CoreNonNullableBreakdownValue,
    dependencies: CoreRendererDependencies<TText, TKey>,
  ) => string | undefined;
  readonly renderEmpty?: (dependencies: CoreRendererDependencies<TText, TKey>) => TText;
  readonly getEmptyFilterValuesTooltip?: (
    dependencies: CoreRendererDependencies<TText, TKey>,
  ) => TText;
};

export type BuildCoreDimensionRendererOptions<
  TText extends string = string,
  TKey = TranslationDescriptor,
> = {
  readonly mapKey: (descriptor: TranslationDescriptor) => TKey;
  readonly formatRawText: (raw: string) => TText;
  readonly LinkComponent?: React.ComponentType<AnalyticsHostLinkProps>;
  readonly docUrls?: AnalyticsHostDocUrls;
};

const DefaultAnchor: React.ComponentType<AnalyticsHostLinkProps> = ({ href, children }) => (
  <a href={href}>{children}</a>
);

const buildNoPresetRenderer = <TText extends string, TKey>(
  name: TKey,
  formatRawText: (raw: string) => TText,
): CoreDimensionRenderer<TText, TKey> => ({
  name,
  getBreakdownValueName: ({ value, displayValue }) => formatRawText(displayValue || value),
  getBreakdownValueTooltip: () => undefined,
});

const buildValueMetadataRenderer = <TText extends string, TKey>({
  name,
  values,
  emptyFilterKey,
  descriptionKey,
  descriptionLink,
  mapKey,
  formatRawText,
  LinkComponent,
}: {
  name: TKey;
  values: readonly DimensionValueMetadata[];
  emptyFilterKey?: TranslationDescriptor;
  descriptionKey?: TranslationDescriptor;
  descriptionLink?: string;
  mapKey: (descriptor: TranslationDescriptor) => TKey;
  formatRawText: (raw: string) => TText;
  LinkComponent: React.ComponentType<AnalyticsHostLinkProps>;
}): CoreDimensionRenderer<TText, TKey> => {
  const optionByValue = new Map(values.map((opt) => [opt.value, opt]));

  const getBreakdownValueName = (
    { value, displayValue }: CoreNonNullableBreakdownValue,
    { translate }: CoreRendererDependencies<TText, TKey>,
  ): TText => {
    if (displayValue) {
      return formatRawText(displayValue);
    }
    const matched = optionByValue.get(value);
    if (matched?.label) {
      return translate(mapKey(matched.label));
    }
    return formatRawText(value);
  };

  const getBreakdownValueTooltip = (
    { value }: CoreNonNullableBreakdownValue,
    { translate }: CoreRendererDependencies<TText, TKey>,
  ): TText | undefined => {
    const matched = optionByValue.get(value);
    if (matched?.tooltip) {
      return translate(mapKey(matched.tooltip));
    }
    return undefined;
  };

  const getBreakdownValueTooltipWithLink = (
    { value }: CoreNonNullableBreakdownValue,
    translateHTML: CoreRendererDependencies<TText, TKey>['translateHTML'],
    link: string,
  ): ReactNode => {
    const matched = optionByValue.get(value);
    if (!matched?.tooltip) {
      return null;
    }
    return translateHTML(mapKey(matched.tooltip), [
      {
        opening: 'linkStart',
        closing: 'linkEnd',
        content(chunks) {
          return <LinkComponent href={link}>{chunks}</LinkComponent>;
        },
      },
    ]);
  };

  const renderEmpty = emptyFilterKey
    ? ({ translate }: CoreRendererDependencies<TText, TKey>) => translate(mapKey(emptyFilterKey))
    : undefined;

  const getBreakdownDescription = descriptionKey
    ? ({ translate, translateHTML }: CoreRendererDependencies<TText, TKey>) =>
        descriptionLink
          ? translateHTML(mapKey(descriptionKey), [
              {
                opening: 'linkStart',
                closing: 'linkEnd',
                content(chunks) {
                  return <LinkComponent href={descriptionLink}>{chunks}</LinkComponent>;
                },
              },
            ])
          : translate(mapKey(descriptionKey))
    : undefined;

  return {
    name,
    getBreakdownDescription,
    getBreakdownValueName,
    getBreakdownValueTooltip,
    getBreakdownValueTooltipWithLink,
    renderEmpty,
  };
};

export const buildCoreDimensionRenderer = <
  TText extends string = string,
  TKey = TranslationDescriptor,
>(
  meta: DimensionMetadata,
  options: BuildCoreDimensionRendererOptions<TText, TKey>,
): CoreDimensionRenderer<TText, TKey> => {
  const { mapKey, formatRawText, LinkComponent = DefaultAnchor, docUrls } = options;
  const name = mapKey(meta.name);

  const formatPlaceVersionValue = (
    { value: versionNumber }: CoreNonNullableBreakdownValue,
    { translate }: CoreRendererDependencies<TText, TKey>,
  ): TText => {
    if (versionNumber === TOP_N_OTHER_BREAKDOWN_VALUE) {
      return translate(mapKey(PLACE_VERSION_PREVIOUS_DESCRIPTOR));
    }
    return translate(mapKey(PLACE_VERSION_VALUE_DESCRIPTOR), { versionNumber });
  };

  if (meta.customRendererKind !== undefined) {
    switch (meta.customRendererKind) {
      case CustomDimensionRendererKind.JourneyVersion:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: ({ value }, { locale }) => {
            const numeric = Number(value);
            if (!Number.isFinite(numeric)) {
              return formatRawText(value);
            }
            const ms = numeric > MILLISECOND_EPOCH_THRESHOLD ? numeric : numeric * MS_PER_SECOND;
            const date = new Date(ms);
            if (Number.isNaN(date.getTime())) {
              return formatRawText(value);
            }
            return formatRawText(
              dateTimeFormatter(normalizeIntlLocale(locale)).getCustomDateTime(date, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            );
          },
        };
      case CustomDimensionRendererKind.AnnouncementId:
        return {
          name,
          getBreakdownValueName: ({ value }, { announcementNamesMap }) =>
            formatRawText(announcementNamesMap.get(value) ?? value),
          getBreakdownValueTooltip: () => undefined,
        };
      case CustomDimensionRendererKind.AnnouncementPublishDate:
        return {
          name,
          getBreakdownValueName: ({ value }, { locale }) => {
            const timestamp = Number(value);
            if (!timestamp || Number.isNaN(timestamp)) {
              return formatRawText(value);
            }
            return formatRawText(
              new Date(timestamp).toLocaleString([normalizeIntlLocale(locale), FALLBACK_LOCALE], {
                year: 'numeric',
                month: 'numeric',
                day: 'numeric',
                timeZone: 'UTC',
              }),
            );
          },
          getBreakdownValueTooltip: () => undefined,
        };
      case CustomDimensionRendererKind.AdRewardId: {
        // Reward IDs are developer product IDs. Only surfaces that know the products
        // supply their names; elsewhere we use the normal display value or raw ID.
        const defaultRenderer = buildNoPresetRenderer(name, formatRawText);
        return {
          ...defaultRenderer,
          getBreakdownValueName: (breakdownValue, deps) => {
            const productName = deps.developerProductNamesMap.get(breakdownValue.value);
            return productName !== undefined && productName !== ''
              ? formatRawText(productName)
              : defaultRenderer.getBreakdownValueName(breakdownValue, deps);
          },
        };
      }
      case CustomDimensionRendererKind.WorkflowType:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: ({ value, displayValue }, { translate }) => {
            if (displayValue !== undefined && displayValue !== '') {
              return formatRawText(displayValue);
            }
            const workflowDescriptor = WORKFLOW_TYPE_DESCRIPTORS[value];
            return workflowDescriptor
              ? translate(mapKey(workflowDescriptor))
              : formatRawText(value);
          },
        };
      case CustomDimensionRendererKind.FirstSeenPlaceVersion:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: formatPlaceVersionValue,
          renderEmpty: ({ translate }) => translate(mapKey(SELECT_VERSION_DESCRIPTOR)),
          getEmptyFilterValuesTooltip: ({ translate }) =>
            translate(mapKey(NO_VERSION_AVAILABLE_DESCRIPTOR)),
        };
      default: {
        const exhaustiveCustom: never = meta.customRendererKind;
        throw new Error(`Unknown custom dimension renderer: ${String(exhaustiveCustom)}`);
      }
    }
  }

  if (meta.specialRenderer !== undefined) {
    switch (meta.specialRenderer) {
      case AnalyticsSpecialDimensionRenderer.Country:
        return {
          name,
          // Ignore displayValue: the host supplies localized country names separately.
          getBreakdownValueName: ({ value: countryCode }, { countryNamesMap }) =>
            formatRawText(countryNamesMap.get(countryCode) || countryCode),
          getBreakdownValueTooltip: () => undefined,
        };
      case AnalyticsSpecialDimensionRenderer.Locale:
        return {
          name,
          // As with countries, the host supplies locale names independently of displayValue.
          // TODO(gperkins): Convert locale to a dynamic RAQI dimension. Until then,
          // logging unknown codes (DSA-2507) needs a unifiedLoggerClient.
          getBreakdownValueName: ({ value: localeCode }, { localesMap }) =>
            formatRawText(localesMap.get(localeCode) || localeCode),
          getBreakdownValueTooltip: () => undefined,
        };
      case AnalyticsSpecialDimensionRenderer.Place:
        return {
          name,
          getBreakdownValueName: ({ value, displayValue }, { translate }) => {
            if (value === IN_GAME_CREATED_PLACE_ID) {
              return translate(mapKey(IN_GAME_CREATED_DESCRIPTOR));
            }
            if (displayValue) {
              return formatRawText(`${displayValue} (${value})`);
            }
            return formatRawText(value);
          },
          getBreakdownValueTooltip: () => undefined,
          renderEmpty: ({ translate }) => translate(mapKey(EXPERIENCE_EMPTY_DESCRIPTOR)),
        };
      case AnalyticsSpecialDimensionRenderer.FunnelStep:
        return {
          name,
          getBreakdownValueName: ({ value, displayValue }, { translate }) => {
            const effectiveStepName =
              displayValue ??
              translate(mapKey(FUNNEL_STEP_VALUE_DESCRIPTOR), {
                step: value,
              });
            return formatRawText(`${value}. ${effectiveStepName}`);
          },
          getBreakdownValueTooltip: () => undefined,
        };
      case AnalyticsSpecialDimensionRenderer.Thumbnail:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueImageUrl: ({ value: id }, { thumbnailUrlsMap }) =>
            thumbnailUrlsMap.get(id),
        };
      case AnalyticsSpecialDimensionRenderer.Universe:
        return {
          name,
          getBreakdownValueName: ({ value: universeId }, { universeNamesMap, translate }) => {
            // Universe ID 0 means the website, not a universe to look up in the name map.
            if (universeId === WEBSITE_UNIVERSE_ID) {
              return translate(mapKey(UNIVERSE_WEBSITE_DESCRIPTOR));
            }
            return formatRawText(universeNamesMap.get(universeId) ?? universeId);
          },
          getBreakdownValueTooltip: () => undefined,
        };
      case AnalyticsSpecialDimensionRenderer.CohortDay:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: ({ value: day }, { translate }) =>
            translate(mapKey(COHORT_DAY_DESCRIPTOR), { day }),
        };
      case AnalyticsSpecialDimensionRenderer.CohortWeek:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: ({ value: week }, { translate }) =>
            translate(mapKey(COHORT_WEEK_DESCRIPTOR), { week }),
        };
      case AnalyticsSpecialDimensionRenderer.ExperienceEventStartTime:
      case AnalyticsSpecialDimensionRenderer.ExperienceEventEndTime:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: ({ value: day }, { locale }) =>
            formatRawText(
              new Date(Number(day)).toLocaleString([normalizeIntlLocale(locale), FALLBACK_LOCALE], {
                year: 'numeric',
                month: 'numeric',
                day: 'numeric',
              }),
            ),
        };
      case AnalyticsSpecialDimensionRenderer.PlaceVersion:
        return {
          ...buildNoPresetRenderer(name, formatRawText),
          getBreakdownValueName: formatPlaceVersionValue,
          getEmptyFilterValuesTooltip: ({ translate }) =>
            translate(mapKey(NO_VERSION_AVAILABLE_DESCRIPTOR)),
        };
      default: {
        const exhaustiveSpecial: never = meta.specialRenderer;
        throw new Error(`Unknown special dimension renderer: ${String(exhaustiveSpecial)}`);
      }
    }
  }

  switch (meta.valueType) {
    case AnalyticsDimensionValueType.Enum:
    case AnalyticsDimensionValueType.DynamicWithPreset:
    case AnalyticsDimensionValueType.Dynamic: {
      if (meta.valueType === AnalyticsDimensionValueType.Dynamic && !meta.values?.length) {
        return buildNoPresetRenderer(name, formatRawText);
      }
      const descriptionLink =
        meta.descriptionDocLinkKey === 'filterByMetricsGuide'
          ? docUrls?.filterByMetricsGuideUrl
          : undefined;
      return buildValueMetadataRenderer({
        name,
        values: meta.values ?? [],
        emptyFilterKey: meta.emptyFilterKey,
        descriptionKey: meta.descriptionKey,
        descriptionLink,
        mapKey,
        formatRawText,
        LinkComponent,
      });
    }
    default: {
      const exhaustiveValueType: never = meta.valueType;
      throw new Error(`Unknown dimension value type: ${String(exhaustiveValueType)}`);
    }
  }
};
