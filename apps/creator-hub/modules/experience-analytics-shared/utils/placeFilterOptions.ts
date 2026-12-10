/**
 * The Place that Place Version can use as its parent when no Place is
 * selected: the only Place option, if there is exactly one. Place options are
 * the places with data for the current metrics and date range, not every place
 * in the universe, so this is never written to filter state on its own: it
 * would pin bookmarks and saved dashboards to one place. It scopes option
 * lookups and is written only together with a version the user picks.
 */
export const getImpliedParentPlaceId = (placeOptionIds: readonly string[]): string | undefined =>
  placeOptionIds.length === 1 ? placeOptionIds[0] : undefined;

export type PlaceFilterCoerceResult =
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'hydrate'; readonly values: readonly string[] };

type PlaceFilterCoerceOptions = {
  /**
   * Something on the page needs a Place, e.g. an active Place Version
   * breakdown. If every selected id is gone and exactly one option remains,
   * use that option instead of dropping to Experience.
   */
  readonly requiresPlace?: boolean;
};

/**
 * Correct Place query state against the analytics-visible option list.
 *
 * `onlyFilterSupportedValues` hides missing option rows; it does not clear
 * the selected ids. Call this after options resolve:
 * - Selected ids that are gone are dropped, as hydrate. Dropping every id
 *   leaves Experience (`[]`), unless `requiresPlace` and there is exactly one
 *   option to use instead.
 * - Valid saved ids and an empty selection are left alone. A single option is
 *   never injected into an empty selection; see `getImpliedParentPlaceId`.
 *
 * Returns `unchanged` while the option list is empty so loaders / failed
 * requests do not wipe a saved Place.
 */
export const coercePlaceFilterValues = (
  selectedValues: readonly string[],
  placeOptionIds: readonly string[],
  { requiresPlace = false }: PlaceFilterCoerceOptions = {},
): PlaceFilterCoerceResult => {
  if (placeOptionIds.length === 0) {
    return { kind: 'unchanged' };
  }

  const optionSet = new Set(placeOptionIds);
  const validSelected = selectedValues.filter((value) => optionSet.has(value));
  if (validSelected.length === selectedValues.length) {
    return { kind: 'unchanged' };
  }

  if (validSelected.length === 0 && requiresPlace) {
    const impliedPlaceId = getImpliedParentPlaceId(placeOptionIds);
    if (impliedPlaceId !== undefined) {
      return { kind: 'hydrate', values: [impliedPlaceId] };
    }
  }

  return { kind: 'hydrate', values: validSelected };
};
