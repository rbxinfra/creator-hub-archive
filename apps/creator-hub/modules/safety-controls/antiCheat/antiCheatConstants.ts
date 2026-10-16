/** Which version of the anti-cheat page is showing, logged with every event. */
export enum AntiCheatView {
  /** V1: API-only trust level breakdown. */
  ImpactCalculator = 'impactCalculator',
}

// Analytics event names for the Safety > Anti-cheat page.
export enum AntiCheatEvents {
  PAGE_IMPRESSION_EVENT = 'AntiCheat.Page.Impression',
  DATE_RANGE_CLICK_EVENT = 'AntiCheat.DateRange.Click',
  OS_FILTER_CLICK_EVENT = 'AntiCheat.Impact.OsFilter.Click',
  IMPACT_TAB_CLICK_EVENT = 'AntiCheat.Impact.Tab.Click',
  INCLUDE_TRUST_LEVEL_CLICK_EVENT = 'AntiCheat.Impact.IncludeTrustLevel.Click',
  API_DOCS_CLICK_EVENT = 'AntiCheat.ApiDocs.Click',
}
