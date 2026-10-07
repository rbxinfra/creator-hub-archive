import { type FC, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFlag } from '@rbx/flags';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  isRotraceMetricEnabled as isRotraceMetricEnabledFlag,
  isTelemetryMigrationEnabled as isTelemetryMigrationEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import { enableExperienceLaunchTimeChart } from '@generated/flags/gameEngineStreaming';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import getEnabledChartConfiguratorMetrics from '@modules/experience-analytics-shared/chartConfigurator/getEnabledChartConfiguratorMetrics';
import { customEventsMetric } from '@modules/experience-analytics-shared/components/chartConfigurator/useChartConfiguratorSourceSelection';
import {
  filterBarDimensionToQueryKey,
  type UIFilterChangeOptions,
  type UIFilterDimension,
} from '@modules/experience-analytics-shared/layout/ExperienceAnalyticsPageControlBar/filterUtils';
import DiscardChangesDialog from '@modules/miscellaneous/discard-dialog/DiscardChangesDialog';
import { useDiscardChangesPrompt } from '@modules/miscellaneous/discard-dialog/useDiscardChangesPrompt';
import CustomDashboardBreadcrumbRegistration from '../../components/CustomDashboardBreadcrumbRegistration';
import InternalSandboxBanner from '../../components/InternalSandboxBanner';
import {
  CustomDashboardNotAvailableError,
  CustomDashboardNotFoundError,
  CustomDashboardVersionConflictError,
} from '../../errors';
import { customDashboardQueryKeys } from '../../hooks/customDashboardsQueryConfig';
import { useDashboardCreateCap } from '../../hooks/useDashboardCreateCap';
import { useReconcileCapabilitiesOnWriteError } from '../../hooks/useReconcileCapabilitiesOnWriteError';
import {
  type UserDisplayNamesById,
  useUserDisplayNamesQuery,
} from '../../hooks/useUserDisplayNamesQuery';
import { getSummaryCards, withSummaryCards } from '../../layout/dashboardLayout';
import {
  useCustomDashboardActions,
  useCustomDashboardActionsResolved,
  useCustomDashboardLimits,
  useCustomDashboardService,
} from '../../service/CustomDashboardServiceProvider';
import {
  SummaryCardTitleSource,
  type CustomDashboardDocument,
  type CustomDashboardConfig,
  type SummaryCardTileConfig,
  type TileId,
} from '../../types';
import { createTileId } from '../../utils/createTileId';
import { createDuplicateDashboardNameSuffixes } from '../../utils/duplicateDashboardNameSuffixes';
import { resolveCreatedByDisplayName } from '../../utils/resolveCreatedByDisplayName';
import { buildDuplicateDashboardName } from '../../utils/suggestDefaultName';
import { validateCustomDashboardConfig } from '../../utils/validators';
import {
  attachDashboardIdToWorkingCopy,
  deleteEditorWorkingCopy,
  getEditorWorkingCopy,
  NEW_DASHBOARD_ROUTE_ID,
  updateEditorWorkingCopy,
  type EditorWorkingCopy,
} from '../../workingCopy/editorWorkingCopy';
import {
  buildSummaryCardTileFromEditor,
  customEventFiltersToMetricVariant,
  mergeMetricVariantIntoFilters,
  normalizeSummaryCardEditorAggregation,
  selectionsToMetricVariant,
} from '../chartEditor/chartTileDraft';
import AddSummaryCardDialog, {
  type AddSummaryCardDialogValue,
} from './components/AddSummaryCardDialog';
import EditConflictDialog from './components/EditConflictDialog';
import EditPageCanvas from './components/EditPageCanvas';
import EditPageHeaderStack from './components/EditPageHeaderStack';
import {
  getDashboardDraftSignature,
  isDashboardDraftDirty,
  type DashboardDraft,
} from './hooks/dashboardDraftState';
import useDashboardDocumentQuery from './hooks/useDashboardDocumentQuery';
import useDashboardEditHistory from './hooks/useDashboardEditHistory';
import { persistExistingDashboardUpdate } from './persistExistingDashboardUpdate';
import { resolveActiveSession } from './resolveActiveSession';
import { shouldPromptBeforeLeavingEditor } from './shouldPromptBeforeLeavingEditor';
import useEditPageTranslations from './useEditPageTranslations';

const EMPTY_USER_DISPLAY_NAMES: UserDisplayNamesById = new Map();

/**
 * Editor render-state machine: Loading / NotFound / NotAvailable / generic
 * error / Loaded. Sits inside `CustomDashboardsShell`.
 */
