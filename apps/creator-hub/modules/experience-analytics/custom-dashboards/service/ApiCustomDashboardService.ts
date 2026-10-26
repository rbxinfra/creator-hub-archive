import {
  backendDocumentHasUpperSnakeAggregationVariants,
  getBackendDocumentSchemaVersion,
} from '../backendContract';
import {
  type DashboardCapabilities,
  parseDashboardCapabilities,
} from '../capabilities/dashboardCapabilities';
import { CustomDashboardNotAvailableError, CustomDashboardVersionConflictError } from '../errors';
import {
  getChartRows,
  getSummaryCards,
  withChartRows,
  withSummaryCards,
} from '../layout/dashboardLayout';
import {
  EMPTY_DASHBOARD_CONFIG,
  type AddChartTileInput,
  type AddChartTileResult,
  type CreateCustomDashboardInput,
  type CustomDashboardConfig,
  type CustomDashboardDocument,
  type CustomDashboardListOptions,
  type CustomDashboardListResult,
  type CustomDashboardMutationOptions,
  type PinnedCustomDashboard,
  type UpdateCustomDashboardInput,
} from '../types';
import { addChartTileToConfig } from '../utils/addChartTileToConfig';
import { cloneTileWithNewId } from '../utils/cloneTile';
import { createTileId } from '../utils/createTileId';
import { sortDashboardsForList } from '../utils/sortDashboards';
import {
  DUPLICATE_COPY_NUMBERED_SUFFIX_START,
  findUnusedNumberedName,
  suggestDefaultName,
} from '../utils/suggestDefaultName';
import {
  createDefaultCustomDashboardsApiClient,
  type ApiDashboard,
  type ApiDashboardCapabilities,
  type ApiDashboardMetadata,
  type CustomDashboardsApiClient,
} from './customDashboardsApiClient';
import { mapCustomDashboardsApiError } from './customDashboardsApiErrors';
import {
  fromApiDashboard,
  fromApiDashboardMetadata,
  getDashboardId,
  getHeadEtag,
  toApiDashboardDocument,
} from './customDashboardsApiMappers';
import type {
  CustomDashboardService,
  CustomDashboardServiceChangeEvent,
  CustomDashboardServiceChangeListener,
} from './CustomDashboardService';

type TokenState = {
  readonly headEtag?: string;
  readonly revision: number;
  readonly headEtagsByRevision: ReadonlyMap<number, string>;
};

function tokenKey(universeId: number, dashboardId: string): string {
  return `${universeId}:${dashboardId}`;
}

const PIN_REBASE_ATTEMPTS = 3;

function cloneConfigWithFreshTileIds(config: CustomDashboardConfig): CustomDashboardConfig {
  const summaryCards = getSummaryCards(config).map((tile) => cloneTileWithNewId(tile));
  const chartRows = getChartRows(config).map((row) => ({
    ...row,
    tiles: row.tiles.map((tile) => cloneTileWithNewId(tile)),
  }));
  return withChartRows(withSummaryCards(config, summaryCards), chartRows);
}

class ApiCustomDashboardService implements CustomDashboardService {
  readonly pagesOnServer = true;

  private readonly client: CustomDashboardsApiClient;

  private readonly listeners = new Set<CustomDashboardServiceChangeListener>();

  private readonly tokens = new Map<string, TokenState>();

  private disposed = false;

  private readonly repairLegacyDocumentsOnRead: boolean;

  private legacyDocumentRepairUnavailable = false;

  private readonly legacyDocumentRepairAttempted = new Set<string>();

  /**
   * @param options.repairLegacyDocumentsOnRead When true, `get` rewrites
   *   published documents that store upper-snake aggregation variant keys.
   *   Enable it only where the user can save dashboards to the API.
   */
  constructor(
    client: CustomDashboardsApiClient = createDefaultCustomDashboardsApiClient(),
    options: { readonly repairLegacyDocumentsOnRead?: boolean } = {},
  ) {
    this.client = client;
    this.repairLegacyDocumentsOnRead = options.repairLegacyDocumentsOnRead === true;
  }

