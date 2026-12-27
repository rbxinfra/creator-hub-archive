import { isValidElement } from 'react';
import { brandString } from '@modules/charts-generic/types/Branded';

export type StableKey = string & { StableKey: never };

const referenceKeyMap = new WeakMap<object, StableKey>();
const getStableKeyForReference = (reference: object, prefix = 'fn'): StableKey => {
  const existingKey = referenceKeyMap.get(reference);
  if (existingKey !== undefined) {
    return existingKey;
  }

  const key = brandString<StableKey>(
    `${prefix}-${Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')}`,
  );
  referenceKeyMap.set(reference, key);
  return key;
};

/**
 * This recursively:
 *  - sorts the keys of the object (and nested objects)
 *  - sorts array values unless the caller preserves their order
 *  - generates random stable keys for functions (like react components)
 *  - serializes React elements without their renderer metadata
 * This is useful for getting a stable key for an object that is used as a
 * key in a map.
 */
const stabilize = (value: unknown, sortArrays: boolean): unknown => {
  // Handle arrays
  if (Array.isArray(value)) {
    // For arrays, we need to:
    // 1. Stabilize each element (which could be nested arrays/objects)
    // 2. Sort the array based on the stabilized elements
    const stabilizedArray = value.map((entry) => stabilize(entry, sortArrays));
    if (!sortArrays) {
      return stabilizedArray;
    }
    // Sort based on the stringified values of the stabilized elements
    return stabilizedArray.sort((a, b) => {
      const aStr = JSON.stringify(a);
      const bStr = JSON.stringify(b);
      return aStr.localeCompare(bStr);
    });
  }

  // Handle functions
  if (typeof value === 'function') {
    return getStableKeyForReference(value);
  }

  if (isValidElement<{ ref?: unknown }>(value)) {
    // Development-only owner/debug fields can contain circular references.
    // Use the public element fields rather than traversing React internals.
    // Context, memo and lazy types are opaque React objects, not data records.
    const type: unknown = value.type;
    const typeKey =
      typeof type === 'object' && type !== null
        ? getStableKeyForReference(type, 'react-type')
        : typeof type === 'symbol'
          ? { reactType: Symbol.keyFor(type) ?? type.description }
          : type;
    // React 19 exposes ref in props. Its mutable current value can hold a DOM
    // node with circular renderer metadata after mount; only its identity matters.
    const ref = value.props.ref;
    const props =
      typeof ref === 'object' && ref !== null
        ? { ...value.props, ref: getStableKeyForReference(ref, 'react-ref') }
        : value.props;
    // Children and other prop arrays have meaningful order.
    return stabilize({ type: typeKey, key: value.key, props }, false);
  }

  if (value instanceof Date) {
    return { date: value.toISOString() };
  }

  // Handle objects (but not null)
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return entries.reduce(
      (acc, [key, entry]) => {
        acc[key] = stabilize(entry, sortArrays);
        return acc;
      },
      {} as Record<string, unknown>,
    );
  }

  // Handle primitives and null
  return value;
};

const getStableKey = (obj: unknown, { sortArrays = true }: { sortArrays?: boolean } = {}) => {
  const stableObj = stabilize(obj, sortArrays);
  return JSON.stringify(stableObj);
};

export default getStableKey;