type EditPageContentProps = {
  readonly universeId: number;
  readonly dashboardId: string | undefined;
  readonly draftId: string | undefined;
  readonly onBackToManage: () => void;
  /** `tileId` is undefined for new chart tiles; special route ids select other editor modes. */
  readonly onOpenChartEditor: (
    tileId: string | undefined,
    draftId: string,
    targetRowIndex?: number,
  ) => void;
  readonly onOpenPreview: (draftId: string) => void;
  readonly onOpenView: (dashboardId: string) => void;
  /**
   * Called once a working session exists whose `draftId` isn't yet reflected in
   * the route. The page mirrors it into the URL (shallow) so a refetch or a
   * full reload can re-attach to the same in-memory session instead of
   * rebuilding one from the server config (which would drop in-progress edits).
   */
  readonly onDraftSessionReady?: (draftId: string) => void;
};

function isUIFilterDimension(dimension: string): dimension is UIFilterDimension {
  return dimension in filterBarDimensionToQueryKey;
}

const EditPageContent: FC<EditPageContentProps> = ({
  universeId,
  dashboardId,
  draftId,
  onBackToManage,
  onOpenChartEditor,
  onOpenPreview,
  onOpenView,
  onDraftSessionReady,
}) => {
  const t = useEditPageTranslations();
  const service = useCustomDashboardService();
  const actions = useCustomDashboardActions();
  const areActionsResolved = useCustomDashboardActionsResolved();
  const limits = useCustomDashboardLimits();
  const { maxSummaryCardsPerDashboard } = limits;
  const queryClient = useQueryClient();
  // Synchronous guard against a double-submit between the click and the
  // `isSaving` state flush; `isSaving` still drives the disabled UI.
  const publishInFlightRef = useRef(false);
  const editSessionVersionRef = useRef(new Map<string, number>());
  const isNewDashboard = dashboardId === NEW_DASHBOARD_ROUTE_ID;
  const persistedDashboardId = isNewDashboard ? undefined : dashboardId;
  const documentQuery = useDashboardDocumentQuery(universeId, persistedDashboardId);
  const persistedDocument = documentQuery.data ?? null;
  const [activeSessionState, setActiveSession] = useState<EditorWorkingCopy | null>(() =>
    getEditorWorkingCopy(draftId),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [editSessionVersionState, setEditSessionVersionState] = useState<{
    readonly draftId: string;
    readonly status: 'pending' | 'ready' | 'failed';
  } | null>(null);
  const [hydratedBaselineByDraftId, setHydratedBaselineByDraftId] = useState<{
    readonly draftId: string;
    readonly config: CustomDashboardConfig;
  } | null>(null);
  const reconcileCapabilities = useReconcileCapabilitiesOnWriteError(universeId);
  const [isConflictDialogOpen, setIsConflictDialogOpen] = useState(false);
  const [isCancelDiscardDialogOpen, setIsCancelDiscardDialogOpen] = useState(false);
  const [summaryCardDialogMode, setSummaryCardDialogMode] = useState<
    { readonly type: 'add' } | { readonly type: 'edit'; readonly tileId: TileId } | null
  >(null);
  const { ready: isRotraceMetricReady, value: isRotraceMetricEnabledValue } = useFlag(
    isRotraceMetricEnabledFlag,
    {
      universeId,
    },
  );
  const isRotraceMetricEnabled = isRotraceMetricReady && isRotraceMetricEnabledValue;
  const { ready: isTelemetryMigrationReady, value: isTelemetryMigrationEnabledValue } = useFlag(
    isTelemetryMigrationEnabledFlag,
    {
      universeId,
    },
  );
  const isTelemetryMigrationEnabled = isTelemetryMigrationReady && isTelemetryMigrationEnabledValue;
  const {
    ready: isExperienceLaunchTimeChartReady,
    value: isExperienceLaunchTimeChartEnabledValue,
  } = useFlag(enableExperienceLaunchTimeChart, { universeId });
  const isExperienceLaunchTimeChartEnabled =
    isExperienceLaunchTimeChartReady && isExperienceLaunchTimeChartEnabledValue;
  const allowedMetrics = useMemo(() => {
    const metrics = getEnabledChartConfiguratorMetrics({
      isExperienceLaunchTimeChartEnabled,
      isRotraceMetricEnabled,
      isTelemetryMigrationEnabled,
    });
    if (!metrics.includes(customEventsMetric)) {
      return [...metrics, customEventsMetric];
    }
    return metrics;
  }, [isExperienceLaunchTimeChartEnabled, isRotraceMetricEnabled, isTelemetryMigrationEnabled]);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const duplicateNameSuffixes = useMemo(
    () => createDuplicateDashboardNameSuffixes({ tPendingTranslation }),
    [tPendingTranslation],
  );
  const activeSession = resolveActiveSession({
    current: activeSessionState,
    draftId,
    isNewDashboard,
    persistedDocument,
  });
  if (activeSession !== activeSessionState) {
    setActiveSession(activeSession);
  }

  const persistedDraft = useMemo<DashboardDraft | null>(
    () =>
      activeSession
        ? {
            name: activeSession.name,
            config: activeSession.config,
          }
        : null,
    [activeSession],
  );
  const {
    draft: currentDraft,
    canUndo: canUndoDraft,
    canRedo: canRedoDraft,
    commitDraft,
    undoDraft,
    redoDraft,
  } = useDashboardEditHistory({
    historyKey: activeSession?.draftId ?? null,
    persistedDraft,
    limits,
  });

  const hydratedBaselineConfig =
    hydratedBaselineByDraftId !== null &&
    hydratedBaselineByDraftId.draftId === activeSession?.draftId
      ? hydratedBaselineByDraftId.config
      : null;
  const hasUnsavedChanges = useMemo(
    () =>
      isDashboardDraftDirty({
        currentDraft,
        isNewDashboard,
        persistedDraft: persistedDocument
          ? {
              name: persistedDocument.name,
              config: hydratedBaselineConfig ?? persistedDocument.config,
            }
          : null,
      }),
    [currentDraft, hydratedBaselineConfig, isNewDashboard, persistedDocument],
  );
  const shouldPromptForEditorRoute = useCallback(
    (url: string) => shouldPromptBeforeLeavingEditor(url, dashboardId),
    [dashboardId],
  );
  const {
    bypass: bypassUnsavedChangesPrompt,
    isOpen: isRouteDiscardDialogOpen,
    confirm: confirmRouteDiscard,
    dismiss: dismissRouteDiscard,
  } = useDiscardChangesPrompt(hasUnsavedChanges, shouldPromptForEditorRoute);

  const activeSessionDraftSignature = useMemo(
    () =>
      activeSession
        ? getDashboardDraftSignature({
            name: activeSession.name,
            config: activeSession.config,
          })
        : null,
    [activeSession],
  );
  const currentDraftSignature = useMemo(
    () => (currentDraft ? getDashboardDraftSignature(currentDraft) : null),
    [currentDraft],
  );
  const renderedActiveSession = useMemo(
    () =>
      activeSession && currentDraft && currentDraftSignature !== activeSessionDraftSignature
        ? (updateEditorWorkingCopy(activeSession.draftId, currentDraft) ?? {
            ...activeSession,
            ...currentDraft,
          })
        : activeSession,
    [activeSession, activeSessionDraftSignature, currentDraft, currentDraftSignature],
  );
  if (renderedActiveSession !== activeSession) {
    setActiveSession(renderedActiveSession);
  }
  const activeSessionDashboardId = renderedActiveSession?.dashboardId;
  const activeSessionDraftId = renderedActiveSession?.draftId;
  // The primary action always publishes, so it needs publish on top of the
  // create or edit the server authorizes separately.
  const canSaveDashboard =
    actions.canPublish && (isNewDashboard ? actions.canCreate : actions.canEdit);
  const isHybridServerDocument = persistedDocument?.hybridOrigin === 'server';
  // Editing without publish would let the user build changes the editor can
  // never save, so the canvas is read-only unless the save path is open.
  const canEditDashboard = canSaveDashboard && !isHybridServerDocument;
  // Save-as-new writes a new dashboard, so it needs create and the
  // per-universe cap on top of publish.
  const createCap = useDashboardCreateCap(universeId, { enabled: !isNewDashboard });
  const canSaveAsNew =
    actions.canPublish && actions.canCreate && !createCap.isPending && !createCap.isAtCap;
  const activeEditSessionVersionStatus =
    activeSessionDraftId !== undefined && editSessionVersionState?.draftId === activeSessionDraftId
      ? editSessionVersionState.status
      : null;
  const isEditSessionVersionLoading =
    activeSessionDashboardId !== null &&
    activeSessionDashboardId !== undefined &&
    canEditDashboard &&
    // Disabled queries stay `isPending` in RQ v5. The new-dashboard route never
    // enables its detail query (`persistedDashboardId` is undefined), so its
    // data stays undefined even after the first publish binds a dashboardId.
    // `handlePublish` loads the version inline in that case.
    !isNewDashboard &&
    (documentQuery.isPending ||
      (activeEditSessionVersionStatus !== 'ready' && activeEditSessionVersionStatus !== 'failed'));
  const createdByUserId = renderedActiveSession?.createdByUserId;
  const attributionUserIds = useMemo(
    () => (createdByUserId !== undefined && createdByUserId > 0 ? [createdByUserId] : []),
    [createdByUserId],
  );
  const userDisplayNamesQuery = useUserDisplayNamesQuery(attributionUserIds);
  const userDisplayNamesById = userDisplayNamesQuery.isSuccess
    ? userDisplayNamesQuery.data
    : EMPTY_USER_DISPLAY_NAMES;
  const createdByDisplayName = renderedActiveSession
    ? resolveCreatedByDisplayName({
        createdByUserId: renderedActiveSession.createdByUserId,
        createdByUsername: renderedActiveSession.createdByUsername,
        displayNamesById: userDisplayNamesById,
        isLookupPending: userDisplayNamesQuery.isPending,
        unknownCreatorLabel: t.unknownCreatorLabel,
      })
    : null;

  const loadEditSessionVersion = useCallback(
    async (sessionDashboardId: string, sessionDraftId: string): Promise<number> => {
      const cachedVersion = editSessionVersionRef.current.get(sessionDraftId);
      if (cachedVersion !== undefined) {
        return cachedVersion;
      }
      const version = await service.getVersion(universeId, sessionDashboardId);
      if (version === null) {
        throw new Error('Existing dashboard has no edit-session version');
      }
      editSessionVersionRef.current.set(sessionDraftId, version);
      return version;
    },
    [service, universeId],
  );

  useEffect(() => {
    if (
      !activeSessionDashboardId ||
      !activeSessionDraftId ||
      !canEditDashboard ||
      documentQuery.isPending
    ) {
      return undefined;
    }
    if (editSessionVersionRef.current.has(activeSessionDraftId)) {
      setEditSessionVersionState({ draftId: activeSessionDraftId, status: 'ready' });
      return undefined;
    }
    let cancelled = false;
    setEditSessionVersionState({ draftId: activeSessionDraftId, status: 'pending' });
    setSaveError(null);
    void (async () => {
      try {
        await loadEditSessionVersion(activeSessionDashboardId, activeSessionDraftId);
        if (cancelled) {
          return;
        }
        setEditSessionVersionState({ draftId: activeSessionDraftId, status: 'ready' });
      } catch {
        if (!cancelled) {
          setEditSessionVersionState({ draftId: activeSessionDraftId, status: 'failed' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    activeSessionDashboardId,
    activeSessionDraftId,
    canEditDashboard,
    documentQuery.isPending,
    loadEditSessionVersion,
  ]);

  // Mirror the live session's draftId into the URL so a reload / refetch can
  // re-attach to it (see `onDraftSessionReady`).
  useEffect(() => {
    if (activeSessionDraftId && activeSessionDraftId !== draftId) {
      onDraftSessionReady?.(activeSessionDraftId);
    }
  }, [activeSessionDraftId, draftId, onDraftSessionReady]);

  const draftConfig = currentDraft?.config ?? null;
  const draftDashboardName = currentDraft?.name ?? null;
  const getCurrentSummaryCards = useCallback(
    (config: CustomDashboardConfig) => getSummaryCards(config),
    [],
  );

  const handleRetry = useCallback(() => {
    documentQuery.refetch().catch(() => undefined);
  }, [documentQuery]);

  const handleAddSummaryCard = useCallback(() => {
    const currentConfig = draftConfig ?? persistedDocument?.config;
    if (!renderedActiveSession || !currentConfig) {
      return;
    }
    if (getCurrentSummaryCards(currentConfig).length >= maxSummaryCardsPerDashboard) {
      return;
    }
    setSummaryCardDialogMode({ type: 'add' });
  }, [
    renderedActiveSession,
    draftConfig,
    getCurrentSummaryCards,
    maxSummaryCardsPerDashboard,
    persistedDocument?.config,
  ]);
  const handleEditSummaryCard = useCallback(
    (tileId: TileId) => {
      const currentConfig = draftConfig ?? persistedDocument?.config;
      if (
        !currentConfig ||
        !getCurrentSummaryCards(currentConfig).some((tile) => tile.tileId === tileId)
      ) {
        return;
      }
      setSummaryCardDialogMode({ type: 'edit', tileId });
    },
    [draftConfig, getCurrentSummaryCards, persistedDocument?.config],
  );
  const handleCancelSummaryCardDialog = useCallback(() => {
    setSummaryCardDialogMode(null);
  }, []);
  const handleConfirmSummaryCardDialog = useCallback(
    ({ title, titleSource, metric, aggregation, filters }: AddSummaryCardDialogValue) => {
      const currentConfig = draftConfig ?? persistedDocument?.config;
      const currentName = draftDashboardName ?? persistedDocument?.name;
      if (!renderedActiveSession || !currentConfig || !currentName || !summaryCardDialogMode) {
        return;
      }
      if (
        summaryCardDialogMode.type === 'add' &&
        getCurrentSummaryCards(currentConfig).length >= maxSummaryCardsPerDashboard
      ) {
        return;
      }
      const currentSummaryCards = getCurrentSummaryCards(currentConfig);
      const existingSummaryCard =
        summaryCardDialogMode.type === 'edit'
          ? currentSummaryCards.find((tile) => tile.tileId === summaryCardDialogMode.tileId)
          : null;
      if (summaryCardDialogMode.type === 'edit' && !existingSummaryCard) {
        return;
      }
      const nextSummaryCard = buildSummaryCardTileFromEditor({
        tileId: existingSummaryCard?.tileId ?? createTileId(),
        title,
        titleSource,
        metric,
        metricVariant: customEventFiltersToMetricVariant(filters),
        aggregation,
        filters,
        existing: existingSummaryCard ?? undefined,
      });
      if (!nextSummaryCard) {
        return;
      }
      commitDraft({
        name: currentName,
        config: withSummaryCards(
          currentConfig,
          summaryCardDialogMode.type === 'edit'
            ? currentSummaryCards.map((tile) =>
                tile.tileId === summaryCardDialogMode.tileId ? nextSummaryCard : tile,
              )
            : [...currentSummaryCards, nextSummaryCard],
        ),
      });
      setSummaryCardDialogMode(null);
    },
    [
      commitDraft,
      renderedActiveSession,
      draftConfig,
      draftDashboardName,
      getCurrentSummaryCards,
      maxSummaryCardsPerDashboard,
      persistedDocument,
      summaryCardDialogMode,
    ],
  );
  const handleOpenChartEditor = useCallback(
    (tileId: string | undefined, targetRowIndex?: number) => {
      if (!renderedActiveSession) {
        return;
      }
      onOpenChartEditor(tileId, renderedActiveSession.draftId, targetRowIndex);
    },
    [renderedActiveSession, onOpenChartEditor],
  );
  const handleAddChart = useCallback(
    (targetRowIndex?: number) => handleOpenChartEditor(undefined, targetRowIndex),
    [handleOpenChartEditor],
  );
  const handleConfigChange = useCallback(
    (nextConfig: CustomDashboardConfig, options?: UIFilterChangeOptions) => {
      const currentName = draftDashboardName ?? renderedActiveSession?.name;
      if (!renderedActiveSession || !currentName) {
        return;
      }
      commitDraft(
        {
          name: currentName,
          config: nextConfig,
        },
        options,
      );
      if (options?.hydrate) {
        setHydratedBaselineByDraftId({
          draftId: renderedActiveSession.draftId,
          config: validateCustomDashboardConfig(nextConfig, { limits: null }),
        });
      }
    },
    [renderedActiveSession, commitDraft, draftDashboardName],
  );
  const handleRenameDashboard = useCallback(
    (nextName: string) => {
      if (!renderedActiveSession) {
        return;
      }
      const currentConfig = draftConfig ?? renderedActiveSession.config;
      const trimmedName = nextName.trim();
      commitDraft({
        name: trimmedName.length > 0 ? trimmedName : renderedActiveSession.name,
        config: currentConfig,
      });
    },
    [renderedActiveSession, commitDraft, draftConfig],
  );
  const handleOpenPreview = useCallback(() => {
    if (!renderedActiveSession) {
      return;
    }
    onOpenPreview(renderedActiveSession.draftId);
  }, [renderedActiveSession, onOpenPreview]);

  const finishSuccessfulSave = useCallback(
    async (savedDocument: CustomDashboardDocument, sessionDraftId: string) => {
      queryClient.setQueryData(
        customDashboardQueryKeys.detail(universeId, savedDocument.id),
        savedDocument,
      );
      await queryClient.invalidateQueries({
        queryKey: customDashboardQueryKeys.detail(universeId, savedDocument.id),
      });
      await queryClient.invalidateQueries({
        queryKey: customDashboardQueryKeys.list(universeId),
      });
      editSessionVersionRef.current.delete(sessionDraftId);
      deleteEditorWorkingCopy(sessionDraftId);
      setIsConflictDialogOpen(false);
      // Publish is a deliberate commit. Bypass before opening the view so the
      // still-dirty React state does not open "Unsaved changes will be lost."
      bypassUnsavedChangesPrompt();
      onOpenView(savedDocument.id);
    },
    [bypassUnsavedChangesPrompt, onOpenView, queryClient, universeId],
  );

  const persistExistingDraft = useCallback(
    async (
      draft: DashboardDraft,
      session: EditorWorkingCopy,
      mode: 'default' | 'overwrite' | 'save-as-new',
    ): Promise<CustomDashboardDocument> => {
      const actor = {
        userId: session.createdByUserId,
        username: session.createdByUsername,
      };
      if (mode === 'save-as-new') {
        const list = await service.list(universeId);
        const name = buildDuplicateDashboardName(
          list.items.map((item) => item.name),
          draft.name,
          duplicateNameSuffixes,
        );
        return service.createAndPublish({
          universeId,
          name,
          config: draft.config,
          createdByUserId: session.createdByUserId,
          createdByUsername: session.createdByUsername,
        });
      }
      const persistedId = session.dashboardId;
      if (!persistedId) {
        throw new Error('persistExistingDraft requires a persisted dashboard id');
      }
      const editSessionVersion = editSessionVersionRef.current.get(session.draftId);
      if (mode === 'default' && editSessionVersion === undefined) {
        throw new Error('Cannot save an existing dashboard without its edit-session version');
      }
      const expectedVersion = mode === 'overwrite' ? undefined : editSessionVersion;
      // Omit unchanged name so API saves stay content-only. A rename is sent
      // with the document in one publish (`metadataPatch` + `expectedHeadEtag`).
      const persistedName = persistedDocument?.name;
      const shouldUpdateName =
        persistedName === undefined || draft.name.trim() !== persistedName.trim();
      let savedDocument = await persistExistingDashboardUpdate(service, {
        universeId,
        dashboardId: persistedId,
        ...(shouldUpdateName ? { name: draft.name } : {}),
        config: draft.config,
        options: {
          ...(expectedVersion !== undefined ? { expectedVersion } : {}),
          actor,
        },
      });
      if (savedDocument.status !== 'published') {
        savedDocument = await service.publish(universeId, savedDocument.id);
      }
      return savedDocument;
    },
    [duplicateNameSuffixes, persistedDocument?.name, service, universeId],
  );

  const runConflictResolution = useCallback(
    (mode: 'overwrite' | 'save-as-new' | 'revert') => {
      const draft = currentDraft;
      if (
        !renderedActiveSession ||
        !draft ||
        isSaving ||
        publishInFlightRef.current ||
        (mode !== 'revert' && !canSaveDashboard) ||
        (mode === 'save-as-new' && !canSaveAsNew)
      ) {
        return;
      }
      publishInFlightRef.current = true;
      setIsSaving(true);
      setSaveError(null);
      const { draftId: sessionDraftId, dashboardId: persistedId } = renderedActiveSession;
      void (async () => {
        try {
          if (mode === 'revert') {
            if (!persistedId) {
              return;
            }
            const serverDocument = await service.get(universeId, persistedId);
            // The server copy is authoritative; caps never block taking it.
            commitDraft(
              { name: serverDocument.name, config: serverDocument.config },
              { hydrate: true },
            );
            updateEditorWorkingCopy(sessionDraftId, {
              name: serverDocument.name,
              config: serverDocument.config,
            });
            queryClient.setQueryData(
              customDashboardQueryKeys.detail(universeId, persistedId),
              serverDocument,
            );
            editSessionVersionRef.current.delete(sessionDraftId);
            setEditSessionVersionState({ draftId: sessionDraftId, status: 'pending' });
            await loadEditSessionVersion(persistedId, sessionDraftId);
            setEditSessionVersionState({ draftId: sessionDraftId, status: 'ready' });
            setIsConflictDialogOpen(false);
            return;
          }
          const savedDocument = await persistExistingDraft(draft, renderedActiveSession, mode);
          await finishSuccessfulSave(savedDocument, sessionDraftId);
        } catch (error) {
          if (mode === 'revert') {
            setEditSessionVersionState({ draftId: sessionDraftId, status: 'failed' });
          }
          reconcileCapabilities(error);
          setSaveError(error);
        } finally {
          publishInFlightRef.current = false;
          setIsSaving(false);
        }
      })();
    },
    [
      canSaveAsNew,
      canSaveDashboard,
      currentDraft,
      commitDraft,
      finishSuccessfulSave,
      isSaving,
      loadEditSessionVersion,
      persistExistingDraft,
      queryClient,
      reconcileCapabilities,
      renderedActiveSession,
      service,
      universeId,
    ],
  );

  const handlePublish = useCallback(
    (titleOverride?: string) => {
      const draft = currentDraft;
      if (
        !canEditDashboard ||
        !canSaveDashboard ||
        !renderedActiveSession ||
        !draft ||
        isEditSessionVersionLoading ||
        isSaving ||
        publishInFlightRef.current
      ) {
        return;
      }
      // The primary action follows the input blur in the same browser event, so
      // use the confirmed title before the parent draft state has re-rendered.
      const draftToPublish =
        titleOverride === undefined ? draft : { ...draft, name: titleOverride };
      publishInFlightRef.current = true;
      setIsSaving(true);
      setSaveError(null);
      const { draftId: sessionDraftId } = renderedActiveSession;
      void (async () => {
        try {
          if (renderedActiveSession.dashboardId === null) {
            // Atomic create+publish so a failure can't strand a draft, and a
            // retry can't create a second dashboard.
            const savedDocument = await service.createAndPublish({
              universeId,
              name: draftToPublish.name,
              config: draftToPublish.config,
              createdByUserId: renderedActiveSession.createdByUserId,
              createdByUsername: renderedActiveSession.createdByUsername,
            });
            // Bind the new id to the live session right away: if anything after
            // this throws, a retry takes the update path below instead of
            // creating a duplicate.
            attachDashboardIdToWorkingCopy(sessionDraftId, savedDocument.id);
            setActiveSession((current) =>
              current && current.draftId === sessionDraftId
                ? { ...current, dashboardId: savedDocument.id }
                : current,
            );
            await finishSuccessfulSave(savedDocument, sessionDraftId);
            return;
          }
          if (!editSessionVersionRef.current.has(sessionDraftId)) {
            setEditSessionVersionState({ draftId: sessionDraftId, status: 'pending' });
            try {
              await loadEditSessionVersion(renderedActiveSession.dashboardId, sessionDraftId);
              setEditSessionVersionState({ draftId: sessionDraftId, status: 'ready' });
            } catch (error) {
              setEditSessionVersionState({ draftId: sessionDraftId, status: 'failed' });
              throw error;
            }
          }
          const savedDocument = await persistExistingDraft(
            draftToPublish,
            renderedActiveSession,
            'default',
          );
          await finishSuccessfulSave(savedDocument, sessionDraftId);
        } catch (error) {
          if (error instanceof CustomDashboardVersionConflictError) {
            setIsConflictDialogOpen(true);
            return;
          }
          reconcileCapabilities(error);
          setSaveError(error);
        } finally {
          publishInFlightRef.current = false;
          setIsSaving(false);
        }
      })();
    },
    [
      canEditDashboard,
      canSaveDashboard,
      currentDraft,
      finishSuccessfulSave,
      isEditSessionVersionLoading,
      isSaving,
      loadEditSessionVersion,
      persistExistingDraft,
      reconcileCapabilities,
      renderedActiveSession,
      service,
      universeId,
    ],
  );

  const renderConfig =
    draftConfig ?? renderedActiveSession?.config ?? persistedDocument?.config ?? null;
  const editingSummaryCard = useMemo<SummaryCardTileConfig | null>(() => {
    if (!summaryCardDialogMode || summaryCardDialogMode.type !== 'edit') {
      return null;
    }
    return (() => {
      const config = draftConfig ?? persistedDocument?.config;
      return config
        ? (getCurrentSummaryCards(config).find(
            (tile) => tile.tileId === summaryCardDialogMode.tileId,
          ) ?? null)
        : null;
    })();
  }, [draftConfig, getCurrentSummaryCards, persistedDocument, summaryCardDialogMode]);
  const summaryCardDialogInitialValue = useMemo(() => {
    if (!editingSummaryCard) {
      return undefined;
    }
    const metricKey = editingSummaryCard.metric.metricKey;
    const metric = metricKey && allowedMetrics.includes(metricKey) ? metricKey : null;
    const persistedVariant = selectionsToMetricVariant(editingSummaryCard.metric.variantSelections);
    const filters = mergeMetricVariantIntoFilters(
      editingSummaryCard.filters.flatMap((filter) => {
        if (!isUIFilterDimension(filter.dimension)) {
          return [];
        }
        return [
          {
            dimension: filter.dimension,
            values: [...filter.values],
          },
        ];
      }),
      persistedVariant,
    );
    return {
      title: editingSummaryCard.title,
      titleSource:
        editingSummaryCard.titleSource ??
        (editingSummaryCard.title ? SummaryCardTitleSource.Custom : SummaryCardTitleSource.Auto),
      metric,
      aggregation: normalizeSummaryCardEditorAggregation(editingSummaryCard.aggregation),
      filters,
    };
  }, [allowedMetrics, editingSummaryCard]);

  const leaveEditorWithoutPrompt = useCallback(() => {
    bypassUnsavedChangesPrompt();
    deleteEditorWorkingCopy(activeSessionDraftId);
    const persistedId = renderedActiveSession?.dashboardId ?? persistedDocument?.id;
    if (persistedId) {
      onOpenView(persistedId);
      return;
    }
    onBackToManage();
  }, [
    activeSessionDraftId,
    bypassUnsavedChangesPrompt,
    onBackToManage,
    onOpenView,
    persistedDocument?.id,
    renderedActiveSession?.dashboardId,
  ]);
  const handleCancel = useCallback(() => {
    if (!hasUnsavedChanges) {
      leaveEditorWithoutPrompt();
      return;
    }
    setIsCancelDiscardDialogOpen(true);
  }, [hasUnsavedChanges, leaveEditorWithoutPrompt]);

  const dismissCancelDiscard = useCallback(() => {
    setIsCancelDiscardDialogOpen(false);
  }, []);

  // Disabled queries report `isLoading: false` in RQ v5; `isPending` stays
  // true until the query is enabled. Treat unresolved route ids and pending
  // detail fetches as loading so chart-editor → edit navigation doesn't flash
  // the not-found state before `draftId` / document data resolve.
  const isDocumentLoading =
    dashboardId == null ||
    (!isNewDashboard &&
      (documentQuery.isPending || (documentQuery.isFetching && documentQuery.data === undefined)));

  const renderBody = (): ReactNode => {
    if (isDocumentLoading) {
      return (
        <output
          aria-busy='true'
          className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'
        />
      );
    }
    if (isNewDashboard && !renderedActiveSession) {
      // Wait for the draft query param before declaring the session missing —
      // soft navigation from the chart editor can mount this page for a frame
      // before `router.query.draftId` is populated.
      if (draftId == null) {
        return (
          <output
            aria-busy='true'
            className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'
          />
        );
      }
      return (
        <div
          role='alert'
          className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'>
          <p className='text-heading-small content-emphasis margin-none'>{t.notFoundHeadline}</p>
          <p className='text-body-medium content-muted margin-none max-width-[520px]'>
            {t.notFoundDescription}
          </p>
          <Button variant='Emphasis' size='Medium' onClick={onBackToManage}>
            {t.notFoundCtaLabel}
          </Button>
        </div>
      );
    }
    // A live working copy wins over a transient document query error (e.g.
    // returning from the chart editor while the detail query re-attaches).
    if (documentQuery.isError && !renderedActiveSession) {
      const { error } = documentQuery;
      if (error instanceof CustomDashboardNotFoundError) {
        return (
          <div
            role='alert'
            className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'>
            <p className='text-heading-small content-emphasis margin-none'>{t.notFoundHeadline}</p>
            <p className='text-body-medium content-muted margin-none max-width-[520px]'>
              {t.notFoundDescription}
            </p>
            <Button variant='Emphasis' size='Medium' onClick={onBackToManage}>
              {t.notFoundCtaLabel}
            </Button>
          </div>
        );
      }
      if (error instanceof CustomDashboardNotAvailableError) {
        return (
          <div
            role='alert'
            className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'>
            <p className='text-heading-small content-emphasis margin-none'>
              {t.notAvailableHeadline}
            </p>
          </div>
        );
      }
      return (
        <div
          role='alert'
          className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'>
          <p className='text-body-medium content-muted margin-none'>{t.loadErrorHeadline}</p>
          <Button variant='Standard' size='Small' onClick={handleRetry}>
            {t.loadErrorRetryLabel}
          </Button>
        </div>
      );
    }
    if (!canEditDashboard && !areActionsResolved) {
      return (
        <output
          aria-busy='true'
          className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'
        />
      );
    }
    if (!canEditDashboard) {
      return (
        <div
          role='alert'
          className='flex flex-col items-center text-align-x-center padding-y-xlarge gap-small'>
          <p className='text-heading-small content-emphasis margin-none'>
            {isHybridServerDocument ? t.serverEditBlockedHeadline : t.publishBlockedHeadline}
          </p>
          <p className='text-body-medium content-muted margin-none max-width-[520px]'>
            {isHybridServerDocument ? t.serverEditBlockedDescription : t.publishBlockedDescription}
          </p>
          <Button variant='Emphasis' size='Medium' onClick={onBackToManage}>
            {t.serverEditBlockedCtaLabel}
          </Button>
        </div>
      );
    }
    if (!renderConfig) {
      // Route param not resolved yet.
      return null;
    }
    return (
      <EditPageCanvas
        config={renderConfig}
        onConfigChange={handleConfigChange}
        onAddSummaryCard={handleAddSummaryCard}
        onAddChart={handleAddChart}
        onEditSummaryCard={handleEditSummaryCard}
        onEditChart={handleOpenChartEditor}
        canUndo={canUndoDraft}
        canRedo={canRedoDraft}
        onUndo={undoDraft}
        onRedo={redoDraft}
      />
    );
  };

  return (
    <>
      <div className='flex flex-col gap-medium'>
        <CustomDashboardBreadcrumbRegistration dashboardName={draftDashboardName ?? undefined} />
        <InternalSandboxBanner />
        <EditPageHeaderStack
          dashboardName={draftDashboardName}
          createdByDisplayName={createdByDisplayName}
          hasUnsavedChanges={canEditDashboard && hasUnsavedChanges}
          isSaving={isSaving}
          saveError={canEditDashboard ? saveError : null}
          isPrimaryActionDisabled={isEditSessionVersionLoading || !canSaveDashboard}
          canRename={canEditDashboard}
          onCancel={handleCancel}
          onPreview={handleOpenPreview}
          onPublish={handlePublish}
          primaryActionLabel={isNewDashboard ? t.publishButtonLabel : t.saveChangesButtonLabel}
          onRenameDashboard={handleRenameDashboard}
        />
        {renderBody()}
      </div>
      {summaryCardDialogMode ? (
        <AddSummaryCardDialog
          key={
            summaryCardDialogMode.type === 'edit'
              ? `edit-${summaryCardDialogMode.tileId}`
              : 'add-summary-card'
          }
          allowedMetrics={allowedMetrics}
          mode={summaryCardDialogMode.type}
          initialValue={summaryCardDialogInitialValue}
          onCancel={handleCancelSummaryCardDialog}
          onConfirm={handleConfirmSummaryCardDialog}
        />
      ) : null}
      <DiscardChangesDialog
        open={isRouteDiscardDialogOpen}
        onConfirm={confirmRouteDiscard}
        onClose={dismissRouteDiscard}
      />
      <DiscardChangesDialog
        open={isCancelDiscardDialogOpen}
        onConfirm={leaveEditorWithoutPrompt}
        onClose={dismissCancelDiscard}
      />
      <EditConflictDialog
        open={isConflictDialogOpen}
        isSubmitting={isSaving}
        onClose={() => setIsConflictDialogOpen(false)}
        onRevert={() => runConflictResolution('revert')}
        isSaveAsNewDisabled={!canSaveAsNew}
        onSaveAsNew={() => runConflictResolution('save-as-new')}
        onOverwrite={() => runConflictResolution('overwrite')}
      />
    </>
  );
};

export default EditPageContent;
