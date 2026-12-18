import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  clsx,
  IconButton,
  Radio,
  RadioGroup,
  SegmentedControl,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import type { BackgroundSource } from './hooks/useBackgroundSource';
import useBackgroundSource from './hooks/useBackgroundSource';
import usePreviewAvatar from './hooks/usePreviewAvatar';
import PlacementPreview from './PlacementPreview';
import type { BrowserWidth, PlacementVariant, PreviewDevice, VariantId } from './previewPlacements';
import { PREVIEW_DEVICES, PREVIEW_PLACEMENTS } from './previewPlacements';
import type { AvatarBackgroundPreviewStrings } from './useAvatarBackgroundPreviewStrings';
import useAvatarBackgroundPreviewStrings from './useAvatarBackgroundPreviewStrings';

const BROWSER_WIDTHS: readonly BrowserWidth[] = ['small', 'medium', 'large'];

const OUTLINED_RADIO_CLASSES =
  'data-[state=checked]:!bg-none data-[state=checked]:!stroke-system-contrast [&_.bg-inverse-action-sub-emphasis]:!bg-system-contrast';

const isPreviewDevice = (value: string): value is PreviewDevice =>
  PREVIEW_DEVICES.some((device) => device === value);

const getPlaceholderMessage = (
  status: BackgroundSource['status'],
  strings: AvatarBackgroundPreviewStrings,
) =>
  ({
    empty: strings.empty,
    error: strings.unavailable,
    invalidSize: strings.unavailable,
    loading: null,
    ready: null,
  })[status] satisfies string | null;

const getCaption = (variant: PlacementVariant, strings: AvatarBackgroundPreviewStrings) => {
  const { frame } = variant;
  if (frame.kind === 'browserWidth') {
    return strings.fixedHeight(frame.heightPx);
  }
  return frame.isCircular
    ? strings.circular
    : strings.aspectRatio(`${frame.width}:${frame.height}`);
};

type AvatarBackgroundPreviewPanelProps = {
  /** Object URL of the selected image, or null before one is chosen. */
  imageUrl: string | null;
};

