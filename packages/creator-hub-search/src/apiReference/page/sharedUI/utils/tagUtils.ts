import type { EngineTag } from '../../../../ui/tags/types';
import { ApiTag, CloudTag } from '../../../../ui/tags/types';
export const isDeprecatedTag = (tag: EngineTag | CloudTag | string): boolean => {
  // case-insensitive comparison of a value from any of several tag types
  // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- tags come from API data, so keep String() as a runtime guard
  const iTag = String(tag).toLowerCase();
  return iTag === ApiTag.Deprecated.toLowerCase() || iTag === CloudTag.Deprecated.toLowerCase();
};
