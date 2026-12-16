import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Chip,
  IconButton,
  Radio,
  RadioGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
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
  return frame.isCircular ? null : strings.aspectRatio(`${frame.width}:${frame.height}`);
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
    setDevice(value);
    setPlacementIndex(0);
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

  const placementTitle = strings.placements[placement.id];
  const caption = getCaption(variant, strings);
  const isFirst = placementIndex === 0;
  const isLast = placementIndex === placements.length - 1;

  const devicePreview =
    background.status === 'ready' ? (
      <div className='flex flex-col gap-medium'>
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
          <div className='flex flex-col items-center grow-1 min-width-0 text-align-x-center'>
            <span className='text-title-medium content-emphasis'>{placementTitle}</span>
            {caption && <span className='text-body-small content-muted'>{caption}</span>}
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
            size='Small'>
            {placement.variants.map(({ id }) => (
              <Radio key={id} value={id} label={strings.variants[id]} />
            ))}
          </RadioGroup>
        )}

        {variant.frame.kind === 'browserWidth' && (
          <div className='flex flex-col gap-small'>
            <span className='text-title-small content-emphasis'>{strings.browserWidth}</span>
            <span className='text-body-small content-muted'>{strings.browserWidthHelper}</span>
            <div className='flex gap-small wrap'>
              {BROWSER_WIDTHS.map((width) => (
                <Chip
                  key={width}
                  text={strings.browserWidths[width]}
                  size='Small'
                  isChecked={browserWidth === width}
                  onCheckedChange={(isChecked) => {
                    if (isChecked) {
                      handleBrowserWidthChange(width);
                    }
                  }}
                />
              ))}
            </div>
          </div>
        )}

        <p className='text-body-small content-muted margin-none'>{strings.helper}</p>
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
      className='flex flex-col gap-medium padding-large radius-large bg-surface-100 width-full'>
      <h2 id='avatar-background-preview-title' className='text-heading-small content-emphasis'>
        {strings.title}
      </h2>
      <Tabs
        value={device}
        onValueChange={handleDeviceChange}
        size='Medium'
        fitBehavior='Fill'
        className='flex flex-col gap-medium'>
        <TabsList aria-label={strings.deviceTabs}>
          {PREVIEW_DEVICES.map((previewDevice) => (
            <TabsTrigger key={previewDevice} value={previewDevice}>
              {strings.devices[previewDevice]}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* Only the selected device's panel is mounted. */}
        {PREVIEW_DEVICES.map((previewDevice) => (
          <TabsContent key={previewDevice} value={previewDevice}>
            {devicePreview}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
};

export default AvatarBackgroundPreviewPanel;
