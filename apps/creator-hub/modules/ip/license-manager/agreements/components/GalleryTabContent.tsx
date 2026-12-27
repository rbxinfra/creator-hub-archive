import type { CSSProperties, FunctionComponent } from 'react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AgreementCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, CircularProgress, Typography } from '@rbx/ui';
import type { UniverseResponse } from '@modules/clients/develop';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { useNeutralIpSnackbar } from '../../../hooks/useIpSnackbar';
import { EXTERNAL_EXPERIENCE_HREF } from '../../urls';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
} from '../../utils/logger';
import MatchDetailsTabs from '../enums/MatchDetailsTabs';
import { useAssetImageUrlsQuery } from '../hooks/useAssetImageUrlsQuery';
import { useGetPlacefileImagesQuery } from '../hooks/useGetPlacefileImagesQuery';
import {
  getExperiencePreviewAnalyticsContext,
  logExperiencePreviewEvent,
} from '../utils/experiencePreviewAnalytics';
import GalleryScreenshotCell from './GalleryScreenshotCell';
import type { InspectorImage } from './ImageInspector';
import ImageInspector from './ImageInspector';

const CELL_WIDTH = 184;
// Cells are 4:3 (`aspect-4-3` in GalleryScreenshotCell), so a row is three quarters of a column.
const CELL_HEIGHT = (CELL_WIDTH * 3) / 4;
const OVERSCAN_ROWS = 2;
// Cells mounted before the grid is first measured (the measuring layout effect runs before paint).
const INITIAL_WINDOW_CELLS = 24;
// Asset delivery returns signed CDN URLs whose tokens expire, and windowing plus `loading=lazy` defer a
// screenshot's first fetch until it nears view, possibly past that expiry. So a screenshot that fails
// on a URL at least this old re-resolves the URLs, at most once per this interval (one failing within
// it, or that re-resolve failing, re-resolves them when it ends). One that fails on a younger URL is
// broken for some other reason and never triggers a refresh.
const IMAGE_URL_REFRESH_MIN_AGE_MS = 60_000;
// `relative` anchors the focused cell when it is kept mounted outside the window (see `mountedCells`).
const galleryGridClassName = 'relative grid gap-medium items-start [overflow-anchor:none]';
const galleryGridTemplateColumns = `repeat(auto-fill,${CELL_WIDTH}px)`;
const EMPTY_STATE_CLASS =
  'grow flex flex-col justify-center items-center gap-large min-height-[480px] padding-x-medium';
const EMPTY_STATE_TITLE_CLASS = 'text-heading-medium content-emphasis margin-none max-width-[28ch]';
const EMPTY_STATE_TEXT_CLASS = 'flex flex-col items-center text-align-x-center gap-small';
const EMPTY_STATE_ICON_CLASS = 'content-emphasis width-[80px] height-[80px]';
const LOADING_STATE_CLASS = 'grow flex justify-center items-center min-height-[480px]';

interface GalleryCell {
  key: string;
  src: string;
  assetId: number;
}

// The slice of rows mounted around the viewport, with spacer heights standing in for the rest.
interface GridWindow {
  start: number;
  end: number;
  before: number;
  after: number;
  columns: number;
  columnPitch: number;
  rowPitch: number;
  /** Key of the cell holding focus when the window was measured, if any. */
  focusedKey: string | null;
}

const INITIAL_GRID_WINDOW: GridWindow = {
  start: 0,
  end: INITIAL_WINDOW_CELLS,
  before: 0,
  after: 0,
  columns: 1,
  columnPitch: CELL_WIDTH,
  rowPitch: CELL_HEIGHT,
  focusedKey: null,
};

const isSameGridWindow = (a: GridWindow, b: GridWindow) =>
  a.start === b.start &&
  a.end === b.end &&
  a.before === b.before &&
  a.after === b.after &&
  a.columns === b.columns &&
  a.columnPitch === b.columnPitch &&
  a.rowPitch === b.rowPitch &&
  a.focusedKey === b.focusedKey;