const AvatarBackgroundPreviewPanel = ({ imageUrl }: AvatarBackgroundPreviewPanelProps) => {
  const strings = useAvatarBackgroundPreviewStrings();
  const { unifiedLogger } = useUnifiedLoggerProvider();

  const [device, setDevice] = useState<PreviewDevice>('mobile');
  const [placementIndex, setPlacementIndex] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState<Partial<Record<string, VariantId>>>({});
  const [browserWidth, setBrowserWidth] = useState<BrowserWidth>('medium');

  const background = useBackgroundSource(imageUrl);
  const avatarImages = usePreviewAvatar();

  const placements = PREVIEW_PLACEMENTS[device];
  const placement = placements[Math.min(placementIndex, placements.length - 1)];
  const selectedVariantId = selectedVariants[`${device}:${placement.id}`];
  const variant =
    placement.variants.find(({ id }) => id === selectedVariantId) ?? placement.variants[0];

  const logClick = useCallback(
    (action: string, value: string) => {
      unifiedLogger.logClickEvent({
        eventName: CreatorDashboardEventType.AvatarBackgroundPreviewClick,
        parameters: { action, value, device, placement: placement.id },
      });
    },
    [unifiedLogger, device, placement.id],
  );

  const hasLoggedImpression = useRef(false);
  useEffect(() => {
    if (background.status !== 'ready' || hasLoggedImpression.current) {
      return;
    }
    hasLoggedImpression.current = true;
    unifiedLogger.logImpressionEvent({
      eventName: CreatorDashboardEventType.AvatarBackgroundPreviewImpression,
      parameters: { device },
    });
  }, [background.status, unifiedLogger, device]);

  const handleDeviceChange = (value: string) => {
    if (!isPreviewDevice(value) || value === device) {
      return;
    }
    const nextPlacements = PREVIEW_PLACEMENTS[value];
    const matchingIndex = nextPlacements.findIndex(({ id }) => id === placement.id);
    setDevice(value);
    setPlacementIndex(
      matchingIndex === -1 ? Math.min(placementIndex, nextPlacements.length - 1) : matchingIndex,
    );
    logClick('device', value);
  };

  const stepPlacement = (delta: number) => {
    const nextIndex = Math.max(0, Math.min(placements.length - 1, placementIndex + delta));
    setPlacementIndex(nextIndex);
    logClick('placement', placements[nextIndex].id);
  };

  const handleVariantChange = (value: string) => {
    const next = placement.variants.find(({ id }) => id === value);
    if (!next) {
      return;
    }
    setSelectedVariants((current) => ({ ...current, [`${device}:${placement.id}`]: next.id }));
    logClick('variant', next.id);
  };

  const handleBrowserWidthChange = (value: BrowserWidth) => {
    setBrowserWidth(value);
    logClick('browserWidth', value);
  };

  const browserWidthRefs = useRef<Partial<Record<BrowserWidth, HTMLButtonElement | null>>>({});
  const handleBrowserWidthKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = BROWSER_WIDTHS.indexOf(browserWidth);
    const lastIndex = BROWSER_WIDTHS.length - 1;
    const previousIndex = currentIndex === 0 ? lastIndex : currentIndex - 1;
    const followingIndex = currentIndex === lastIndex ? 0 : currentIndex + 1;
    const indexByKey: Partial<Record<string, number>> = {
      ArrowLeft: previousIndex,
      ArrowUp: previousIndex,
      ArrowRight: followingIndex,
      ArrowDown: followingIndex,
      Home: 0,
      End: lastIndex,
    };
    const nextIndex = indexByKey[event.key];
    if (nextIndex === undefined) {
      return;
    }
    event.preventDefault();
    const next = BROWSER_WIDTHS[nextIndex];
    browserWidthRefs.current[next]?.focus();
    if (next !== browserWidth) {
      handleBrowserWidthChange(next);
    }
  };

  const placementTitle = strings.placements[placement.id];
  const caption = getCaption(variant, strings);
  const isFirst = placementIndex === 0;
  const isLast = placementIndex === placements.length - 1;

  const devicePreview =
    background.status === 'ready' ? (
      <div className='flex flex-col gap-large'>
        <div className='flex flex-col gap-small'>
          <div className='flex items-center gap-small'>
            <IconButton
              icon='icon-regular-chevron-large-left'
              ariaLabel={strings.previous}
              variant='Utility'
              size='Small'
              isCircular
              isDisabled={isFirst}
              onClick={() => stepPlacement(-1)}
            />
            <div className='flex flex-col items-center grow-1 min-width-0 min-height-[42px] text-align-x-center'>
              <span className='text-title-large content-default'>{placementTitle}</span>
              {caption && <span className='text-body-medium content-default'>{caption}</span>}
              <VisuallyHidden aria-live='polite'>
                {strings.position(placementIndex + 1, placements.length)}
              </VisuallyHidden>
            </div>
            <IconButton
              icon='icon-regular-chevron-large-right'
              ariaLabel={strings.next}
              variant='Utility'
              size='Small'
              isCircular
              isDisabled={isLast}
              onClick={() => stepPlacement(1)}
            />
          </div>

          <PlacementPreview
            variant={variant}
            browserWidth={browserWidth}
            background={background.background}
            avatar={avatarImages}
            alt={strings.imageAlt(placementTitle, strings.devices[device])}
          />

          {variant.isApproximate && (
            <p className='text-body-small content-muted text-align-x-center margin-none'>
              {strings.disclaimer}
            </p>
          )}

          {placement.variants.length > 1 && (
            <RadioGroup
              aria-label={strings.variantGroup}
              value={variant.id}
              onValueChange={handleVariantChange}
              size='XSmall'>
              {placement.variants.map(({ id }) => (
                <Radio
                  key={id}
                  value={id}
                  label={strings.variants[id]}
                  size='Small'
                  className={OUTLINED_RADIO_CLASSES}
                />
              ))}
            </RadioGroup>
          )}
        </div>

        {variant.frame.kind === 'browserWidth' && (
          <div className='flex flex-col gap-large'>
            <div className='flex flex-col'>
              <span
                id='avatar-background-browser-width'
                className='text-title-medium content-default padding-bottom-xsmall'>
                {strings.browserWidth}
              </span>
              <span className='text-body-small content-default'>{strings.browserWidthHelper}</span>
            </div>
            <div
              role='radiogroup'
              aria-labelledby='avatar-background-browser-width'
              className='flex gap-small'>
              {BROWSER_WIDTHS.map((width) => {
                const isChecked = browserWidth === width;
                return (
                  <Button
                    key={width}
                    ref={(element: HTMLButtonElement | null) => {
                      browserWidthRefs.current[width] = element;
                    }}
                    variant='Utility'
                    size='Small'
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Foundation Radio can't render the preset button style, and native inputs are blocked.
                    role='radio'
                    aria-checked={isChecked}
                    tabIndex={isChecked ? 0 : -1}
                    className={clsx(
                      'fill basis-0 min-width-0 !justify-start !padding-x-medium !radius-small !stroke-standard !bg-none !text-title-small !content-emphasis',
                      isChecked ? '!stroke-system-contrast' : '!stroke-emphasis',
                    )}
                    onKeyDown={handleBrowserWidthKeyDown}
                    onClick={() => {
                      if (!isChecked) {
                        handleBrowserWidthChange(width);
                      }
                    }}>
                    {strings.browserWidths[width]}
                  </Button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    ) : (
      <div className='flex items-center justify-center padding-xlarge radius-medium bg-surface-200 text-align-x-center'>
        <p className='text-body-medium content-muted margin-none'>
          {getPlaceholderMessage(background.status, strings)}
        </p>
      </div>
    );

  return (
    <section
      aria-labelledby='avatar-background-preview-title'
      className='flex flex-col gap-large padding-xlarge radius-medium bg-surface-100 width-full'>
      <h2
        id='avatar-background-preview-title'
        className='text-heading-small content-default margin-none padding-bottom-xsmall'>
        {strings.title}
      </h2>
      <SegmentedControl
        aria-label={strings.deviceGroup}
        size='XSmall'
        fillBehaviour='Fill'
        value={device}
        onValueChange={handleDeviceChange}
        items={PREVIEW_DEVICES.map((previewDevice) => ({
          value: previewDevice,
          label: strings.devices[previewDevice],
        }))}
      />
      {devicePreview}
    </section>
  );
};

export default AvatarBackgroundPreviewPanel;
