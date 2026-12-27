import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FC,
  type RefObject,
} from 'react';
import type { TFlagItem } from '@rbx/flags/overrides';
import {
  Badge,
  Divider,
  Button,
  Icon,
  IconButton,
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  StatusIndicator,
} from '@rbx/foundation-ui';
import { useLocalStorage } from '@rbx/react-utilities';
import { useOverriddenItems } from './flagHooks';
import FlagsPanel from './FlagsPanel';
import {
  expandableStyle,
  markStyle,
  panelStyle,
  pointerSideStyles,
  pointerStyle,
  toolbarStyle,
} from './inlineStyles';
import { labels } from './labels';
import MrRouterPanel from './MrRouterPanel';
import { formatLabel, priorityBadgeVariants, statusIndicatorColors, statusRank } from './status';
import { SummaryPanel } from './SummaryPanel';
import type { DevToolbarProps, ToolbarMetric } from './types';
import { useDockDrag } from './useDockDrag';
import { VerticalDivider } from './VerticalDivider';
import { usePageTelemetry, vitalMetrics } from './vitals';

const MINIMIZED_KEY = 'rbx-dev-toolbar:minimized';
// How long the full dock lingers after the pointer, keyboard focus, and panels leave it.
const COMPACT_DELAY_MS = 5000;
const NO_FLAG_ITEMS: readonly TFlagItem[] = [];
// Stable fallbacks, so `useSyncExternalStore` doesn't resubscribe for hosts without MrRouter.
const noMrRouterName = () => '';
const noMrRouterSubscription = () => () => {};

type Panel = 'summary' | 'flags' | 'mrRouter';
// The summary is titled by the page's name.
const panelTitles: Record<Exclude<Panel, 'summary'>, string> = {
  flags: labels.flags,
  mrRouter: labels.mrRouter,
};
const panelHints: Partial<Record<Panel, string>> = {
  flags: labels.flagsHint,
  mrRouter: labels.mrRouterHint,
};
// Dock view counts read like 48.2K.
const compactNumberFormatter = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1,
});
// Keeps the panel pointer clear of the panel's rounded corners.
const POINTER_INSET = 24;

// Foundation has no Roblox mark icon; currentColor keeps it on theme.
const RobloxMark: FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`size-500 ${className}`}
    viewBox='76 18 384 384'
    aria-hidden='true'
    focusable='false'>
    <path
      transform='rotate(14 268 210)'
      fill='currentColor'
      fillRule='evenodd'
      d='M142 60h252a24 24 0 0 1 24 24v252a24 24 0 0 1-24 24H142a24 24 0 0 1-24-24V84a24 24 0 0 1 24-24Zm78 96h96a6 6 0 0 1 6 6v96a6 6 0 0 1-6 6h-96a6 6 0 0 1-6-6v-96a6 6 0 0 1 6-6Z'
    />
  </svg>
);

// Separates dock controls: a vertical rule in a row, a horizontal one in a column.
const DockDivider: FC<{ vertical: boolean }> = ({ vertical }) =>
  vertical ? (
    <span className='flex width-500'>
      <Divider />
    </span>
  ) : (
    <VerticalDivider className='height-500' />
  );

// Button truncates a single text span; a flex row keeps badges and dots inline with the label.
const ButtonContent: FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className='flex items-center gap-xsmall'>{children}</span>
);

// Badges an active environment like the Flags button's override count; a compact button (on a
// collapsed or vertical dock), too narrow for the name, shows a dot and keeps the name in its label.
const MrRouterButton: FC<{ envName: string; compact: boolean; onClick: () => void }> = ({
  envName,
  compact,
  onClick,
}) => {
  const active = envName !== '';
  return (
    <Button
      size='Small'
      variant='Utility'
      icon='icon-filled-arrow-curved-path-right'
      aria-label={compact ? `${labels.mrRouter} ${envName}`.trim() : undefined}
      onClick={onClick}>
      {compact ? (
        active && <StatusIndicator color='Warning' size='Small' />
      ) : (
        <ButtonContent>
          <span>{labels.mrRouter}</span>
          {active && <Badge label={envName} variant='Warning' size='XSmall' />}
        </ButtonContent>
      )}
    </Button>
  );
};

