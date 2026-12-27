// Bundle contract: creator-compute/services/compute-function-assets-processor/docs/bundle-format.md

/** Asset type name accepted by the Assets upload API (asset type id 96). */
export const ComputeFunctionAssetType = 'ComputeFunction';

export const ConfigFileName = 'config.json';
export const DefaultEntrypoint = 'main.lua';
export const ScriptFileExtension = '.lua';

/** Entrypoint must be a root-level `*.lua` file name. */
export const EntrypointPattern = /^[^/\\]+\.lua$/;

export const QueueNameMaxLength = 128;

/** Secrets Store secret names: a letter, then up to 63 letters, digits, or underscores. */
export const ApiKeySecretNamePattern = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/;

export const ComputeFunctionTriggerTypes = ['queue'] as const;
export type ComputeFunctionTriggerType = (typeof ComputeFunctionTriggerTypes)[number];

/** Uncompressed bundle limit enforced by the processor. */
export const MaxBundleUncompressedBytes = 5 * 1024 * 1024;

/** Script uploads populate the code editor. Bundles name scripts .lua, but .luau is common too. */
export const AcceptedScriptExtensions = ['.lua', '.luau'];
export const AcceptedScriptAccept = AcceptedScriptExtensions.join(',');

export const ComputeFunctionListLimit = 100;

export const SelectedFunctionQueryParam = 'assetId';

export const InvocationsPageSize = 25;
export const InvocationLogsPageSize = 50;

/** The version filter offers this many of the most recent versions. */
export const VersionFilterOptionLimit = 50;

/** URL query params for the invocations table's sort, version filter, and invocation id search. */
export const InvocationsSortByQueryParam = 'sortBy';
export const InvocationsSortOrderQueryParam = 'sortOrder';
export const InvocationsVersionQueryParam = 'version';
export const InvocationsInvocationIdQueryParam = 'invocationId';

/** How often the open page refreshes a function's deployment status. */
export const DeploymentStatusPollIntervalMs = 5000;