  async list(
    universeId: number,
    options?: CustomDashboardListOptions,
  ): Promise<CustomDashboardListResult> {
    return this.withApiErrors(universeId, undefined, async () => {
      this.ensureAvailable();
      const response = options
        ? await this.client.listDashboards(universeId, options)
        : await this.listAllDashboards(universeId);
      const items = (response.dashboards ?? []).map((metadata) => {
        this.rememberMetadata(universeId, metadata);
        return fromApiDashboardMetadata(metadata);
      });
      return {
        items: sortDashboardsForList(items),
        migrationFailedCount: 0,
        nextPageToken: options ? (response.nextPageToken ?? undefined) : undefined,
        // Absent on service deployments predating DSA-6010; leaving it
        // undefined keeps the caller fail-closed rather than granting writes.
        capabilities:
          response.capabilities === undefined
            ? undefined
            : parseDashboardCapabilities(response.capabilities),
      };
    });
  }

  async listPinned(universeId: number): Promise<ReadonlyArray<PinnedCustomDashboard>> {
    return this.withApiErrors(universeId, undefined, async () => {
      this.ensureAvailable();
      const response = await this.client.listPinnedDashboards(universeId);
      return (response.dashboards ?? [])
        .filter(
          (dashboard): dashboard is { dashboardId: string; name: string } =>
            typeof dashboard.dashboardId === 'string' &&
            dashboard.dashboardId.length > 0 &&
            typeof dashboard.name === 'string',
        )
        .map((dashboard) => ({ id: dashboard.dashboardId, name: dashboard.name }))
        .toSorted((a, b) => {
          if (a.name !== b.name) {
            return a.name < b.name ? -1 : 1;
          }
          if (a.id === b.id) {
            return 0;
          }
          return a.id < b.id ? -1 : 1;
        });
    });
  }
  async getCapabilities(universeId: number): Promise<DashboardCapabilities> {
    return this.withApiErrors(universeId, undefined, async () => {
      this.ensureAvailable();
      const capabilities = await this.client.getDashboardCapabilities(universeId);
      return parseDashboardCapabilities(capabilities);
    });
  }