const panelSides = ['top', 'bottom', 'left', 'right'] as const;

// The mark's hover chevron points where the controls go: they sit beside it in a row, below it in a
// column.
const chevrons = {
  horizontal: {
    expand: 'icon-regular-chevron-large-right',
    collapse: 'icon-regular-chevron-large-left',
  },
  vertical: {
    expand: 'icon-regular-chevron-large-down',
    collapse: 'icon-regular-chevron-large-up',
  },
} as const;

// Counts the flags overridden in this browser; a compact button shows only the icon and count.
const FlagsButton: FC<{ count: number; compact: boolean; onClick: () => void }> = ({
  count,
  compact,
  onClick,
}) => (
  <Button
    size='Small'
    variant='Utility'
    icon='icon-filled-flag'
    aria-label={compact ? `${labels.flags} ${count || ''}`.trim() : undefined}
    onClick={onClick}>
    <ButtonContent>
      {!compact && <span>{labels.flags}</span>}
      {/* The dock counts what you changed; the panel shows the catalog size. */}
      {count > 0 && <Badge label={count.toLocaleString()} variant='Warning' size='XSmall' />}
    </ButtonContent>
  </Button>
);

/**
 * The panel opens toward the page from the dock and shifts near viewport edges. Follow Radix's
 * placement so the pointer still meets the dock.
 */
function trackPointer(
  dock: HTMLElement | null,
  popover: HTMLElement,
  pointerRef: RefObject<HTMLSpanElement | null>,
) {
  const content = popover.closest('[data-side]');
  const wrapper = popover.closest<HTMLElement>('[data-radix-popper-content-wrapper]');
  if (!dock || !content || !wrapper) {
    return undefined;
  }
  // Foundation portals share a layer below host chrome such as sticky headers; a dragged dock
  // can put the panel over that chrome, so lift it to the dock's layer. Radix writes the
  // wrapper's z-index after mount, so reapply on every placement update; writing only on change
  // keeps the style observer below from looping. The panel has no portaled children (tooltips)
  // that this would cover.
  const layer = getComputedStyle(dock).zIndex;
  const update = () => {
    if (wrapper.style.zIndex !== layer) {
      wrapper.style.zIndex = layer;
    }
    const anchor = dock.getBoundingClientRect();
    const panel = popover.getBoundingClientRect();
    const side = panelSides.find((value) => value === content.getAttribute('data-side')) ?? 'top';
    // Beside the dock, the pointer runs along the panel's height; above or below, its width.
    const sideways = side === 'left' || side === 'right';
    const offset = sideways
      ? anchor.top + anchor.height / 2 - panel.top
      : anchor.left + anchor.width / 2 - panel.left;
    const length = sideways ? panel.height : panel.width;
    const pointer = pointerRef.current;
    if (pointer) {
      Object.assign(pointer.style, pointerSideStyles[side]);
    }
    popover.style.setProperty(
      '--dev-toolbar-pointer-offset',
      `${Math.min(Math.max(offset, POINTER_INSET), length - POINTER_INSET)}px`,
    );
  };
  update();
  const observer = new MutationObserver(update);
  observer.observe(wrapper, { attributes: true, attributeFilter: ['style'] });
  observer.observe(content, { attributes: true, attributeFilter: ['data-side'] });
  return () => observer.disconnect();
}

