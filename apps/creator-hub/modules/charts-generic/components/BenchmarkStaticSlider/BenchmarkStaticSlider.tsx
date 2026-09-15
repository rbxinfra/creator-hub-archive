import type { ComponentPropsWithoutRef, FC } from 'react';
import { useCallback, useMemo } from 'react';
import type { SliderOwnerState } from '@mui/material/Slider';
import { Container, Slider } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import { benchmarkSliderColor } from '../../charts/constants';
import useLocale from '../../context/useLocale';
import { getGradientColorAtPercentile } from '../../utils/gradientColorInterpolation';
import ordinalizePercentileByLocale from '../../utils/ordinalizePercentileByLocale';
import BenchmarkSliderThumb, { BenchmarkSliderThumbContext } from './BenchmarkSliderThumb';
import useBenchmarkStaticSliderStyles from './BenchmarkStaticSlider.styles';
import type { BenchmarkStaticSliderProps } from './types';

const defaultValueFormatter = (value: number): FormattedText => brandUntranslatableText(`${value}`);

const gapSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 12">
    <defs>
      <mask id="gapMask">
        <rect width="16" height="12" fill="white"/>
        <circle cx="0" cy="6" r="5" fill="black"/>
        <circle cx="16" cy="6" r="5" fill="black"/>
      </mask>
    </defs>
    <rect width="16" height="12" mask="url(#gapMask)" fill="white"/>
  </svg>
`;

const gapMask = `url("data:image/svg+xml,${encodeURIComponent(gapSvg)}")`;

type BenchmarkSliderGapProps = ComponentPropsWithoutRef<'span'> & {
  markActive: boolean;
  ownerState: SliderOwnerState;
};

const BenchmarkSliderGap: FC<BenchmarkSliderGapProps> = ({
  className,
  markActive: _markActive,
  ownerState: _ownerState,
  style,
  ...props
}) => {
  const {
    classes: { gapElement },
    cx,
  } = useBenchmarkStaticSliderStyles();

  return (
    <span
      {...props}
      className={cx(className, gapElement)}
      style={{
        ...style,
        maskImage: gapMask,
        WebkitMaskImage: gapMask,
      }}
      data-testid='benchmark-slider-gap'
    />
  );
};

/**
 * V2 Benchmark slider component using a single MUI Slider with visual segments.
 * This approach solves animation issues by having one continuous slider element
 * with CSS styling to create the appearance of separate segments.
 *
 * Benefits:
 * - Smooth animations across segment boundaries
 * - Single slider component (simpler architecture)
 * - Better performance
 * - Leverages MUI's built-in animations
 *
 */
const BenchmarkStaticSlider: FC<BenchmarkStaticSliderProps> = ({
  record,
  stops,
  valueFormatter = defaultValueFormatter,
}) => {
  const {
    classes: {
      benchmarkSliderContainer,
      markLabelContainer,
      benchmarkSlider,
      thumb,
      rail,
      track,
      markLabel,
      colorPrimary,
    },
  } = useBenchmarkStaticSliderStyles();
  const locale = useLocale();

  // Red-yellow-green gradient for default behavior
  const redYellowGreenGradientColors = useMemo(
    () => [
      benchmarkSliderColor.red,
      benchmarkSliderColor.yellow,
      benchmarkSliderColor.lightGreen,
      benchmarkSliderColor.spacer,
      benchmarkSliderColor.green,
    ],
    [],
  );

  const thumbGradientColor = useMemo(() => {
    // Use red-yellow-green solid color when flag is enabled
    return getGradientColorAtPercentile(redYellowGreenGradientColors, record.percentile);
  }, [record.percentile, redYellowGreenGradientColors]);

  // Create marks at segment boundaries
  const marks = useMemo(() => {
    return stops.map(({ value, percentile }) => ({
      value: percentile,
      label: (
        <Container
          classes={{ root: markLabelContainer }}
          disableGutters
          data-testid='benchmark-slider-mark'>
          <div>{ordinalizePercentileByLocale(percentile, locale)}</div>
          {valueFormatter(value)}
        </Container>
      ),
    }));
  }, [stops, markLabelContainer, locale, valueFormatter]);

  // Use single value for track positioning - always the current record
  const value = record.percentile;

  // Simplified formatter - no conditional logic needed in V2
  const valueLabelDisplayFormatter = useCallback(
    () => <div>{ordinalizePercentileByLocale(record.percentile, locale)}</div>,
    [record.percentile, locale],
  );
  const thumbContextValue = useMemo(
    () => ({
      thumbGradientColor,
      valueLabelDisplayFormatter,
    }),
    [thumbGradientColor, valueLabelDisplayFormatter],
  );

  // Generate track style based on feature flag
  const trackStyle = useMemo(() => {
    const baseStyle = {
      left: 0,
      width: `${value}%`,
    };

    // Use solid red-yellow-green color when flag is enabled
    const solidColor = getGradientColorAtPercentile(
      redYellowGreenGradientColors,
      record.percentile,
    );
    return {
      ...baseStyle,
      background: solidColor,
    };
  }, [value, redYellowGreenGradientColors, record.percentile]);

  return (
    <Container classes={{ root: benchmarkSliderContainer }} disableGutters maxWidth={false}>
      <div className={benchmarkSlider}>
        <BenchmarkSliderThumbContext.Provider value={thumbContextValue}>
          <Slider
            data-testid='benchmark-slider-v2'
            aria-label='benchmark-slider-v2'
            value={value}
            track='normal'
            classes={{
              thumb,
              rail,
              track,
              colorPrimary,
              markLabel,
            }}
            slots={{
              thumb: BenchmarkSliderThumb,
              mark: BenchmarkSliderGap,
            }}
            slotProps={{
              track: {
                style: trackStyle,
              },
            }}
            marks={marks}
            max={100}
            min={0}
          />
        </BenchmarkSliderThumbContext.Provider>
      </div>
    </Container>
  );
};

export default BenchmarkStaticSlider;
