import { fetchFlag } from '../client';
import { isOverridesEnabled, reportFlagEvaluation } from '../config/base';
import { getOverride } from '../config/overrides';
import type { TFlagContextOf, TFlagRegistry, TFlagValueOf, TFlag, TFlagContext } from '../types';

function isOverrideValue<T>(value: unknown, defaultValue: T): value is T {
  return typeof value === typeof defaultValue;
}

function resolveLocalFlag<T>(
  override: unknown,
  defaultValue: T,
  contextValue: number | undefined,
): PromiseLike<T> | null {
  if (isOverrideValue(override, defaultValue)) {
    return Promise.resolve(override);
  }

  return typeof contextValue === 'undefined' || contextValue > 0
    ? null
    : Promise.resolve(defaultValue);
}

/**
 * Resolves a flag's value without caching or reporting it: a local override, then the default for a
 * context ID of 0 or less, then the server.
 */
export function evaluateFlag<T>(
  { namespace, name, defaultValue }: { namespace: string; name: string; defaultValue: T },
  context?: TFlagContext,
): PromiseLike<T> {
  const override = isOverridesEnabled() ? getOverride(namespace, name) : undefined;
  // Contexts have exactly one key.
  const contextValue = context ? Object.values(context).pop() : undefined;
  return (
    resolveLocalFlag(override, defaultValue, contextValue) ??
    fetchFlag<T>(namespace, name, context).catch(() => defaultValue)
  );
}

export default function defineFlag<
  N extends Extract<keyof TFlagRegistry, string>,
  K extends Extract<keyof TFlagRegistry[N], string>,
>({
  namespace,
  name,
  defaultValue,
}: {
  namespace: N;
  name: K;
  defaultValue: TFlagValueOf<N, K>;
}): TFlag<TFlagValueOf<N, K>, TFlagContextOf<N, K>> {
  type T = TFlagValueOf<N, K>;

  // * NOTE(@zwang, 04/09/26): React's `use()` compares thenables by reference,
  // * so we must return the same cached instance to avoid the "uncached promise" warning.
  // * Cache invalidates when the flag's own override value changes or context changes.
  let cached: PromiseLike<T> | null = null;
  let cachedOverride: unknown;
  let cachedContextValue: unknown;

  const flag = (context?: TFlagContext): PromiseLike<T> => {
    // * NOTE(@zwang, 04/21/26): overrides are context-free — they apply regardless of context.
    const override = isOverridesEnabled() ? getOverride(namespace, name) : undefined;
    // * NOTE(@zwang, 04/24/26): context always has exactly one key, so the single value
    // * is sufficient as a cache identity.
    const contextValue = context ? Object.values(context).pop() : undefined;

    if (cached === null || override !== cachedOverride || contextValue !== cachedContextValue) {
      cachedOverride = override;
      cachedContextValue = contextValue;
      cached = evaluateFlag<T>({ namespace, name, defaultValue }, context);
    }

    const result = cached;
    const evaluationContext = context ? { ...context } : undefined;
    void Promise.resolve(result).then((value) => {
      const currentOverride = isOverridesEnabled() ? getOverride(namespace, name) : undefined;
      // Ignore responses superseded by a different context or a local override.
      if (cached === result && override === currentOverride) {
        reportFlagEvaluation({ namespace, name, value, context: evaluationContext });
      }
    });
    return result;
  };

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- bridge runtime implementation to generated conditional flag type
  return flag as TFlag<TFlagValueOf<N, K>, TFlagContextOf<N, K>>;
}
