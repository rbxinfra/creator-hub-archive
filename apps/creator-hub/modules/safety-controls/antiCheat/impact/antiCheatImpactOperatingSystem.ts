/**
 * Operating systems in the trust level breakdown's filter. Values are the `OperatingSystem` dimension
 * values. Each player is counted once, under the OS of the platform they play on most.
 *
 * Web isn't an `OperatingSystem` value: WASM players report their browser's host OS, and are told
 * apart by the `Platform` dimension instead (see `WEB_PLATFORM`). Native operating systems leave
 * Web players out, so no player is counted under two options.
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

/** The `Platform` dimension value for players on a web browser (WASM). */
export const WEB_PLATFORM = 'Web';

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
 * Operating systems the breakdown can be filtered by today. The rest are shown as coming soon:
 * players on them are all in the Unknown trust level. Web players are all in the None trust level,
 * since browsers can't attest their device.
 */
export const AVAILABLE_ANTI_CHEAT_OPERATING_SYSTEMS: ReadonlySet<AntiCheatOperatingSystem> =
  new Set([AntiCheatOperatingSystem.Android, AntiCheatOperatingSystem.Web]);

/**
 * The OS filter the breakdown starts with: every operating system that can be picked. An empty list
 * means every OS.
 */
export const DEFAULT_ANTI_CHEAT_OPERATING_SYSTEMS: readonly AntiCheatOperatingSystem[] =
  ANTI_CHEAT_OPERATING_SYSTEMS.filter((operatingSystem) =>
    AVAILABLE_ANTI_CHEAT_OPERATING_SYSTEMS.has(operatingSystem),
  );

/** Puts a selection in display order without duplicates, so equal selections compare equal. */
export const normalizeAntiCheatOperatingSystems = (
  operatingSystems: readonly AntiCheatOperatingSystem[],
): AntiCheatOperatingSystem[] =>
  ANTI_CHEAT_OPERATING_SYSTEMS.filter((operatingSystem) =>
    operatingSystems.includes(operatingSystem),
  );
