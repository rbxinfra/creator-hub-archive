import type Feature from '@modules/navigation/feature/interfaces/Feature';

export type NavigationLayoutEntry =
  | string
  | {
      readonly key: string;
      readonly nameKey?: string;
      readonly nameTranslation?: Feature['nameTranslation'];
      readonly children?: readonly NavigationLayoutEntry[];
    };

// Builds a separate tree from stable feature keys. Group visibility follows its
// new children rather than a closure over the legacy category's children.
export function buildNavigationLayout<T>(
  features: readonly Feature<T>[],
  layout: readonly NavigationLayoutEntry[],
): Feature<T>[] {
  const definitions = new Map<string, Feature<T>>();
  const collect = (entries: readonly Feature<T>[]) => {
    entries.forEach((feature) => {
      definitions.set(feature.key, feature);
      if (feature.subFeatures) {
        collect(feature.subFeatures);
      }
    });
  };
  collect(features);

  const usedKeys = new Set<string>();
  const build = (entry: NavigationLayoutEntry): Feature<T> => {
    const key = typeof entry === 'string' ? entry : entry.key;
    if (usedKeys.has(key)) {
      throw new Error(`Duplicate navigation layout key: ${key}`);
    }
    usedKeys.add(key);
    const definition = definitions.get(key);

    const nameTranslation =
      typeof entry === 'string'
        ? definition?.nameTranslation
        : (entry.nameTranslation ?? (entry.nameKey ? undefined : definition?.nameTranslation));

    const children = typeof entry === 'string' ? undefined : entry.children;
    if (!children) {
      if (!definition) {
        throw new Error(`Unknown navigation feature: ${key}`);
      }
      if (definition.subFeatures) {
        throw new Error(`Navigation groups must declare their children: ${key}`);
      }
      return {
        ...definition,
        nameTranslation,
        nameKey:
          nameTranslation?.key ??
          (typeof entry === 'string' ? definition.nameKey : (entry.nameKey ?? definition.nameKey)),
      };
    }

    const nameKey =
      nameTranslation?.key ??
      (typeof entry === 'string' ? definition?.nameKey : (entry.nameKey ?? definition?.nameKey));
    if (!nameKey) {
      throw new Error(`Navigation group requires a translation key: ${key}`);
    }
    const subFeatures = children.map(build);
    return {
      ...definition,
      key,
      nameKey,
      nameTranslation,
      subFeatures,
      isEnabledOnSettings: (settings) =>
        subFeatures.some((child) => child.isEnabledOnSettings?.(settings) ?? true),
    };
  };

  return layout.map(build);
}