interface GalleryTabContentProps {
  candidate: AgreementCandidateResponse;
  universe: UniverseResponse;
}

/**
 * Gallery tab content for the experience preview page: a header showing the (selected/total) image
 * count and Inspect/Clear actions, plus a grid of the detected screenshots. Each cell can be toggled
 * via a hover-revealed checkbox; selections persist and are stored in the order clicked so a
 * downstream inspector can honor that order. When no screenshots resolve, an empty state is shown.
 */
const GalleryTabContent: FunctionComponent<GalleryTabContentProps> = ({ candidate, universe }) => {
  const { translate } = useTranslation();
  const enqueueNeutralSnackbar = useNeutralIpSnackbar();
  const { logEvent } = useLicenseManagerLogger();
  const analyticsContext = useMemo(
    () => getExperiencePreviewAnalyticsContext(candidate),
    [candidate],
  );

  const inspectorTitle = universe.name?.trim() ? universe.name : '';
  const inspectorRootPlaceId =
    universe.rootPlaceId != null && universe.rootPlaceId > 0 ? universe.rootPlaceId : undefined;
  const inspectorHref =
    inspectorRootPlaceId != null ? EXTERNAL_EXPERIENCE_HREF(inspectorRootPlaceId) : undefined;

  const placefileImagesQuery = useGetPlacefileImagesQuery({
    agreementCandidateId: candidate.id ?? undefined,
    enabled: true,
  });
  const placefileAssetIds = placefileImagesQuery.data ?? [];
  const imageUrlsQuery = useAssetImageUrlsQuery(placefileAssetIds);

  // Show a spinner until we know the actual resolvable screenshot URLs. The detected asset-id count
  // can over-count (moderated assets don't resolve to a URL), so we can't render an accurate grid
  // until resolution finishes. Once resolved, each tile shows its own skeleton until the image loads.
  const isLoading =
    placefileImagesQuery.isLoading || (placefileAssetIds.length > 0 && imageUrlsQuery.isLoading);

  // Resolve detected asset ids to loadable URLs (moderated assets won't resolve and are dropped),
  // preserving asset-id order. Each cell keeps its (stable) asset id so a screenshot can be referenced
  // by id in shareable deep links, independent of grid position or the (signed/expiring) image URL.
  // Keyed on the stable query-data references so the grid only recomputes when the data changes. Cell
  // keys come from the detected position, not the resolved one, so a URL refresh that resolves a
  // different set of assets doesn't shift the keys a selection is stored under.
  const cells = useMemo<GalleryCell[]>(() => {
    const assetIds = placefileImagesQuery.data ?? [];
    const urlsByAssetId = imageUrlsQuery.data;
    return assetIds
      .map((assetId, index) => ({
        key: `real-${index}`,
        assetId,
        src: urlsByAssetId?.get(assetId),
      }))
      .filter((cell): cell is GalleryCell => Boolean(cell.src));
  }, [placefileImagesQuery.data, imageUrlsQuery.data]);
  const cellsByKey = useMemo(() => new Map(cells.map((cell) => [cell.key, cell])), [cells]);

  const { refetch: refetchImageUrls, dataUpdatedAt: imageUrlsUpdatedAt } = imageUrlsQuery;
  // Keys of screenshots that failed on a URL too young to have expired.
  const brokenImageKeysRef = useRef(new Set<string>());
  // When the last refresh started, whether or not it succeeded: a failed refresh leaves
  // `dataUpdatedAt` as it was.
  const lastRefreshStartedAtRef = useRef(0);
  // The refresh deferred to the end of the interval, and the `dataUpdatedAt` it checks when it fires.
  const trailingRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const imageUrlsUpdatedAtRef = useRef(imageUrlsUpdatedAt);
  // So a refresh failing after unmount doesn't defer another.
  const isMountedRef = useRef(false);
  useLayoutEffect(() => {
    imageUrlsUpdatedAtRef.current = imageUrlsUpdatedAt;
  }, [imageUrlsUpdatedAt]);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimeout(trailingRefreshTimerRef.current);
    };
  }, []);
  const refreshImageUrls = useCallback(
    (key: string) => {
      const brokenImageKeys = brokenImageKeysRef.current;
      const now = Date.now();
      if (brokenImageKeys.has(key)) {
        return;
      }
      if (now - imageUrlsUpdatedAt < IMAGE_URL_REFRESH_MIN_AGE_MS) {
        brokenImageKeys.add(key);
        return;
      }
      const startRefresh = () => {
        lastRefreshStartedAtRef.current = Date.now();
        return refetchImageUrls({ cancelRefetch: false });
      };
      // The browser won't report a screenshot failing again on the same URL, so one refresh when the
      // interval ends covers every screenshot failing within it, unless a refresh has replaced the
      // URLs by then. That refresh failing defers no other, so a failing asset delivery isn't polled.
      const refreshWhenIntervalEnds = () => {
        trailingRefreshTimerRef.current ??= setTimeout(
          () => {
            trailingRefreshTimerRef.current = undefined;
            if (imageUrlsUpdatedAtRef.current === imageUrlsUpdatedAt) {
              void startRefresh();
            }
          },
          lastRefreshStartedAtRef.current + IMAGE_URL_REFRESH_MIN_AGE_MS - Date.now(),
        );
      };
      // One refresh covers a row of expired screenshots failing together, and while asset delivery
      // is failing, the rows scrolled to don't each start another batch. A broken screenshot fails
      // again on its refreshed URL and is marked broken above.
      if (now - lastRefreshStartedAtRef.current < IMAGE_URL_REFRESH_MIN_AGE_MS) {
        refreshWhenIntervalEnds();
        return;
      }
      // Failing, this refresh is retried when the interval ends: nothing else may fail within it, and
      // the refresh run when it ends joins this one if it is still in flight.
      void startRefresh().then(({ isError }) => {
        if (isError && isMountedRef.current) {
          refreshWhenIntervalEnds();
        }
      });
    },
    [imageUrlsUpdatedAt, refetchImageUrls],
  );
  const totalCount = cells.length;
  const gridRef = useRef<HTMLDivElement>(null);
  const [gridWindow, setGridWindow] = useState(INITIAL_GRID_WINDOW);

  // A layout effect, so the first painted grid already has the measured rows and spacers.
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) {
      return undefined;
    }

    const updateWindow = () => {
      const rect = grid.getBoundingClientRect();
      const style = window.getComputedStyle(grid);
      const columnGap = parseFloat(style.columnGap) || 0;
      const rowGap = parseFloat(style.rowGap) || 0;
      const columnPitch = CELL_WIDTH + columnGap;
      const columns = Math.max(1, Math.floor((rect.width + columnGap) / columnPitch));
      const rowPitch = CELL_HEIGHT + rowGap;
      const rows = Math.ceil(totalCount / columns);
      const first = Math.min(
        rows - 1,
        Math.max(0, Math.floor(-rect.top / rowPitch) - OVERSCAN_ROWS),
      );
      const last = Math.min(
        rows,
        Math.max(first + 1, Math.ceil((window.innerHeight - rect.top) / rowPitch) + OVERSCAN_ROWS),
      );
      // Every window change is computed here before it can unmount a cell, so a focused cell is
      // still in the DOM to be found.
      const focusedCell = document.activeElement?.closest<HTMLElement>('[data-cell-key]');
      const next: GridWindow = {
        start: first * columns,
        end: last * columns,
        before: first * rowPitch,
        after: (rows - last) * rowPitch,
        columns,
        columnPitch,
        rowPitch,
        focusedKey:
          focusedCell && grid.contains(focusedCell) ? (focusedCell.dataset.cellKey ?? null) : null,
      };
      setGridWindow((previous) => (isSameGridWindow(previous, next) ? previous : next));
    };

    updateWindow();
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updateWindow);
    observer?.observe(grid);
    window.addEventListener('resize', updateWindow);
    window.addEventListener('scroll', updateWindow, { capture: true, passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateWindow);
      window.removeEventListener('scroll', updateWindow, true);
    };
  }, [isLoading, totalCount]);

  // The windowed cells, plus the focused one if it has scrolled out of the window, so scrolling away
  // (PageDown, End, the wheel) or a resize never unmounts it and drops keyboard focus to the page. It
  // keeps its index order among the windowed cells, so React never moves (and so blurs) its node, and
  // is absolutely positioned at its own grid slot, so it doesn't take a slot from the window.
  const { mountedCells, detachedCellStyle } = useMemo(() => {
    const { start, end, columns, columnPitch, rowPitch, focusedKey } = gridWindow;
    const windowedCells = cells.slice(start, end);
    const focusedIndex =
      focusedKey === null ? -1 : cells.findIndex((cell) => cell.key === focusedKey);
    if (focusedIndex < 0 || (focusedIndex >= start && focusedIndex < end)) {
      return { mountedCells: windowedCells, detachedCellStyle: undefined };
    }
    const style: CSSProperties = {
      position: 'absolute',
      top: Math.floor(focusedIndex / columns) * rowPitch,
      insetInlineStart: (focusedIndex % columns) * columnPitch,
      width: CELL_WIDTH,
    };
    return {
      mountedCells:
        focusedIndex < start
          ? [cells[focusedIndex], ...windowedCells]
          : [...windowedCells, cells[focusedIndex]],
      detachedCellStyle: style,
    };
  }, [cells, gridWindow]);

  // Selected cell keys stored in the order clicked (not sorted) so a downstream inspector view can
  // present the selection in that same order.
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  // A URL refresh can stop resolving a selected screenshot, so only selections still in the grid count.
  const currentSelectedKeys = useMemo(
    () => selectedKeys.filter((key) => cellsByKey.has(key)),
    [cellsByKey, selectedKeys],
  );
  // Membership lookup for the grid, so rendering N cells stays linear in N.
  const selectedKeySet = useMemo(() => new Set(currentSelectedKeys), [currentSelectedKeys]);
  const selectedCount = currentSelectedKeys.length;
  const hasSelection = selectedCount > 0;

  const toggleSelection = useCallback((key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((selectedKey) => selectedKey !== key) : [...prev, key],
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedKeys([]);
  }, []);

  // Deep link: `?tab=Gallery&inspect=<assetId>` opens the inspector on just that screenshot once the
  // grid resolves.
  const [inspectQueryParams, setInspectQueryParams] = useQueryParams(['inspect', 'inspectRef']);
  const rawInspect = inspectQueryParams.inspect;
  const inspectAssetIdParam = Array.isArray(rawInspect) ? rawInspect[0] : (rawInspect ?? undefined);
  const rawInspectRef = inspectQueryParams.inspectRef;
  const inspectRefParam = Array.isArray(rawInspectRef)
    ? rawInspectRef[0]
    : (rawInspectRef ?? undefined);
  const [initialInspectRefParam] = useState(inspectRefParam);

  // Button-initiated inspector: holds the ordered snapshot (all/selected) taken when it was opened.
  const [inspectorImages, setInspectorImages] = useState<InspectorImage[] | null>(null);
  const [initialInspectorIndex, setInitialInspectorIndex] = useState(0);
  // A valid `?inspect=<assetId>` shows just that screenshot. Derived in render (not stored via an
  // effect) so opening from a deep link doesn't require a setState-in-effect.
  const deepLinkImages = useMemo<InspectorImage[] | null>(() => {
    if (!inspectAssetIdParam || isLoading) {
      return null;
    }
    const matchingCell = cells.find((cell) => String(cell.assetId) === inspectAssetIdParam);
    return matchingCell ? [matchingCell] : null;
  }, [cells, inspectAssetIdParam, isLoading]);
  // The inspector keeps the screenshots it was opened with, but takes each one's current URL, so a
  // refresh from `refreshImageUrls` reaches its stage image and thumbnails too.
  const currentInspectorImages = useMemo(() => {
    if (!inspectorImages) {
      return null;
    }
    return inspectorImages.map((image) => cellsByKey.get(image.key) ?? image);
  }, [cellsByKey, inspectorImages]);
  const activeInspectorImages = currentInspectorImages ?? deepLinkImages;
  const isInspectorOpen = activeInspectorImages !== null;

  const hasHandledDeepLink = useRef(false);
  useEffect(() => {
    if (!deepLinkImages || hasHandledDeepLink.current) {
      return;
    }
    hasHandledDeepLink.current = true;
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerImpressionEvent.ExperiencePreviewPageVisitImpressionEvent,
      { ...analyticsContext, source: 'imageDeepLink', assetId: inspectAssetIdParam ?? '' },
    );
    if (initialInspectRefParam) {
      setInspectQueryParams({ inspectRef: null }, { skipHistory: true });
    }
  }, [
    deepLinkImages,
    initialInspectRefParam,
    logEvent,
    analyticsContext,
    inspectAssetIdParam,
    setInspectQueryParams,
  ]);
  // Also drop the `inspect` param on close so a deep-linked view doesn't persist in the URL (a refresh
  // then lands on the gallery instead of reopening the inspector). No-ops when the param is absent.
  const closeInspector = useCallback(() => {
    setInspectorImages(null);
    setInspectQueryParams({ inspect: null }, { skipHistory: true });
  }, [setInspectQueryParams]);

  // Images to inspect from the header button, ordered to match what the user asked for: all screenshots
  // in grid order, or — when a selection exists — only the selected ones in the order they were clicked.
  const orderedInspectorImages = useMemo(() => {
    if (currentSelectedKeys.length === 0) {
      return cells;
    }
    return currentSelectedKeys
      .map((key) => cellsByKey.get(key))
      .filter((cell): cell is GalleryCell => cell != null);
  }, [cells, cellsByKey, currentSelectedKeys]);

  const openInspector = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperiencePreviewInspectButtonClickEvent,
      analyticsContext,
    );
    setInitialInspectorIndex(0);
    setInspectorImages(orderedInspectorImages);
  }, [orderedInspectorImages, logEvent, analyticsContext]);

  // Takes the cell key rather than the grid index so it stays referentially stable across renders, which
  // is what keeps a click on one cell from re-rendering all of them.
  const openInspectorAtKey = useCallback(
    (key: string) => {
      logExperiencePreviewEvent(
        logEvent,
        LicenseManagerClickEvent.ExperiencePreviewImageClickEvent,
        { ...analyticsContext, source: 'gallery' },
      );
      setInitialInspectorIndex(cells.findIndex((cell) => cell.key === key));
      setInspectorImages(cells);
    },
    [cells, logEvent, analyticsContext],
  );

  const getShareUrl = useCallback((image: InspectorImage) => {
    if (typeof window === 'undefined') {
      return '';
    }
    const params = new URLSearchParams();
    params.set('tab', MatchDetailsTabs.Gallery);
    params.set('inspect', String(image.assetId));
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  }, []);

  const screenshotUnavailableLabel = translate('Label.ScreenshotNoLongerAvailable');
  const notifyScreenshotUnavailable = useCallback(
    () => enqueueNeutralSnackbar(screenshotUnavailableLabel),
    [enqueueNeutralSnackbar, screenshotUnavailableLabel],
  );

  const linkCopiedLabel = translate('Label.LinkCopied');
  const handleLinkCopied = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperiencePreviewCopyImageLinkClickEvent,
      analyticsContext,
    );
    enqueueNeutralSnackbar(linkCopiedLabel);
  }, [logEvent, analyticsContext, enqueueNeutralSnackbar, linkCopiedLabel]);

  // An unresolvable `?inspect=<assetId>` (once data has settled) can't be shown: surface a popup and
  // drop the param so a refresh stays on the gallery. Only side effects here (toast + URL change, no
  // React state), and the ref makes it fire once per bad id.
  const notifiedUnavailableAssetIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!inspectAssetIdParam || isLoading) {
      return;
    }
    if (notifiedUnavailableAssetIdRef.current === inspectAssetIdParam) {
      return;
    }
    const matchingCell = cells.find((cell) => String(cell.assetId) === inspectAssetIdParam);
    if (matchingCell) {
      return;
    }
    notifiedUnavailableAssetIdRef.current = inspectAssetIdParam;
    notifyScreenshotUnavailable();
    setInspectQueryParams({ inspect: null }, { skipHistory: true });
  }, [cells, inspectAssetIdParam, isLoading, notifyScreenshotUnavailable, setInspectQueryParams]);

  let imageCountLabel: string;
  if (hasSelection) {
    imageCountLabel = translate('Label.GallerySelectedImageCount', {
      selected: String(selectedCount),
      total: String(totalCount),
    });
  } else if (totalCount === 1) {
    imageCountLabel = translate('Label.GalleryImageCountSingular');
  } else {
    imageCountLabel = translate('Label.GalleryImageCount', { count: String(totalCount) });
  }

  const inspectLabel = hasSelection
    ? translate('Action.InspectScreenshots')
    : translate('Action.InspectAllScreenshots');

  const clearSelectionLabel = translate('Action.ClearSelection');
  const toggleSelectionLabel = translate('Action.SelectScreenshot');
  const viewScreenshotLabel = translate('Action.ViewScreenshot');

  if (isLoading) {
    return (
      <div className={LOADING_STATE_CLASS}>
        <CircularProgress />
      </div>
    );
  }

  if (totalCount === 0) {
    const emptyStateTitle = translate('Label.GalleryImagesUnavailableTitle');
    const emptyStateDescription = translate('Label.GalleryImagesUnavailableDescription');

    return (
      <div className={EMPTY_STATE_CLASS} data-testid='gallery-empty-state'>
        <Icon name='icon-regular-triangle-exclamation' className={EMPTY_STATE_ICON_CLASS} />
        <div className={EMPTY_STATE_TEXT_CLASS}>
          <Typography className={EMPTY_STATE_TITLE_CLASS}>{emptyStateTitle}</Typography>
          <Typography className='text-body-medium content-muted margin-none'>
            {emptyStateDescription}
          </Typography>
        </div>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex justify-between items-center gap-medium'>
        <Typography
          className='text-body-large content-muted margin-none'
          data-testid='gallery-image-count'>
          {imageCountLabel}
        </Typography>
        <div className='flex items-center gap-small'>
          <Button
            variant='contained'
            color='secondary'
            onClick={openInspector}
            data-testid='gallery-inspect-button'>
            {inspectLabel}
          </Button>
          {hasSelection && (
            <Button
              variant='text'
              color='secondary'
              onClick={clearSelection}
              data-testid='gallery-clear-selection-button'>
              {clearSelectionLabel}
            </Button>
          )}
        </div>
      </div>

      <div
        ref={gridRef}
        className={galleryGridClassName}
        style={{
          gridTemplateColumns: galleryGridTemplateColumns,
          paddingTop: gridWindow.before,
          paddingBottom: gridWindow.after,
        }}>
        {mountedCells.map((cell) => (
          <GalleryScreenshotCell
            key={cell.key}
            cellKey={cell.key}
            style={cell.key === gridWindow.focusedKey ? detachedCellStyle : undefined}
            src={cell.src}
            isSelected={selectedKeySet.has(cell.key)}
            inspectLabel={viewScreenshotLabel}
            toggleSelectionLabel={toggleSelectionLabel}
            onInspect={openInspectorAtKey}
            onToggleSelection={toggleSelection}
            onImageError={refreshImageUrls}
          />
        ))}
      </div>

      {isInspectorOpen && activeInspectorImages && (
        <ImageInspector
          images={activeInspectorImages}
          title={inspectorTitle}
          experienceHref={inspectorHref}
          getShareUrl={getShareUrl}
          onLinkCopied={handleLinkCopied}
          onClose={closeInspector}
          onImageError={refreshImageUrls}
          initialIndex={initialInspectorIndex}
        />
      )}
    </div>
  );
};

export default GalleryTabContent;
