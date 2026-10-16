/**
 * Operating systems in the trust level breakdown's filter. Values are the `OperatingSystem` dimension
 * values. Each player is counted once, under the OS of the platform they play on most.
 *
 * Web isn't a dimension value: WASM players will report their device's real OS, with Web as a
 * separate ecosystem type the pipeline doesn't emit yet. It's listed so the filter can show it as
 * coming soon, and is never sent in a query.
 */
export enum AntiCheatOperatingSystem {
  Android = 'Android',
  Web = 'Web',
  Ios = 'iOS',
  MacOs = 'OSX',
  Windows = 'Windows',
  PlayStation = 'PlayStation',
  Xbox = 'Xbox',
}

/** Display order in the operating system dropdown. */
export const ANTI_CHEAT_OPERATING_SYSTEMS: readonly AntiCheatOperatingSystem[] = [
  AntiCheatOperatingSystem.Android,
  AntiCheatOperatingSystem.Windows,
  AntiCheatOperatingSystem.Web,
  AntiCheatOperatingSystem.Ios,
  AntiCheatOperatingSystem.MacOs,
  AntiCheatOperatingSystem.PlayStation,
  AntiCheatOperatingSystem.Xbox,
];

/**
 * Operating systems where device trust is checked today. The rest are shown as coming soon: players
 * on other operating systems are all in the Unknown trust level, and Web has no data yet.
 */
export const AVAILABLE_ANTI_CHEAT_OPERATING_SYSTEMS: ReadonlySet<AntiCheatOperatingSystem> =
  new Set([AntiCheatOperatingSystem.Android]);

/** The OS filter the breakdown starts with. An empty list means every OS. */
export const DEFAULT_ANTI_CHEAT_OPERATING_SYSTEMS: readonly AntiCheatOperatingSystem[] = [
  AntiCheatOperatingSystem.Android,
];

/** Puts a selection in display order without duplicates, so equal selections compare equal. */
export const normalizeAntiCheatOperatingSystems = (
  operatingSystems: readonly AntiCheatOperatingSystem[],
): AntiCheatOperatingSystem[] =>
  ANTI_CHEAT_OPERATING_SYSTEMS.filter((operatingSystem) =>
    operatingSystems.includes(operatingSystem),
  );
