import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

// Matches DraftValidationHelper.cs AllowedKeyCharactersRegex — entry key rules
const JOURNEY_NAME_ALLOWED = /^[a-zA-Z0-9._-]+$/;
// Engine AnalyticsService drops journey events whose name exceeds
// DFIntAnalyticsServiceDeveloperParameterNameSizeMax (50).
export const JOURNEY_NAME_MAX_LENGTH = 50;

// Matches journeys_config.proto JourneyNode.node_name field constraints
export const NODE_NAME_MAX_LENGTH = 50;
const NODE_NAME_FORBIDDEN = /[,"'\r\n]/;
export const NODES_PER_STAGE_MAX = 10;
export const STAGES_PER_JOURNEY_MIN = 2;
// Matches journeys_config.proto — stage_index is 1-based (1–10)
export const STAGES_PER_JOURNEY_MAX = 10;

export type JourneyNameError = 'required' | 'leadingUnderscore' | 'invalidChars' | 'tooLong';
export type NodeNameError =
  | 'required'
  | 'whitespaceOnly'
  | 'reservedPrefix'
  | 'forbiddenChars'
  | 'tooLong'
  | 'duplicate';

export function getJourneyNameError(name: string): JourneyNameError | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'required';
  }
  if (trimmed.startsWith('_')) {
    return 'leadingUnderscore';
  }
  if (!JOURNEY_NAME_ALLOWED.test(trimmed)) {
    return 'invalidChars';
  }
  if (trimmed.length > JOURNEY_NAME_MAX_LENGTH) {
    return 'tooLong';
  }
  return null;
}

export function getNodeNameError(name: string): Exclude<NodeNameError, 'duplicate'> | null {
  if (name.length === 0) {
    return 'required';
  }
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return 'whitespaceOnly';
  }
  if (trimmed.startsWith('__')) {
    return 'reservedPrefix';
  }
  if (NODE_NAME_FORBIDDEN.test(trimmed)) {
    return 'forbiddenChars';
  }
  if (trimmed.length > NODE_NAME_MAX_LENGTH) {
    return 'tooLong';
  }
  return null;
}

// Returns IDs of nodes whose trimmed name appears more than once in the list.
export function getDuplicateNodeIds(
  nodes: ReadonlyArray<{ readonly id: string; readonly eventName: string }>,
): ReadonlySet<string> {
  const seen = new Map<string, string>();
  const duplicates = new Set<string>();
  for (const node of nodes) {
    const trimmed = node.eventName.trim();
    if (!trimmed) {
      continue;
    }
    const firstId = seen.get(trimmed);
    if (firstId !== undefined) {
      duplicates.add(firstId);
      duplicates.add(node.id);
    } else {
      seen.set(trimmed, node.id);
    }
  }
  return duplicates;
}

export function translateNodeNameError(
  error: NodeNameError,
  tPendingTranslation: TPendingTranslationFunction,
): string {
  switch (error) {
    case 'required':
      return tPendingTranslation(
        'Node name is required.',
        'Validation error when a node event name is empty',
        translationKey('Error.NodeNameRequired', TranslationNamespace.Analytics),
      );
    case 'whitespaceOnly':
      return tPendingTranslation(
        'Node name cannot be whitespace only.',
        'Validation error when a node name contains only whitespace characters',
        translationKey('Error.NodeNameWhitespaceOnly', TranslationNamespace.Analytics),
      );
    case 'reservedPrefix':
      return tPendingTranslation(
        "Node name cannot start with '__' (reserved prefix).",
        'Validation error when a node name starts with double underscore',
        translationKey('Error.NodeNameReservedPrefix', TranslationNamespace.Analytics),
      );
    case 'forbiddenChars':
      return tPendingTranslation(
        'Node name cannot contain , " \' or line breaks.',
        'Validation error when a node name contains forbidden characters',
        translationKey('Error.NodeNameForbiddenChars', TranslationNamespace.Analytics),
      );
    case 'tooLong':
      return tPendingTranslation(
        'Node name cannot exceed 50 characters.',
        'Validation error when a node name exceeds the maximum length',
        translationKey('Error.NodeNameTooLong', TranslationNamespace.Analytics),
      );
    case 'duplicate':
      return tPendingTranslation(
        'Node names must be unique within a stage.',
        'Validation error when two nodes in the same stage share a name',
        translationKey('Error.NodeNameDuplicate', TranslationNamespace.Analytics),
      );
    default: {
      const exhaustive: never = error;
      return String(exhaustive);
    }
  }
}
