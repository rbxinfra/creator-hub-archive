import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Label } from '@rbx/ui';
import { TranslationKeyOrFormattedTextType } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import useLocale from '../context/useLocale';
import { ChartTooltip } from './ChartHeader';
import type { TNumberContextMetadata } from './numberFormatters';
import { formatNumberWithSpec } from './numberFormatters';

export type ComparisonChipSpec = {
  isUp: boolean;
  isGood: boolean;
  percentage: number;
  tooltip?: string;
  hasBackground?: boolean;
  useWarningBackgroundWhenNotGood?: boolean;
  numberContextMetadata?: TNumberContextMetadata;
  maximumDecimals?: number;
  /**
   * If true, always use the dimmed label color, regardless of isGood.
   */
  dimmedLabel?: boolean;
};

const comparisonChipMaxPercentage = 10; // = 1000%

const ComparisonChip: FunctionComponent<ComparisonChipSpec> = ({
  isGood,
  isUp,
  percentage,
  tooltip,
  numberContextMetadata,
  maximumDecimals = 1,
  dimmedLabel = false,
  hasBackground = false,
  useWarningBackgroundWhenNotGood = false,
}) => {
  const locale = useLocale();
  const { translate } = useTranslationWrapper(useTranslation());
  const labelColor = dimmedLabel
    ? '!content-default'
    : isGood
      ? '!content-system-success'
      : useWarningBackgroundWhenNotGood
        ? '!content-system-alert'
        : '!content-emphasis';
  const labelBackground = hasBackground
    ? isGood
      ? '!bg-[color-mix(in_srgb,var(--color-system-success)_16%,transparent)]'
      : '!bg-[var(--color-stroke-emphasis)]'
    : '';

  const formattedNumber = useMemo(() => {
    const isOverflow = Math.abs(percentage) > comparisonChipMaxPercentage;
    const numberToShow = isOverflow ? comparisonChipMaxPercentage : percentage;
    // NOTE(gperkins@20240910): percentage is positive right now due to isUp, but it's not guaranteed
    const prefixIfOverflow = numberToShow > 0 ? '>' : '<';
    const prefixText = brandUntranslatableText(isOverflow ? prefixIfOverflow : '');

    const minimumFractionDigits = numberContextMetadata?.inRoundedComparisonChipContext ? 0 : 1;
    const maximumFractionDigits = numberContextMetadata?.inRoundedComparisonChipContext
      ? 0
      : maximumDecimals;

    return formatNumberWithSpec(
      numberToShow,
      {
        abbreviate: false,
        numberFormatOptions: {
          style: 'percent',
          minimumFractionDigits,
          maximumFractionDigits,
        },
        prefix: prefixText
          ? {
              type: TranslationKeyOrFormattedTextType.DynamicFormattedText,
              text: prefixText,
            }
          : undefined,
      },
      {
        locale,
        translate,
      },
    );
  }, [
    locale,
    maximumDecimals,
    numberContextMetadata?.inRoundedComparisonChipContext,
    percentage,
    translate,
  ]);

  const label = useMemo(() => {
    return (
      <Label
        labelText={formattedNumber}
        variant={hasBackground ? 'contained' : 'text'}
        icon={
          <Icon
            name={isUp ? 'icon-regular-arrow-large-up' : 'icon-regular-arrow-large-down'}
            size='XSmall'
          />
        }
        classes={{ root: `${labelColor} ${labelBackground} [line-height:140%]` }}
      />
    );
  }, [formattedNumber, hasBackground, isUp, labelBackground, labelColor]);

  return tooltip ? (
    <ChartTooltip title={tooltip} position='right-center' delayDurationMs={100}>
      <div className='inline-block'>{label}</div>
    </ChartTooltip>
  ) : (
    label
  );
};
export default ComparisonChip;
