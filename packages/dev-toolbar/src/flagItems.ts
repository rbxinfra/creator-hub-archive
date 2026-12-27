import {
  evaluateFlag,
  getOverride,
  type TFlagItem,
  type TFlagMetadata,
} from '@rbx/flags/overrides';
import { labels } from './labels';
import type { FlagContexts } from './types';

export type TextFlagMetadata = TFlagMetadata<number | string, 'number' | 'string'>;
type TextFlagItem = TFlagItem<number, 'number'> | TFlagItem<string, 'string'>;

export type OnOverrideChange = (metadata: TFlagMetadata) => void;

export function flagKey(metadata: Pick<TFlagMetadata, 'namespace' | 'name'>): string {
  return `${metadata.namespace}:${metadata.name}`;
}

export function isBooleanFlagItem(item: TFlagItem): item is TFlagItem<boolean, 'boolean'> {
  return item.metadata.valueType === 'boolean';
}

export function isTextFlagItem(item: TFlagItem): item is TextFlagItem {
  return item.metadata.valueType === 'number' || item.metadata.valueType === 'string';
}

/**
 * The override if it matches the flag's value type, otherwise `undefined`. Boolean, number, and
 * string flags name their `typeof` in `valueType`; other types validate through `isValue`.
 */
export function getValidOverride(metadata: TFlagMetadata, override: unknown): unknown {
  return metadata.isValue?.(override) || typeof override === metadata.valueType
    ? override
    : undefined;
}

/**
 * Evaluates a flag the way the app would on this page: contextual flags with their context,
 * static flags directly, and flags whose context is missing from their override or default.
 * `evaluateFlag` doesn't report evaluations, so error reports keep the flags the page itself used.
 */
export function evaluateFlagItem(
  { metadata }: TFlagItem,
  contexts: FlagContexts | undefined,
): PromiseLike<unknown> {
  if (metadata.contextType === 'universe' && contexts?.universeId !== undefined) {
    return evaluateFlag(metadata, { universeId: contexts.universeId });
  }
  if (metadata.contextType === 'group' && contexts?.groupId !== undefined) {
    return evaluateFlag(metadata, { groupId: contexts.groupId });
  }
  if (metadata.contextType === 'static') {
    return evaluateFlag(metadata);
  }
  const override = getValidOverride(metadata, getOverride(metadata.namespace, metadata.name));
  return Promise.resolve(override === undefined ? metadata.defaultValue : override);
}

/** A display string for a flag value; `null` (not yet resolved) shows the default. */
export function formatValue(value: unknown, metadata: TFlagMetadata): string {
  const shown = value === null ? metadata.defaultValue : value;
  if (typeof shown === 'string') {
    return shown;
  }
  if (typeof shown === 'boolean') {
    return shown ? labels.valueOn : labels.valueOff;
  }
  if (typeof shown === 'number') {
    return shown.toString();
  }
  return JSON.stringify(shown) ?? String(shown);
}
