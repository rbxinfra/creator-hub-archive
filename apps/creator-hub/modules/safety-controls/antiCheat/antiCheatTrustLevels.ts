/**
 * Device trust levels shown to creators. They mirror Luau's `Enum.PlayerDeviceTrustLevel` (minus
 * `Pending`), and the values match the Creator Analytics pipeline's `trust_level` dimension, whose
 * `unsupported` value is surfaced as {@link AntiCheatTrustLevel.Unknown}.
 */
export enum AntiCheatTrustLevel {
  Full = 'full',
  Standard = 'standard',
  None = 'none',
  Unknown = 'unknown',
}

/** Display order used by every table, chart series list, and legend. */
export const ANTI_CHEAT_TRUST_LEVELS: readonly AntiCheatTrustLevel[] = [
  AntiCheatTrustLevel.Full,
  AntiCheatTrustLevel.Standard,
  AntiCheatTrustLevel.None,
  AntiCheatTrustLevel.Unknown,
];

/** Builds a record with one entry per trust level. */
export const mapTrustLevels = <T>(
  getValue: (level: AntiCheatTrustLevel) => T,
): Record<AntiCheatTrustLevel, T> => ({
  [AntiCheatTrustLevel.Full]: getValue(AntiCheatTrustLevel.Full),
  [AntiCheatTrustLevel.Standard]: getValue(AntiCheatTrustLevel.Standard),
  [AntiCheatTrustLevel.None]: getValue(AntiCheatTrustLevel.None),
  [AntiCheatTrustLevel.Unknown]: getValue(AntiCheatTrustLevel.Unknown),
});

/** Whether each trust level is left out of the breakdown. */
export type BlockedTrustLevels = Record<AntiCheatTrustLevel, boolean>;
