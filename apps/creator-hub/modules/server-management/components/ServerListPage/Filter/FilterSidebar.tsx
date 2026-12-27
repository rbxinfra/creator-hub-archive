import type { FunctionComponent } from 'react';
import { useState, useCallback, useMemo, useRef, useEffect, memo } from 'react';
import {
  Alert,
  Button,
  Divider,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ButtonGroup, Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { GameServerFilters } from '../../../types/GameServerControls';
import { isFilterRestartViable } from '../../../utils/FilterUtils';
import {
  ACTIVE_ONLY_SERVER_STATUS_FILTER,
  areNoServerStatusesSelected,
} from '../../../utils/serverStatus';
import DropdownSection from './filters/DropdownSection';
import NumberRangeSection from './filters/NumberRangeSection';
import ServerRegionSection from './filters/ServerRegionSection';
import ServerStatusSection from './filters/ServerStatusSection';
import ServerTypeSection from './filters/ServerTypeSection';
import useFilterSidebarStyles from './FilterSidebar.styles';

export type RangeBounds = {
  frameRate: { min: number; max: number };
  memoryUsed: { min: number; max: number };
  occupancy: { min: number; max: number };
};

export interface SidebarProps {
  onOpenChange: (open: boolean) => void;
  setFilters: (filters: GameServerFilters) => void;
  open?: boolean;
  placeName?: string;
  existingFilters?: GameServerFilters;
  validPlaceVersions?: string[];
  validEngineVersions?: string[];
  validServerRegions?: string[];
  showServerRegion?: boolean;
  rangeBounds?: RangeBounds;
  showShutdownServers?: boolean;
}

export const defaultFilters: GameServerFilters = {
  placeVersion: [],
  engineVersion: [],
  serverRegion: [],
  serverType: {
    public: true,
    reserved: true,
    vip: true,
    teamCreate: true,
    teamTest: true,
  },
  // active-only keeps list queries off the combined active+shutdown path
  serverStatus: {
    ...ACTIVE_ONLY_SERVER_STATUS_FILTER,
  },
  frameRate: { min: undefined, max: undefined },
  memoryUsed: { min: undefined, max: undefined },
  occupancy: { min: undefined, max: undefined },
};

const EMPTY_OPTIONS: string[] = [];

const defaultBounds: RangeBounds = {
  frameRate: { min: 0, max: 60 },
  memoryUsed: { min: 0, max: 8000 },
  occupancy: { min: 0, max: 200 },
};

const FilterSidebar: FunctionComponent<SidebarProps> = ({
  onOpenChange,
  setFilters,
  open: sidebarOpen,
  placeName,
  existingFilters,
  validPlaceVersions,
  validEngineVersions,
  validServerRegions,
  showServerRegion = true,
  rangeBounds = defaultBounds,
  showShutdownServers = false,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const serverRegionFilterLabel = tPendingTranslation(
    'Region',
    'Filter sidebar label for the server region (metro) dropdown on the game server list.',
    translationKey('ServerListTable.Filter.ServerRegion', TranslationNamespace.ServerManagement),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );
  const { classes } = useFilterSidebarStyles();

  const { description, descriptionContainer, filterBody, filterActions } = classes;

  const [draftFilters, setDraftFilters] = useState<GameServerFilters>(
    existingFilters ?? defaultFilters,
  );
  const [invalidInputs, setInvalidInputs] = useState<boolean[]>([]);
  const [wasOpen, setWasOpen] = useState(Boolean(sidebarOpen));
  const pendingApplyRef = useRef<GameServerFilters | null>(null);
  const focusRestoreRef = useRef<HTMLElement | null>(null);
  const noServerStatusesSelected =
    showShutdownServers && areNoServerStatusesSelected(draftFilters.serverStatus);
  const noServerTypesSelected = Object.values(draftFilters.serverType).every((v) => !v);

  // hydrate draft when the sheet opens (render-time; keep focus capture in an effect)
  if (Boolean(sidebarOpen) !== wasOpen) {
    setWasOpen(Boolean(sidebarOpen));
    if (sidebarOpen) {
      setDraftFilters(existingFilters ?? defaultFilters);
      setInvalidInputs([]);
    }
  }

  if (!showServerRegion && draftFilters.serverRegion.length) {
    setDraftFilters({ ...draftFilters, serverRegion: [] });
  }

  const setInvalidInput = useCallback(
    (index: number) => {
      return (error: boolean) => {
        setInvalidInputs((prev) => {
          const newInvalidInputs = [...prev];
          newInvalidInputs[index] = error;
          return newInvalidInputs;
        });
      };
    },
    [setInvalidInputs],
  );

  const setFilterField = useCallback(
    <K extends keyof GameServerFilters>(key: K) =>
      (value: GameServerFilters[K]) => {
        setDraftFilters((prev) => ({ ...prev, [key]: value }));
      },
    [],
  );

  const setServerRegion = useMemo(() => setFilterField('serverRegion'), [setFilterField]);
  const setFrameRate = useMemo(() => setFilterField('frameRate'), [setFilterField]);
  const setMemoryUsed = useMemo(() => setFilterField('memoryUsed'), [setFilterField]);
  const setOccupancy = useMemo(() => setFilterField('occupancy'), [setFilterField]);

  const invalidFrameRate = useMemo(() => setInvalidInput(1), [setInvalidInput]);
  const invalidMemoryUsed = useMemo(() => setInvalidInput(2), [setInvalidInput]);
  const invalidOccupancy = useMemo(() => setInvalidInput(3), [setInvalidInput]);

  const resetFilters = useCallback(() => {
    setDraftFilters(defaultFilters);
    setFilters(defaultFilters);
    setInvalidInputs([]);
  }, [setDraftFilters, setFilters]);

  useEffect(() => {
    if (!sidebarOpen) {
      return;
    }
    focusRestoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, [sidebarOpen]);

  const commitPendingApply = useCallback(() => {
    const next = pendingApplyRef.current;
    if (!next) {
      return;
    }
    pendingApplyRef.current = null;
    setFilters(showServerRegion ? next : { ...next, serverRegion: [] });
  }, [setFilters, showServerRegion]);

  const restoreFocusAfterClose = useCallback(() => {
    const el = focusRestoreRef.current;
    focusRestoreRef.current = null;
    // after apply commit + portal teardown so we don't refocus mid-exit (sheet flash)
    requestAnimationFrame(() => {
      el?.focus?.();
    });
  }, []);

  // jsdom may skip close-autofocus; commit once portal is gone
  useEffect(() => {
    if (sidebarOpen || !pendingApplyRef.current) {
      return undefined;
    }
    const tryCommit = () => {
      if (!pendingApplyRef.current) {
        return;
      }
      if (document.querySelector('[data-testid="fui-base-sheet-content"]')) {
        return;
      }
      commitPendingApply();
    };
    tryCommit();
    const observer = new MutationObserver(tryCommit);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [sidebarOpen, commitPendingApply]);

  const toggleSidebar = useCallback(
    (open: boolean) => {
      onOpenChange(open);
    },
    [onOpenChange],
  );

  const onApply = useCallback(() => {
    if (noServerStatusesSelected || noServerTypesSelected) {
      return;
    }
    pendingApplyRef.current = draftFilters;
    onOpenChange(false);
  }, [draftFilters, noServerStatusesSelected, noServerTypesSelected, onOpenChange]);

  return (
    <SheetRoot onOpenChange={toggleSidebar} open={sidebarOpen}>
      <SheetContent
        largeScreenVariant='side'
        onCloseAutoFocus={(event) => {
          // keep focus from jumping to the filter button mid-teardown
          event.preventDefault();
          commitPendingApply();
          restoreFocusAfterClose();
        }}>
        <SheetTitle>{translate('Heading.ServerListTable.Filter')}</SheetTitle>
        <Grid container direction='column' className={descriptionContainer}>
          <SheetDescription>
            <Grid container direction='row' className={description}>
              <Grid item container direction='column'>
                <Typography variant='h6'>
                  {translate('ServerListTable.Filter.PlacePrefix')}
                </Typography>
                <Typography>{placeName}</Typography>
              </Grid>
              <Grid item>
                <Button variant='Standard' size='Small' onClick={resetFilters}>
                  {translate('ServerListTable.Filter.Button.ResetFilters')}
                </Button>
              </Grid>
            </Grid>
          </SheetDescription>
          <Divider />
        </Grid>
        <SheetBody className={filterBody}>
          <DropdownSection
            label={translate('ServerListTable.Filter.PlaceVersion')}
            options={validPlaceVersions ?? []}
            displayFormatter={(option) => `v${option}`}
            setValue={setFilterField('placeVersion')}
            currentValue={draftFilters.placeVersion}
          />
          <Divider />
          <DropdownSection
            label={translate('ServerListTable.Filter.EngineVersion')}
            options={validEngineVersions ?? []}
            setValue={setFilterField('engineVersion')}
            currentValue={draftFilters.engineVersion}
          />
          {showServerRegion && (
            <ServerRegionSection
              label={serverRegionFilterLabel}
              options={validServerRegions ?? EMPTY_OPTIONS}
              onChange={setServerRegion}
              value={draftFilters.serverRegion}
            />
          )}
          <ServerTypeSection
            setServerType={setFilterField('serverType')}
            currentType={draftFilters.serverType}
          />
          {showShutdownServers && (
            <>
              <Divider />
              <ServerStatusSection
                setServerStatus={setFilterField('serverStatus')}
                currentStatus={draftFilters.serverStatus}
              />
            </>
          )}
          <Divider />
          <NumberRangeSection
            label={translate('ServerListTable.Filter.FrameRate')}
            setRange={setFrameRate}
            currentRange={draftFilters.frameRate}
            isInvalid={invalidFrameRate}
            placeholderBounds={rangeBounds.frameRate}
            integerOnly
          />
          <Divider />
          <NumberRangeSection
            label={translate('ServerListTable.Filter.MemoryUsed')}
            setRange={setMemoryUsed}
            currentRange={draftFilters.memoryUsed}
            isInvalid={invalidMemoryUsed}
            placeholderBounds={rangeBounds.memoryUsed}
          />
          <Divider />
          <NumberRangeSection
            label={translate('ServerListTable.Filter.Occupancy')}
            setRange={setOccupancy}
            currentRange={draftFilters.occupancy}
            isInvalid={invalidOccupancy}
            placeholderBounds={rangeBounds.occupancy}
            integerOnly
          />
        </SheetBody>
        <SheetActions>
          {!isFilterRestartViable(draftFilters, validPlaceVersions) && (
            <Alert
              severity='Warning'
              variant='Feedback'
              hasCloseAffordance={false}
              className='margin-bottom-small'>
              <span>{translate('ServerListTable.Filter.RestartRestrction.Tooltip')}</span>
            </Alert>
          )}
          <ButtonGroup fullWidth className={filterActions}>
            <Button
              variant='Emphasis'
              onClick={onApply}
              isDisabled={
                invalidInputs.includes(true) || noServerStatusesSelected || noServerTypesSelected
              }>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Save')}
            </Button>
            <Button variant='Standard' onClick={() => toggleSidebar(false)}>
              {translate('ServerListTable.Filter.Button.Cancel')}
            </Button>
          </ButtonGroup>
        </SheetActions>
      </SheetContent>
    </SheetRoot>
  );
};

// while closed, ignore parent filter/table prop churn so Radix exit animation isn't restarted
function areFilterSidebarPropsEqual(prev: SidebarProps, next: SidebarProps): boolean {
  if (Boolean(prev.open) !== Boolean(next.open)) {
    return false;
  }
  if (next.open) {
    return false;
  }
  return (
    prev.onOpenChange === next.onOpenChange &&
    prev.setFilters === next.setFilters &&
    prev.showShutdownServers === next.showShutdownServers
  );
}

export default memo(FilterSidebar, areFilterSidebarPropsEqual);