  async get(universeId: number, dashboardId: string): Promise<CustomDashboardDocument> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      const dashboard = await this.client.getDashboard({
        universeId,
        dashboardId,
      });
      const tokens = this.rememberMetadata(universeId, dashboard.metadata);
      const document = fromApiDashboard(dashboard);
      if (this.shouldRepairStoredDocument(universeId, document, dashboard)) {
        return (await this.repairStoredDocument(universeId, document, tokens)) ?? document;
      }
      return document;
    });
  }

  /**
   * Reads a dashboard for another service operation. Unlike `get`, it never
   * repairs the stored document, so a mutation never publishes twice.
   */
  private async read(universeId: number, dashboardId: string): Promise<CustomDashboardDocument> {
    const dashboard = await this.client.getDashboard({ universeId, dashboardId });
    this.rememberMetadata(universeId, dashboard.metadata);
    return fromApiDashboard(dashboard);
  }

  private shouldRepairStoredDocument(
    universeId: number,
    document: CustomDashboardDocument,
    dashboard: ApiDashboard,
  ): boolean {
    return (
      this.repairLegacyDocumentsOnRead &&
      getBackendDocumentSchemaVersion(dashboard.document) !== 3 &&
      !this.legacyDocumentRepairUnavailable &&
      !this.legacyDocumentRepairAttempted.has(tokenKey(universeId, document.id)) &&
      document.status === 'published' &&
      backendDocumentHasUpperSnakeAggregationVariants(dashboard.document)
    );
  }

  /**
   * Rewrites a stored document whose aggregation variant keys are in the
   * upper-snake form an earlier backend migration wrote, so later reads and
   * other clients see catalog keys. Best-effort and attempted at most once
   * per dashboard per session: the write is guarded by the head etag just
   * read, and any failure leaves the stored document as-is. Returns the saved
   * document, or undefined when nothing was saved.
   */
  private async repairStoredDocument(
    universeId: number,
    document: CustomDashboardDocument,
    tokens: TokenState,
  ): Promise<CustomDashboardDocument | undefined> {
    this.legacyDocumentRepairAttempted.add(tokenKey(universeId, document.id));
    const { headEtag } = tokens;
    const rewritten = toApiDashboardDocument(document.config);
    if (!headEtag || backendDocumentHasUpperSnakeAggregationVariants(rewritten)) {
      // Nothing to guard the write with, or the legacy keys sit somewhere the
      // decoder does not rewrite, so publishing would not fix the document.
      return undefined;
    }
    try {
      const repaired = await this.client.publishDashboard({
        universeId,
        dashboardId: document.id,
        expectedHeadEtag: headEtag,
        document: rewritten,
      });
      this.rememberMetadata(universeId, repaired.metadata);
      if (backendDocumentHasUpperSnakeAggregationVariants(repaired.document)) {
        // The backend still writes upper-snake keys, so further repairs would
        // only add published versions. Stop trying for this session.
        this.legacyDocumentRepairUnavailable = true;
      }
      this.emit({ universeId, dashboardId: document.id, eventType: 'update' });
      return fromApiDashboard(repaired);
    } catch (error) {
      // Conflicts (someone saved first), missing edit permission, and other
      // failures keep the decoded document; the read path already tolerates
      // the legacy keys.
      console.warn('ApiCustomDashboardService: could not repair stored dashboard document', {
        dashboardId: document.id,
        error,
      });
      return undefined;
    }
  }

  async getVersion(universeId: number, dashboardId: string): Promise<number | null> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      const existing = this.tokens.get(tokenKey(universeId, dashboardId));
      if (existing) {
        return existing.revision;
      }
      await this.read(universeId, dashboardId);
      return this.tokens.get(tokenKey(universeId, dashboardId))?.revision ?? null;
    });
  }

  async create(input: CreateCustomDashboardInput): Promise<CustomDashboardDocument> {
    return this.withApiErrors(input.universeId, undefined, async () => {
      this.ensureAvailable();
      const config = input.config ?? EMPTY_DASHBOARD_CONFIG;

      const dashboard = await this.client.createDashboard({
        universeId: input.universeId,
        name: input.name,
        description: input.description,
        document: toApiDashboardDocument(config),
      });
      this.rememberMetadata(input.universeId, dashboard.metadata);
      const document = fromApiDashboard(dashboard);
      this.emit({ universeId: input.universeId, dashboardId: document.id, eventType: 'create' });
      return document;
    });
  }

  async update(
    universeId: number,
    dashboardId: string,
    changes: UpdateCustomDashboardInput,
    options?: CustomDashboardMutationOptions,
  ): Promise<CustomDashboardDocument> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      const metadataPatch: { name?: string; description?: string } = {};
      if (changes.name !== undefined) {
        metadataPatch.name = changes.name;
      }
      if (changes.description !== undefined) {
        metadataPatch.description = changes.description;
      }

      const { config } = changes;

      const hasMetadataChanges =
        metadataPatch.name !== undefined || metadataPatch.description !== undefined;
      const hasDocumentChanges = config !== undefined;
      if (!hasMetadataChanges && !hasDocumentChanges) {
        return this.read(universeId, dashboardId);
      }

      const tokenState = await this.ensureTokens(universeId, dashboardId);
      const expectedVersion = options?.expectedVersion;
      let mutationDocument: CustomDashboardDocument | undefined;
      if (config !== undefined) {
        // The backend v1 API exposes only `publishDashboard` for document
        // updates, which flips draft → published. Match `addChartTile`: persist
        // the config and accept the status change so editor Save is not
        // deadlocked on draft dashboards.
        const dashboard = await this.client.publishDashboard({
          universeId,
          dashboardId,
          expectedHeadEtag: this.requireHeadEtag(tokenState, dashboardId, expectedVersion),
          document: toApiDashboardDocument(config),
          ...(hasMetadataChanges ? { metadataPatch } : {}),
        });
        this.rememberMetadata(universeId, dashboard.metadata);
        mutationDocument = fromApiDashboard(dashboard);
      } else if (hasMetadataChanges) {
        const metadata = await this.client.updateDashboardMetadata({
          universeId,
          dashboardId,
          expectedHeadEtag: this.requireHeadEtag(tokenState, dashboardId, expectedVersion),
          patch: metadataPatch,
        });
        this.rememberMetadata(universeId, metadata);
      }

      this.emit({ universeId, dashboardId, eventType: 'update' });
      return mutationDocument ?? this.read(universeId, dashboardId);
    });
  }

  async createAndPublish(input: CreateCustomDashboardInput): Promise<CustomDashboardDocument> {
    const created = await this.create(input);
    try {
      return await this.publish(input.universeId, created.id);
    } catch (publishError) {
      // Publish may have succeeded on the server while the client timed out.
      // Confirm status before deleting so we never remove a live dashboard.
      try {
        const latest = await this.read(input.universeId, created.id);
        if (latest.status === 'published') {
          return latest;
        }
        await this.delete(input.universeId, created.id);
      } catch (confirmError) {
        // If status cannot be confirmed, do not delete — the dashboard may
        // already be published. Cleanup failures must not mask publishError
        // unless we already confirmed a published document above.
        console.warn(
          'ApiCustomDashboardService createAndPublish: could not confirm publish status; leftover draft may exist',
          { dashboardId: created.id, publishError, confirmError },
        );
      }
      throw publishError;
    }
  }

  async addChartTile(
    universeId: number,
    dashboardId: string,
    input: AddChartTileInput,
    options?: CustomDashboardMutationOptions,
  ): Promise<AddChartTileResult> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      const source = await this.read(universeId, dashboardId);
      const { config, tile } = addChartTileToConfig({
        config: source.config,
        tile: input.tile,
        nextTileId: createTileId(),
        limits: input.limits,
      });
      const tokens = await this.ensureTokens(universeId, dashboardId);
      const dashboard = await this.client.publishDashboard({
        universeId,
        dashboardId,
        expectedHeadEtag: this.requireHeadEtag(tokens, dashboardId, options?.expectedVersion),
        document: toApiDashboardDocument(config),
      });
      this.rememberMetadata(universeId, dashboard.metadata);
      const document = fromApiDashboard(dashboard);
      this.emit({ universeId, dashboardId, eventType: 'add-chart-tile' });
      return { document, tile };
    });
  }

  async delete(universeId: number, dashboardId: string): Promise<void> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      // Delete is unconditional: no etag precondition, so a concurrent edit
      // can't turn a terminal delete into a "refresh and try again".
      await this.client.deleteDashboard({ universeId, dashboardId });
      this.tokens.delete(tokenKey(universeId, dashboardId));
      this.emit({ universeId, dashboardId, eventType: 'delete' });
    });
  }

  async duplicate(
    universeId: number,
    dashboardId: string,
    options: { createdByUserId: number; createdByUsername: string },
  ): Promise<CustomDashboardDocument> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      void options;
      this.ensureAvailable();
      const [source, list] = await Promise.all([
        this.read(universeId, dashboardId),
        this.list(universeId),
      ]);
      const name = this.dedupeName(
        source.name,
        list.items.map((item) => item.name),
      );
      const dashboard = await this.client.duplicateDashboard({
        universeId,
        dashboardId,
        destinationUniverseId: universeId,
        name,
      });
      this.rememberMetadata(universeId, dashboard.metadata);
      const document = fromApiDashboard(dashboard);
      // The backend duplicate copies tile ids verbatim; re-stamp fresh ids so
      // React keys / DnD identity stay coherent across the original and copy.
      const rekeyedConfig = cloneConfigWithFreshTileIds(document.config);
      // Draft copies cannot be persisted without flipping status (the v1 API
      // only exposes publishDashboard for document writes). Keep the rekey
      // in-memory for drafts; persist it for published copies.
      if (document.status !== 'published') {
        const rekeyedDocument = {
          ...document,
          config: rekeyedConfig,
        };
        this.emit({ universeId, dashboardId: rekeyedDocument.id, eventType: 'duplicate' });
        return rekeyedDocument;
      }
      const tokens = await this.ensureTokens(universeId, document.id);
      const persisted = await this.client.publishDashboard({
        universeId,
        dashboardId: document.id,
        expectedHeadEtag: this.requireHeadEtag(tokens, document.id),
        document: toApiDashboardDocument(rekeyedConfig),
      });
      this.rememberMetadata(universeId, persisted.metadata);
      const persistedDocument = fromApiDashboard(persisted);
      this.emit({ universeId, dashboardId: persistedDocument.id, eventType: 'duplicate' });
      return persistedDocument;
    });
  }

  async publish(
    universeId: number,
    dashboardId: string,
    options?: { expectedVersion?: number },
  ): Promise<CustomDashboardDocument> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      const current = await this.read(universeId, dashboardId);
      const tokens = await this.ensureTokens(universeId, dashboardId);
      const dashboard = await this.client.publishDashboard({
        universeId,
        dashboardId,
        expectedHeadEtag: this.requireHeadEtag(tokens, dashboardId, options?.expectedVersion),
        document: toApiDashboardDocument(current.config),
      });
      this.rememberMetadata(universeId, dashboard.metadata);
      const document = fromApiDashboard(dashboard);
      this.emit({ universeId, dashboardId, eventType: 'publish' });
      return document;
    });
  }

  async unpublish(universeId: number, dashboardId: string): Promise<CustomDashboardDocument> {
    return this.withApiErrors(universeId, dashboardId, async () => {
      this.ensureAvailable();
      throw new CustomDashboardNotAvailableError();
    });
  }

  async pin(universeId: number, dashboardId: string): Promise<CustomDashboardDocument> {
    return this.updatePinned(universeId, dashboardId, true);
  }

  async unpin(universeId: number, dashboardId: string): Promise<CustomDashboardDocument> {
    return this.updatePinned(universeId, dashboardId, false);
  }

  async suggestDefaultName(universeId: number): Promise<string> {
    const list = await this.list(universeId);
    return suggestDefaultName(list.items.map((item) => item.name));
  }

  subscribe(listener: CustomDashboardServiceChangeListener): () => void {
    this.ensureAvailable();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    this.tokens.clear();
  }

  private async updatePinned(
    universeId: number,
    dashboardId: string,
    isPinned: boolean,
  ): Promise<CustomDashboardDocument> {
    this.ensureAvailable();
    // Pin-only metadata patches rebase on the server (is_pinned last-write-wins).
    // Retry here so a Hub still talking to an older backend also treats a stale
    // ETag as "refresh and apply the pin bit" instead of a user-facing conflict.
    let lastError: unknown;
    for (let attempt = 0; attempt < PIN_REBASE_ATTEMPTS; attempt += 1) {
      try {
        return await this.withApiErrors(universeId, dashboardId, async () => {
          this.ensureAvailable();
          const tokens = await this.ensureTokens(universeId, dashboardId);
          const metadata = await this.client.updateDashboardMetadata({
            universeId,
            dashboardId,
            expectedHeadEtag: this.requireHeadEtag(tokens, dashboardId),
            patch: { isPinned },
          });
          this.rememberMetadata(universeId, metadata);
          this.emit({ universeId, dashboardId, eventType: isPinned ? 'pin' : 'unpin' });
          return this.read(universeId, dashboardId);
        });
      } catch (error) {
        lastError = error;
        if (
          !(error instanceof CustomDashboardVersionConflictError) ||
          attempt === PIN_REBASE_ATTEMPTS - 1
        ) {
          throw error;
        }
      }
    }
    throw lastError;
  }

  private async ensureTokens(universeId: number, dashboardId: string): Promise<TokenState> {
    const existing = this.tokens.get(tokenKey(universeId, dashboardId));
    if (existing) {
      return existing;
    }
    await this.read(universeId, dashboardId);
    const tokens = this.tokens.get(tokenKey(universeId, dashboardId));
    if (!tokens) {
      throw new CustomDashboardVersionConflictError(dashboardId);
    }
    return tokens;
  }

  private rememberMetadata(
    universeId: number,
    metadata: ApiDashboardMetadata | undefined,
  ): TokenState {
    const dashboardId = metadata ? getDashboardId(metadata) : '';
    const key = tokenKey(universeId, dashboardId);
    const existing = this.tokens.get(key);
    const headEtag = metadata ? getHeadEtag(metadata) : undefined;
    const changed = !existing || existing.headEtag !== headEtag;
    const revision = changed ? (existing?.revision ?? 0) + 1 : existing.revision;
    const headEtagsByRevision = new Map(existing?.headEtagsByRevision);
    if (headEtag) {
      headEtagsByRevision.set(revision, headEtag);
    }
    const state = { headEtag, revision, headEtagsByRevision };
    if (dashboardId) {
      this.tokens.set(key, state);
    }
    return state;
  }

  private requireHeadEtag(
    tokens: TokenState,
    dashboardId: string,
    expectedVersion?: number,
  ): string {
    const headEtag =
      expectedVersion === undefined
        ? tokens.headEtag
        : tokens.headEtagsByRevision.get(expectedVersion);
    if (!headEtag) {
      throw new CustomDashboardVersionConflictError(dashboardId);
    }
    return headEtag;
  }

  private async refreshTokens(universeId: number, dashboardId: string): Promise<void> {
    try {
      const dashboard = await this.client.getDashboard({ universeId, dashboardId });
      this.rememberMetadata(universeId, dashboard.metadata);
    } catch {
      // Keep the original conflict as the user-visible failure. The refresh is
      // best-effort so a secondary load problem does not mask the save result.
    }
  }

  private dedupeName(baseName: string, existingNames: ReadonlyArray<string>): string {
    const taken = new Set(existingNames.map((name) => name.trim()));
    const firstCandidate = `${baseName} (copy)`;
    if (!taken.has(firstCandidate)) {
      return firstCandidate;
    }
    return findUnusedNumberedName(
      existingNames,
      (n) => `${baseName} (copy ${n})`,
      DUPLICATE_COPY_NUMBERED_SUFFIX_START,
    );
  }

  private async listAllDashboards(
    universeId: number,
    pageToken?: string,
    accumulated: ReadonlyArray<ApiDashboardMetadata> = [],
    capabilities?: ApiDashboardCapabilities,
  ): Promise<{
    readonly dashboards: ReadonlyArray<ApiDashboardMetadata>;
    readonly nextPageToken?: string;
    readonly capabilities?: ApiDashboardCapabilities;
  }> {
    const response = await this.client.listDashboards(
      universeId,
      pageToken ? { pageToken } : undefined,
    );
    const dashboards = [...accumulated, ...(response.dashboards ?? [])];
    const nextPageToken = response.nextPageToken ?? undefined;
    const resolvedCapabilities = capabilities ?? response.capabilities;
    return nextPageToken
      ? this.listAllDashboards(universeId, nextPageToken, dashboards, resolvedCapabilities)
      : {
          dashboards,
          ...(resolvedCapabilities === undefined ? {} : { capabilities: resolvedCapabilities }),
        };
  }

  private emit(event: CustomDashboardServiceChangeEvent): void {
    Array.from(this.listeners).forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        // Keep subscription semantics aligned with localStorage/in-memory implementations.
        // eslint-disable-next-line no-console -- listener failures should not break mutations
        console.warn('CustomDashboardService listener threw', err);
      }
    });
  }

  private ensureAvailable(): void {
    if (this.disposed) {
      throw new CustomDashboardNotAvailableError();
    }
  }

  private async withApiErrors<T>(
    universeId: number | undefined,
    dashboardId: string | undefined,
    action: () => Promise<T>,
  ): Promise<T> {
    try {
      return await action();
    } catch (err) {
      const mapped = mapCustomDashboardsApiError(err, dashboardId);
      if (
        mapped instanceof CustomDashboardVersionConflictError &&
        universeId !== undefined &&
        dashboardId
      ) {
        await this.refreshTokens(universeId, dashboardId);
      }
      throw mapped;
    }
  }
}

export default ApiCustomDashboardService;