const DevToolbar: FC<DevToolbarProps> = ({
  route,
  priority = 'P2',
  version,
  codeowners,
  rosId,
  rosTeams,
  links,
  vitals,
  flags,
  mrRouter,
}) => {
  const flagItems = flags?.items ?? NO_FLAG_ITEMS;
  const overridden = useOverriddenItems(flagItems);
  const mrRouterName = useSyncExternalStore(
    mrRouter?.subscribe ?? noMrRouterSubscription,
    mrRouter?.getEnvName ?? noMrRouterName,
    noMrRouterName,
  );
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>('summary');
  // Minimizing to the mark (plus any overrides) is a deliberate choice, so it's saved.
  const [minimized, setMinimized] = useLocalStorage(MINIMIZED_KEY, false);
  // Otherwise the dock rests compact and shows its full labels while in use: the pointer over it,
  // keyboard focus in it, or a panel open, then for `COMPACT_DELAY_MS`. Mouse focus doesn't count:
  // it stays on the clicked button long after the pointer leaves.
  const [hovered, setHovered] = useState(false);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const [lingering, setLingering] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const markRef = useRef<HTMLButtonElement>(null);
  // The control that opened the panel, and whether closing it from inside should return focus there.
  const opener = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const expandableId = useId();
  const dockRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const drag = useDockDrag(dockRef, close);
  const { vertical } = drag;
  const pointerRef = useRef<HTMLSpanElement>(null);
  const stopTracking = useRef<(() => void) | undefined>(undefined);
  // Disconnects explicitly: React 18, which the peer range allows, ignores ref cleanup functions.
  const panelRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useCallback((popover: HTMLDivElement | null) => {
    panelRef.current = popover;
    stopTracking.current?.();
    stopTracking.current = popover ? trackPointer(dockRef.current, popover, pointerRef) : undefined;
  }, []);
  const movedWithinPopover = useRef(false);
  const { status: telemetryStatus, values: telemetry } = usePageTelemetry(vitals.baseUrl, route);
  // Route templates stand in for page titles: `/creations/experiences/[id]/overview` → "Overview".
  const segment = route
    .split('/')
    .findLast((part) => part && !part.startsWith('['))
    ?.replaceAll('-', ' ');
  const name = segment ? segment.charAt(0).toUpperCase() + segment.slice(1) : labels.home;
  // Until the page's values load, or when they can't, each card shows a placeholder.
  const metrics = vitalMetrics(telemetry);
  const metricsSource = formatLabel(labels.telemetryStatus[telemetryStatus], {
    environment: vitals.environment,
  });
  const pageViews = telemetry?.pageViews;
  const visits = pageViews === undefined ? '—' : compactNumberFormatter.format(pageViews);
  // The dock headlines the metric furthest from its target; ties keep card order.
  const headline = metrics.reduce<ToolbarMetric | undefined>(
    (worst, metric) =>
      !worst || statusRank[metric.status] > statusRank[worst.status] ? metric : worst,
    undefined,
  );
  const priorityVariant = priorityBadgeVariants[priority];

  const engaged = hovered || keyboardFocused || open;
  // Labels don't fit a vertical dock, so it's always compact.
  const compact = vertical || !(engaged || lingering);
  useEffect(() => {
    if (engaged || !lingering) {
      return undefined;
    }
    const timer = setTimeout(() => setLingering(false), COMPACT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [engaged, lingering]);

  // Radix returns focus to its trigger, the summary button: not the compact Flags or MrRouter button
  // that may have opened the panel, and hidden while minimized, which drops focus to the page. After
  // a close from inside the panel, return focus to the opener instead, or the mark if it's gone.
  useEffect(() => {
    if (open || !restoreFocus.current) {
      return undefined;
    }
    restoreFocus.current = false;
    const frame = requestAnimationFrame(() => {
      const target = opener.current;
      (target?.isConnected && !target.closest('[inert]') ? target : markRef.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // Switching panels unmounts the control that had focus; land on the new heading instead.
  useEffect(() => {
    if (movedWithinPopover.current) {
      movedWithinPopover.current = false;
      headingRef.current?.focus();
    }
  }, [panel]);

  const changeMinimized = (value: boolean) => {
    setOpen(false);
    setMinimized(value);
  };
  const showPanel = (next: Panel) => {
    if (!open) {
      opener.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    movedWithinPopover.current = open && next !== panel;
    setPanel(next);
    setOpen(true);
    setLingering(true);
  };
  const openFlags = () => showPanel('flags');
  const openSummary = () => showPanel('summary');
  const openMrRouter = () => showPanel('mrRouter');

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        // Escape and Close close from inside the panel; an outside click moves focus itself.
        restoreFocus.current =
          !next && (panelRef.current?.contains(document.activeElement) ?? false);
        setOpen(next);
      }}>
      <div
        ref={dockRef}
        data-dev-toolbar-dock
        className='fixed'
        style={drag.style}
        onPointerEnter={() => {
          setHovered(true);
          setLingering(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          const keyboard = event.target.matches(':focus-visible');
          setKeyboardFocused(keyboard);
          setLingering((current) => current || keyboard);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setKeyboardFocused(false);
          }
        }}>
        <PopoverAnchor asChild>
          <div
            className={`flex ${vertical ? 'flex-col' : ''} items-center padding-xsmall select-none shadow-transient-high bg-surface-100 radius-large stroke-thin stroke-default content-emphasis`}
            style={toolbarStyle}
            role='toolbar'
            aria-label={labels.toolbar}
            onPointerDown={drag.onPointerDown}
            onClickCapture={drag.onClickCapture}>
            <Button
              ref={markRef}
              size='Small'
              variant='Utility'
              aria-label={minimized ? labels.restore : labels.minimize}
              aria-expanded={!minimized}
              aria-controls={expandableId}
              aria-description={labels.move}
              aria-keyshortcuts='ArrowUp ArrowDown ArrowLeft ArrowRight Home'
              style={markStyle}
              className='group'
              onKeyDown={(event) => {
                // Moving the dock with the keys after a mouse click focused the mark is keyboard use.
                setKeyboardFocused(true);
                setLingering(true);
                drag.onMoveKeyDown(event);
              }}
              onClick={() => changeMinimized(!minimized)}>
              {/* On hover or keyboard focus, a chevron shows that the mark collapses or expands. */}
              <RobloxMark className='group-hover:hidden group-focus-visible:hidden' />
              <Icon
                name={
                  chevrons[vertical ? 'vertical' : 'horizontal'][minimized ? 'expand' : 'collapse']
                }
                size='Medium'
                className='hidden group-hover:flex group-focus-visible:flex'
              />
            </Button>
            {/* Overrides are easy to forget, so they stay in view, compactly, while minimized. */}
            {minimized && overridden.length > 0 && (
              <FlagsButton count={overridden.length} compact onClick={openFlags} />
            )}
            {minimized && mrRouterName !== '' && (
              <MrRouterButton envName={mrRouterName} compact onClick={openMrRouter} />
            )}
            {/* Stays mounted so it can animate; `inert` keeps it out of focus and the a11y tree. */}
            <div
              id={expandableId}
              className='grid transition-all duration-200 ease-standard-out motion-reduce:transition-none'
              style={expandableStyle(!minimized, vertical)}
              inert={minimized}>
              <div className={`${vertical ? 'min-height-0' : 'min-width-0'} clip`}>
                <div
                  className={`flex items-center gap-xxsmall ${vertical ? 'flex-col padding-top-xsmall' : 'padding-left-xsmall'}`}>
                  <DockDivider vertical={vertical} />
                  <PopoverTrigger asChild>
                    <Button
                      size='Small'
                      variant='Utility'
                      onClick={(event) => {
                        // From another panel, switch to the summary instead of toggling closed.
                        if (open && panel !== 'summary') {
                          event.preventDefault();
                        }
                        showPanel('summary');
                      }}
                      // A compact dock shows only the priority; the label keeps the page name.
                      aria-label={compact ? `${priority} ${name}` : undefined}>
                      <ButtonContent>
                        <Badge
                          label={priority}
                          variant={priorityVariant}
                          size='XSmall'
                          shape='Box'
                        />
                        {!compact && <span>{name}</span>}
                      </ButtonContent>
                    </Button>
                  </PopoverTrigger>
                  {/* Too wide for a compact dock; the summary shows the same values. */}
                  {headline && !compact && (
                    <span className='flex items-center gap-xxsmall max-medium:hidden'>
                      <DockDivider vertical={false} />
                      <span className='flex items-center gap-xsmall padding-x-small text-label-small'>
                        <StatusIndicator
                          color={statusIndicatorColors[headline.status]}
                          size='Small'
                        />
                        <span className='content-muted'>{headline.name}</span>
                        <span>{headline.value}</span>
                      </span>
                      <DockDivider vertical={false} />
                      <span className='flex items-center gap-xsmall padding-x-small'>
                        <span className='text-label-small'>{visits}</span>
                        <span className='text-caption-small content-muted'>{labels.visits}</span>
                      </span>
                    </span>
                  )}
                  {flagItems.length > 0 && !(minimized && overridden.length > 0) && (
                    <>
                      <DockDivider vertical={vertical} />
                      <FlagsButton
                        count={overridden.length}
                        compact={compact}
                        onClick={openFlags}
                      />
                    </>
                  )}
                  {mrRouter && !(minimized && mrRouterName !== '') && (
                    <>
                      <DockDivider vertical={vertical} />
                      <MrRouterButton
                        envName={mrRouterName}
                        compact={compact}
                        onClick={openMrRouter}
                      />
                    </>
                  )}
                  <DockDivider vertical={vertical} />
                  <span
                    className={`flex items-center gap-xsmall ${vertical ? 'padding-top-xsmall' : 'padding-left-xsmall'}`}>
                    {drag.moved && (
                      <IconButton
                        size='XSmall'
                        variant='Utility'
                        icon='icon-regular-arrow-spin-counter-clockwise'
                        ariaLabel={labels.resetPosition}
                        onClick={drag.reset}
                      />
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </PopoverAnchor>
      </div>
      <PopoverContent
        side={drag.placement.side}
        align={drag.placement.align}
        sideOffset={14}
        collisionPadding={16}
        ariaLabel={panel === 'summary' ? labels.summary : panelTitles[panel]}>
        <div ref={popoverRef} className='relative'>
          <section
            className='flex flex-col gap-medium padding-large scroll-y shadow-transient-high bg-surface-100 content-emphasis radius-large stroke-thin stroke-default'
            style={panelStyle}>
            <div className='flex items-center justify-between gap-medium'>
              <div className='flex items-center gap-small min-width-0'>
                {panel !== 'summary' ? (
                  <IconButton
                    icon='icon-regular-chevron-large-left'
                    size='XSmall'
                    variant='Utility'
                    ariaLabel={labels.back}
                    onClick={openSummary}
                  />
                ) : (
                  <Badge label={priority} variant={priorityVariant} shape='Box' />
                )}
                <h2 ref={headingRef} tabIndex={-1} className='text-title-large'>
                  {panel === 'summary' ? name : panelTitles[panel]}
                </h2>
                {panel === 'flags' && (
                  <Badge
                    label={flagItems.length.toLocaleString()}
                    variant='Neutral'
                    size='XSmall'
                  />
                )}
              </div>
              <PopoverClose asChild>
                <IconButton
                  icon='icon-regular-x-small'
                  size='XSmall'
                  variant='Utility'
                  ariaLabel={labels.close}
                />
              </PopoverClose>
            </div>
            {panelHints[panel] !== undefined && (
              <div className='flex items-center gap-small text-caption-medium content-default'>
                <Icon name='icon-regular-circle-i' size='Small' className='content-muted' />
                <span>{panelHints[panel]}</span>
              </div>
            )}
            {panel === 'summary' && (
              <SummaryPanel
                route={route}
                version={version}
                codeowners={codeowners}
                rosId={rosId}
                rosTeams={rosTeams}
                links={links}
                metrics={metrics}
                metricsSource={metricsSource}
                flags={flags}
                overridden={overridden}
                onOpenFlags={openFlags}
              />
            )}
            {panel === 'flags' && flags && <FlagsPanel flags={flags} />}
            {panel === 'mrRouter' && mrRouter && (
              <MrRouterPanel current={mrRouterName} setEnvName={mrRouter.setEnvName} />
            )}
          </section>
          <span ref={pointerRef} aria-hidden='true' style={pointerStyle} />
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default DevToolbar;
